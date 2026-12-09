'use client'

import { errorMessage } from '@/lib/errors'
import { useState } from 'react'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { ListGroup } from '@/components/ios/list-group'
import { ModalSheet } from '@/components/ios/modal-sheet'
import { WalletPicker } from '@/components/shared/wallet-picker'
import { useProfile } from '@/hooks/use-profile'
import { useRefresh } from '@/hooks/use-refresh'
import { useWallets } from '@/hooks/use-wallets'
import { familyApi } from '@/lib/api/family'
import type { Settlement } from '@/lib/types'
import { formatDate, monthName } from '@/lib/utils'
import { feedback } from '@/lib/feedback'
import { ButtonRow } from '@/components/ios/button-row'
import { useConfirmDelete } from '@/components/ios/use-delete-action'
import { Money } from '@/components/shared/money'
import { FormError } from '@/components/shared/form-error'

// 5.7.8 passos 2 e 3: o titular confirma (o valor entra como reembolso) ou recusa.
export function ConfirmSettlementSheet({
  settlement, debtorName, onClose,
}: { settlement: Settlement | null; debtorName: string; onClose: () => void }) {
  return (
    <ModalSheet open={!!settlement} onOpenChange={o => { if (!o) onClose() }} title="Acerto">
      {settlement && <Body key={settlement.id} s={settlement} name={debtorName} onDone={onClose} />}
    </ModalSheet>
  )
}

function Body({ s, name, onDone }: { s: Settlement; name: string; onDone: () => void }) {
  const { wallets } = useWallets()
  const { profile } = useProfile()
  const refresh = useRefresh()
  const mine = wallets.filter(w => !w.ownerName && w.type !== 'credit')
  const [walletId, setWalletId] = useState<string | null>(mine.find(w => w.id === profile?.defaultWalletId)?.id ?? mine[0]?.id ?? null)
  const [busy, setBusy] = useState(false)
  const ask = useConfirmDelete()
  const [error, setError] = useState<string | null>(null)
  // acerto do total: confirmar ou recusar vale para todos os acertos do mesmo pagamento
  const { data: batch } = useSWR(s.batchId ? ['settlement-batch', s.batchId] : null, () => familyApi.batch(s.batchId!))
  const parts = (batch ?? [s]).filter(x => x.status === 'reported')
  const amount = parts.reduce((t, x) => t + x.amount, 0)
  const cards = parts.filter(x => x.invoiceRef).length
  const pix = parts.length - cards
  const what = parts.length > 1
    ? [cards > 0 ? `${cards} ${cards === 1 ? 'fatura' : 'faturas'}` : null, pix > 0 ? `${pix} ${pix === 1 ? 'gasto dividido' : 'gastos divididos'}` : null]
        .filter(Boolean).join(' e ')
    : s.invoiceRef ? `a fatura de ${monthName(s.invoiceRef.slice(0, 7))}` : 'a parte do gasto dividido'

  async function run(fn: () => Promise<void>, done: string) {
    setBusy(true); setError(null)
    try { await fn(); await refresh(); onDone(); feedback.done(done) }
    catch (err) { setError(errorMessage(err, 'Não foi possível concluir.')) }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <Money as="p" size="display" cents={amount} />
        <p className="text-subheadline text-muted-foreground">
          {name} pagou {s.paidOn ? `em ${formatDate(s.paidOn)} ` : ''}{what}
        </p>
      </div>
      <ListGroup header="Receber em" footer="Entra como receita (Reembolso) no dia do pagamento.">
        <WalletPicker wallets={mine} value={walletId} onChange={setWalletId} />
      </ListGroup>
      <FormError message={error} />
      {ask.sheet}
      <ButtonRow>
        <Button variant="destructive" size="lg" disabled={busy}
          onClick={() => ask.ask({ title: 'Recusar acerto? A pessoa recebe um aviso.', label: 'Recusar', done: 'Acerto recusado',
            remove: async () => { await familyApi.rejectSettlement(s.id); onDone() } })}>
          Recusar
        </Button>
        <Button size="lg" disabled={busy || !walletId}
          onClick={() => run(() => familyApi.confirmSettlement(s.id, walletId!), 'Acerto confirmado')}>
          Confirmar
        </Button>
      </ButtonRow>
    </div>
  )
}
