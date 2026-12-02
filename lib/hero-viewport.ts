import type { Viewport } from 'next'
import { SYSTEM_COLORS } from '@/lib/constants'

// Barra de status rosa no Início. O app instalado no iPhone (barra de status 'default', opaca) pinta a
// barra com o theme-color do HTML que abre e não acompanha a troca feita depois pelo ThemeColorSync.
// O app abre no Início (start_url /home; / redireciona no servidor, next.config.ts), então o HTML do Início
// já sai com o rosa do topo. Nas outras telas, o theme-color da raiz (app/layout.tsx).
export const HERO_VIEWPORT: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: SYSTEM_COLORS.heroLight },
    { media: '(prefers-color-scheme: dark)', color: SYSTEM_COLORS.heroDark },
  ],
}
