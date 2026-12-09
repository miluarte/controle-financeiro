'use client'

import { createContext, useContext } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn, formatCurrency } from '@/lib/utils'

// Máscara para todos os valores de um trecho da tela (ex.: Início com o olho fechado). Vale para todo
// Money dentro do provider; um `mask` passado direto no Money tem prioridade.
const MoneyMaskContext = createContext<string | undefined>(undefined)
export const MoneyMaskProvider = MoneyMaskContext.Provider

// Valor em dinheiro (centavos → "R$ 1.234,56"), sempre com algarismos de largura fixa.
// Tamanho e cor por variant; mudar aqui muda todos os valores do app.
const moneyVariants = cva('tabular-nums', {
  variants: {
    size: {
      display: 'text-large-title font-bold', // valor principal de uma folha (fatura, acerto)
      title: 'text-title1 font-bold', // valor principal de um card (saldo, gasto do mês)
      headline: 'text-headline', // números de resumo (dt/dd)
      headlineStrong: 'text-headline font-bold', // total no centro da rosca pequena
      summary: 'text-subheadline font-semibold', // linhas de resumo dentro de um card (Total, Pago, parte de cada pessoa)
      row: 'text-body font-semibold', // valor à direita de uma linha de lista
      rowRegular: 'text-body', // valor secundário de uma linha (parte, detalhe)
      item: 'text-subheadline font-bold', // valor do item de lançamento e dos totais do card de saldo
      inherit: '', // herda o tamanho do texto em volta
    },
    tone: {
      default: 'text-foreground',
      success: 'text-success',
      danger: 'text-destructive',
      muted: 'text-muted-foreground',
      inherit: '',
    },
  },
  defaultVariants: { size: 'row', tone: 'default' },
})

type MoneyTag = 'span' | 'p' | 'dd'

interface MoneyProps extends VariantProps<typeof moneyVariants> {
  cents: number
  // "+" na receita; sem sinal no gasto
  sign?: '+'
  // texto no lugar do valor (ex.: valores ocultos "R$ ••••")
  mask?: string
  suffix?: string
  as?: MoneyTag
  className?: string
}

export function Money({ cents, sign, mask, suffix, as: Tag = 'span', size, tone, className }: MoneyProps) {
  const scopeMask = useContext(MoneyMaskContext)
  const shownMask = mask ?? scopeMask
  return (
    <Tag className={cn(moneyVariants({ size, tone }), className)}>
      {shownMask ?? `${sign ?? ''}${formatCurrency(cents)}`}{suffix}
    </Tag>
  )
}

export { moneyVariants }
