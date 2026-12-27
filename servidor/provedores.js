// Quem fala com cada empresa de IA. Por enquanto só a Anthropic. Outro provedor entra aqui como mais um item com os mesmos dois métodos:
//   ligado() -> tem chave?          pedir({ modelo, corpo, prazo }) -> resposta no formato da Anthropic { content, stop_reason, usage }, ou erro com "code".
// O resto da central (cota, uso, agentes) não muda. "corpo" chega com system, messages, tools e max_tokens.
export const criarProvedores = ({ env = process.env, url = 'https://api.anthropic.com/v1/messages' } = {}) => ({
  anthropic: {
    ligado: () => !!env.ANTHROPIC_API_KEY,
    async pedir({ modelo, corpo, prazo }) {
      const r = await fetch(url, { method: 'POST', headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: modelo, ...corpo }), signal: AbortSignal.timeout(prazo) });
      if (!r.ok) { const tipo = (await r.json().catch(() => null))?.error?.type; throw Object.assign(new Error('A IA recusou o pedido.'), { code: `http_${r.status}${/^[a-z_]{1,40}$/.test(tipo || '') ? `_${tipo}` : ''}` }); }
      return r.json();
    },
  },
});
/** "provedor:modelo"; sem provedor, é da Anthropic. */
export function partirModelo(m) { const x = /^([a-z][a-z0-9-]*):(.+)$/.exec(m); return x ? { provedor: x[1], modelo: x[2] } : { provedor: 'anthropic', modelo: m }; }
/** MODELO_IA_TRADUTOR no .env > modelo da ficha > MODELO_IA. */
export const modeloDe = (ag, env = process.env) => (ag && (env[`MODELO_IA_${ag.id.toUpperCase()}`] || ag.modelo)) || env.MODELO_IA || 'claude-haiku-5-5';
