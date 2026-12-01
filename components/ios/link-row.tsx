import { ListRow } from './list-row'

// Atalho para outra tela numa lista sem card (`ListGroup variant="plain"`): nome em negrito, subtítulo e seta.
// Mesmo texto e espaçamento do item de lista (ItemRow), para ficar igual ao lado dele.
// tint: ação no tom da cor principal, sem seta (ex.: Replanejar metas).
interface LinkRowProps {
  title: string
  subtitle?: string
  onClick: () => void
  tone?: 'default' | 'tint'
}

export function LinkRow({ title, subtitle, onClick, tone = 'default' }: LinkRowProps) {
  return (
    <ListRow
      onClick={onClick}
      layout="plain"
      className="text-subheadline"
      title={<span className={tone === 'tint' ? 'font-bold text-tint' : 'font-bold'}>{title}</span>}
      subtitle={subtitle}
      chevron={tone === 'default'}
    />
  )
}
