// Quem fala com cada empresa de IA. Outro provedor entra aqui como mais um item com os mesmos dois métodos:
//   ligado() -> dá para usar?       pedir({ modelo, corpo, prazo }) -> resposta no formato da Anthropic { content, stop_reason, usage }, ou erro com "code".
// O resto da central (cota, teto, agentes) não muda. "corpo" chega com system, messages, tools e max_tokens.
// Erro com "recusada" quer dizer que a empresa respondeu e não gerou nada. A chave vai só no cabeçalho, e nenhum pedido segue redirecionamento, para ela não ir parar em outro endereço.
import { buscar } from './util.js';
/** O motivo da recusa, só o código. O Google responde de dois jeitos: {error:{code}} e, por exemplo com chave inválida, uma LISTA [{error:{status,details:[{reason}]}}]. A mensagem nunca sai daqui: ela pode repetir a frase da pessoa. */
export function motivoCru(d) {
  const e = (Array.isArray(d) ? d.find((x) => x?.error) : d)?.error; if (!e || typeof e !== 'object') return null;
  const l = [Array.isArray(e.details) ? e.details.find((x) => typeof x?.reason === 'string')?.reason : null, typeof e.code === 'string' ? e.code : null, e.status, e.type].map((x) => (typeof x === 'string' ? x.toLowerCase() : '')); return l.find((x) => /^[a-z_]{1,40}$/.test(x)) || null;
}
const prazoOu = (prazo, sinal) => (sinal ? AbortSignal.any([AbortSignal.timeout(prazo), sinal]) : AbortSignal.timeout(prazo));
const falhou = (r, tipo) => Object.assign(new Error('A IA recusou o pedido.'), { recusada: true, http: r.status, tipo, code: `http_${r.status}${/^[a-z_]{1,40}$/.test(tipo || '') ? `_${tipo}` : ''}` });
export const criarProvedores = ({ env = process.env, url = 'https://api.anthropic.com/v1/messages', urlGemini = 'https://generativelanguage.googleapis.com/v1beta/interactions' } = {}) => ({
  anthropic: {
    ligado: () => !!env.ANTHROPIC_API_KEY,
    async pedir({ modelo, corpo, prazo, sinal }) {
      const r = await fetch(url, { method: 'POST', redirect: 'error', headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: modelo, ...corpo }), signal: prazoOu(prazo, sinal) });
      if (!r.ok) { const x = (await r.json().catch(() => null))?.error, e = falhou(r, x?.type); if (r.status === 402 || x?.type === 'billing_error' || /credit balance/i.test(x?.message || '')) e.semSaldo = true; throw e; }
      return r.json();
    },
  },
  // API Interactions do Google. Só ia.geral() chega aqui: nada da casa passa por este caminho.
  gemini: {
    ligado: () => !!env.GEMINI_API_KEY?.trim() && /^sim$/i.test(env.GEMINI_LIGADO?.trim() || ''),
    async pedir({ modelo, corpo, prazo, sinal }) {
      const r = await buscar(urlGemini, { method: 'POST', redirect: 'error', headers: { 'x-goog-api-key': env.GEMINI_API_KEY.trim(), 'content-type': 'application/json' }, body: JSON.stringify(paraGemini(modelo, corpo)), signal: prazoOu(prazo, sinal) });
      const d = await r.json().catch((e) => { if (['TimeoutError', 'AbortError'].includes(e?.name)) throw e; return null; }); if (!r.ok) throw falhou(r, motivoCru(d)); return doGemini(d);
    },
  },
});

/** Formato da Anthropic -> Interactions. store:false pede para o Google não guardar a conversa para retomar depois. */
export function paraGemini(modelo, { system, messages, tools, max_tokens, pensar = 'low' }) {
  const nomes = new Map(), texto = (t) => [{ type: 'text', text: typeof t === 'string' ? t : JSON.stringify(t) }], input = [];
  for (const { role, content } of messages) {
    const l = typeof content === 'string' ? [{ type: 'text', text: content }] : content; for (const b of l) if (b.type === 'tool_use') nomes.set(b.id, b.name);
    const passos = l.find((b) => b.type === 'passos_gemini'); if (passos) { input.push(...passos.passos); continue; } // volta igualzinho: o raciocínio vem assinado, e mexer nele dá erro 400
    for (const b of l) {
      if (b.type === 'text') input.push({ type: role === 'user' ? 'user_input' : 'model_output', content: texto(b.text) });
      else if (b.type === 'tool_use') input.push({ type: 'function_call', id: b.id, name: b.name, arguments: b.input });
      else if (b.type === 'tool_result') input.push({ type: 'function_result', call_id: b.tool_use_id, name: nomes.get(b.tool_use_id), result: texto(b.content) });
    }
  }
  return { model: modelo, store: false, ...(system ? { system_instruction: system } : {}), input, ...(tools?.length ? { tools: tools.map((f) => ({ type: 'function', name: f.name, description: f.description, parameters: f.input_schema })) } : {}), generation_config: { max_output_tokens: max_tokens, thinking_level: pensar } };
}
/** Interactions -> formato da Anthropic. Os passos originais vão junto, para devolver na próxima volta. */
export function doGemini(d) {
  const ruim = (c) => Object.assign(new Error('O Gemini não respondeu direito.'), { code: `gemini_${/^[a-z_]{1,40}$/.test(c || '') ? c : 'estranho'}` });
  if (!d || typeof d !== 'object' || d.error) throw ruim(d?.error?.code); if (!['completed', 'requires_action', 'incomplete'].includes(d.status) || !Array.isArray(d.steps)) throw ruim(d.status);
  const content = [{ type: 'passos_gemini', passos: d.steps }], n = (x) => (Number.isFinite(x) ? x : 0), u = d.usage || {};
  for (const p of d.steps) {
    if (p?.type === 'model_output') for (const c of p.content || []) { if (c.type === 'text' && c.text) content.push({ type: 'text', text: String(c.text) }); }
    else if (p?.type === 'function_call') content.push({ type: 'tool_use', id: p.id, name: p.name, input: p.arguments || {} });
  }
  return { content, stop_reason: content.some((c) => c.type === 'tool_use') ? 'tool_use' : d.status === 'incomplete' ? 'max_tokens' : 'end_turn', usage: { input_tokens: n(u.total_input_tokens) + n(u.total_tool_use_tokens), output_tokens: n(u.total_output_tokens) + n(u.total_thought_tokens) } };
}

/** "provedor:modelo"; sem provedor, é da Anthropic. */
export function partirModelo(m) { const x = /^([a-z][a-z0-9-]*):(.+)$/.exec(m); return x ? { provedor: x[1], modelo: x[2] } : { provedor: 'anthropic', modelo: m }; }
/** MODELO_IA_TRADUTOR no .env > modelo da ficha > MODELO_IA. */
export const modeloDe = (ag, env = process.env) => (ag && (env[`MODELO_IA_${ag.id.toUpperCase()}`] || ag.modelo)) || env.MODELO_IA || 'claude-haiku-5-5';
