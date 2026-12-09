'use client'

import { ListGroup } from '@/components/ios/list-group'
import { ListRow } from '@/components/ios/list-row'
import { RowIcon } from '@/components/ios/row-icon'

// Aviso colorido em card (Início): fundo no tom do estado, título e ícone no tom 900,
// descrição e seta no tom 600 (tokens --status-<estado>-content e -content-secondary).
type AlertTone = 'warning' | 'danger'

interface AlertCardProps {
  tone: AlertTone
  icon: React.ComponentType<{ className?: string }>
  title: React.ReactNode
  subtitle?: React.ReactNode
  onClick: () => void
}

export function AlertCard({ tone, icon, title, subtitle, onClick }: AlertCardProps) {
  return (
    <ListGroup variant={tone}>
      <ListRow tone={tone} chevron onClick={onClick}
        leading={<RowIcon icon={icon} tone={tone} />}
        title={<span className="text-subheadline font-semibold">{title}</span>}
        subtitle={subtitle} />
    </ListGroup>
  )
}
