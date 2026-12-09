'use client'

import { ListGroup } from '@/components/ios/list-group'
import type { ReceiptItem } from '@/lib/receipt'
import { formatDate } from '@/lib/utils'
import { Money } from '@/components/shared/money'
import { Note } from '@/components/shared/note'

// 5.4 passos 4 a 6: avisa de onde veio a leitura e mostra os itens. A foto é sempre anexada.
export function ReceiptResultGroup({
  source, fallback, items, duplicateOn,
}: {
  source: 'sefaz' | 'gemini' | 'ocr'
  // por que o método melhor não foi usado (ex.: "QR code não encontrado")
  fallback?: string | null
  items: ReceiptItem[]
  // data em que a mesma NFC-e já foi registrada
  duplicateOn?: string | null
}) {
  const note = duplicateOn
    ? <span className="text-destructive">Esta nota já foi registrada em {formatDate(duplicateOn)}.</span>
    : source === 'sefaz'
      ? 'Lido pelo QR code, com os dados da Sefaz.'
      : source === 'gemini'
        ? `Lido pelo Gemini${fallback ? ` (${fallback})` : ''}. Confira.`
        : `Lido no celular, menos preciso${fallback ? ` (${fallback})` : ''}. Confira.`
  // sem itens para mostrar, fica só o aviso
  if (!items.length) return <Note align="start">{note}</Note>
  return (
    <ListGroup header="Lido da nota" footer={note}>
      <li className="px-4 py-2">
          <details>
            <summary className="cursor-pointer text-body">{items.length} {items.length === 1 ? 'item' : 'itens'}</summary>
            <ul className="mt-2 space-y-1">
              {items.map((i, k) => (
                <li key={k} className="flex justify-between gap-2 text-subheadline">
                  <span className="truncate">{i.name}</span>
                  <Money cents={i.amount} size="inherit" tone="muted" className="shrink-0" />
                </li>
              ))}
            </ul>
          </details>
        </li>
    </ListGroup>
  )
}
