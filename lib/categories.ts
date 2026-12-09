import type { Category, CategoryType, SpendCap } from './types'
import { formatCurrency } from './utils'

// Categorias universais em dois níveis: principal (parentId nulo) e subcategorias.
// O gasto pode guardar a subcategoria, mas a tela mostra sempre a principal; a subcategoria
// só aparece na escolha e no detalhamento da análise.

// "Outros" fica sempre por último; o resto em ordem alfabética (português, sem diferenciar
// acento nem maiúscula).
const LAST = 'outros'
const isLast = (c: Pick<Category, 'name'>) => c.name.trim().toLocaleLowerCase('pt-BR') === LAST
export const byName = (a: Pick<Category, 'name'>, b: Pick<Category, 'name'>) =>
  Number(isLast(a)) - Number(isLast(b)) || a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })

export interface CategoryGroup { parent: Category; children: Category[] }

// Principais em ordem alfabética e, dentro de cada uma, as subcategorias em ordem alfabética,
// com "Outros" sempre por último.
export function categoryTree(categories: Category[], type?: CategoryType): CategoryGroup[] {
  const list = type ? categories.filter(c => c.type === type) : categories
  const children = new Map<string, Category[]>()
  for (const c of list) if (c.parentId) children.set(c.parentId, [...(children.get(c.parentId) ?? []), c])
  return list.filter(c => !c.parentId).sort(byName)
    .map(parent => ({ parent, children: (children.get(parent.id) ?? []).sort(byName) }))
}

// Só as principais (filtros, metas, análise).
export const rootCategories = (categories: Category[]) => categories.filter(c => !c.parentId)

// id de qualquer categoria -> a principal dela (a própria, quando já é principal)
export function displayCategoryMap(categories: Category[]): Map<string, Category> {
  const byId = new Map(categories.map(c => [c.id, c]))
  return new Map(categories.map(c => [c.id, (c.parentId && byId.get(c.parentId)) || c]))
}

// id da principal de uma categoria
export function rootId(categories: Category[], id: string | null): string | null {
  if (!id) return null
  const c = categories.find(x => x.id === id)
  return c?.parentId ?? id
}

// Teto em texto: "Até R$ 160,00 por dia por pessoa", "Casa e aeroporto: até R$ 30,00 por trecho".
export function spendCapText(cap: SpendCap): string {
  const value = cap.amount != null ? `até ${formatCurrency(cap.amount)}${cap.per ? ` por ${cap.per}` : ''}` : ''
  if (!cap.label) return value.charAt(0).toUpperCase() + value.slice(1)
  return value ? `${cap.label}: ${value}` : cap.label
}

// Tetos de uma categoria em uma linha; na subcategoria, os dela e depois os da principal.
export function spendCapsOf(categories: Category[], id: string | null): string {
  const c = id ? categories.find(x => x.id === id) : undefined
  if (!c) return ''
  const parent = c.parentId ? categories.find(x => x.id === c.parentId) : undefined
  return [...c.spendCaps, ...(parent?.spendCaps ?? [])].map(spendCapText).join(' · ')
}
