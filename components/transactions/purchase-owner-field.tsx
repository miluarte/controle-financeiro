'use client'

import { FormRow } from '@/components/ios/form-row'
import { ListGroup } from '@/components/ios/list-group'
import { SelectField } from '@/components/shared/select-field'
import { useCardPeople } from '@/hooks/use-card-people'
import { useOwnWallets } from '@/hooks/use-data'

// Com quem o titular pode dividir ou de quem pode ser a compra no cartão de crédito próprio: você e as
// pessoas ativas da família, em todos os cartões ("Compartilhar" só decide quem vê o cartão).
// Vazio = sem família (só você).
export function useCardAccess(walletId: string | null) {
  const { wallets: own } = useOwnWallets()
  const { me, people } = useCardPeople()
  const wallet = own.find(w => w.id === walletId)
  if (wallet?.type !== 'credit' || people.length < 2) return { me, people: [] }
  return { me, people }
}

// ATR-2 no registro: o titular diz de quem é a compra no cartão compartilhado. Aparece para os dois.
export function PurchaseOwnerField({ people, me, value, onChange }: {
  people: { userId: string; name: string }[]; me: string; value: string; onChange: (id: string) => void
}) {
  if (!people.length) return null
  return (
    <ListGroup>
      <FormRow label="De quem é a compra?" htmlFor="qa-owner">
        <SelectField id="qa-owner" value={value || me} onChange={onChange}
          options={people.map(p => ({ value: p.userId, label: p.userId === me ? 'Você' : p.name }))} />
      </FormRow>
    </ListGroup>
  )
}
