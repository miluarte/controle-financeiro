// Chamada ao Gemini com troca de modelo: o Google aposenta e redireciona modelos antigos
// (o 2.5 Flash passou a ser redirecionado em 2026-12-01). Tenta cada modelo em ordem e passa
// para o próximo quando o modelo não existe mais. GEMINI_MODEL (lista separada por vírgula) troca a ordem.
// 2.5 Flash primeiro (rápido, sem raciocínio longo); os apelidos "latest" ficam de reserva.
const DEFAULT_MODELS = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-flash-lite-latest']
// Cada tentativa tem tempo curto: o app desiste em 35 s e cai na leitura do celular.
const TRY_MS = 7_000

export function geminiModels() {
  const env = (Deno.env.get('GEMINI_MODEL') ?? '').split(',').map(s => s.trim()).filter(Boolean)
  return env.length ? env : DEFAULT_MODELS
}

// O 2.5 aceita desligar o raciocínio (thinkingBudget 0), o que deixa a leitura em poucos segundos.
function bodyFor(model: string, body: any) {
  if (!model.startsWith('gemini-2.5')) return body
  return { ...body, generationConfig: { ...(body?.generationConfig ?? {}), thinkingConfig: { thinkingBudget: 0 } } }
}

export async function generateContent(key: string, body: unknown, tag: string): Promise<{ res: Response; model: string }> {
  let last: { res: Response; model: string } | null = null
  // o primeiro modelo ganha uma segunda tentativa em sobrecarga (503) antes de cair para os de reserva
  const models = geminiModels()
  const tries = [models[0], ...models]
  for (const [n, model] of tries.entries()) {
    if (n === 1 && model === tries[0] && last?.res.status !== 503) continue
    if (n === 1) await new Promise(r => setTimeout(r, 1500))
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), TRY_MS)
    let res: Response
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyFor(model, body)),
        signal: ctrl.signal,
      })
    } catch (e) {
      console.error(`[${tag}] gemini ${model} sem resposta: ${e instanceof Error ? e.name : e}`)
      last = { res: new Response('timeout', { status: 504 }), model }
      continue
    } finally {
      clearTimeout(timer)
    }
    if (res.ok) {
      console.log(`[${tag}] gemini ${model} ok`)
      return { res, model }
    }
    const detail = (await res.clone().text().catch(() => '')).slice(0, 300)
    console.error(`[${tag}] gemini ${model} falhou: ${res.status} ${detail}`)
    last = { res, model }
    // pedido inválido (imagem, chave) não muda com o modelo; o resto (sem modelo, cota, sobrecarga) tenta o próximo
    if (res.status === 400 && !/model/i.test(detail)) break
    if (res.status === 401 || res.status === 403) break
  }
  return last!
}

// Texto da resposta: junta as partes de texto (modelos novos podem mandar partes de raciocínio antes).
export function responseText(out: any): string | undefined {
  const parts: { text?: string; thought?: boolean }[] = out?.candidates?.[0]?.content?.parts ?? []
  const text = parts.filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('')
  return text || undefined
}
