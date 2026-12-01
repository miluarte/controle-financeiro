'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LinkRow } from '@/components/ios/link-row'
import { ListGroup } from '@/components/ios/list-group'
import { SectionHeader } from '@/components/ios/section-header'
import { ReplanSheet } from '@/components/replan/replan-sheet'

// ANA-8 e ANA-9: atalhos para "Suas categorias" e "Replanejar metas" na Análise.
export function ReplanEntry() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  return (
    <section className="space-y-3">
      <SectionHeader title="Metas" />
      <ListGroup variant="plain">
        <LinkRow title="Suas categorias" subtitle="Média por mês e sugestões" onClick={() => router.push('/analysis/categories')} />
        <LinkRow tone="tint" title="Replanejar metas" onClick={() => setOpen(true)} />
      </ListGroup>
      <ReplanSheet open={open} onOpenChange={setOpen} />
    </section>
  )
}
