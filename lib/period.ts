import { addMonths, currentMonth, monthRange, todayIso } from './utils'

// Período da tela de categorias (Análise > Por categoria). Datas em AAAA-MM-DD; `to` inclusive.
export type PeriodKind = 'month' | '30d' | '3m' | '6m' | '1y' | 'custom'

export interface Period { kind: PeriodKind; from: string; to: string }

export const PERIOD_OPTIONS: { kind: PeriodKind; label: string }[] = [
  { kind: 'month', label: 'Este mês' },
  { kind: '30d', label: 'Últimos 30 dias' },
  { kind: '3m', label: '3 meses' },
  { kind: '6m', label: '6 meses' },
  { kind: '1y', label: '1 ano' },
  { kind: 'custom', label: 'Personalizado' },
]

function addDays(date: string, delta: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const x = new Date(y, m - 1, d + delta)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

// Meses contam o mês atual inteiro (como o resto da Análise, que inclui as parcelas com data mais à frente no
// mês): "3 meses" = do dia 1 de dois meses atrás até o último dia do mês atual. "Últimos 30 dias" termina hoje.
export function periodOf(kind: Exclude<PeriodKind, 'custom'>): Period {
  const today = todayIso()
  const monthsBack = { month: 0, '3m': 2, '6m': 5, '1y': 11 } as const
  if (kind === '30d') return { kind, from: addDays(today, -29), to: today }
  const monthEnd = addDays(monthRange(currentMonth()).endExclusive, -1)
  return { kind, from: monthRange(addMonths(currentMonth(), -monthsBack[kind])).start, to: monthEnd }
}

export const DEFAULT_PERIOD: Period = periodOf('month')

// Rótulo do botão do período e do centro da rosca.
export function periodLabel(p: Period): string {
  if (p.kind !== 'custom') return PERIOD_OPTIONS.find(o => o.kind === p.kind)!.label
  const short = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
  return `${short(p.from)} a ${short(p.to)}`
}
