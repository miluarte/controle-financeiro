'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { BottomNav } from './bottom-nav'
import { SideNav } from './side-nav'
import { StatusBarStrip } from './status-bar-strip'
import { ThemeColorSync } from './theme-color-sync'

// A página em si não rola: o app ocupa a área visível (altura em --app-height, medida no <head>
// do app/layout.tsx) e só o <main> rola. A barra de abas fica presa ao fundo dessa área.
// Respeita as áreas seguras (notch em cima, indicador de início embaixo).
// Desktop (lg): menu lateral no lugar da barra de abas e conteúdo centralizado com largura máxima.
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const scroller = useRef<HTMLElement>(null)

  // como a janela não rola mais, volta ao topo ao trocar de tela
  useEffect(() => { scroller.current?.scrollTo(0, 0) }, [pathname])

  return (
    <div data-app-shell className="fixed inset-x-0 top-app-top flex h-app flex-col overflow-hidden lg:flex-row">
      <ThemeColorSync />
      <StatusBarStrip />
      <SideNav />
      <main
        ref={scroller}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-safe-top pb-shell-bottom lg:pt-6 lg:pb-12"
      >
        <div className="lg:mx-auto lg:max-w-3xl">{children}</div>
      </main>
      <BottomNav />
    </div>
  )
}
