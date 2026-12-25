import type { Goal, MonthHistory } from './types'
import { addMonths, currentMonth } from './utils'

// Cálculos dos objetivos. Valores em centavos.

// Poupança média: entradas menos gastos dos meses já completos (o mês atual fica de fora).
export function averageSavings(history: MonthHistory[]) {
  const now = currentMonth()
  const done = history.filter(h => h.month.slice(0, 7) < now && (h.income > 0 || h.spending > 0))
  if (!done.length) return { average: 0, months: 0 }
  const total = done.reduce((s, h) => s + (h.income - h.spending), 0)
  return { average: Math.max(0, Math.round(total / done.length)), months: done.length }
}

function monthsBetween(from: string, to: string) {
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  return (ty - fy) * 12 + (tm - fm)
}

export interface GoalPlan {
  goal: Goal
  remaining: number
  // mês (AAAA-MM) em que fica pronto, com a poupança média e a fila de prioridade
  readyMonth: string | null
  // com data alvo: quanto precisa guardar por mês e quanto falta além da média
  neededPerMonth: number | null
  shortfall: number | null
}

// Objetivos simultâneos: a poupança média vai inteira para o de maior prioridade até ele
// completar; depois segue para o próximo.
export function planGoals(goals: Goal[], average: number): GoalPlan[] {
  const now = currentMonth()
  let monthsUsed = 0
  return [...goals].sort((a, b) => a.priority - b.priority).map(goal => {
    const remaining = Math.max(0, goal.targetAmount - goal.savedAmount)
    let readyMonth: string | null = null
    if (remaining === 0) readyMonth = now
    else if (average > 0) {
      monthsUsed += remaining / average
      readyMonth = addMonths(now, Math.ceil(monthsUsed))
    }
    let neededPerMonth: number | null = null
    let shortfall: number | null = null
    if (goal.targetDate && remaining > 0) {
      const months = Math.max(1, monthsBetween(now, goal.targetDate.slice(0, 7)))
      neededPerMonth = Math.ceil(remaining / months)
      shortfall = Math.max(0, neededPerMonth - average)
    }
    return { goal, remaining, readyMonth, neededPerMonth, shortfall }
  })
}
