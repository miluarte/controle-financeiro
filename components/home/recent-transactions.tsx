'use client'

import { SectionHeader } from '@/components/ios/section-header'
import { TransactionDayList } from '@/components/transactions/transaction-day-list'
import { useShowTransaction } from '@/components/transactions/use-show-transaction'
import { useRecentTransactions } from '@/hooks/use-recent-transactions'
import { LoadingBlock } from '@/components/shared/loading-dots'

// HOM-4: últimas transações, com atalho "Ver todas". "Últimas" = as registradas por último, de qualquer mês,
// sem parcelas com data futura (só o que já aconteceu); na lista, agrupadas por dia.
export function RecentTransactions({ month, limit = 5 }: { month: string; limit?: number }) {
  const { transactions, loading } = useRecentTransactions(limit)
  const showTransaction = useShowTransaction()

  return (
    <section className="space-y-3">
      <SectionHeader title="Transações recentes" action={{ label: 'Ver todas', href: `/transactions?mes=${month}` }} />
      {loading ? (
        <LoadingBlock />
      ) : (
        <TransactionDayList transactions={transactions} onSelect={showTransaction} />
      )}
    </section>
  )
}
