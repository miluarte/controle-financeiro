import { cva, type VariantProps } from 'class-variance-authority'

// Ícone solto à esquerda de uma linha (ListRow leading), 24pt, na cor do estado.
// Para ícone com fundo colorido, usar TokenIcon/CategoryIcon.
const rowIconVariants = cva('size-6', {
  variants: {
    tone: {
      muted: 'text-muted-foreground',
      success: 'text-success',
      warning: 'text-warning-content',
      danger: 'text-danger-content',
    },
  },
  defaultVariants: { tone: 'muted' },
})

interface RowIconProps extends VariantProps<typeof rowIconVariants> {
  icon: React.ComponentType<{ className?: string }>
}

export function RowIcon({ icon: Icon, tone }: RowIconProps) {
  return <Icon className={rowIconVariants({ tone })} />
}
