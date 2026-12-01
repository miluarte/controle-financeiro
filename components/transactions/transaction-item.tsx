'use client'

import { senderOf } from './sender-field'
import { PinBoldIcon } from '@solar-icons/react'
import { ItemRow } from '@/components/ios/item-row'
import type { SwipeExtra } from '@/components/ios/swipe-actions'
import { useCardPeople } from '@/hooks/use-card-people'
import type { Category, Transaction, Wallet } from '@/lib/types'
import { installmentLabel, walletLabel } from '@/lib/utils'

export const TYPE_LABEL: Record<Transaction['type'], string> = {
  expense: 'Gasto',
  income: 'Receita',
  save_apply: 'Guardado',
  save_redeem: 'Resgate',
  invoice_payment: 'Pagamento de fatura',
  settlement_payment: 'Acerto',
}

const INFLOW = new Set<Transaction['type']>(['income', 'save_redeem'])

interface TransactionItemProps {
  transaction: Transaction
  category?: Category
  wallet?: Wallet
  onClick?: () => void
  onDelete?: () => void
  // complemento no subtítulo (ex.: "de Ana" no cartão compartilhado)
  note?: string
  // fixar/desafixar no deslizar; pinned mostra o alfinete ao lado do nome
  swipeExtra?: SwipeExtra
  pinned?: boolean
  // valor cheio da compra parcelada (Início e Transações): no lugar da parcela, com "em Nx" embaixo
  purchaseTotal?: number
}

export function TransactionItem({ transaction: t, category, wallet, onClick, onDelete, note, swipeExtra, pinned, purchaseTotal }: TransactionItemProps) {
  const title = t.place || t.description || category?.name || TYPE_LABEL[t.type]
  const walletName = (wallet ? walletLabel(wallet) : null) ?? t.walletNameSnapshot
  const full = purchaseTotal !== undefined && !!t.installmentsTotal
  // parcelas sempre embaixo do valor: "em Nx" com o valor cheio (Início, Transações) ou "3 de 12" com a parcela
  const installments = installmentLabel(t.installmentN, t.installmentsTotal, full)
  // subtítulo: só a forma de pagamento (categoria fica no ícone; itens e detalhes, ao abrir)
  // receita: quem enviou; gasto no Pix: para quem foi (source_data.sender)
  const sender = senderOf(t.sourceData)?.name
  // Pix dividido: de quem foi o Pix (quando não foi você)
  const { nameOf } = useCardPeople()
  const shared = t.sharedPaymentId ? (t.paidBy && t.paidBy !== t.owner ? `Pago por ${nameOf(t.paidBy)}` : 'Dividido') : null
  const subtitle = [sender ? `${t.type === 'income' ? 'De' : 'Para'} ${sender}` : null, walletName, shared, note].filter(Boolean).join(' · ')
  const inflow = INFLOW.has(t.type)

  return (
    <ItemRow
      onClick={onClick}
      onDelete={onDelete}
      swipeExtra={swipeExtra}
      icon={category?.icon ?? (t.type.startsWith('save') ? 'piggy-bank' : 'ellipsis')}
      iconTone={inflow ? 'success' : 'default'}
      title={<>
        <span className="truncate">{title}</span>
        {pinned && <PinBoldIcon aria-label="Fixada" className="size-4 shrink-0 text-muted-foreground" />}
      </>}
      subtitle={subtitle}
      cents={full ? purchaseTotal : t.amount}
      tone={inflow ? 'success' : 'default'}
      sign={inflow ? '+' : undefined}
      trailingSubtitle={installments}
    />
  )
}
