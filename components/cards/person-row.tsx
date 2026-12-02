'use client'

import { ItemRow } from '@/components/ios/item-row'
import { Money } from '@/components/shared/money'
import type { PersonGroup } from '@/hooks/use-card-invoices'
import { InvoiceStatus, PixStatus } from './invoice-status'

// Uma pessoa em Contas (Repassar / A receber): soma das faturas de todos os cartões dela (ou meus, no caso de quem me deve)
// e dos Pix divididos com ela. O valor em destaque é só o do mês escolhido; o que ficou em aberto de meses anteriores
// aparece embaixo dele, à parte ("vencido" quando a fatura já venceu).
export function PersonRow({ group: g, kind, month, onClick }: { group: PersonGroup; kind: 'owe' | 'receive'; month: string; onClick: () => void }) {
  const pix = g.pix.length === 0 ? null : g.pix.length === 1 ? `Pix${g.pix[0].place ? ` ${g.pix[0].place}` : ''}` : `${g.pix.length} Pix`
  let subtitle: React.ReactNode
  if (g.invoices.length) {
    // o selo é da fatura do mês escolhido (a primeira em aberto, ou a última se tudo foi pago); as anteriores ficam no valor de baixo
    const ofMonth = g.invoices.filter(i => i.debt.dueDate.slice(0, 7) === month)
    const next = ofMonth.find(i => i.debt.open > 0) ?? ofMonth[ofMonth.length - 1]
    // só a quantidade de cartões (sem vencimento); o selo mostra se alguma fatura venceu
    const cards = new Set(g.invoices.map(i => i.wallet.id)).size
    const what = cards === 1 ? '1 cartão' : `${cards} cartões`
    subtitle = (
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">{what}{pix ? ` · ${pix}` : ''}</span>
        {next && <InvoiceStatus debt={next.debt} kind={kind} />}
      </span>
    )
  } else {
    const ofMonth = g.pix.filter(d => d.date.slice(0, 7) === month)
    const next = ofMonth.find(d => d.open > 0) ?? ofMonth[ofMonth.length - 1]
    subtitle = (
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">{pix}</span>
        {next && <PixStatus debt={next} kind={kind} />}
      </span>
    )
  }
  return (
    <ItemRow
      onClick={onClick}
      avatar={{ name: g.name, color: g.color, src: g.avatarUrl }}
      title={<span className="truncate">{g.name}</span>}
      subtitle={subtitle}
      cents={g.current > 0 ? g.current : g.currentTotal}
      tone={kind === 'receive' && g.current > 0 ? 'success' : 'default'}
      trailingSubtitle={g.previous > 0
        ? <Money size="inherit" tone={g.overdue ? 'danger' : 'inherit'} cents={g.previous} suffix={g.overdue ? ' vencido' : ' anterior'} />
        : undefined}
    />
  )
}
