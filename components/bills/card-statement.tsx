'use client'

import { useState } from 'react'
import { SectionHeader } from '@/components/ios/section-header'
import { LoadingBlock } from '@/components/shared/loading-dots'
import { EmptyState } from '@/components/shared/empty-state'
import { MonthBarChart } from '@/components/shared/month-bar-chart'
import { MonthChartHeader } from '@/components/shared/month-chart-header'
import { TransactionDayList } from '@/components/transactions/transaction-day-list'
import { useShowTransaction } from '@/components/transactions/use-show-transaction'
import { useCardStatement } from '@/hooks/use-card-statement'
import { currentMonth } from '@/lib/utils'
import { FamilyBalances } from './family-balances'

// Todos os meus gastos por mês (cartões pela fatura que vence no mês; Pix, débito e dinheiro pela data):
// gráfico por mês, total do mês escolhido, o que repassar e receber da família, e os gastos do mês, por dia.
export function CardStatement() {
  const [month, setMonth] = useState(currentMonth())
  const { months, purchases, total, hasCards, loading } = useCardStatement(month)
  const showTransaction = useShowTransaction()

  // sem cartão próprio ainda pode haver o que repassar (cartão da família, Pix dividido)
  if (!loading && !hasCards) {
    return (
      <div className="space-y-7">
        <FamilyBalances month={month} />
        <EmptyState variant="block" title="Nenhum cartão de crédito">Cartões ficam em Ajustes &gt; Carteiras</EmptyState>
      </div>
    )
  }

  return (
    <div className="space-y-7">
      <div className="space-y-3">
        <MonthChartHeader month={month} total={total} onChange={setMonth} />
        <MonthBarChart months={months} value={month} onChange={setMonth} />
      </div>
      {/* logo abaixo do gráfico: o que repassar e o que receber da família, no mês escolhido */}
      <FamilyBalances month={month} />
      <section className="space-y-3">
        <SectionHeader title="Gastos" />
        {loading ? (
          <LoadingBlock />
        ) : (
          <TransactionDayList transactions={purchases} onSelect={showTransaction} fullPurchase={false}
            emptyText="Nenhum gasto neste mês" />
        )}
      </section>
    </div>
  )
}
