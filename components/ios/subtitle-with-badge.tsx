// Subtítulo de linha com um selo ao lado (vencimento, situação da fatura): o texto corta com
// reticências e o selo fica sempre inteiro.
export function SubtitleWithBadge({ badge, children }: { badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="truncate">{children}</span>
      {badge}
    </span>
  )
}
