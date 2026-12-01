'use client'

import { Suspense } from 'react'
import { BalanceCard } from '@/components/home/balance-card'
import { CardDueAlerts } from '@/components/home/card-due-alerts'
import { FirstSteps } from '@/components/home/first-steps'
import { HideValuesScope } from '@/components/home/hide-values-scope'
import { HomeHero } from '@/components/home/home-hero'
import { MonthAnalysisLink } from '@/components/home/month-analysis-link'
import { RecentTransactions } from '@/components/home/recent-transactions'
import { PendingBanner } from '@/components/pending/pending-banner'
import { Screen } from '@/components/ios/screen'
import { currentMonth } from '@/lib/utils'

// Início: faixa colorida com saudação e saldo do mês atual, depois o atalho da análise do mês e as transações recentes.
// Fundo da tela no tom dos cards (a lista fica direto nele, sem card).
export default function HomePage() {
  const month = currentMonth()
  return (
    <Screen variant="grouped">
      {/* olho do topo fechado: oculta todos os valores da página */}
      <HideValuesScope>
        <HomeHero>
          <BalanceCard month={month} />
        </HomeHero>
        <div className="space-y-7 px-4 pt-7">
          {/* avisos (fatura perto de vencer ou vencida, pendentes) e análise do mês juntos, com espaço menor entre eles */}
          <div className="space-y-3">
            <Suspense><CardDueAlerts month={month} /></Suspense>
            <Suspense><PendingBanner /></Suspense>
            <MonthAnalysisLink month={month} />
          </div>
          <FirstSteps />
          <RecentTransactions month={month} />
        </div>
      </HideValuesScope>
    </Screen>
  )
}
