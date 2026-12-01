import type { SwipeExtra } from './swipe-actions'
import { ListRow } from './list-row'
import { MemberAvatar } from '@/components/family/member-avatar'
import { CategoryIcon } from '@/components/shared/category-icon'
import { Money } from '@/components/shared/money'

// Item de lista: ícone (ou avatar) à esquerda, nome em negrito e subtítulo, valor em dinheiro à direita.
// É o mesmo item em todas as listas de coisas com valor: transações, contas fixas, receitas fixas, pessoas
// (Repassar / A receber), categorias da Análise. O visual mora só aqui (tamanho do ícone e do avatar, texto,
// valor, espaçamento): mudar aqui muda em todas. Fica numa lista sem card (`ListGroup variant="plain"`).
// ícone de categoria (cinza, ou verde na entrada de dinheiro), avatar de pessoa, ou nada (ex.: histórico de meses).
// iconColor: a cor da própria categoria, preenchida (fundo sólido, ícone branco). Só na tela Categorias da Análise.
type Leading =
  // iconFill="soft": a mesma cor em versão clara (subcategoria dentro do grupo)
  | { icon?: string; iconTone?: 'default' | 'success'; iconColor?: string; iconFill?: 'soft' | 'solid' }
  | { avatar: { name: string; color: string; src?: string | null } }

type ItemRowProps = Leading & {
  title: React.ReactNode
  subtitle?: React.ReactNode
  cents: number
  // success: entrada de dinheiro; muted: valor só informativo (ex.: fixa já cobrada no cartão)
  tone?: 'default' | 'success' | 'muted'
  sign?: '+'
  // segunda linha à direita, embaixo do valor (ex.: "2 de 3")
  trailingSubtitle?: React.ReactNode
  // item que abre e fecha no lugar (ex.: categoria com as subcategorias): seta para baixo / para cima
  expanded?: boolean
  onClick?: () => void
  onDelete?: () => void
  swipeExtra?: SwipeExtra
}

// sem seta para a direita: o item inteiro é tocável, igual em todas as listas
export function ItemRow(props: ItemRowProps) {
  const { title, subtitle, cents, tone = 'default', sign, trailingSubtitle, expanded, onClick, onDelete, swipeExtra } = props
  const leading = 'avatar' in props
    ? <MemberAvatar name={props.avatar.name} color={props.avatar.color} src={props.avatar.src} size="item" />
    : props.icon
      ? props.iconColor
        ? <CategoryIcon size="lg" icon={props.icon} tone="own" color={props.iconColor} fill={props.iconFill ?? 'solid'} />
        : <CategoryIcon size="lg" icon={props.icon} tone={props.iconTone ?? 'default'} />
      : undefined
  return (
    <ListRow
      onClick={onClick}
      onDelete={onDelete}
      swipeExtra={swipeExtra}
      // 16px em cima e embaixo, separador de ponta a ponta
      layout="plain"
      // título e valor em subheadline negrito, subtítulo em subheadline regular
      className="text-subheadline"
      leading={leading}
      title={<span className="flex min-w-0 items-center gap-1.5 font-bold">{title}</span>}
      subtitle={subtitle}
      trailing={<Money cents={cents} size="item" tone={tone} sign={sign} />}
      trailingSubtitle={trailingSubtitle}
      chevron={expanded === undefined ? undefined : expanded ? 'up' : 'down'}
    />
  )
}
