'use client'

import { AltArrowLeftLinearIcon, AltArrowRightLinearIcon } from '@solar-icons/react'
import { GlassButton } from '@/components/ios/glass-button'
import { Badge } from '@/components/ui/badge'
import { Money } from '@/components/shared/money'
import { addMonths, capitalize, currentMonth, monthName } from '@/lib/utils'

// Cabeçalho do gráfico por mês: mês escolhido e o total dele à esquerda, setas para o mês anterior e o
// seguinte à direita. Ano só quando não é o atual. Selo "Mês atual" ao lado do nome do mês de hoje.
interface MonthChartHeaderProps {
  month: string
  total: number
  onChange: (month: string) => void
}

export function MonthChartHeader({ month, total, onChange }: MonthChartHeaderProps) {
  const sameYear = month.slice(0, 4) === currentMonth().slice(0, 4)
  const label = capitalize(monthName(month)) + (sameYear ? '' : ` ${month.slice(0, 4)}`)
  return (
    <div className="flex items-start justify-between gap-3">
      <dl className="min-w-0">
        <dt className="flex min-w-0 items-center gap-2 text-subheadline text-muted-foreground">
          <span className="truncate">{label}</span>
          {month === currentMonth() && <Badge variant="secondary">Mês atual</Badge>}
        </dt>
        <Money as="dd" size="display" className="truncate" cents={total} />
      </dl>
      <div className="flex shrink-0 items-center gap-2">
        <GlassButton size="icon-sm" aria-label="Mês anterior" onClick={() => onChange(addMonths(month, -1))}>
          <AltArrowLeftLinearIcon />
        </GlassButton>
        <GlassButton size="icon-sm" aria-label="Próximo mês" onClick={() => onChange(addMonths(month, 1))}>
          <AltArrowRightLinearIcon />
        </GlassButton>
      </div>
    </div>
  )
}
