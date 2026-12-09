'use client'

import Link from 'next/link'
import { PieChart2LinearIcon } from '@solar-icons/react'
import { ListGroup } from '@/components/ios/list-group'
import { ListRow } from '@/components/ios/list-row'
import { Money } from '@/components/shared/money'
import { HIDDEN_MONEY, useHideValues } from '@/hooks/use-hide-values'
import { useMonthSummary } from '@/hooks/use-month-summary'
import { monthName } from '@/lib/utils'
import { RowIcon } from '@/components/ios/row-icon'

// Atalho do Início para a Análise: "Análise de novembro" e quanto já foi gasto no mês.
// Respeita o olho do card de saldo (valor oculto enquanto os valores estiverem ocultos).
export function MonthAnalysisLink({ month }: { month: string }) {
  const { summary } = useMonthSummary(month)
  const { hidden } = useHideValues()

  return (
    <ListGroup variant="filled">
      {/* group/row: a linha é a última do card, sem borda embaixo */}
      <li className="group/row">
        <Link href="/analysis" className="block active:bg-fill">
          <ListRow
            bare
            leading={<RowIcon icon={PieChart2LinearIcon} />}
            title={<span className="text-subheadline font-semibold">Análise de {monthName(month)}</span>}
            subtitle={summary
              ? <><Money size="inherit" tone="inherit" cents={summary.spending} mask={hidden ? HIDDEN_MONEY : undefined} /> gastos até agora</>
              : ' '}
            chevron
          />
        </Link>
      </li>
    </ListGroup>
  )
}
