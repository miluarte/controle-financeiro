'use client'

import { ItemRow } from '@/components/ios/item-row'
import type { PersonGroup } from '@/hooks/use-card-invoices'
import { InvoiceStatus, PixStatus } from './invoice-status'

// Uma pessoa em Contas (Repassar / A receber): soma das faturas de todos os cartões dela (ou meus, no caso de quem me deve)
// e dos Pix divididos com ela.
export function PersonRow({ group: g, kind, onClick }: { group: PersonGroup; kind: 'owe' | 'receive'; onClick: () => void }) {
  const pix = g.pix.length === 0 ? null : g.pix.length === 1 ? `Pix${g.pix[0].place ? ` ${g.pix[0].place}` : ''}` : `${g.pix.length} Pix`
  let subtitle: React.ReactNode
  if (g.invoices.length) {
    // a fatura que importa agora: a primeira ainda em aberto (ou a última, se tudo foi pago)
    const next = g.invoices.find(i => i.debt.open > 0) ?? g.invoices[g.invoices.length - 1]
    // só a quantidade de cartões (sem vencimento); o selo mostra se alguma fatura venceu
    const cards = new Set(g.invoices.map(i => i.wallet.id)).size
    const what = cards === 1 ? '1 cartão' : `${cards} cartões`
    subtitle = (
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">{what}{pix ? ` · ${pix}` : ''}</span>
        <InvoiceStatus debt={next.debt} kind={kind} />
      </span>
    )
  } else {
    const next = g.pix.find(d => d.open > 0) ?? g.pix[g.pix.length - 1]
    subtitle = (
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">{pix}</span>
        <PixStatus debt={next} kind={kind} />
      </span>
    )
  }
  return (
    <ItemRow
      onClick={onClick}
      avatar={{ name: g.name, color: g.color, src: g.avatarUrl }}
      title={<span className="truncate">{g.name}</span>}
      subtitle={subtitle}
      cents={g.open > 0 ? g.open : g.total}
      tone={kind === 'receive' && g.open > 0 ? 'success' : 'default'}
    />
  )
}
