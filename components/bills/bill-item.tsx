import { DueBadge } from '@/components/bills/due-badge'
import { ItemRow } from '@/components/ios/item-row'
import type { BillOccurrence, Category } from '@/lib/types'
import { formatDate, installmentLabel } from '@/lib/utils'
import { SubtitleWithBadge } from '@/components/ios/subtitle-with-badge'

// Conta fixa do mês em Contas > Fixas (mesmo item das transações, ItemRow).
// bill: gasto fixo a pagar (vencimento, destinatário, selo). card: fixa cobrada no cartão (valor só informativo).
// income: receita fixa (verde, "+", selo de recebida/atrasada).
interface BillItemProps {
  occurrence: BillOccurrence
  category?: Category
  kind: 'bill' | 'card' | 'income'
  // nome do cartão da fixa no cartão
  cardName?: string
  onClick: () => void
  onDelete: () => void
}

export function BillItem({ occurrence: o, category, kind, cardName, onClick, onDelete }: BillItemProps) {
  const day = formatDate(o.dueDate).slice(0, 5)
  const to = o.bill.recipient ? ` · Para ${o.bill.recipient.name}` : ''
  const subtitle = kind === 'card' ? `Dia ${day} · ${cardName ?? 'cartão'}` : (
    <SubtitleWithBadge badge={<DueBadge dueDate={o.dueDate} paid={!!o.paidAt} income={kind === 'income'} />}>
      {kind === 'income' ? `Dia ${day}` : `Vence ${day}${to}`}
    </SubtitleWithBadge>
  )
  return (
    <ItemRow
      onClick={onClick}
      onDelete={onDelete}
      icon={category?.icon ?? 'ellipsis'}
      iconTone={kind === 'income' ? 'success' : 'default'}
      title={<span className="truncate">{o.bill.name}</span>}
      subtitle={subtitle}
      cents={o.amount}
      tone={kind === 'income' ? 'success' : kind === 'card' ? 'muted' : 'default'}
      sign={kind === 'income' ? '+' : undefined}
      trailingSubtitle={kind === 'bill' ? installmentLabel(o.installmentN, o.bill.installmentsTotal) : undefined}
    />
  )
}
