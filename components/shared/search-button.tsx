'use client'

import Link from 'next/link'
import { MagnifierLinearIcon } from '@solar-icons/react'
import { heroButtonVariants } from '@/components/home/hero-button'
import { glassButtonVariants } from '@/components/ios/glass-button'

// Lupa do topo (Início e Contas): abre Transações com o campo de busca em foco, procurando em todos os meses.
// hero: sobre a faixa colorida do Início; glass: no título das outras abas.
export function SearchButton({ tone = 'hero' }: { tone?: 'hero' | 'glass' }) {
  return (
    <Link href="/transactions?busca=1" aria-label="Buscar"
      className={tone === 'glass' ? glassButtonVariants() : heroButtonVariants()}>
      <MagnifierLinearIcon />
    </Link>
  )
}
