'use client'

import { useMemo } from 'react'
import useSWR from 'swr'
import { useCategories } from '@/hooks/use-categories'
import { useSession } from '@/hooks/use-session'
import { transactionsApi } from '@/lib/api/transactions'
import type { Category } from '@/lib/types'
import type { Period } from '@/lib/period'

export interface CategoryTotal { category: Category; total: number }
export interface CategoryGroupTotal extends CategoryTotal { children: CategoryTotal[] }

// Gastos por categoria num período. groups: principais com as subcategorias que tiveram gasto (o gasto lançado
// direto na principal entra como a própria principal na lista dela). flat: cada categoria usada, sem agrupar.
// Gasto sem categoria fica em `uncategorized` (entra no total).
export function useCategoryPeriod(period: Period) {
  const { session } = useSession()
  const me = session?.user.id
  const { categories } = useCategories()
  const { data, isLoading } = useSWR(me ? ['category-period', me, period.from, period.to] : null,
    () => transactionsApi.expensesInRange(me!, period.from, period.to))

  return useMemo(() => {
    const byId = new Map(categories.map(c => [c.id, c]))
    const sums = new Map<string, number>()
    let uncategorized = 0
    for (const t of data ?? []) {
      if (t.categoryId && byId.has(t.categoryId)) sums.set(t.categoryId, (sums.get(t.categoryId) ?? 0) + t.amount)
      else uncategorized += t.amount
    }
    const flat: CategoryTotal[] = [...sums].map(([id, total]) => ({ category: byId.get(id)!, total }))
      .sort((a, b) => b.total - a.total)

    const groupMap = new Map<string, CategoryGroupTotal>()
    for (const item of flat) {
      const parent = (item.category.parentId && byId.get(item.category.parentId)) || item.category
      const g = groupMap.get(parent.id) ?? { category: parent, total: 0, children: [] }
      g.total += item.total
      g.children.push(item)
      groupMap.set(parent.id, g)
    }
    const groups = [...groupMap.values()].sort((a, b) => b.total - a.total)
    const total = flat.reduce((s, x) => s + x.total, 0) + uncategorized
    return { groups, flat, uncategorized, total, loading: isLoading || !me }
  }, [categories, data, isLoading, me])
}
