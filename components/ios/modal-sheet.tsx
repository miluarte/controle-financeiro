'use client'

import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { GlassButton } from './glass-button'
import { SheetCloseButton } from './sheet-close-button'
import { ButtonRow } from './button-row'

// Folha modal padrão do app (iOS 26): fechar (só o X) | título | ação principal em cápsula.
// O conteúdo vai num <form id={formId}>; a ação do topo envia esse formulário.
// Com onDelete (edição de algo que pode ser excluído): "Excluir" discreto no topo e o botão
// de salvar vai para baixo, grande. Com secondaryAction (ex.: Arquivar), as duas ficam lado a lado,
// cada uma com metade da largura.
interface ModalSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  formId?: string
  actionLabel?: string
  actionDisabled?: boolean
  // ação do topo sem formulário (ex.: Editar no detalhe de um lançamento)
  onAction?: () => void
  onDelete?: () => void
  deleteLabel?: string
  secondaryAction?: { label: string; onClick: () => void; disabled?: boolean }
  children: React.ReactNode
}

export function ModalSheet({
  open, onOpenChange, title, formId, actionLabel, actionDisabled, onAction, onDelete, deleteLabel = 'Excluir', secondaryAction, children,
}: ModalSheetProps) {
  const saveBelow = !!onDelete && !!formId && !!actionLabel
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" showCloseButton={false} className="gap-0">
        <ModalSheetBar title={title} action={
          onDelete ? <ModalSheetDelete label={deleteLabel} onClick={onDelete} />
          : onAction && actionLabel ? <ModalSheetAction disabled={actionDisabled} onClick={onAction}>{actionLabel}</ModalSheetAction>
          : formId && actionLabel ? <ModalSheetAction type="submit" form={formId} disabled={actionDisabled}>{actionLabel}</ModalSheetAction>
          : undefined
        } />
        <ModalSheetBody>
          {children}
          {saveBelow && (
            <ButtonRow>
              {secondaryAction && (
                <Button type="button" variant="secondary" size="lg" disabled={secondaryAction.disabled} onClick={secondaryAction.onClick}>
                  {secondaryAction.label}
                </Button>
              )}
              <Button type="submit" form={formId} size="lg" disabled={actionDisabled}>{actionLabel}</Button>
            </ButtonRow>
          )}
        </ModalSheetBody>
      </SheetContent>
    </Sheet>
  )
}

// Barra do topo da folha modal (iOS 26): fechar (só o X) | título | ação. Usada pelo ModalSheet e
// por folhas com formulário próprio (QuickAddSheet), para as duas terem a mesma barra.
export function ModalSheetBar({ title, action, closeLabel }: { title: React.ReactNode; action?: React.ReactNode; closeLabel?: string }) {
  return (
    <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-3 pt-1 pb-2">
      <SheetCloseButton label={closeLabel} />
      <SheetTitle className="text-headline font-semibold">{title}</SheetTitle>
      {action ?? <span />}
    </div>
  )
}

// Ação principal da barra: cápsula preenchida na cor principal.
export function ModalSheetAction({ type = 'button', ...props }: Omit<React.ComponentProps<typeof GlassButton>, 'size' | 'tone' | 'className'>) {
  return <GlassButton type={type} size="capsule" tone="prominent" className="justify-self-end font-semibold" {...props} />
}

// Excluir/Descartar da barra: texto vermelho discreto.
export function ModalSheetDelete({ label = 'Excluir', onClick }: { label?: string; onClick: () => void }) {
  return (
    <Button type="button" variant="plain-destructive" size="nav" className="justify-self-end" onClick={onClick}>
      {label}
    </Button>
  )
}

// Conteúdo rolável da folha modal, abaixo da barra.
export function ModalSheetBody({ children }: { children: React.ReactNode }) {
  return <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pt-2 pb-6">{children}</div>
}
