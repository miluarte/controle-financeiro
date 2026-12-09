'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { ListGroup } from '@/components/ios/list-group'
import { ListRow } from '@/components/ios/list-row'
import { ModalSheet } from '@/components/ios/modal-sheet'
import { EmptyState } from '@/components/shared/empty-state'
import { LoadingBlock } from '@/components/shared/loading-dots'
import { Money } from '@/components/shared/money'
import { TransactionItem } from '@/components/transactions/transaction-item'
import { useCategories } from '@/hooks/use-categories'
import { useProfile } from '@/hooks/use-profile'
import { useSession } from '@/hooks/use-session'
import { useCardInvoices, type PersonInvoice } from '@/hooks/use-card-invoices'
import { familyApi } from '@/lib/api/family'
import { PickerRow } from '@/components/shared/picker-row'
import { SettlementLines } from '@/components/cards/settlement-lines'
import { transactionsApi } from '@/lib/api/transactions'
import { feedback } from '@/lib/feedback'
import { generalStatementPdf, shareOrDownload } from '@/lib/person-statement-pdf'
import type { Settlement, SharedDebt, Transaction } from '@/lib/types'
import { formatCurrency, formatDate, monthLabel, walletLabel } from '@/lib/utils'
import { displayCategoryMap } from '@/lib/categories'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  personId: string
  name: string
  // mês aberto na tela da pessoa: a referência começa nele
  month: string
}

type Kind = 'owe' | 'receive'
type Section = PersonInvoice & { kind: Kind; purchases: Transaction[] }

// "Tudo em aberto" na escolha da referência; o resto são meses AAAA-MM
const TOTAL = 'total'

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// Fatura geral entre mim e uma pessoa, nos dois sentidos e em todos os cartões, mais os gastos divididos.
// A referência escolhe um mês (faturas que vencem nele) ou tudo o que está em aberto. Cada bloco mostra
// os acertos e quanto falta; o topo, o saldo final (quem deve a quem). O PDF leva o mesmo conteúdo.
export function PersonGeneralSheet({ open, onOpenChange, personId, name, month }: Props) {
  return (
    <ModalSheet open={open} onOpenChange={onOpenChange} title="Fatura geral">
      {open && <Body personId={personId} name={name} month={month} />}
    </ModalSheet>
  )
}

function Body({ personId, name, month }: Omit<Props, 'open' | 'onOpenChange'>) {
  const { session } = useSession()
  const me = session?.user.id
  const { profile } = useProfile()
  const myName = profile?.name || 'Você'
  const { categories } = useCategories()
  const catById = displayCategoryMap(categories)
  const [exporting, setExporting] = useState(false)
  const [reference, setReference] = useState(month)

  // tudo o que existe com a pessoa, de qualquer mês; a referência filtra aqui
  const { owe: oweAll, receive: receiveAll, loading } = useCardInvoices(month, 'all')
  const owe = oweAll.find(g => g.id === personId)
  const receive = receiveAll.find(g => g.id === personId)
  const { data: settlements } = useSWR(me ? ['settlements-with', personId] : null, () => familyApi.settlementsWith(personId))

  const allInvoices = [
    ...(owe?.invoices ?? []).map(i => ({ ...i, kind: 'owe' as const })),
    ...(receive?.invoices ?? []).map(i => ({ ...i, kind: 'receive' as const })),
  ]
  const allPix = [
    ...(owe?.pix ?? []).map(d => ({ d, kind: 'owe' as const })),
    ...(receive?.pix ?? []).map(d => ({ d, kind: 'receive' as const })),
  ]

  const months = [...new Set([month, ...allInvoices.map(i => i.debt.dueDate.slice(0, 7)), ...allPix.map(p => p.d.date.slice(0, 7))])]
    .sort((a, b) => b.localeCompare(a))
  const options = [
    { value: TOTAL, label: 'Tudo em aberto' },
    ...months.map(m => ({ value: m, label: capitalize(monthLabel(m)) })),
  ]

  const isTotal = reference === TOTAL
  const invoices = allInvoices
    .filter(i => isTotal ? i.debt.open > 0 : i.debt.dueDate.slice(0, 7) === reference)
    .sort((a, b) => a.debt.dueDate.localeCompare(b.debt.dueDate))
  const pix = allPix
    .filter(p => isTotal ? p.d.open > 0 : p.d.date.slice(0, 7) === reference)
    .sort((a, b) => a.d.date.localeCompare(b.d.date))
  const key = invoices.map(i => `${i.wallet.id}:${i.debt.invoiceRef}`).join(',')

  // compras de cada fatura: nos cartões da pessoa, as minhas; nos meus, as dela
  const { data: sections, isLoading } = useSWR(me && !loading ? ['person-general', personId, me, key] : null, () =>
    Promise.all(invoices.map(async (i): Promise<Section> => {
      const list = await transactionsApi.getByInvoice(i.wallet.id, i.debt.invoiceRef)
      return { ...i, purchases: list.filter(t => t.owner === (i.kind === 'owe' ? me : personId)) }
    })))

  const invoiceSettlements = (s: PersonInvoice) => (settlements ?? [])
    .filter(x => x.walletId === s.wallet.id && x.invoiceRef === s.debt.invoiceRef)
  const pixSettlements = (d: SharedDebt) => (settlements ?? [])
    .filter(x => x.sharedPaymentId === d.sharedPaymentId && x.debtorId === d.debtorId)

  const sum = (kind: Kind, field: 'total' | 'settled' | 'open') =>
    invoices.filter(i => i.kind === kind).reduce((s, i) => s + i.debt[field], 0) +
    pix.filter(p => p.kind === kind).reduce((s, p) => s + (field === 'total' ? p.d.part : p.d[field]), 0)
  const oweOpen = sum('owe', 'open')
  const receiveOpen = sum('receive', 'open')
  const balance = receiveOpen - oweOpen
  const balanceText = balance > 0 ? `${name} deve a você` : balance < 0 ? `Você deve a ${name}` : 'Tudo acertado'
  // total e acertado no sentido de quem deve no saldo final (sem saldo, de quem tem mais acertos)
  const side: Kind = balance < 0 ? 'owe' : balance > 0 ? 'receive' : sum('owe', 'settled') > sum('receive', 'settled') ? 'owe' : 'receive'
  const sideTotal = sum(side, 'total')
  const sideSettled = sum(side, 'settled')
  const referenceText = isTotal ? 'tudo em aberto' : `faturas que vencem em ${monthLabel(reference)}`

  const sectionNote = (s: PersonInvoice & { kind: Kind }) =>
    `${s.kind === 'owe' ? `Você deve a ${name}` : `${name} deve a você`} · vence ${formatDate(s.debt.dueDate).slice(0, 5)} · total ${formatCurrency(s.debt.total)}`
  const pixNote = (d: SharedDebt, kind: Kind) =>
    `${kind === 'owe' ? `${name} pagou` : 'Você pagou'} ${formatCurrency(d.total)}`
  const toPdf = (list: Settlement[]) => list.map(x => ({ date: x.paidOn, amount: x.amount, waiting: x.status === 'reported' }))

  async function exportPdf() {
    if (!sections) return
    setExporting(true)
    try {
      const debtor = balance < 0 ? myName : name
      const creditor = balance < 0 ? name : myName
      const blob = await generalStatementPdf({
        title: `Fatura geral de ${name}`,
        subtitle: `Entre ${name} e ${myName} · todos os cartões · ${referenceText}`,
        total: sideTotal,
        settled: sideSettled,
        balanceLabel: balance === 0 ? 'Tudo acertado' : `${debtor} deve a ${creditor}`,
        balance: Math.abs(balance),
        sections: sections.map(s => {
          const owner = s.kind === 'owe' ? (s.wallet.ownerName ?? name) : myName
          const who = s.kind === 'owe' ? myName : name
          return {
            title: `${walletLabel(s.wallet)} · titular ${owner}`,
            subtitle: `Fatura de ${monthLabel(s.debt.invoiceRef.slice(0, 7))} · vence ${formatDate(s.debt.dueDate)} · compras de ${who}`,
            purchases: s.purchases, total: s.debt.total,
            settlements: toPdf(invoiceSettlements(s)), open: s.debt.open,
          }
        }),
        pix: pix.map(({ d, kind }) => ({
          date: d.date, place: d.place ?? 'Gasto', part: d.part,
          note: `${kind === 'owe' ? `${name} pagou, parte de ${myName}` : `${myName} pagou, parte de ${name}`}`,
          settlements: toPdf(pixSettlements(d)), open: d.open,
        })),
      })
      await shareOrDownload(blob, `Fatura ${isTotal ? 'em aberto' : reference} - ${name}.pdf`)
    } catch {
      feedback.error('Não foi possível gerar o PDF')
    } finally {
      setExporting(false)
    }
  }

  if (loading || isLoading || !sections) return <LoadingBlock />

  return (
    <div className="space-y-6">
      <ListGroup>
        <PickerRow id="general-reference" label="Referência" value={reference} onChange={v => v && setReference(v)} options={options} />
      </ListGroup>

      <div className="text-center">
        <Money as="p" size="display" cents={Math.abs(balance)} />
        <p className="text-subheadline text-muted-foreground">{balanceText}</p>
        {sideSettled > 0 && (
          <p className="text-footnote text-muted-foreground">
            Total {formatCurrency(sideTotal)} · acertado {formatCurrency(sideSettled)}
          </p>
        )}
        {oweOpen > 0 && receiveOpen > 0 && (
          <p className="text-footnote text-muted-foreground">
            {name} deve {formatCurrency(receiveOpen)} · você deve {formatCurrency(oweOpen)}
          </p>
        )}
      </div>

      <Button size="lg" variant="secondary" className="w-full" disabled={exporting || (sections.length === 0 && pix.length === 0)}
        onClick={exportPdf}>Exportar PDF</Button>

      {sections.length === 0 && pix.length === 0 && (
        <EmptyState variant="block">{isTotal ? `Nada em aberto com ${name}` : `Nada com ${name} neste mês`}</EmptyState>
      )}

      {sections.map(s => (
        <ListGroup key={`${s.wallet.id}-${s.debt.invoiceRef}`} header={walletLabel(s.wallet)} footer={sectionNote(s)}>
          {s.purchases.length === 0 && <EmptyState>Nenhuma compra nesta fatura.</EmptyState>}
          {s.purchases.map(t => (
            <TransactionItem key={t.id} transaction={t} category={t.categoryId ? catById.get(t.categoryId) : undefined} />
          ))}
          <SettlementLines settlements={invoiceSettlements(s)} open={s.debt.open} />
        </ListGroup>
      ))}

      {pix.map(({ d, kind }) => (
        <ListGroup key={`${d.sharedPaymentId}-${d.debtorId}`} header="Gasto dividido">
          <ListRow
            title={d.place ?? 'Gasto'}
            subtitle={`${formatDate(d.date).slice(0, 5)} · ${pixNote(d, kind)}`}
            trailing={<Money cents={d.part} tone={kind === 'receive' ? 'success' : 'default'} />} />
          <SettlementLines settlements={pixSettlements(d)} open={d.open} />
        </ListGroup>
      ))}
    </div>
  )
}
