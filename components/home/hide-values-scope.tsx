'use client'

import type { ReactNode } from 'react'
import { MoneyMaskProvider } from '@/components/shared/money'
import { HIDDEN_MONEY, useHideValues } from '@/hooks/use-hide-values'

// Com o olho do topo fechado, oculta todos os valores (Money, também no meio de texto) do trecho: Início, Contas, Cartões.
export function HideValuesScope({ children }: { children: ReactNode }) {
  const { hidden } = useHideValues()
  return <MoneyMaskProvider value={hidden ? HIDDEN_MONEY : undefined}>{children}</MoneyMaskProvider>
}
