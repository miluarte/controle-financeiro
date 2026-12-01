'use client'

import { ItemRow } from '@/components/ios/item-row'
import { ListGroup } from '@/components/ios/list-group'
import { SectionHeader } from '@/components/ios/section-header'
import { useClosings, useHistory } from '@/hooks/use-data'
import { capitalize, monthLabel } from '@/lib/utils'
import { Money } from '@/components/shared/money'

// ANA-7: últimos meses com gastos, receitas e guardado reais.
export function HistoryList() {
  const { history } = useHistory(6)
  const closings = useClosings(12)
  const closingOf = (m: string) => closings.find(c => c.refMonth.slice(0, 7) === m.slice(0, 7))
  return (
    <section className="space-y-3">
      <SectionHeader title="Últimos meses" />
      <ListGroup variant="plain">
        {history.map(h => {
          const closing = closingOf(h.month)
          return (
            <ItemRow
              key={h.month}
              title={<span className="truncate">{capitalize(monthLabel(h.month.slice(0, 7)))}</span>}
              subtitle={<>
                Receitas <Money size="inherit" tone="inherit" cents={h.income} />
                {' · '}Guardado <Money size="inherit" tone="inherit" cents={h.saved} />
                {closing && <>{' · '}Fechou em <Money size="inherit" tone="inherit" cents={closing.closingBalance} /></>}
              </>}
              cents={h.spending}
            />
          )
        })}
      </ListGroup>
    </section>
  )
}
