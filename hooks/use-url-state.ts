'use client'

import { useCallback, useState } from 'react'
import { useSearchParams } from 'next/navigation'

// Estado guardado no endereço (?nome=valor): ao abrir um lançamento e voltar, a tela volta como estava
// (ex.: a fatura ou o cartão escolhido). Troca o endereço sem criar entrada nova no histórico.
// Quem usa precisa estar dentro de um <Suspense> (useSearchParams).
export function useUrlState(name: string, fallback: string): [string, (value: string) => void] {
  const params = useSearchParams()
  const [value, setValue] = useState(() => params.get(name) ?? fallback)
  const set = useCallback((next: string) => {
    setValue(next)
    const query = new URLSearchParams(window.location.search)
    query.set(name, next)
    window.history.replaceState(null, '', `${window.location.pathname}?${query}`)
  }, [name])
  return [value, set]
}
