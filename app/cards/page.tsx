'use client'

import { Suspense, useState } from 'react'
import type { InvoiceRef } from '@/components/bills/invoice-sheet'
import { InvoiceSheet } from '@/components/bills/invoice-sheet'
import { ReconcileSheet } from '@/components/bills/reconcile-sheet'
import { CardCarousel } from '@/components/cards/card-carousel'
import { CardItemActions, CardItemFace, cardItemWallet, type CardItem } from '@/components/cards/card-item'
import { CardPurchases } from '@/components/cards/card-purchases'
import { HideValuesButton } from '@/components/home/hide-values-button'
import { HideValuesScope } from '@/components/home/hide-values-scope'
import { LargeTitleHeader } from '@/components/ios/large-title-header'
import { Screen } from '@/components/ios/screen'
import { EmptyState } from '@/components/shared/empty-state'
import { LoadingBlock } from '@/components/shared/loading-dots'
import { useCardInvoices } from '@/hooks/use-card-invoices'
import { useUrlState } from '@/hooks/use-url-state'
import { useWallets } from '@/hooks/use-wallets'
import { invoiceDueDate, invoiceRefDueIn } from '@/lib/invoice'
import { currentMonth, walletLabel } from '@/lib/utils'

// Cartões: carrossel com os meus cartões e os da família que uso, cada um com a fatura do mês impressa nele.
// O cartão do centro filtra o resto: as ações dele e as compras da fatura.
// O que devo e o que tenho a receber de cada pessoa fica em Contas (Repassar e A receber).
// O cartão escolhido fica no endereço (?cartao=id): ao abrir uma compra e voltar, volta no mesmo cartão.
export default function CardsPage() {
  return <Suspense><CardsContent /></Suspense>
}

function CardsContent() {
  // tela principal: sempre o mês atual, sem seletor de mês
  const month = currentMonth()
  const { mine, owe, loading } = useCardInvoices(month)
  const { wallets: usable } = useWallets()
  const [chosenId, setChosenId] = useUrlState('cartao', '')
  const [paying, setPaying] = useState<InvoiceRef | null>(null)
  const [checking, setChecking] = useState<InvoiceRef | null>(null)

  const debts = owe.flatMap(g => g.invoices)
  const items: CardItem[] = [
    ...mine.map((invoice): CardItem => ({ kind: 'own', invoice })),
    ...usable.filter(w => w.type === 'credit' && w.active && w.ownerName).map((w): CardItem => {
      const debt = debts.find(i => i.wallet.id === w.id)?.debt ?? null
      return { kind: 'shared', wallet: w, debt, dueDate: debt?.dueDate ?? invoiceDueDate(w, invoiceRefDueIn(w, month)) }
    }),
  ]
  const current = Math.max(0, items.findIndex(i => cardItemWallet(i).id === chosenId))
  const selected = items[current]

  return (
    <Screen variant="grouped">
      {/* olho do topo fechado: oculta todos os valores da aba (as folhas abertas daqui ficam fora) */}
      <HideValuesScope>
        <LargeTitleHeader title="Cartões" actions={<HideValuesButton tone="glass" />} />
        <div className="space-y-7 px-4 pt-2">
          {loading && items.length === 0 ? (
            <LoadingBlock />
          ) : !selected ? (
            <EmptyState variant="block" title="Nenhum cartão de crédito">Cartões ficam em Ajustes &gt; Carteiras</EmptyState>
          ) : (
            <>
              <CardCarousel count={items.length} value={current} onChange={i => setChosenId(cardItemWallet(items[i]).id)}
                label={i => walletLabel(cardItemWallet(items[i]))}
                renderItem={i => <CardItemFace item={items[i]} />} />
              <CardItemActions item={selected} onPay={setPaying} onCheck={setChecking} />
              <CardPurchases key={cardItemWallet(selected).id} walletId={cardItemWallet(selected).id}
                invoiceRef={selected.kind === 'own' ? selected.invoice.inv.ref : selected.debt?.invoiceRef.slice(0, 7) ?? null}
                month={month} />
            </>
          )}
        </div>
      </HideValuesScope>
      <InvoiceSheet invoice={paying} onClose={() => setPaying(null)} />
      {checking && (
        <ReconcileSheet open onOpenChange={o => { if (!o) setChecking(null) }}
          wallet={checking.wallet} invoiceRef={checking.ref} dueDate={checking.dueDate} />
      )}
    </Screen>
  )
}
