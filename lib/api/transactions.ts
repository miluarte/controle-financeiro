import type { NewTransaction, PurchaseInfo, Transaction } from '../types'
import { supabase, unwrap } from '../supabase/client'
import { toTransaction } from '../supabase/mappers'
import { monthRange } from '../utils'

function toRow(t: Partial<NewTransaction>) {
  const r: Record<string, unknown> = {}
  if (t.type !== undefined) r.type = t.type
  if (t.amount !== undefined) r.amount = t.amount
  if (t.date !== undefined) r.date = t.date
  if (t.categoryId !== undefined) r.category_id = t.categoryId
  if (t.walletId !== undefined) r.wallet_id = t.walletId
  if (t.place !== undefined) r.place = t.place
  if (t.description !== undefined) r.description = t.description
  if (t.source !== undefined) r.source = t.source
  if (t.sourceData !== undefined) r.source_data = t.sourceData
  if (t.receiptPath !== undefined) r.receipt_path = t.receiptPath
  if (t.status !== undefined) r.status = t.status
  if (t.holderId !== undefined) r.holder_id = t.holderId
  return r
}

export const transactionsApi = {
  // Lançamentos do mês que são meus (atribuídos a mim). Compras de membros nos meus
  // cartões chegam pelo RLS, mas não entram aqui (5.7.7).
  getByMonth: async (month: string, userId: string) => {
    const { start, endExclusive } = monthRange(month)
    const rows = unwrap(
      await supabase.from('transactions').select('*')
        .eq('assigned_to', userId).eq('status', 'confirmed')
        .gte('date', start).lt('date', endExclusive)
        .order('date', { ascending: false }).order('created_at', { ascending: false }),
    )
    return rows.map(toTransaction)
  },

  // Os últimos lançamentos que registrei, de qualquer mês (Início): ordem de registro, sem data futura.
  getRecent: async (userId: string, today: string, limit: number) =>
    unwrap(
      await supabase.from('transactions').select('*')
        .eq('assigned_to', userId).eq('status', 'confirmed').lte('date', today)
        .order('created_at', { ascending: false }).limit(limit),
    ).map(toTransaction),

  // Meus gastos confirmados num período (`to` inclusive), só categoria e valor: tela de categorias da Análise.
  // Mesma regra do category_spending (gasto, confirmado, atribuído a mim).
  // A API devolve até 1.000 linhas por vez: busca em páginas.
  expensesInRange: async (userId: string, from: string, to: string) => {
    const all: { categoryId: string | null; amount: number }[] = []
    for (let start = 0; ; start += 1000) {
      const rows = unwrap(
        await supabase.from('transactions').select('id, category_id, amount')
          .eq('assigned_to', userId).eq('status', 'confirmed').eq('type', 'expense')
          .gte('date', from).lte('date', to)
          .order('id').range(start, start + 999),
      )
      all.push(...rows.map(r => ({ categoryId: r.category_id as string | null, amount: Number(r.amount) })))
      if (rows.length < 1000) return all
    }
  },

  // Todas as minhas (exportação CSV e detecção de duplicadas na importação).
  getAllMine: async (userId: string) => {
    const all: Transaction[] = []
    for (let from = 0; ; from += 1000) {
      const rows = unwrap(
        await supabase.from('transactions').select('*').eq('assigned_to', userId).eq('status', 'confirmed')
          .order('date').order('id').range(from, from + 999),
      )
      all.push(...rows.map(toTransaction))
      if (rows.length < 1000) break
    }
    return all
  },

  // Lançamentos pelos ids (ex.: as cobranças dos gastos fixos no cartão).
  getByIds: async (ids: string[]) => {
    if (!ids.length) return []
    const rows = unwrap(await supabase.from('transactions').select('*').in('id', ids))
    return rows.map(toTransaction)
  },

  // Um lançamento pelo id (detalhe; null se foi excluído ou não está mais visível).
  getOne: async (id: string): Promise<Transaction | null> => {
    const rows = unwrap(await supabase.from('transactions').select('*').eq('id', id).limit(1))
    return rows[0] ? toTransaction(rows[0]) : null
  },

  // Valor cheio de cada compra parcelada (installment_groups.total_amount: a parte da pessoa na compra inteira).
  // Grupos que o RLS não mostra ficam de fora.
  groupTotals: async (groupIds: string[]): Promise<Record<string, number>> => {
    if (!groupIds.length) return {}
    const rows = unwrap(await supabase.from('installment_groups').select('id, total_amount').in('id', groupIds))
    return Object.fromEntries(rows.map(r => [r.id as string, Number(r.total_amount)]))
  },

  // Parcelas de uma compra parcelada, em ordem.
  getGroup: async (groupId: string) => {
    const rows = unwrap(
      await supabase.from('transactions').select('*').eq('installment_group_id', groupId).order('installment_n'),
    )
    return rows.map(toTransaction)
  },

  // Gasto dividido: a parte de uma pessoa (o lançamento no nome dela).
  partOfShared: async (sharedPaymentId: string, userId: string): Promise<string | null> => {
    const rows = unwrap(
      await supabase.from('transactions').select('id').eq('shared_payment_id', sharedPaymentId).eq('assigned_to', userId).limit(1),
    )
    return (rows[0]?.id as string | undefined) ?? null
  },

  // Minhas compras em qualquer cartão de crédito (meus e da família), das faturas de fromRef a toRef (AAAA-MM-01).
  getMyCardPurchases: async (userId: string, fromRef: string, toRef: string) => {
    const rows = unwrap(
      await supabase.from('transactions').select('*')
        .eq('assigned_to', userId).eq('type', 'expense').eq('status', 'confirmed')
        .not('invoice_ref', 'is', null).gte('invoice_ref', fromRef).lte('invoice_ref', toRef)
        .order('date', { ascending: false }),
    )
    return rows.map(toTransaction)
  },

  // Meus gastos e receitas fora do cartão de crédito (Pix, débito, dinheiro, outro) de `from` até antes de `toExclusive`:
  // lista de Contas > Todas.
  getMyOtherMoves: async (userId: string, from: string, toExclusive: string) => {
    const rows = unwrap(
      await supabase.from('transactions').select('*')
        .eq('assigned_to', userId).in('type', ['expense', 'income']).eq('status', 'confirmed')
        .is('invoice_ref', null).gte('date', from).lt('date', toExclusive)
        .order('date', { ascending: false }),
    )
    return rows.map(toTransaction)
  },

  // Compras de um cartão numa fatura (todas que eu posso ver).
  getByInvoice: async (walletId: string, invoiceRef: string) => {
    const rows = unwrap(
      await supabase.from('transactions').select('*')
        .eq('wallet_id', walletId).eq('invoice_ref', invoiceRef).eq('type', 'expense').eq('status', 'confirmed')
        // fatura em ordem cronológica: da compra mais antiga para a mais recente
        .order('date', { ascending: true }).order('created_at', { ascending: true }),
    )
    return rows.map(toTransaction)
  },

  create: async (t: NewTransaction) =>
    toTransaction(unwrap(await supabase.from('transactions').insert(toRow(t)).select('*').single())),

  createMany: async (list: NewTransaction[]) => {
    if (list.length === 0) return
    unwrap(await supabase.from('transactions').insert(list.map(toRow)))
  },

  // Fila de pendentes: gastos das automações e compras sem cartão definido (minhas, e as de
  // outras pessoas da família nos meus cartões, que esperam eu dizer qual cartão foi).
  getPending: async (userId: string) =>
    unwrap(await supabase.from('transactions').select('*').eq('status', 'pending')
      .or(`assigned_to.eq.${userId},holder_id.eq.${userId}`)
      .order('created_at', { ascending: false })).map(toTransaction),

  // Fixar: o gasto vira gasto fixo sem fim a partir do mês dele (no crédito, cobrada sozinha na fatura).
  pin: async (id: string) => {
    unwrap(await supabase.rpc('pin_transaction', { p_transaction: id }))
  },

  // Titular escolhe o cartão de uma compra pendente: entra na fatura no nome de quem comprou.
  resolveCardPending: async (id: string, walletId: string) => {
    unwrap(await supabase.rpc('resolve_card_pending', { p_transaction: id, p_wallet: walletId }))
  },

  confirmPending: async (id: string, t: Partial<NewTransaction>) => {
    unwrap(await supabase.from('transactions').update({ ...toRow(t), status: 'confirmed' }).eq('id', id))
  },

  // Pagar uma compra do cartão (ou uma parcela) antes da fatura.
  prepay: async (id: string, fromWalletId: string, date: string) => {
    unwrap(await supabase.rpc('prepay_purchase', { p_transaction: id, p_from_wallet: fromWalletId, p_date: date }))
  },
  undoPrepay: async (id: string) => {
    unwrap(await supabase.rpc('undo_prepay_purchase', { p_transaction: id }))
  },

  // Itens de uma compra parcelada valem para todas as parcelas.
  setGroupItems: async (groupId: string, items: { name: string; amount: number }[]) => {
    const rows = unwrap(await supabase.from('transactions').select('id, source_data').eq('installment_group_id', groupId))
    await Promise.all(rows.map(r =>
      supabase.from('transactions').update({ source_data: { ...(r.source_data ?? {}), items } }).eq('id', r.id)))
  },

  // dados extras (ex.: desconto) em todas as parcelas da compra, sem tirar o que já está lá
  mergeGroupData: async (groupId: string, patch: Record<string, unknown>) => {
    const rows = unwrap(await supabase.from('transactions').select('id, source_data').eq('installment_group_id', groupId))
    await Promise.all(rows.map(r =>
      supabase.from('transactions').update({ source_data: { ...(r.source_data ?? {}), ...patch } }).eq('id', r.id)))
  },

  // foto da nota em todas as parcelas da compra
  setGroupReceipt: async (groupId: string, path: string) => {
    unwrap(await supabase.from('transactions').update({ receipt_path: path }).eq('installment_group_id', groupId))
  },

  update: async (id: string, t: Partial<NewTransaction>) =>
    toTransaction(unwrap(await supabase.from('transactions').update(toRow(t)).eq('id', id).select('*').single())),

  // NFC-e já registrada (mesma chave de acesso do QR code): data do lançamento, ou null
  findByChave: async (chave: string): Promise<string | null> => {
    const { data } = await supabase.from('transactions').select('date').contains('source_data', { chave }).limit(1).maybeSingle()
    return (data?.date as string | undefined) ?? null
  },

  createInstallments: async (args: {
    walletId: string; categoryId: string | null; total: number; installments: number
    firstDate: string; place: string | null; start?: number; source?: string
  }): Promise<string> => {
    return unwrap(await supabase.rpc('create_installment_purchase', {
      p_wallet: args.walletId,
      p_category: args.categoryId,
      p_total: args.total,
      p_installments: args.installments,
      p_first_date: args.firstDate,
      p_place: args.place,
      p_start: args.start ?? 1,
      ...(args.source ? { p_source: args.source } : {}),
    })) as string
  },

  // nomes de local de todos os gastos que você vê (seus e da família), para a lista de Locais
  placeNames: async (): Promise<string[]> =>
    unwrap(await supabase.from('transactions').select('place').eq('type', 'expense').eq('status', 'confirmed')
      .not('place', 'is', null).order('date', { ascending: false }).limit(10000))
      .map(r => (r.place as string).trim()).filter(Boolean),

  // local e categoria dos gastos recentes, para sugerir categoria sem IA (lib/category-suggest.ts)
  placeHistory: async (): Promise<{ place: string | null; categoryId: string | null }[]> =>
    unwrap(await supabase.from('transactions').select('place, category_id').eq('type', 'expense').eq('status', 'confirmed')
      .not('category_id', 'is', null).not('place', 'is', null).order('updated_at', { ascending: false }).order('date', { ascending: false }).limit(2000))
      .map(r => ({ place: r.place as string | null, categoryId: r.category_id as string | null })),

  // partes de uma parcela de compra dividida (a original e as de cada pessoa)
  splitParts: async (rootId: string) =>
    unwrap(await supabase.from('transactions').select('*').or(`id.eq.${rootId},source_data->>split_of.eq.${rootId}`)).map(toTransaction),

  // ajusta o valor de uma pessoa na parcela e recalcula a divisão em todas as partes
  adjustSplitPart: async (id: string, amount: number) => {
    const { error } = await supabase.rpc('adjust_split_part', { p_transaction: id, p_amount: amount })
    if (error) throw new Error(error.message)
  },

  // compra inteira (todas as parcelas e as partes de cada pessoa): dados para abrir no formulário
  purchaseInfo: async (id: string): Promise<PurchaseInfo> => {
    const { data, error } = await supabase.rpc('purchase_info', { p_transaction: id })
    if (error) throw new Error(error.message)
    const r = (data ?? {}) as Record<string, unknown>
    return {
      rows: Number(r.rows ?? 1),
      total: Number(r.total ?? 0),
      installments: r.installments == null ? null : Number(r.installments),
      firstDate: (r.first_date as string | null) ?? null,
      start: r.start == null ? null : Number(r.start),
    }
  },

  // local, categoria e itens em todas as linhas da compra (sem mudar valor nem parcelas)
  updatePurchaseInfo: async (id: string, place: string | null, categoryId: string | null, items: unknown[] | null) => {
    const { error } = await supabase.rpc('update_purchase_info', { p_transaction: id, p_place: place, p_category: categoryId, p_items: items })
    if (error) throw new Error(error.message)
  },

  // exclui a compra inteira: todas as parcelas e as partes de cada pessoa
  removePurchase: async (id: string) => {
    const { error } = await supabase.rpc('delete_purchase', { p_transaction: id })
    if (error) throw new Error(error.message)
  },

  idsOfGroup: async (groupId: string) =>
    unwrap(await supabase.from('transactions').select('id').eq('installment_group_id', groupId).eq('settled_before', false).order('installment_n')).map(r => r.id as string),

  remove: async (id: string) => {
    unwrap(await supabase.from('transactions').delete().eq('id', id))
  },

  // Exclui todas as parcelas ainda não lançadas de uma compra parcelada.
  removeInstallmentGroup: async (groupId: string) => {
    unwrap(await supabase.from('transactions').delete().eq('installment_group_id', groupId))
    unwrap(await supabase.from('installment_groups').delete().eq('id', groupId))
  },
}
