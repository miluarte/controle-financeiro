'use client'

import useSWR from 'swr'
import { SectionHeader } from '@/components/ios/section-header'
import { LoadingBlock } from '@/components/shared/loading-dots'
import { TransactionDayList } from '@/components/transactions/transaction-day-list'
import { useShowTransaction } from '@/components/transactions/use-show-transaction'
import { useCardStatement } from '@/hooks/use-card-statement'
import { transactionsApi } from '@/lib/api/transactions'

// Compras do cartão escolhido no carrossel da aba Cartões, por dia, da mesma fatura impressa no cartão.
// Meu cartão: todas as compras da fatura (de todas as pessoas). Cartão de outra pessoa: só as minhas (o banco
// só devolve as minhas); sem fatura em aberto, as da fatura que vence no mês.
export function CardPurchases({ walletId, invoiceRef, month }: { walletId: string; invoiceRef: string | null; month: string }) {
  const showTransaction = useShowTransaction()
  // mesma chave do detalhe do cartão (OwnerCardView), para abrir já com as compras
  const { data: own, isLoading } = useSWR(invoiceRef ? ['invoice-tx', walletId, invoiceRef] : null,
    () => transactionsApi.getByInvoice(walletId, `${invoiceRef}-01`))
  const statement = useCardStatement(month)
  const purchases = invoiceRef ? own ?? [] : statement.purchases.filter(t => t.walletId === walletId)
  const loading = invoiceRef ? isLoading : statement.loading

  return (
    <section className="space-y-3">
      <SectionHeader title="Compras" />
      {loading ? <LoadingBlock /> : (
        <TransactionDayList transactions={purchases} onSelect={showTransaction} fullPurchase={false}
          emptyText="Nenhuma compra nesta fatura" />
      )}
    </section>
  )
}
