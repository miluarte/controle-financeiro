'use client'

import { ListRow } from '@/components/ios/list-row'
import { Money } from '@/components/shared/money'
import type { Settlement } from '@/lib/types'
import { formatDate } from '@/lib/utils'

// Acertos de uma fatura ou gasto dividido e, por último, quanto falta. Sem acerto, não mostra nada.
export function SettlementLines({ settlements, open }: { settlements: Settlement[]; open: number }) {
  if (settlements.length === 0) return null
  return (
    <>
      {settlements.map(st => (
        <ListRow key={st.id}
          title="Acerto"
          subtitle={`${st.paidOn ? `Pago em ${formatDate(st.paidOn)}` : 'Pago'}${st.status === 'reported' ? ' · aguardando confirmação' : ''}`}
          trailing={<Money cents={st.amount} tone="muted" />} />
      ))}
      <ListRow title={open > 0 ? 'Falta' : 'Tudo acertado'} trailing={<Money cents={open} />} />
    </>
  )
}
