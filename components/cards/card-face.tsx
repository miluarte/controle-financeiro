import { DueBadge } from '@/components/bills/due-badge'
import { Money } from '@/components/shared/money'
import { cardVariants, finishOf } from '@/components/wallets/card-preview'
import { nextBusinessDay } from '@/lib/business-days'
import { cn, formatDate } from '@/lib/utils'

// Cartão da aba Cartões, com as informações dele impressas nele mesmo, como um cartão de verdade:
// nome e titular em cima, valor da fatura do mês no meio, final e vencimento embaixo.
interface CardFaceProps {
  name: string
  finish: string
  last4?: string | null
  // titular, quando o cartão é de outra pessoa da família
  ownerName?: string | null
  // rótulo do valor (ex.: "Fatura" no meu cartão, "Sua parte" no cartão de outra pessoa)
  amountLabel: string
  amount: number
  dueDate: string
  paid: boolean
  className?: string
}

export function CardFace({ name, finish, last4, ownerName, amountLabel, amount, dueDate, paid, className }: CardFaceProps) {
  return (
    <div className={cn(cardVariants({ finish: finishOf(finish) }), 'max-w-none', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 truncate text-headline font-semibold">{name}</p>
        <span className="shrink-0 text-footnote font-semibold uppercase opacity-(--alpha-strong)">
          {ownerName ? `De ${ownerName}` : 'Crédito'}
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-footnote opacity-(--alpha-strong)">{amountLabel}</p>
        <Money as="p" size="title" tone="inherit" className="truncate" cents={amount} />
      </div>
      <div className="flex items-center justify-between gap-3 text-footnote">
        <span className="shrink-0 tabular-nums opacity-(--alpha-strong)">{last4 ? `•••• ${last4}` : ''}</span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate opacity-(--alpha-strong)">Vence {formatDate(dueDate).slice(0, 5)}</span>
          {/* vencimento em dia sem expediente pode ser pago no próximo dia útil */}
          {amount > 0 && <DueBadge dueDate={nextBusinessDay(dueDate)} paid={paid} />}
        </span>
      </div>
    </div>
  )
}
