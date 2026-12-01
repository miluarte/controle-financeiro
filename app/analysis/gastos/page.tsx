'use client'

import { useState } from 'react'
import { CategoryDonut } from '@/components/analysis/category-donut'
import { CategoryGroupItem, CategoryItem } from '@/components/analysis/category-group-item'
import { PeriodPicker } from '@/components/analysis/period-sheet'
import { HideValuesButton } from '@/components/home/hide-values-button'
import { HideValuesScope } from '@/components/home/hide-values-scope'
import { LargeTitleHeader } from '@/components/ios/large-title-header'
import { ListGroup } from '@/components/ios/list-group'
import { Screen } from '@/components/ios/screen'
import { SegmentedControl } from '@/components/ios/segmented-control'
import { EmptyState } from '@/components/shared/empty-state'
import { LoadingBlock } from '@/components/shared/loading-dots'
import { useCategoryPeriod } from '@/hooks/use-category-period'
import { DEFAULT_PERIOD, type Period } from '@/lib/period'

// Análise > Por categoria: rosca do período escolhido e a lista. Grupos = as principais, que abrem com as
// subcategorias; Categorias = cada categoria usada, sem agrupar. Itens iguais aos das transações (ItemRow).
export default function CategorySpendingPage() {
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD)
  const [view, setView] = useState<'groups' | 'categories'>('groups')
  const [openId, setOpenId] = useState<string | null>(null)
  const { groups, flat, total, loading } = useCategoryPeriod(period)

  return (
    <Screen variant="grouped">
      {/* olho do topo fechado: oculta todos os valores da tela */}
      <HideValuesScope>
        <LargeTitleHeader title="Categorias"
          actions={<><PeriodPicker value={period} onChange={setPeriod} /><HideValuesButton tone="glass" /></>} />
        <div className="space-y-7 px-4 pt-2">
          <CategoryDonut size="lg" total={total}
            caption={period.kind === 'month' ? 'gastos no mês' : 'gastos no período'}
            slices={groups.map(g => ({ id: g.category.id, name: g.category.name, color: g.category.color, total: g.total }))} />
          <SegmentedControl aria-label="Visão" value={view} onChange={setView}
            options={[{ value: 'categories', label: 'Categorias' }, { value: 'groups', label: 'Grupos' }]} />
          {loading ? <LoadingBlock /> : groups.length === 0 ? (
            <EmptyState variant="block" title="Nenhum gasto">Nenhum gasto neste período</EmptyState>
          ) : (
            <ListGroup variant="plain">
              {view === 'groups'
                ? groups.map(g => (
                  <CategoryGroupItem key={g.category.id} group={g} total={total} open={openId === g.category.id}
                    onToggle={() => setOpenId(openId === g.category.id ? null : g.category.id)} />
                ))
                : flat.map(c => <CategoryItem key={c.category.id} item={c} total={total} />)}
            </ListGroup>
          )}
        </div>
      </HideValuesScope>
    </Screen>
  )
}
