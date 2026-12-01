'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { HideValuesScope } from '@/components/home/hide-values-scope'
import { ItemRow } from '@/components/ios/item-row'
import { LargeTitleHeader } from '@/components/ios/large-title-header'
import { ListGroup } from '@/components/ios/list-group'
import { Screen } from '@/components/ios/screen'
import { SectionHeader } from '@/components/ios/section-header'
import { ReplanSheet } from '@/components/replan/replan-sheet'
import { ProgressBar } from '@/components/shared/progress-bar'
import { useReplanData } from '@/hooks/use-replan-data'
import { UNLOCK_EXPENSES } from '@/lib/replan'
import { LoadingBlock } from '@/components/shared/loading-dots'
import { Money } from '@/components/shared/money'

const CLASS_LABEL = { essential: 'Essencial', desire: 'Desejo' } as const

// ANA-8: "Suas categorias", no mesmo padrão da Análise (fundo dos cards, lista sem card com ItemRow).
// As sugestões liberam depois de 30 gastos registrados.
export default function YourCategoriesPage() {
  const { profile: p, loading } = useReplanData()
  const [replanning, setReplanning] = useState(false)
  const unlocked = p.expenseCount >= UNLOCK_EXPENSES
  const subtitle = `${p.months} ${p.months === 1 ? 'mês' : 'meses'} · ${p.expenseCount} ${p.expenseCount === 1 ? 'gasto' : 'gastos'}`

  return (
    <Screen variant="grouped">
      {/* segue o olho do topo das abas (oculto ao abrir o app) */}
      <HideValuesScope>
        <LargeTitleHeader title="Suas categorias" eyebrow={loading ? undefined : subtitle} />
        <div className="space-y-7 px-4 pt-2">
          {loading && <LoadingBlock />}

          {!loading && !unlocked && (
            <section className="space-y-3">
              <p className="text-headline">Sugestões de ajuste liberam com {UNLOCK_EXPENSES} gastos</p>
              <ProgressBar value={p.expenseCount / UNLOCK_EXPENSES} />
              <p className="text-footnote text-muted-foreground">{p.expenseCount} de {UNLOCK_EXPENSES}. Quanto mais gastos registrados, melhores as sugestões.</p>
            </section>
          )}

          {!loading && unlocked && (
            <section className="space-y-3">
              <SectionHeader title="Média por mês" />
              <ListGroup variant="plain" footer={`Base: ${p.baseLabel}.`}>
                {p.rows.map(r => (
                  <ItemRow key={r.category.id}
                    icon={r.category.icon}
                    title={<span className="truncate">{r.category.name}</span>}
                    subtitle={<>
                      {r.category.class ? `${CLASS_LABEL[r.category.class]} · ` : ''}
                      {r.currentGoal ? <>meta <Money size="inherit" tone="inherit" cents={r.currentGoal} /></> : 'sem meta'}
                    </>}
                    cents={r.average} />
                ))}
              </ListGroup>
            </section>
          )}

          <Button size="lg" className="w-full" onClick={() => setReplanning(true)}>Replanejar metas</Button>
        </div>
      </HideValuesScope>
      <ReplanSheet open={replanning} onOpenChange={setReplanning} />
    </Screen>
  )
}
