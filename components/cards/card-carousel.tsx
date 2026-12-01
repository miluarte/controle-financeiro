'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

// Carrossel de cartões: um por vez no centro, com os vizinhos aparecendo nas bordas. Deslizar (ou tocar
// num vizinho) escolhe o cartão; o que fica no centro é o escolhido e filtra o resto da tela.
interface CardCarouselProps {
  count: number
  value: number
  onChange: (index: number) => void
  renderItem: (index: number) => React.ReactNode
  label: (index: number) => string
  className?: string
}

export function CardCarousel({ count, value, onChange, renderItem, label, className }: CardCarouselProps) {
  const ref = useRef<HTMLDivElement>(null)
  const frame = useRef(0)

  // o cartão mais perto do centro é o escolhido
  function onScroll() {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const el = ref.current
      if (!el) return
      const center = el.scrollLeft + el.clientWidth / 2
      let best = 0
      let dist = Infinity
      Array.from(el.children).forEach((child, i) => {
        const c = child as HTMLElement
        const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - center)
        if (d < dist) { dist = d; best = i }
      })
      if (best !== value) onChange(best)
    })
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function select(i: number) {
    const child = ref.current?.children[i] as HTMLElement | undefined
    child?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    onChange(i)
  }

  return (
    <div ref={ref} onScroll={onScroll} role="radiogroup" aria-label="Cartões"
      className={cn('scrollbar-none carousel-peek -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto py-2', className)}>
      {Array.from({ length: count }, (_, i) => (
        <button key={i} type="button" role="radio" aria-checked={i === value} aria-label={label(i)}
          onClick={() => select(i)}
          className={cn('w-full shrink-0 snap-center rounded-2xl text-left transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring',
            i === value ? 'scale-100' : 'scale-95')}>
          {renderItem(i)}
        </button>
      ))}
    </div>
  )
}
