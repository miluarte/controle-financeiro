'use client'

import { useEffect, useRef } from 'react'
import { AltArrowLeftLinearIcon, AltArrowRightLinearIcon } from '@solar-icons/react'
import { GlassButton } from '@/components/ios/glass-button'
import { cn } from '@/lib/utils'

// Carrossel de cartões: um por vez no centro, com os vizinhos aparecendo nas bordas. Deslizar (ou tocar
// num vizinho) escolhe o cartão; o que fica no centro é o escolhido e filtra o resto da tela.
// No desktop, setas de vidro nas laterais passam para o anterior e o próximo.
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
  // último cartão escolhido pelo próprio carrossel (deslizar ou tocar); escolha de fora (ex.: ao voltar para
  // a tela, com o cartão guardado no endereço) leva o cartão para o centro sem animar
  const shown = useRef(0)

  // o cartão mais perto do centro é o escolhido
  function onScroll() {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const el = ref.current
      if (!el) return
      // posição na tela, relativa ao próprio carrossel (offsetLeft mede a partir do ancestral posicionado, que no
      // desktop fica deslocado pela barra lateral e escolheria o cartão vizinho)
      const box = el.getBoundingClientRect()
      const center = box.left + box.width / 2
      let best = 0
      let dist = Infinity
      Array.from(el.children).forEach((child, i) => {
        const r = (child as HTMLElement).getBoundingClientRect()
        const d = Math.abs(r.left + r.width / 2 - center)
        if (d < dist) { dist = d; best = i }
      })
      shown.current = best
      if (best !== value) onChange(best)
    })
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  useEffect(() => {
    if (value === shown.current) return
    const child = ref.current?.children[value] as HTMLElement | undefined
    if (!child) return
    shown.current = value
    child.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' })
  }, [value, count])

  function select(i: number) {
    const child = ref.current?.children[i] as HTMLElement | undefined
    shown.current = i
    child?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    onChange(i)
  }

  return (
    <div className={cn('relative', className)}>
      <div ref={ref} onScroll={onScroll} role="radiogroup" aria-label="Cartões"
        className="scrollbar-none carousel-peek -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto py-2">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" role="radio" aria-checked={i === value} aria-label={label(i)}
            onClick={() => select(i)}
            className={cn('w-full shrink-0 snap-center rounded-2xl lg:w-96 text-left transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring',
              i === value ? 'scale-100' : 'scale-95')}>
            {renderItem(i)}
          </button>
        ))}
      </div>
      {count > 1 && (
        <>
          <GlassButton aria-label="Cartão anterior" disabled={value <= 0} onClick={() => select(value - 1)}
            className="absolute top-1/2 left-0 hidden -translate-y-1/2 lg:inline-flex">
            <AltArrowLeftLinearIcon />
          </GlassButton>
          <GlassButton aria-label="Próximo cartão" disabled={value >= count - 1} onClick={() => select(value + 1)}
            className="absolute top-1/2 right-0 hidden -translate-y-1/2 lg:inline-flex">
            <AltArrowRightLinearIcon />
          </GlassButton>
        </>
      )}
    </div>
  )
}
