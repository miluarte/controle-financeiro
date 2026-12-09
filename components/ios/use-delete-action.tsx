'use client'

import { errorMessage } from '@/lib/errors'
import { useState } from 'react'
import { useRefresh } from '@/hooks/use-refresh'
import { feedback } from '@/lib/feedback'
import { ActionSheet } from './action-sheet'

// aviso depois da ação, pelo verbo do botão (Excluir → Excluído)
const DONE: Record<string, string> = {
  Excluir: 'Excluído', Encerrar: 'Encerrado', Descartar: 'Descartado', Arquivar: 'Arquivado',
  'Cancelar acerto': 'Acerto cancelado', Remover: 'Removido', Sair: 'Saiu', Recusar: 'Recusado',
}
export const doneText = (label: string, done?: string) => done ?? DONE[label] ?? 'Pronto'

// Excluir com confirmação numa folha de ações. Devolve a função que abre a pergunta e a folha.
export function useDeleteAction({ title, label = 'Excluir', done, remove, onDone }: {
  title: string; label?: string; done?: string; remove: () => Promise<unknown>; onDone: () => void
}) {
  const refresh = useRefresh()
  const [open, setOpen] = useState(false)
  const sheet = (
    <ActionSheet open={open} onOpenChange={setOpen} title={title}
      actions={[{
        label, destructive: true,
        onSelect: async () => {
          try { await remove(); await refresh(); onDone(); feedback.done(doneText(label, done)) }
          catch (err) { feedback.error(errorMessage(err, 'Não foi possível excluir.')) }
        },
      }]} />
  )
  return { ask: () => setOpen(true), sheet }
}

// Mesma confirmação, para listas: cada linha pede a exclusão do próprio item (ex.: deslizar para excluir).
export function useConfirmDelete() {
  const refresh = useRefresh()
  // destructive: false para ações que não apagam nada (ex.: gerar novo código); done: null não mostra aviso
  const [req, setReq] = useState<{ title: string; label?: string; done?: string | null; destructive?: boolean; remove: () => Promise<unknown> } | null>(null)
  const sheet = (
    <ActionSheet open={!!req} onOpenChange={o => { if (!o) setReq(null) }} title={req?.title ?? ''}
      actions={req ? [{
        label: req.label ?? 'Excluir', destructive: req.destructive ?? true,
        onSelect: async () => {
          try { await req.remove(); await refresh(); if (req.done !== null) feedback.done(doneText(req.label ?? 'Excluir', req.done ?? undefined)) }
          catch (err) { feedback.error(errorMessage(err, 'Não foi possível excluir.')) }
        },
      }] : []} />
  )
  return { ask: setReq, sheet }
}
