'use client'

import { CardTransferLinearIcon, DocumentTextLinearIcon, InfoCircleLinearIcon } from '@solar-icons/react'
import type { InvoiceRef } from '@/components/bills/invoice-sheet'
import { RoundAction, RoundActionRow } from '@/components/ios/round-action'
import type { OwnInvoice } from '@/hooks/use-card-invoices'
import type { CardDebt, Wallet } from '@/lib/types'
import { walletLabel } from '@/lib/utils'
import { CardFace } from './card-face'

// Um cartão do carrossel da aba Cartões: meu (com a fatura do mês) ou de outra pessoa da família (com a minha parte).
export type CardItem =
  | { kind: 'own'; invoice: OwnInvoice }
  | { kind: 'shared'; wallet: Wallet; debt: CardDebt | null; dueDate: string }

export const cardItemWallet = (item: CardItem) => (item.kind === 'own' ? item.invoice.wallet : item.wallet)

// Fatura do mês impressa no cartão: no meu, o que falta pagar (ou o total, se já paga); no de outra pessoa,
// a minha parte em aberto.
export function CardItemFace({ item }: { item: CardItem }) {
  if (item.kind === 'own') {
    const i = item.invoice
    const partial = !i.paid && i.paidAmount > 0
    return (
      <CardFace name={walletLabel(i.wallet)} finish={i.wallet.finish} last4={i.wallet.last4}
        amountLabel={i.paid ? 'Fatura paga' : partial ? 'Falta pagar' : 'Fatura'}
        amount={i.paid ? i.amount : i.amount - i.paidAmount} dueDate={i.inv.dueDate} paid={i.paid} />
    )
  }
  const open = item.debt?.open ?? 0
  return (
    <CardFace name={walletLabel(item.wallet)} finish={item.wallet.finish} last4={item.wallet.last4}
      ownerName={item.wallet.ownerName} amountLabel="Sua parte" amount={open} dueDate={item.dueDate}
      paid={!!item.debt && item.debt.total > 0 && open === 0} />
  )
}

// Ações do cartão escolhido. Meu: pagar a fatura, conferir com o PDF e o detalhe (divisão, limite, compartilhar).
// De outra pessoa: informar o acerto (na tela da pessoa) e o detalhe.
export function CardItemActions({ item, onPay, onCheck }: {
  item: CardItem; onPay: (i: InvoiceRef) => void; onCheck: (i: InvoiceRef) => void
}) {
  if (item.kind === 'own') {
    const i = item.invoice
    return (
      <RoundActionRow>
        <RoundAction icon={<CardTransferLinearIcon />} label="Pagar fatura"
          disabled={i.paid || i.amount <= 0} onClick={() => onPay(i.inv)} />
        <RoundAction icon={<DocumentTextLinearIcon />} label="Conferir PDF" onClick={() => onCheck(i.inv)} />
        <RoundAction icon={<InfoCircleLinearIcon />} label="Ver detalhes" href={`/cards/${i.wallet.id}?fatura=${i.inv.ref}`} />
      </RoundActionRow>
    )
  }
  return (
    <RoundActionRow>
      {item.wallet.ownerId && (
        <RoundAction icon={<CardTransferLinearIcon />} label="Informar acerto" href={`/cards/pessoa/${item.wallet.ownerId}`} />
      )}
      <RoundAction icon={<InfoCircleLinearIcon />} label="Ver detalhes" href={`/cards/${item.wallet.id}`} />
    </RoundActionRow>
  )
}
