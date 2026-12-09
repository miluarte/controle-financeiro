// Mensagens de erro em português simples: o que aconteceu e o que fazer.
// Ponto único para traduzir erros do Supabase (PostgREST, Postgres, Auth, Storage, Edge Functions)
// e do navegador (rede). As mensagens das nossas RPCs (raise exception) já vêm em português e passam direto.

type RawError = { message?: string; code?: string; status?: number | string; details?: string | null; name?: string }

const MSG = {
  offline: 'Sem conexão com a internet. Confira a rede e tente de novo.',
  session: 'Sua sessão expirou. Entre de novo na sua conta.',
  notAllowed: 'Você não tem permissão para fazer isso. Só quem lançou ou o titular do cartão pode mudar.',
  notFound: 'Este item não está disponível para você. Ele pode ser de outra pessoa ou já ter sido excluído. Atualize a tela e confira.',
  duplicate: 'Já existe um registro igual. Confira se ele já não foi salvo.',
  inUse: 'Este item está ligado a outros lançamentos. Exclua ou mude esses lançamentos antes.',
  missing: 'Falta preencher um campo obrigatório.',
  invalid: 'Algum valor não foi aceito. Confira os campos e tente de novo.',
  tooBig: 'Valor grande demais. Confira o número digitado.',
  slow: 'O servidor demorou para responder. Tente de novo em instantes.',
  server: 'O serviço está fora do ar agora. Tente de novo em instantes.',
  outdated: 'O app está desatualizado. Feche e abra de novo para atualizar.',
  fileTooBig: 'Arquivo grande demais. Escolha um arquivo menor.',
  // entrada e senha
  wrongLogin: 'E-mail ou senha incorretos.',
  notConfirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  alreadyUser: 'Já existe uma conta com este e-mail. Use Entrar.',
  samePassword: 'A nova senha precisa ser diferente da atual.',
  weakPassword: 'Senha fraca. Use uma senha maior, com letras e números.',
  emailLimit: 'O envio de e-mails está no limite. Tente de novo mais tarde.',
  tooMany: 'Muitas tentativas. Espere um minuto e tente de novo.',
  linkExpired: 'O link expirou. Peça um novo.',
} as const

// Regras na ordem: a primeira que bate vale. code = código do PostgREST/Postgres; text = trecho da mensagem.
const RULES: { code?: RegExp; text?: RegExp; message: string }[] = [
  { text: /failed to fetch|load failed|networkerror|network request failed|fetch failed|failed to send a request|err_internet|sem conexão/i, message: MSG.offline },
  { text: /invalid login credentials/i, message: MSG.wrongLogin },
  { text: /email not confirmed/i, message: MSG.notConfirmed },
  { text: /user already registered|already been registered/i, message: MSG.alreadyUser },
  { text: /should be different from the old password/i, message: MSG.samePassword },
  { text: /weak password|password should be at least|password.*at least/i, message: MSG.weakPassword },
  { text: /email rate limit/i, message: MSG.emailLimit },
  { text: /only request this after|rate limit|too many requests/i, message: MSG.tooMany },
  { code: /^PGRST30[0-3]$/, text: /jwt expired|invalid jwt|refresh token|auth session missing|não autenticado|^entre na sua conta/i, message: MSG.session },
  { code: /^PGRST116$/, text: /cannot coerce the result to a single json object|json object requested/i, message: MSG.notFound },
  { code: /^42501$/, text: /row-level security|permission denied|violates row level/i, message: MSG.notAllowed },
  { code: /^23505$/, text: /duplicate key|already exists/i, message: MSG.duplicate },
  { code: /^23503$/, text: /foreign key/i, message: MSG.inUse },
  { code: /^23502$/, text: /null value in column/i, message: MSG.missing },
  { code: /^22003$/, text: /out of range/i, message: MSG.tooBig },
  { code: /^(22P02|22007|22008|23514|22023|PGRST10\d|PGRST204)$/, text: /invalid input syntax|violates check constraint|invalid input value/i, message: MSG.invalid },
  { code: /^(57014|PGRST003)$/, text: /timeout|timed out|demorou/i, message: MSG.slow },
  { code: /^(PGRST202|PGRST200|42883|42P01|42703)$/, text: /could not find the function|schema cache/i, message: MSG.outdated },
  { text: /payload too large|exceeded the maximum allowed size|entity too large/i, message: MSG.fileTooBig },
  { text: /non-2xx status code|internal server error|bad gateway|service unavailable|relay error/i, message: MSG.server },
]

// Palavras que denunciam mensagem técnica em inglês (sem tradução, não vai para a tela).
const ENGLISH = /\b(the|is|are|was|not|cannot|could|failed|error|invalid|column|relation|function|violates|unexpected|denied|object|rows?|returned|does|exist|unknown|request|status|syntax|key|policy|constraint|undefined|null|missing|found)\b/i

// Mensagem que já está em português (das nossas RPCs ou do app).
const PORTUGUESE = /[ãõçáéíóúâêô]|\b(o|a|os|as|de|do|da|em|no|na|um|uma|para|com|sem|já|só|este|esta|informe|escolha|você|precisa|cada|ter|valor|nome|pessoa|compra|cartão)\b/i

const GENERIC = 'Algo deu errado. Tente de novo.'

function raw(err: unknown): RawError {
  if (typeof err === 'string') return { message: err }
  if (err && typeof err === 'object') {
    const e = err as RawError & { cause?: unknown }
    // erro já traduzido por toAppError: traduz de novo o original, com o fallback de quem mostra
    if (e.cause && typeof e.cause === 'object' && 'message' in (e.cause as object)) return e.cause as RawError
    return e
  }
  return {}
}

// Texto para mostrar ao usuário. fallback: o que a ação tentava ("Não foi possível salvar.").
export function errorMessage(err: unknown, fallback = GENERIC): string {
  const e = raw(err)
  const message = (e.message ?? '').trim()
  const code = e.code ? String(e.code) : ''
  for (const rule of RULES) {
    if ((rule.code && code && rule.code.test(code)) || (rule.text && rule.text.test(message))) return rule.message
  }
  const status = Number(e.status)
  if (status >= 500) return MSG.server
  // mensagem das nossas RPCs (raise exception, código P0001) ou do próprio app: já está em português
  if (code === 'P0001' && message.length > 5) return message
  if (message && PORTUGUESE.test(message) && !ENGLISH.test(message)) return message
  return /tente de novo/i.test(fallback) ? fallback : `${fallback.replace(/\.?$/, '.')} Tente de novo.`
}

// Erro do Supabase vira Error com a mensagem em português; o original fica em cause.
export function toAppError(err: unknown, fallback?: string): Error {
  return new Error(errorMessage(err, fallback), { cause: err })
}

// Atalho para os `if (error) throw ...` da camada lib/api.
export function throwIf(error: unknown, fallback?: string): void {
  if (error) throw toAppError(error, fallback)
}
