'use client'

import { useState } from 'react'
import { AltArrowDownLinearIcon } from '@solar-icons/react'
import { Button } from '@/components/ui/button'
import { FormRow } from '@/components/ios/form-row'
import { GlassButton } from '@/components/ios/glass-button'
import { ListGroup } from '@/components/ios/list-group'
import { ModalSheet } from '@/components/ios/modal-sheet'
import { ChoiceChip } from '@/components/shared/choice-chip'
import { DateField } from '@/components/shared/date-field'
import { DEFAULT_PERIOD, PERIOD_OPTIONS, periodLabel, periodOf, type Period, type PeriodKind } from '@/lib/period'

// Período da tela de categorias: cápsula no topo ("1 ano ⌄") que abre a folha com as opções.
// Personalizado pede início e fim. Filtrar aplica; Limpar volta para Este mês.
export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<PeriodKind>(value.kind)
  const [from, setFrom] = useState(value.from)
  const [to, setTo] = useState(value.to)

  function show() {
    setKind(value.kind); setFrom(value.from); setTo(value.to)
    setOpen(true)
  }
  function apply(p: Period) {
    onChange(p)
    setOpen(false)
  }
  const customOk = kind !== 'custom' || (!!from && !!to && from <= to)

  return (
    <>
      <GlassButton size="capsule" onClick={show} aria-label={`Período: ${periodLabel(value)}`}>
        {periodLabel(value)}<AltArrowDownLinearIcon className="size-4" />
      </GlassButton>
      <ModalSheet open={open} onOpenChange={setOpen} title="Período">
        <div className="flex flex-wrap gap-2">
          {PERIOD_OPTIONS.map(o => (
            <ChoiceChip key={o.kind} selected={kind === o.kind} onClick={() => setKind(o.kind)}>{o.label}</ChoiceChip>
          ))}
        </div>
        {kind === 'custom' && (
          <ListGroup>
            <FormRow label="Início"><DateField value={from} onChange={setFrom} /></FormRow>
            <FormRow label="Fim"><DateField value={to} onChange={setTo} min={from || undefined} /></FormRow>
          </ListGroup>
        )}
        <div className="space-y-2">
          <Button size="lg" className="w-full" disabled={!customOk}
            onClick={() => apply(kind === 'custom' ? { kind, from, to } : periodOf(kind))}>
            Filtrar
          </Button>
          <Button variant="plain" size="lg" className="w-full" onClick={() => apply(DEFAULT_PERIOD)}>Limpar</Button>
        </div>
      </ModalSheet>
    </>
  )
}
