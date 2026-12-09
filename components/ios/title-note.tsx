// Complemento em cinza depois do título de uma linha, separado por " · " (ex.: "Nubank 0514 · padrão").
export function TitleNote({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground"> · {children}</span>
}
