'use client'

import { useRouter } from 'next/navigation'
import { SectionHeader } from '@/components/ios/section-header'
import { useCategoryPeriod } from '@/hooks/use-category-period'
import { DEFAULT_PERIOD } from '@/lib/period'
import { CategoryDonut } from './category-donut'

// Análise (visão geral, mês atual): só a rosca dos gastos por categoria. Tocar abre a tela detalhada
// (Análise > Por categoria), com período, grupos e subcategorias. Mesmos dados da tela detalhada.
export function CategoryBreakdown() {
  const router = useRouter()
  const { groups, total } = useCategoryPeriod(DEFAULT_PERIOD)
  return (
    <section className="space-y-3">
      <SectionHeader title="Por categoria" action={{ label: 'Ver todas', href: '/analysis/gastos' }} />
      <CategoryDonut total={total} caption="gastos no mês" onOpen={() => router.push('/analysis/gastos')}
        slices={groups.map(g => ({ id: g.category.id, name: g.category.name, color: g.category.color, total: g.total }))} />
    </section>
  )
}
