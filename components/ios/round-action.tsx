import Link from 'next/link'
import { cn } from '@/lib/utils'

// Ação em círculo com o rótulo embaixo (fileira de ações abaixo do cartão escolhido, aba Cartões).
// Com href vira link; sem, botão.
const circle = 'flex size-14 items-center justify-center rounded-full bg-primary/(--alpha-soft) text-tint transition-transform group-active:scale-95 [&_svg]:size-6'
const root = 'group flex min-w-0 flex-1 flex-col items-center gap-2 outline-none disabled:opacity-(--alpha-medium) focus-visible:[&>span:first-child]:ring-3 focus-visible:[&>span:first-child]:ring-ring'

interface RoundActionProps {
  icon: React.ReactNode
  label: string
  href?: string
  onClick?: () => void
  disabled?: boolean
  className?: string
}

export function RoundAction({ icon, label, href, onClick, disabled, className }: RoundActionProps) {
  const content = (
    <>
      <span className={circle} aria-hidden>{icon}</span>
      <span className="w-full truncate text-center text-footnote font-semibold">{label}</span>
    </>
  )
  if (href && !disabled) return <Link href={href} className={cn(root, className)}>{content}</Link>
  return <button type="button" onClick={onClick} disabled={disabled} className={cn(root, className)}>{content}</button>
}

// Fileira de ações, divididas por igual.
export function RoundActionRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('flex items-start justify-around gap-2', className)}>{children}</div>
}
