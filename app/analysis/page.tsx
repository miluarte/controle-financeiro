'use client'

import { BudgetCard } from '@/components/analysis/budget-card'
import { CategoryBreakdown } from '@/components/analysis/category-breakdown'
import { HistoryList } from '@/components/analysis/history-list'
import { AdvancedEntry } from '@/components/analysis/advanced-entry'
import { ReplanEntry } from '@/components/analysis/replan-entry'
import { HideValuesButton } from '@/components/home/hide-values-button'
import { HideValuesScope } from '@/components/home/hide-values-scope'
import { LargeTitleHeader } from '@/components/ios/large-title-header'
import { Screen } from '@/components/ios/screen'
import { useMonthSummary } from '@/hooks/use-month-summary'
import { useMonthTransactions } from '@/hooks/use-month-transactions'
import { cumulativeSpending, elapsedDays } from '@/lib/analysis'
import { currentMonth } from '@/lib/utils'

// Análise: visão geral do mês atual (sem escolher mês). Cada bloco resume e, ao tocar, abre a tela detalhada
// (ex.: a rosca abre Análise > Por categoria, com período). Mesmo padrão de Contas e Cartões: fundo dos cards,
// olho no topo, listas sem card.
export default function AnalysisPage() {
  const month = currentMonth()
  const { summary } = useMonthSummary(month)
  const { transactions } = useMonthTransactions(month)

  const day = elapsedDays(month)
  const cumulative = cumulativeSpending(transactions, month)
  const spent = summary?.spending ?? 0
  const budget = summary?.budget ?? null

  return (
    <Screen variant="grouped">
      {/* olho do topo fechado: oculta todos os valores da aba */}
      <HideValuesScope>
        <LargeTitleHeader title="Análise" actions={<HideValuesButton tone="glass" />} />
        <div className="space-y-7 px-4 pt-2">
          <CategoryBreakdown />
          <BudgetCard month={month} spent={spent} budget={budget} cumulative={cumulative} day={day} />
          <ReplanEntry />
          <AdvancedEntry />
          <HistoryList />
        </div>
      </HideValuesScope>
    </Screen>
  )
}
