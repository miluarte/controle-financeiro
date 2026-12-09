// Chamada ao Gemini com troca de modelo: o Google aposenta e redireciona modelos antigos
// (o 2.5 Flash passou a ser redirecionado em 2026-12-01). Tenta cada modelo em ordem e passa
// para o próximo quando o modelo não existe mais. GEMINI_MODEL (lista separada por vírgula) troca a ordem.
const DEFAULT_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash']

export function geminiModels() {
  const env = (Deno.env.get('GEMINI_MODEL') ?? '').split(',').map(s => s.trim()).filter(Boolean)
  return env.length ? env : DEFAULT_MODELS
}

export async function generateContent(key: string, body: unknown, tag: string): Promise<{ res: Response; model: string }> {
  const models = geminiModels()
  let last: { res: Response; model: string } | null = null
  for (const model of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.ok) return { res, model }
    const detail = (await res.clone().text().catch(() => '')).slice(0, 500)
    console.error(`[${tag}] gemini ${model} falhou: ${res.status} ${detail}`)
    last = { res, model }
    // modelo aposentado ou inexistente, ou cota do modelo esgotada (a cota é por modelo): tenta o próximo
    if (res.status !== 404 && res.status !== 429 && !(res.status === 400 && /model/i.test(detail))) break
  }
  return last!
}

// Texto da resposta: junta as partes de texto (modelos novos podem mandar partes de raciocínio antes).
export function responseText(out: any): string | undefined {
  const parts: { text?: string; thought?: boolean }[] = out?.candidates?.[0]?.content?.parts ?? []
  const text = parts.filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('')
  return text || undefined
}
