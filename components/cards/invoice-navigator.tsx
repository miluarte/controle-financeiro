'use client'

import { AltArrowLeftLinearIcon, AltArrowRightLinearIcon } from '@solar-icons/react'
import { GlassButton } from '@/components/ios/glass-button'
import { addMonths, capitalize, monthName } from '@/lib/utils'

// Troca a fatura exibida (anterior, atual, próximas).
export function InvoiceNavigator({ value, onChange, caption }: { value: string; onChange: (ref: string) => void; caption?: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <GlassButton size="icon-arrow" aria-label="Fatura anterior" onClick={() => onChange(addMonths(value, -1))}>
        <AltArrowLeftLinearIcon />
      </GlassButton>
      <div className="min-w-0 text-center">
        <p className="text-headline">Fatura de {capitalize(monthName(value))}</p>
        {caption && <p className="truncate text-footnote text-muted-foreground">{caption}</p>}
      </div>
      <GlassButton size="icon-arrow" aria-label="Próxima fatura" onClick={() => onChange(addMonths(value, 1))}>
        <AltArrowRightLinearIcon />
      </GlassButton>
    </div>
  )
}
