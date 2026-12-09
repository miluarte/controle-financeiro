'use client'

import { errorMessage } from '@/lib/errors'
import { useMemo, useState } from 'react'
import { FormRow } from '@/components/ios/form-row'
import { ListGroup } from '@/components/ios/list-group'
import { ModalSheet } from '@/components/ios/modal-sheet'
import { CurrencyInput } from '@/components/shared/currency-input'
import { DateField } from '@/components/shared/date-field'
import { FormError } from '@/components/shared/form-error'
import { PickerRow } from '@/components/shared/picker-row'
import { WalletPicker } from '@/components/shared/wallet-picker'
import { useProfile } from '@/hooks/use-profile'
import { useRefresh } from '@/hooks/use-refresh'
import { useWallets } from '@/hooks/use-wallets'
import { familyApi } from '@/lib/api/family'
import { feedback } from '@/lib/feedback'
import { allocate, settleMonths, toRpcItems, type SettleItem } from '@/lib/person-settlement'
import { capitalize, formatCurrency, monthName, todayIso } from '@/lib/utils'

const ALL = 'all'

// Acerto do total com uma pessoa: um pagamento só para tudo o que devo a ela (faturas dos cartões dela
// e gastos divididos que ela pagou), ou só o que é de um mês. O valor vai do mais antigo para o mais novo.
export function PersonSettlementSheet({ open, onOpenChange, personId, name, items }: {
  open: boolean; onOpenChange: (o: boolean) => void; personId: string; name: string; items: SettleItem[]
}) {
  const [saving, setSaving] = useState(false)
  return (
    <ModalSheet open={open} onOpenChange={onOpenChange} title="Informar acerto" formId="person-settlement"
      actionLabel="Informar" actionDisabled={saving}>
      {open && <Form personId={personId} name={name} items={items} onSaving={setSaving} onDone={() => onOpenChange(false)} />}
    </ModalSheet>
  )
}

function Form({ personId, name, items, onSaving, onDone }: {
  personId: string; name: string; items: SettleItem[]; onSaving: (v: boolean) => void; onDone: () => void
}) {
  const { wallets } = useWallets()
  const { profile } = useProfile()
  const refresh = useRefresh()
  const mine = wallets.filter(w => !w.ownerName && w.type !== 'credit')
  const months = useMemo(() => settleMonths(items), [items])
  const all = items.reduce((s, i) => s + i.max, 0)
  const [scope, setScope] = useState(ALL)
  const scoped = scope === ALL ? items : items.filter(i => i.month === scope)
  const max = scoped.reduce((s, i) => s + i.max, 0)
  const [amount, setAmount] = useState(all)
  const [date, setDate] = useState(todayIso())
  const [walletId, setWalletId] = useState<string | null>(mine.find(w => w.id === profile?.defaultWalletId)?.id ?? mine[0]?.id ?? null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function pick(v: string) {
    setScope(v)
    setAmount((v === ALL ? items : items.filter(i => i.month === v)).reduce((s, i) => s + i.max, 0))
  }

  const parts = allocate(scoped, Math.min(amount, max))
  const left = Math.max(max - amount, 0)
  const cards = parts.filter(p => p.item.kind === 'card').length
  const pix = parts.length - cards
  const covers = [
    cards > 0 ? `${cards} ${cards === 1 ? 'fatura' : 'faturas'}` : null,
    pix > 0 ? `${pix} ${pix === 1 ? 'gasto dividido' : 'gastos divididos'}` : null,
  ].filter(Boolean).join(' e ')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    if (amount <= 0 || !walletId) { setError('Informe o valor e de onde saiu o dinheiro.'); return }
    if (amount > max) { setError(`Falta acertar só ${formatCurrency(max)}.`); return }
    if (date > todayIso()) { setError('A data do pagamento não pode ser no futuro.'); return }
    setSaving(true); onSaving(true)
    try {
      await familyApi.reportPersonSettlement(personId, toRpcItems(parts), walletId, date)
      await refresh(); onDone(); feedback.done('Acerto informado')
    } catch (err) { setError(errorMessage(err, 'Não foi possível informar.')) }
    finally { setSaving(false); onSaving(false) }
  }

  const footer = [
    covers ? `Cobre ${covers}.` : null,
    amount > 0 && left > 0 ? `Fica faltando ${formatCurrency(left)}.` : null,
    `${name} vai confirmar.`,
  ].filter(Boolean).join(' ')

  return (
    <form id="person-settlement" onSubmit={save} className="space-y-6">
      <CurrencyInput id="person-settle-amount" aria-label="Valor pago" variant="display" value={amount} onChange={setAmount} />
      <ListGroup footer={footer}>
        <PickerRow id="person-settle-scope" label="Referente a" value={scope} onChange={pick}
          options={[
            { value: ALL, label: `Tudo · ${formatCurrency(all)}` },
            ...months.map(m => ({ value: m.month, label: `${capitalize(monthName(m.month, 'short'))} ${m.month.slice(0, 4)} · ${formatCurrency(m.total)}` })),
          ]} />
        <WalletPicker id="person-settle-wallet" label="Saiu de" wallets={mine} value={walletId} onChange={setWalletId} />
        <FormRow label="Data do pagamento" htmlFor="person-settle-date">
          <DateField id="person-settle-date" value={date} onChange={v => setDate(v || todayIso())} />
        </FormRow>
      </ListGroup>
      <FormError message={error} />
    </form>
  )
}
