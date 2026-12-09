// Limpa os itens que o Gemini devolve da nota: valor do item (total ou quantidade x unitário)
// e fora as linhas que não são produto (endereço, CNPJ, totais, pagamento, tributos).
export type RawItem = { name?: unknown; amount?: unknown; quantity?: unknown; unit_price?: unknown }
export type Item = { name: string; amount: number }

const NOT_PRODUCT = new RegExp([
  // endereço e cabeçalho
  '^(RUA|R\\.|AV|AV\\.|AVENIDA|ROD|RODOVIA|TRAV|TRAVESSA|ALAMEDA|AL\\.|PRACA|ESTRADA|EST\\.|LARGO|QUADRA|QD|LOTE|BAIRRO|CEP|CNPJ|CPF|IE|I\\.E\\.|IM|INSCRICAO|ENDERECO|TEL|TELEFONE|FONE|CIDADE|UF|LOJA \\d)\\b',
  '\\bCEP\\b', '\\d{5}-?\\d{3}\\b.*\\b[A-Z]{2}$', '\\b\\d{2}\\.\\d{3}\\.\\d{3}/\\d{4}-\\d{2}\\b',
  // totais, pagamento e rodapé
  '^(SUB ?TOTAL|TOTAL|VALOR (TOTAL|A PAGAR|PAGO)|QTD|QTDE|DESCONTO|ACRESCIMO|TROCO|VALOR RECEBIDO|FORMA DE PAGAMENTO|CARTAO DE (CREDITO|DEBITO)|PIX|DINHEIRO|TRIBUTOS|TRIB|LEI 12\\.741|CONSUMIDOR|PROTOCOLO|CHAVE|NFC-?E|DOCUMENTO AUXILIAR|EMISSAO|SERIE|OPERADOR|CAIXA)\\b',
].join('|'))

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase().trim()
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

export function cleanItems(raw: RawItem[] | undefined, max: number): Item[] {
  const out: Item[] = []
  for (const i of raw ?? []) {
    const name = String(i.name ?? '').replace(/\s+/g, ' ').trim()
    if (!name || NOT_PRODUCT.test(norm(name))) continue
    let amount = num(i.amount)
    const qty = num(i.quantity)
    const unit = num(i.unit_price)
    if (amount <= 0 && unit > 0) amount = unit * (qty > 0 ? qty : 1)
    const cents = Math.round(amount * 100)
    if (cents <= 0) continue
    out.push({ name: name.slice(0, 60), amount: cents })
    if (out.length >= max) break
  }
  return out
}

// Parte do prompt sobre os itens, igual na foto e na página da Sefaz.
export const ITEMS_PROMPT = `- items: só os produtos ou serviços comprados, na ordem da nota. Na NFC-e eles ficam na tabela entre o cabeçalho e o total, com colunas como código, descrição, quantidade, unidade, valor unitário e valor total.
  Para cada item: name (descrição curta do produto, sem código), quantity (quantidade), unit_price (valor unitário em reais) e amount (valor total do item em reais, a última coluna da linha; se não aparecer, quantidade x valor unitário).
  Nunca ponha como item: nome da loja, endereço, bairro, cidade, CEP, telefone, CNPJ, inscrição estadual, número da nota, data, operador, subtotal, total, desconto, troco, forma de pagamento, tributos ou mensagens do rodapé.
  Se a descrição do item ocupa duas linhas, junte numa só. Todo item precisa de amount maior que zero.`

export const ITEMS_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: { name: { type: 'STRING' }, quantity: { type: 'NUMBER' }, unit_price: { type: 'NUMBER' }, amount: { type: 'NUMBER' } },
    required: ['name', 'amount'],
  },
}
