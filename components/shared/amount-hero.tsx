import { cva, type VariantProps } from 'class-variance-authority'
import { Money } from './money'

// Topo de uma folha com o valor principal (fatura, acerto, conta): valor grande no centro,
// legenda embaixo e, se houver, selos e notas (AmountHeroNote).
interface AmountHeroProps {
  cents: number
  caption?: React.ReactNode
  children?: React.ReactNode
}

export function AmountHero({ cents, caption, children }: AmountHeroProps) {
  return (
    <div className="text-center">
      <Money as="p" size="display" cents={cents} />
      {caption && <p className="text-subheadline text-muted-foreground">{caption}</p>}
      {children}
    </div>
  )
}

// Linha extra abaixo da legenda. footnote: detalhe do valor ("R$ X já pago de R$ Y");
// caption: segunda linha da legenda, cortada numa linha só ("Para Fulano").
const noteVariants = cva('text-muted-foreground', {
  variants: {
    size: { footnote: 'text-footnote', caption: 'truncate text-subheadline' },
  },
  defaultVariants: { size: 'footnote' },
})

export function AmountHeroNote({ size, children }: VariantProps<typeof noteVariants> & { children: React.ReactNode }) {
  return <p className={noteVariants({ size })}>{children}</p>
}
