'use client'

import { useMemo } from 'react'
import useSWR from 'swr'
import { useSession } from '@/hooks/use-session'
import { useWallets } from '@/hooks/use-wallets'
import { transactionsApi } from '@/lib/api/transactions'
import { invoiceDueMonth } from '@/lib/invoice'
import { addMonths, monthRange } from '@/lib/utils'

// Meses mostrados no gráfico: 3 antes e 3 depois do mês escolhido.
const SPAN = 3

// Contas > Todas. months e total: o que tenho a pagar nos cartões de crédito (os meus e os da família), pela fatura
// que vence em cada mês. purchases: toda a movimentação do mês escolhido (2026-12-10, pedido da Milena): as compras
// dessas faturas e os gastos e receitas fora do crédito (Pix, débito, dinheiro, outro) pela data, do mais recente
// para o mais antigo. Só o que está no meu nome: no cartão de outra pessoa, só a minha parte.
export function useCardStatement(month: string) {
  const { session } = useSession()
  const me = session?.user.id
  const { wallets, loading: loadingWallets } = useWallets()
  const range = useMemo(() => Array.from({ length: SPAN * 2 + 1 }, (_, i) => addMonths(month, i - SPAN)), [month])

  // a fatura que vence num mês é a do próprio mês ou a do anterior, conforme o fechamento do cartão
  const from = `${addMonths(range[0], -1)}-01`
  const to = `${range[range.length - 1]}-01`
  const { data: list, isLoading } = useSWR(me ? ['card-statement', me, from, to] : null,
    () => transactionsApi.getMyCardPurchases(me!, from, to))
  const { start, endExclusive } = monthRange(month)
  const { data: other, isLoading: loadingOther } = useSWR(me ? ['other-moves', me, month] : null,
    () => transactionsApi.getMyOtherMoves(me!, start, endExclusive))

  return useMemo(() => {
    const walletById = new Map(wallets.map(w => [w.id, w]))
    // mês em que vence a fatura de cada compra (cartão fora da lista: vence no mês seguinte ao da fatura)
    const dueOf = (walletId: string | null, ref: string) => {
      const w = walletId ? walletById.get(walletId) : undefined
      return w ? invoiceDueMonth(w, ref) : addMonths(ref, 1)
    }
    const withDue = (list ?? []).map(t => ({ t, due: dueOf(t.walletId, (t.invoiceRef ?? '').slice(0, 7)) }))

    const months = range.map(m => ({
      month: m,
      total: withDue.filter(x => x.due === m).reduce((s, x) => s + x.t.amount, 0),
    }))
    const onCards = withDue.filter(x => x.due === month).map(x => x.t)
    const total = onCards.reduce((s, t) => s + t.amount, 0)
    const purchases = [...onCards, ...(other ?? [])]
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    // sem cartão e sem movimentação no mês, a tela mostra o convite para cadastrar um cartão
    const hasCards = wallets.some(w => w.type === 'credit') || purchases.length > 0
    return { months, purchases, total, hasCards, loading: loadingWallets || isLoading || loadingOther }
  }, [range, month, wallets, list, other, loadingWallets, isLoading, loadingOther])
}
