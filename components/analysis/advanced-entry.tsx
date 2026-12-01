'use client'

import { useRouter } from 'next/navigation'
import { LinkRow } from '@/components/ios/link-row'
import { ListGroup } from '@/components/ios/list-group'
import { SectionHeader } from '@/components/ios/section-header'

// Planejamento oculto por enquanto (2026-11-23). As telas e rotas continuam; trocar para true para mostrar de novo.
export const SHOW_PLANNING = false

// Atalhos da camada analítica no fim da Análise.
export function AdvancedEntry() {
  const router = useRouter()
  if (!SHOW_PLANNING) return null
  return (
    <section className="space-y-3">
      <SectionHeader title="Planejamento" />
      <ListGroup variant="plain">
        <LinkRow title="Objetivos" subtitle="Quando cada um fica pronto" onClick={() => router.push('/analysis/goals')} />
        <LinkRow title="Assinaturas" subtitle="Custo por uso" onClick={() => router.push('/analysis/subscriptions')} />
        <LinkRow title="Veículos" subtitle="Custo de deslocamento" onClick={() => router.push('/analysis/vehicles')} />
        <LinkRow title="Simular crédito" subtitle="Empréstimo, cheque especial, cartão" onClick={() => router.push('/analysis/credit')} />
      </ListGroup>
    </section>
  )
}
