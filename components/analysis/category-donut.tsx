'use client'

import { useState } from 'react'
import { cva } from 'class-variance-authority'
import { Money } from '@/components/shared/money'
import { cn } from '@/lib/utils'

// Rosca dos gastos por categoria: fatias com pontas arredondadas e espaço entre elas; categoria pequena vira
// um ponto (fatia mínima), para continuar visível. Cada fatia na cor da própria categoria (a cor segue a
// categoria, nunca a posição); até MAX fatias, o resto junta em "Outras" (cinza). O nome de cada fatia está na
// lista de categorias (e no centro, ao tocar), então a cor nunca é a única pista.
// Centro: o total e a legenda (ex.: "gastos no mês"); tocar numa fatia mostra nome, valor e % dela.
// Com onOpen (Análise), a rosca inteira é um botão que abre a tela de categorias.
const MAX = 8
const R = 40
const STROKE = 9
// em % da volta (pathLength = 100): meia ponta arredondada, espaço entre fatias e fatia mínima (ponto + espaço)
const CAP = (STROKE / 2 / (2 * Math.PI * R)) * 100
const GAP = 2.2
const MIN_SPAN = 2 * CAP + GAP + 0.4

const donutVariants = cva('relative mx-auto aspect-square', {
  variants: { size: { md: 'w-full max-w-64', lg: 'w-full max-w-80' } },
  defaultVariants: { size: 'md' },
})

export interface DonutSlice { id: string; name: string; color: string; total: number }

interface CategoryDonutProps {
  slices: DonutSlice[]
  total: number
  caption: string
  size?: 'md' | 'lg'
  onOpen?: () => void
}

export function CategoryDonut({ slices, total, caption, size, onOpen }: CategoryDonutProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const sorted = [...slices].filter(s => s.total > 0).sort((a, b) => b.total - a.total)
  const shown = sorted.length > MAX + 1
    ? [...sorted.slice(0, MAX), { id: 'other', name: 'Outras', color: 'gray', total: sorted.slice(MAX).reduce((s, x) => s + x.total, 0) }]
    : sorted
  const sum = shown.reduce((s, x) => s + x.total, 0)
  const active = onOpen ? undefined : shown.find(s => s.id === selected)

  // espaço de cada fatia na volta: as pequenas ganham o mínimo (ponto) e as outras dividem o resto
  const raw = shown.map(s => (sum ? (s.total / sum) * 100 : 0))
  const small = raw.map(v => v < MIN_SPAN)
  const reserved = small.filter(Boolean).length * MIN_SPAN
  const bigSum = raw.reduce((a, v, i) => a + (small[i] ? 0 : v), 0)
  const spans = raw.map((v, i) => (small[i] || !bigSum ? MIN_SPAN : (v / bigSum) * (100 - reserved)))
  const arcs = shown.map((s, i) => ({
    ...s,
    start: spans.slice(0, i).reduce((a, b) => a + b, 0) + CAP + GAP / 2,
    // traço sem as pontas (que somam 2 x CAP); fatia mínima = só as pontas (um ponto)
    length: shown.length === 1 ? 100 : Math.max(spans[i] - 2 * CAP - GAP, 0.001),
  }))

  const center = (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-[18%] text-center">
      {active && <span className="max-w-full truncate text-subheadline text-muted-foreground">{active.name}</span>}
      <Money as="span" size={size === 'lg' ? 'title' : 'headline'} className="max-w-full truncate font-bold" cents={active ? active.total : total} />
      <span className="max-w-full truncate text-subheadline text-muted-foreground">
        {active && sum ? `${Math.round((active.total / sum) * 100)}% dos gastos` : caption}
      </span>
    </div>
  )

  const ring = (
    <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img"
      aria-label={`Gastos por categoria: ${shown.map(s => `${s.name} ${sum ? Math.round((s.total / sum) * 100) : 0}%`).join(', ')}`}>
      {arcs.length === 0 && (
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth={STROKE} className="stroke-fill" />
      )}
      {arcs.map(a => (
        <circle key={a.id} cx="50" cy="50" r={R} pathLength={100} fill="none" strokeWidth={STROKE}
          strokeLinecap={shown.length === 1 ? 'butt' : 'round'}
          strokeDasharray={`${a.length} ${100 - a.length}`} strokeDashoffset={-a.start}
          // token semântico da categoria (sempre definido em semantic.css, claro e escuro)
          style={{ stroke: `var(--category-${a.color}-solid)` }}
          className={cn('transition-opacity', !onOpen && 'cursor-pointer', active && active.id !== a.id && 'opacity-(--alpha-medium)')}
          onClick={onOpen ? undefined : () => setSelected(selected === a.id ? null : a.id)}>
          <title>{a.name}</title>
        </circle>
      ))}
    </svg>
  )

  if (onOpen) {
    return (
      <button type="button" onClick={onOpen} aria-label="Ver gastos por categoria"
        className={cn(donutVariants({ size }), 'block rounded-full transition-transform outline-none active:scale-95 focus-visible:ring-3 focus-visible:ring-ring')}>
        {ring}{center}
      </button>
    )
  }
  return <div className={donutVariants({ size })}>{ring}{center}</div>
}
