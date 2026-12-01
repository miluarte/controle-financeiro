'use client'

import { EyeClosedLinearIcon, EyeLinearIcon } from '@solar-icons/react'
import { heroButtonVariants } from './hero-button'
import { GlassButton } from '@/components/ios/glass-button'
import { useHideValues } from '@/hooks/use-hide-values'

// Olho no topo do Início, de Contas e de Cartões: mostra ou oculta os valores (sempre ocultos ao abrir o app,
// ver useHideValues). hero: sobre a faixa colorida do Início; glass: no título das outras abas.
export function HideValuesButton({ tone = 'hero' }: { tone?: 'hero' | 'glass' }) {
  const { hidden, toggle } = useHideValues()
  const label = hidden ? 'Mostrar valores' : 'Ocultar valores'
  const icon = hidden ? <EyeClosedLinearIcon /> : <EyeLinearIcon />
  if (tone === 'glass') {
    return <GlassButton onClick={toggle} aria-label={label} aria-pressed={!hidden}>{icon}</GlassButton>
  }
  return (
    <button type="button" onClick={toggle} className={heroButtonVariants()} aria-label={label} aria-pressed={!hidden}>
      {icon}
    </button>
  )
}
