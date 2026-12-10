'use client'

import useSWR from 'swr'
import { transactionsApi } from '@/lib/api/transactions'
import { todayIso } from '@/lib/utils'
import { useSession } from './use-session'

// Os últimos lançamentos registrados, de qualquer mês: um gasto de mês passado lançado hoje também aparece.
export function useRecentTransactions(limit: number) {
  const { session } = useSession()
  const userId = session?.user.id
  const today = todayIso()
  const { data, error, isLoading } = useSWR(
    userId ? ['transactions', 'recent', today, limit, userId] : null,
    () => transactionsApi.getRecent(userId!, today, limit),
  )
  return { transactions: data ?? [], loading: isLoading || !userId, error }
}
