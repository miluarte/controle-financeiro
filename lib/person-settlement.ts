import type { CardDebt, SharedDebt } from './types'

// O que ainda falta informar numa fatura ou gasto dividido: o aberto (total menos o confirmado) menos o que
// já foi informado e aguarda confirmação. Para quem deve, é o que falta pagar.
export const toReport = (d: { open: number; reported: number }) => Math.max(d.open - d.reported, 0)

// Acerto do total com uma pessoa: cada fatura do cartão dela e cada gasto dividido que ela pagou
// vira um item com o que ainda dá para informar. Fatura com acerto parcial aguardando confirmação
// continua com o resto.
export type SettleItem =
  | { kind: 'card'; walletId: string; invoiceRef: string; month: string; date: string; max: number }
  | { kind: 'shared'; sharedPaymentId: string; month: string; date: string; max: number }

export function settleItems(invoices: { debt: CardDebt }[], pix: SharedDebt[]): SettleItem[] {
  const cards = invoices.filter(i => toReport(i.debt) > 0).map((i): SettleItem => ({
    kind: 'card', walletId: i.debt.walletId, invoiceRef: i.debt.invoiceRef,
    month: i.debt.dueDate.slice(0, 7), date: i.debt.dueDate, max: toReport(i.debt),
  }))
  const shared = pix.filter(d => toReport(d) > 0).map((d): SettleItem => ({
    kind: 'shared', sharedPaymentId: d.sharedPaymentId, month: d.date.slice(0, 7), date: d.date, max: toReport(d),
  }))
  return [...cards, ...shared].sort((a, b) => a.date.localeCompare(b.date))
}

// meses com algo em aberto (fatura pelo mês do vencimento, gasto dividido pelo mês da data), do mais antigo
export function settleMonths(items: SettleItem[]): { month: string; total: number }[] {
  const map = new Map<string, number>()
  for (const i of items) map.set(i.month, (map.get(i.month) ?? 0) + i.max)
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([month, total]) => ({ month, total }))
}

// reparte o valor pago do mais antigo para o mais novo; o último pode ficar parcial
export function allocate(items: SettleItem[], amount: number): { item: SettleItem; amount: number }[] {
  const out: { item: SettleItem; amount: number }[] = []
  let left = amount
  for (const item of items) {
    if (left <= 0) break
    const part = Math.min(item.max, left)
    out.push({ item, amount: part })
    left -= part
  }
  return out
}

// formato do p_items da RPC report_person_settlement
export const toRpcItems = (parts: { item: SettleItem; amount: number }[]) =>
  parts.map(({ item, amount }) => item.kind === 'card'
    ? { wallet: item.walletId, ref: item.invoiceRef, amount }
    : { shared: item.sharedPaymentId, amount })
