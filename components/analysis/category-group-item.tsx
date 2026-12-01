'use client'

import Link from 'next/link'
import { ItemRow } from '@/components/ios/item-row'
import type { CategoryGroupTotal, CategoryTotal } from '@/hooks/use-category-period'

// Porcentagem do total: inteira a partir de 1% ("16%"), com duas casas abaixo disso ("0,93%").
export function sharePct(value: number, total: number): string {
  if (!total) return '0%'
  const p = (value / total) * 100
  return `${p >= 1 ? Math.round(p) : p.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
}

// Categoria na tela Categorias da Análise (mesmo item das transações, ItemRow), com a porcentagem no subtítulo.
// É a única tela em que a categoria mostra a cor dela: ícone preenchido na cor (a mesma da fatia da rosca).
export function CategoryItem({ item, total }: { item: CategoryTotal; total: number }) {
  return (
    <ItemRow icon={item.category.icon} iconColor={item.category.color}
      title={<span className="truncate">{item.category.name}</span>}
      subtitle={sharePct(item.total, total)} cents={item.total} />
  )
}

// Grupo (categoria principal, ícone preenchido na cor dela) que abre no lugar: as subcategorias com gasto,
// na versão clara da mesma cor, e "Ver detalhes" (os lançamentos da categoria em Transações).
export function CategoryGroupItem({ group, total, open, onToggle }: {
  group: CategoryGroupTotal; total: number; open: boolean; onToggle: () => void
}) {
  return (
    <>
      <ItemRow icon={group.category.icon} iconColor={group.category.color}
        title={<span className="truncate">{group.category.name}</span>}
        subtitle={sharePct(group.total, total)} cents={group.total} expanded={open} onClick={onToggle} />
      {open && (
        <li className="border-b border-separator pb-4 pl-6 last:border-b-0">
          <ul>
            {group.children.map(c => (
              <ItemRow key={c.category.id} icon={c.category.icon} iconColor={group.category.color} iconFill="soft"
                title={<span className="truncate">{c.category.id === group.category.id ? `${c.category.name} (geral)` : c.category.name}</span>}
                subtitle={sharePct(c.total, group.total)} cents={c.total} />
            ))}
          </ul>
          <Link href={`/transactions?categoria=${group.category.id}`}
            className="block pt-2 text-center text-subheadline font-semibold text-tint active:opacity-(--alpha-half)">
            Ver detalhes
          </Link>
        </li>
      )}
    </>
  )
}
