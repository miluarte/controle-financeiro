'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { MagnifierLinearIcon } from '@solar-icons/react'
import { heroButtonVariants } from './hero-button'
import { HideValuesButton } from './hide-values-button'
import { MemberAvatar } from '@/components/family/member-avatar'
import { NotificationsButton } from '@/components/layout/notifications-button'
import { useProfile } from '@/hooks/use-profile'
import { greeting } from '@/lib/utils'

// Topo do Início: faixa colorida (a barra de status do iPhone fica rosa junto: data-top pinta o fundo e o ThemeColorSync leva a cor ao theme-color) com avatar (abre os Ajustes),
// saudação e nome, busca, notificações e o olho de ocultar valores (no canto direito). O conteúdo (card de saldo) sobe por cima do fim da faixa.
export function HomeHero({ children }: { children: React.ReactNode }) {
  const { profile } = useProfile()
  useEffect(() => {
    document.documentElement.dataset.top = 'hero'
    return () => { delete document.documentElement.dataset.top }
  }, [])
  const name = profile?.name || ' '
  return (
    <div className="relative">
      <div className="absolute inset-x-0 -top-safe-top bottom-28 bg-hero lg:top-0 lg:rounded-3xl" aria-hidden />
      <div className="relative space-y-6 px-4 pt-4">
        <header className="flex items-center gap-3">
          <Link href="/config" aria-label="Ajustes" className="shrink-0 rounded-full active:scale-95">
            <MemberAvatar name={name.trim() || '?'} color="gray" src={profile?.avatarUrl} size="lg" tone="hero" />
          </Link>
          <div className="min-w-0 flex-1 text-on-hero">
            <p className="truncate text-subheadline">{greeting()},</p>
            <h1 className="truncate text-title2 font-bold">{name}</h1>
          </div>
          <Link href="/transactions?busca=1" aria-label="Buscar" className={heroButtonVariants()}>
            <MagnifierLinearIcon />
          </Link>
          <NotificationsButton tone="hero" />
          <HideValuesButton />
        </header>
        {children}
      </div>
    </div>
  )
}
