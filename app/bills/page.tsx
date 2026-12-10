'use client'

import { useState } from 'react'
import { BillItem } from '@/components/bills/bill-item'
import { BillOccurrenceSheet } from '@/components/bills/bill-occurrence-sheet'
import { BillsMonthCard } from '@/components/bills/bills-month-card'
import { CardStatement } from '@/components/bills/card-statement'
import { Screen } from '@/components/ios/screen'
import { SegmentedControl } from '@/components/ios/segmented-control'
import { useWallets } from '@/hooks/use-wallets'
import { LargeTitleHeader } from '@/components/ios/large-title-header'
import { ListGroup } from '@/components/ios/list-group'
import { useCategories } from '@/hooks/use-categories'
import { useBills } from '@/hooks/use-data'
import { useCardChargePaid } from '@/hooks/use-card-charge-paid'
import type { BillOccurrence } from '@/lib/types'
import { currentMonth, walletLabel } from '@/lib/utils'
import { LoadingBlock } from '@/components/shared/loading-dots'
import { useBillDelete } from '@/components/bills/use-bill-delete'
import { QuickAddSheet } from '@/components/transactions/quick-add-sheet'
import { Money } from '@/components/shared/money'
import { HideValuesButton } from '@/components/home/hide-values-button'
import { SearchButton } from '@/components/shared/search-button'
import { HideValuesScope } from '@/components/home/hide-values-scope'
import { displayCategoryMap } from '@/lib/categories'

export default function BillsPage() {
  // tela principal: sempre o mês atual, sem seletor de mês
  const month = currentMonth()
  const { occurrences, loading } = useBills(month)
  const { wallets: usable } = useWallets()
  const { categories } = useCategories()
  // Todas: todos os meus gastos do mês (cartões pela fatura, o resto pela data). Fixas: só o que é fixo.
  const [view, setView] = useState<'cards' | 'fixed'>('cards')
  const [openBill, setOpenBill] = useState<BillOccurrence | null>(null)
  const [editing, setEditing] = useState<BillOccurrence | null>(null)
  const del = useBillDelete()
  const askEnd = del.ask
  const catById = displayCategoryMap(categories)
  const catOf = (o: BillOccurrence) => (o.bill.categoryId ? catById.get(o.bill.categoryId) : undefined)

  // Contas mostra só o que é fixo; as faturas dos cartões ficam na aba Cartões.
  // Gastos fixos cobrados no cartão já entram na fatura: não são pagos à parte.
  const bills = occurrences.filter(o => o.bill.type === 'expense' && !o.bill.onCard)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  // receitas fixas ficam num grupo à parte e não entram no total de contas
  const incomes = occurrences.filter(o => o.bill.type === 'income')
  const onCard = occurrences.filter(o => o.bill.type === 'expense' && o.bill.onCard)
  const cardName = (id: string | null) => {
    const w = usable.find(x => x.id === id)
    return w ? (w.ownerName ? `${walletLabel(w)}, de ${w.ownerName}` : walletLabel(w)) : 'cartão'
  }
  // o resumo soma as contas e as fixas no cartão; a fixa no cartão conta como paga quando a fatura dela está paga
  const cardChargePaid = useCardChargePaid(month, onCard)
  const total = [...bills, ...onCard].reduce((s, o) => s + o.amount, 0)
  const paid = bills.reduce((s, o) => s + (o.paidAt ? o.amount : 0), 0)
    + onCard.reduce((s, o) => s + (cardChargePaid(o) ? o.amount : 0), 0)

  return (
    <Screen variant="grouped">
      {del.sheet}
      {/* olho do topo fechado: oculta todos os valores da aba (as folhas abertas daqui ficam fora) */}
      <HideValuesScope>
      <LargeTitleHeader title="Contas" actions={<><SearchButton tone="glass" /><HideValuesButton tone="glass" /></>} />
      <div className="space-y-7 px-4 pt-2">
        <SegmentedControl aria-label="Visão" value={view} onChange={setView}
          options={[{ value: 'cards', label: 'Todas' }, { value: 'fixed', label: 'Fixas' }]} />
        {view === 'cards' ? <CardStatement /> : <>
        <BillsMonthCard total={total} paid={paid} />

        {loading ? (
          <LoadingBlock />
        ) : bills.length === 0 && incomes.length === 0 && onCard.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-headline">Nenhuma conta neste mês</p>
            <p className="text-subheadline text-muted-foreground">Toque no + para adicionar</p>
          </div>
        ) : (
          <>
          {bills.length > 0 && (
            <ListGroup variant="plain" header={`Contas · ${bills.length}`}>
              {bills.map(o => (
                <BillItem key={o.id} occurrence={o} kind="bill" category={catOf(o)}
                  onClick={() => setOpenBill(o)} onDelete={() => askEnd(o)} />
              ))}
            </ListGroup>
          )}
          {onCard.length > 0 && (
            <ListGroup variant="plain" header={`Fixas no cartão · ${onCard.length}`} footer="Contam como pagas quando a fatura ou a própria cobrança é paga.">
              {onCard.map(o => (
                <BillItem key={o.id} occurrence={o} kind="card" category={catOf(o)} cardName={cardName(o.bill.walletId)}
                  onClick={() => setOpenBill(o)} onDelete={() => askEnd(o)} />
              ))}
            </ListGroup>
          )}
          {incomes.length > 0 && (
            <ListGroup variant="plain" header={<>A receber · <Money size="inherit" tone="inherit" cents={incomes.reduce((s, o) => s + o.amount, 0)} /></>}>
              {incomes.map(o => (
                <BillItem key={o.id} occurrence={o} kind="income" category={catOf(o)}
                  onClick={() => setOpenBill(o)} onDelete={() => askEnd(o)} />
              ))}
            </ListGroup>
          )}
          </>
        )}
        </>}
      </div>
      </HideValuesScope>
      <BillOccurrenceSheet occurrence={openBill} onClose={() => setOpenBill(null)}
        onEdit={o => { setOpenBill(null); setEditing(o) }} />
      {editing && <QuickAddSheet key={editing.id} open editBill={editing} onOpenChange={o => { if (!o) setEditing(null) }} />}
    </Screen>
  )
}
