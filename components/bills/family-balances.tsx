'use client'

import { useRouter } from 'next/navigation'
import { PersonRow } from '@/components/cards/person-row'
import { ListGroup } from '@/components/ios/list-group'
import { Money } from '@/components/shared/money'
import { useCardInvoices } from '@/hooks/use-card-invoices'

// Contas, abaixo do gráfico: o que eu devo a cada pessoa da família (cartões dela e Pix que ela pagou) e o que
// cada pessoa me deve, nas faturas que vencem até o mês escolhido (inclui atrasadas). Pessoa abre a tela dela.
export function FamilyBalances({ month }: { month: string }) {
  const router = useRouter()
  const { owe, receive, toReceive } = useCardInvoices(month)
  if (owe.length === 0 && receive.length === 0) return null
  const open = (id: string) => router.push(`/cards/pessoa/${id}`)

  return (
    <div className="space-y-5">
      {owe.length > 0 && (
        <ListGroup variant="plain" header={<>Repassar · <Money size="inherit" tone="inherit" cents={owe.reduce((s, g) => s + g.open, 0)} /></>}>
          {owe.map(g => <PersonRow key={g.id} group={g} kind="owe" month={month} onClick={() => open(g.id)} />)}
        </ListGroup>
      )}
      {receive.length > 0 && (
        <ListGroup variant="plain" header={<>A receber · <Money size="inherit" tone="inherit" cents={toReceive} /></>}>
          {receive.map(g => <PersonRow key={g.id} group={g} kind="receive" month={month} onClick={() => open(g.id)} />)}
        </ListGroup>
      )}
    </div>
  )
}
