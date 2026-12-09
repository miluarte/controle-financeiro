'use client'

import { useState } from 'react'
import { AltArrowDownLinearIcon, CheckCircleBoldIcon } from '@solar-icons/react'
import { Collapse } from '@/components/ios/collapse'
import { ListGroup } from '@/components/ios/list-group'
import { ListRow } from '@/components/ios/list-row'
import { CategoryIcon } from '@/components/shared/category-icon'
import { EmptyState } from '@/components/shared/empty-state'
import { categoryTree, spendCapText } from '@/lib/categories'
import { normalizeSearch } from '@/lib/search'
import type { Category, CategoryType } from '@/lib/types'
import { cn } from '@/lib/utils'

// Categorias em acordeão: cada principal abre as subcategorias embaixo. Principais e subcategorias
// em ordem alfabética; a própria principal vem primeiro no grupo (escolher ela grava só a principal).
// Com onSelect, a escolhida mostra o ícone preenchido e a marca; o grupo dela já abre aberto.
// Com busca, mostra só o que combina, com os grupos abertos.
// Ícones na cor da principal (as subcategorias herdam); fora do acordeão e da análise ficam cinza.
export function CategoryAccordion({ categories, type, value, onSelect, query = '' }: {
  categories: Category[]
  type: CategoryType
  value?: string | null
  onSelect?: (id: string) => void
  query?: string
}) {
  const tree = categoryTree(categories, type)
  const chosenRoot = tree.find(g => g.parent.id === value || g.children.some(c => c.id === value))?.parent.id
  const [open, setOpen] = useState<Set<string>>(() => new Set(chosenRoot ? [chosenRoot] : []))
  const toggle = (id: string) => setOpen(s => {
    const next = new Set(s)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  })

  const q = normalizeSearch(query)
  const hit = (c: Category) => normalizeSearch(c.name).includes(q)
  const groups = q
    ? tree.map(g => ({ ...g, children: hit(g.parent) ? g.children : g.children.filter(hit) }))
      .filter(g => hit(g.parent) || g.children.length)
    : tree

  if (!groups.length) return <ListGroup><EmptyState>Nenhuma categoria encontrada.</EmptyState></ListGroup>

  const option = (c: Category, sub: boolean, color: string) => {
    const selected = c.id === value
    return (
      <ListRow key={`${sub ? 'sub' : 'all'}-${c.id}`} onClick={onSelect ? () => onSelect(c.id) : undefined}
        className={sub ? 'pl-4' : undefined}
        leading={<CategoryIcon icon={c.icon} size="sm" active={selected} tone="own" color={color} />}
        title={c.name}
        subtitle={c.spendCaps.map(spendCapText).join(' · ') || undefined}
        trailing={selected ? <CheckCircleBoldIcon className="size-5 text-tint" /> : undefined} />
    )
  }

  return (
    <ListGroup>
      {groups.map(({ parent, children }) => {
        const expanded = !!q || open.has(parent.id)
        // um <li> por grupo: a principal e, embaixo, as subcategorias abrindo com animação.
        // Separadores: a linha da principal some só no último grupo fechado; a lista das
        // subcategorias fecha com uma linha, menos no último grupo.
        return (
          <li key={parent.id} className={cn('group/acc', !expanded && 'group/row')}>
            <ListRow bare onClick={() => toggle(parent.id)}
              leading={<CategoryIcon icon={parent.icon} active={expanded} tone="own" color={parent.color} />}
              title={parent.name}
              subtitle={parent.spendCaps.map(spendCapText).join(' · ') || undefined}
              trailing={<AltArrowDownLinearIcon className={cn('size-4 stroke-(length:--icon-stroke-chevron) transition-transform duration-300 ease-out', expanded && 'rotate-180')} />} />
            <Collapse open={expanded}>
              <ul className="ml-4 border-b border-separator group-last/acc:border-b-0">
                {onSelect && (!q || hit(parent)) && option(parent, true, parent.color)}
                {children.map(c => option(c, true, parent.color))}
              </ul>
            </Collapse>
          </li>
        )
      })}
    </ListGroup>
  )
}
