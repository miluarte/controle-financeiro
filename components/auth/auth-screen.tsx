import { cva, type VariantProps } from 'class-variance-authority'
import { AppLogo } from '@/components/shared/app-logo'

// Tela cheia de entrada (login, nova senha): coluna central com o logo, o título e o conteúdo.
// brand: nome do app em destaque (entrada); page: título de etapa (nova senha).
const titleVariants = cva('font-bold', {
  variants: { size: { brand: 'text-large-title', page: 'text-title1' } },
  defaultVariants: { size: 'page' },
})

interface AuthScreenProps extends VariantProps<typeof titleVariants> {
  title: string
  subtitle?: string
  children: React.ReactNode
}

export function AuthScreen({ title, subtitle, size, children }: AuthScreenProps) {
  return (
    <div className="flex min-h-dvh flex-col justify-center px-4 lg:mx-auto lg:w-full lg:max-w-sm pt-safe-top pb-safe-bottom">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <AppLogo size="lg" />
        <div>
          <h1 className={titleVariants({ size })}>{title}</h1>
          {subtitle && <p className="text-subheadline text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}
