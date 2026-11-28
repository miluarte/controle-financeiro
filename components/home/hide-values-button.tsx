'use client'

import { EyeClosedLinearIcon, EyeLinearIcon } from '@solar-icons/react'
import { heroButtonVariants } from './hero-button'
import { useHideValues } from '@/hooks/use-hide-values'

// Olho no topo do Início: mostra ou oculta os valores (sempre ocultos ao abrir o app, ver useHideValues).
export function HideValuesButton() {
  const { hidden, toggle } = useHideValues()
  return (
    <button type="button" onClick={toggle} className={heroButtonVariants()}
      aria-label={hidden ? 'Mostrar valores' : 'Ocultar valores'} aria-pressed={!hidden}>
      {hidden ? <EyeClosedLinearIcon /> : <EyeLinearIcon />}
    </button>
  )
}
