import { cva, type VariantProps } from 'class-variance-authority'

// Texto à direita de uma linha (ListRow trailing) quando o valor não é dinheiro (nome, "Sem meta").
// Dinheiro usa Money. regular: valor informativo; semibold: no lugar de um valor em negrito.
const rowValueVariants = cva('text-body tabular-nums text-foreground', {
  variants: { weight: { regular: '', semibold: 'font-semibold' } },
  defaultVariants: { weight: 'regular' },
})

export function RowValue({ weight, children }: VariantProps<typeof rowValueVariants> & { children: React.ReactNode }) {
  return <span className={rowValueVariants({ weight })}>{children}</span>
}
