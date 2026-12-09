'use client'

import { errorMessage } from '@/lib/errors'
import { useEffect, useState } from 'react'
import { ListGroup } from '@/components/ios/list-group'
import { ListRow } from '@/components/ios/list-row'
import { useConfirmDelete } from '@/components/ios/use-delete-action'
import { MemberAvatar } from '@/components/family/member-avatar'
import { LoadingDots } from '@/components/shared/loading-dots'
import { useProfile } from '@/hooks/use-profile'
import { useSession } from '@/hooks/use-session'
import { feedback } from '@/lib/feedback'
import {
  forgetAccount, onSavedAccountsChange, rememberProfile, savedAccounts, SessionExpiredError, switchAccount,
  type SavedAccount,
} from '@/lib/saved-accounts'

// Ajustes > Contas: as outras contas que já entraram neste aparelho. Tocar troca de conta sem
// pedir a senha; "Adicionar conta" abre a entrada sem sair da atual.
export function AccountsGroup() {
  const { session, setAdding } = useSession()
  const { profile } = useProfile()
  const ask = useConfirmDelete()
  const [accounts, setAccounts] = useState<SavedAccount[]>([])
  const [switching, setSwitching] = useState<string | null>(null)
  const userId = session?.user.id

  useEffect(() => {
    const read = () => setAccounts(savedAccounts())
    read()
    return onSavedAccountsChange(read)
  }, [])

  // mantém nome e foto da conta atual em dia na lista
  useEffect(() => {
    if (userId && profile) rememberProfile(userId, { name: profile.name, avatarUrl: profile.avatarUrl ?? null, avatarColor: profile.avatarColor })
  }, [userId, profile])

  async function open(account: SavedAccount) {
    if (switching) return
    setSwitching(account.userId)
    try {
      await switchAccount(account.userId)
    } catch (err) {
      setSwitching(null)
      feedback.error(errorMessage(err, 'Não foi possível trocar de conta.'))
      if (err instanceof SessionExpiredError) setAdding(true)
    }
  }

  function remove(account: SavedAccount) {
    ask.ask({
      title: `Remover ${account.name || account.email} deste aparelho?`, label: 'Remover', done: 'Removida',
      remove: async () => forgetAccount(account.userId),
    })
  }

  const others = accounts.filter(a => a.userId !== userId)

  return (
    <>
      {ask.sheet}
      <ListGroup header="Contas" footer="Troque de conta sem digitar a senha.">
        {others.map(a => (
          <ListRow key={a.userId} chevron={switching !== a.userId}
            leading={<MemberAvatar name={a.name || a.email || '?'} color={a.avatarColor} src={a.avatarUrl} />}
            title={a.name || a.email} subtitle={a.name ? a.email : undefined}
            trailing={switching === a.userId ? <LoadingDots /> : undefined}
            onClick={() => open(a)} onDelete={() => remove(a)} />
        ))}
        <ListRow tone="tint" title="Adicionar conta" onClick={() => setAdding(true)} />
      </ListGroup>
    </>
  )
}
