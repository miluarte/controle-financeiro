import type { Goal } from '../types'
import { supabase, unwrap } from '../supabase/client'
import { toGoal } from '../supabase/mappers'

// Objetivos. Nada aqui gera lançamento.

type GoalInput = Omit<Goal, 'id'>

const goalRow = (g: Partial<GoalInput>) => ({
  ...(g.name !== undefined && { name: g.name }),
  ...(g.targetAmount !== undefined && { target_amount: g.targetAmount }),
  ...(g.savedAmount !== undefined && { saved_amount: g.savedAmount }),
  ...(g.targetDate !== undefined && { target_date: g.targetDate }),
  ...(g.priority !== undefined && { priority: g.priority }),
})

export const goalsApi = {
  list: async () => unwrap(await supabase.from('goals').select('*').order('priority').order('created_at')).map(toGoal),
  create: async (g: GoalInput) => { unwrap(await supabase.from('goals').insert(goalRow(g))) },
  update: async (id: string, g: Partial<GoalInput>) => { unwrap(await supabase.from('goals').update(goalRow(g)).eq('id', id)) },
  remove: async (id: string) => { unwrap(await supabase.from('goals').delete().eq('id', id)) },
}
