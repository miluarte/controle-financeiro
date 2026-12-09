import { toAppError } from '@/lib/errors'
import type { Session } from '@supabase/supabase-js'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from '@/lib/supabase/client'

// Várias contas no mesmo aparelho: cada conta que entrou fica guardada aqui com o token de
// renovação mais recente, para trocar sem digitar a senha de novo. Fica só neste aparelho,
// como a sessão que o Supabase já guarda no localStorage.
const KEY = 'troco-accounts'

export interface SavedAccount {
  userId: string
  email: string
  name: string
  avatarUrl: string | null
  avatarColor: string
  refreshToken: string
}

export function savedAccounts(): SavedAccount[] {
  if (typeof window === 'undefined') return []
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function store(list: SavedAccount[]) {
  localStorage.setItem(KEY, JSON.stringify(list))
  window.dispatchEvent(new Event(KEY))
}

// avisa quando a lista muda (nesta aba ou em outra)
export function onSavedAccountsChange(cb: () => void) {
  const storage = (e: StorageEvent) => { if (e.key === KEY) cb() }
  window.addEventListener(KEY, cb)
  window.addEventListener('storage', storage)
  return () => {
    window.removeEventListener(KEY, cb)
    window.removeEventListener('storage', storage)
  }
}

// guarda a sessão atual (a cada entrada e a cada renovação do token)
export function rememberSession(session: Session) {
  const list = savedAccounts()
  const old = list.find(a => a.userId === session.user.id)
  const meta = session.user.user_metadata ?? {}
  const account: SavedAccount = {
    userId: session.user.id,
    email: session.user.email ?? old?.email ?? '',
    name: old?.name || (typeof meta.name === 'string' ? meta.name : '') || (typeof meta.full_name === 'string' ? meta.full_name : ''),
    avatarUrl: old?.avatarUrl ?? null,
    avatarColor: old?.avatarColor ?? 'gray',
    refreshToken: session.refresh_token,
  }
  if (old && old.refreshToken === account.refreshToken && old.email === account.email && old.name === account.name) return
  store([...list.filter(a => a.userId !== account.userId), account])
}

// nome e foto do perfil, para mostrar na lista de contas
export function rememberProfile(userId: string, profile: { name: string; avatarUrl: string | null; avatarColor: string }) {
  const list = savedAccounts()
  const old = list.find(a => a.userId === userId)
  if (!old) return
  if (old.name === profile.name && old.avatarUrl === profile.avatarUrl && old.avatarColor === profile.avatarColor) return
  store(list.map(a => a.userId === userId ? { ...a, ...profile } : a))
}

export function forgetAccount(userId: string) {
  const list = savedAccounts()
  if (list.some(a => a.userId === userId)) store(list.filter(a => a.userId !== userId))
}

// Troca para outra conta guardada. A renovação é feita aqui, fora do cliente, porque se o
// token estiver vencido o cliente apagaria a sessão atual. Depois recarrega o app, para
// nenhum dado da conta anterior ficar na memória.
export async function switchAccount(userId: string) {
  const account = savedAccounts().find(a => a.userId === userId)
  if (!account) throw new Error('Conta não encontrada neste aparelho.')
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: account.refreshToken }),
  }).catch(() => null)
  if (!res) throw new Error('Sem conexão. Tente de novo.')
  if (!res.ok) {
    // token revogado (saiu da conta em outro lugar ou trocou a senha): precisa entrar de novo
    forgetAccount(userId)
    throw new SessionExpiredError()
  }
  const data = await res.json() as { access_token: string; refresh_token: string }
  const { data: set, error } = await supabase.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token })
  if (error || !set.session) throw error ? toAppError(error, 'Não foi possível trocar de conta.') : new Error('Não foi possível trocar de conta. Tente de novo.')
  rememberSession(set.session)
  window.location.replace('/home')
}

export class SessionExpiredError extends Error {
  constructor() { super('Entre de novo nesta conta.') }
}

// depois de sair ou excluir a conta atual: abre a próxima conta guardada, se houver
export async function openNextAccount() {
  for (const next of savedAccounts()) {
    try { await switchAccount(next.userId); return } catch { /* tenta a próxima */ }
  }
  window.location.replace('/home')
}
