'use client'

import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ProgressBar, toneFor } from '@/components/shared/progress-bar'
import { averagePerDay, freePerDay, paceStatus, type Pace } from '@/lib/analysis'
import { BudgetSheet } from './budget-sheet'
import { PaceSparkline } from './pace-sparkline'
import { Money } from '@/components/shared/money'
import { SectionHeader } from '@/components/ios/section-header'
import { Stat } from '@/components/ios/stat'

const PACE_LABEL: Record<Pace, { text: string; variant: 'success' | 'secondary' | 'destructive' }> = {
  below: { text: 'Abaixo do ritmo', variant: 'success' },
  on: { text: 'No ritmo', variant: 'secondary' },
  above: { text: 'Acima do ritmo', variant: 'destructive' },
}

// ANA-1, ANA-2 e ANA-3, direto no fundo da tela (o gasto do mês fica no cabeçalho do mês, MonthChartHeader):
// gasto contra o orçamento, ritmo do mês, quanto resta, livre por dia e média por dia.
export function BudgetCard({ month, spent, budget, cumulative, day }: {
  month: string; spent: number; budget: number | null; cumulative: number[]; day: number
}) {
  const [editing, setEditing] = useState(false)
  const ratio = budget ? spent / budget : 0
  const remaining = (budget ?? 0) - spent
  const days = cumulative.length
  const realToday = day > 0 ? cumulative[day - 1] : 0
  const pace = budget ? PACE_LABEL[paceStatus(realToday, budget, day, days)] : null

  const stats = [
    ...(budget ? [
      { label: 'Resta', value: remaining, danger: remaining < 0 },
      { label: 'Livre por dia', value: freePerDay(remaining, month), danger: false },
    ] : []),
    ...(day > 0 ? [{ label: 'Média por dia', value: averagePerDay(cumulative, day), danger: false }] : []),
  ]

  return (
    <section className="space-y-3">
      <SectionHeader title="Orçamento" />
      {budget ? (
        <>
          <ProgressBar value={ratio} tone={toneFor(ratio)} />
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-footnote text-muted-foreground">
              {Math.round(ratio * 100)}% do orçamento de <Money size="inherit" tone="inherit" cents={budget} />
            </p>
            {pace && day > 0 && <Badge variant={pace.variant}>{pace.text}</Badge>}
          </div>
          {day > 0 && (
            <div className="space-y-1">
              <PaceSparkline cumulative={cumulative} budget={budget} day={day} />
              <p className="text-footnote text-muted-foreground">
                Até hoje <Money size="inherit" tone="inherit" cents={realToday} /> · ideal <Money size="inherit" tone="inherit" cents={Math.round((budget * day) / days)} />
              </p>
            </div>
          )}
        </>
      ) : null}

      {stats.length > 0 && (
        <dl className="grid grid-cols-3 gap-2 border-t border-separator pt-3">
          {stats.map(s => (
            <Stat key={s.label} label={s.label}>
              <Money as="dd" size="headline" tone={s.danger ? 'danger' : 'default'} cents={s.value} />
            </Stat>
          ))}
        </dl>
      )}
      <Button variant="plain" size="nav" className="-ml-2" onClick={() => setEditing(true)}>
        {budget ? 'Editar orçamento' : 'Definir orçamento'}
      </Button>
      <BudgetSheet open={editing} onOpenChange={setEditing} month={month} current={budget} />
    </section>
  )
}
