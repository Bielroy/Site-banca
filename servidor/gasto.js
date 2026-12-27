// O teto mensal do Claude, em dólares, contado aqui com os tokens que a própria Anthropic informa em cada resposta.
// Antes de chamar, o MÁXIMO que a chamada pode custar já entra no gasto; depois da resposta, fica só o custo real. Assim, várias ao mesmo tempo não furam o teto.
// Se a resposta não chegar (queda, demora), o máximo fica: a Anthropic pode ter cobrado. Guarda só números, nunca o que foi dito.
import { diaLocal } from './util.js';

// Dólares por milhão de tokens [entrada, saída], de platform.claude.com/docs/en/about-claude/pricing, lido em 27/12/2026. Preço muda: confira lá.
const PRECOS = { 'claude-haiku-5-5': [0.1, 0.5], 'claude-haiku-4-5': [1, 5], 'claude-sonnet-5-6': [2, 10], 'claude-sonnet-5-5': [2, 10], 'claude-sonnet-4-6': [3, 15], 'claude-opus-5-6': [4, 20], 'claude-opus-5-5': [4, 20] };
const CARO = [15, 75]; // modelo fora da lista conta como o mais caro: melhor parar cedo do que passar do teto
const LONGO = 100000, BUSCA = 1e7 /* US$ 0,01 por pesquisa, em nanodólares */, LEITURA = 40000; // LEITURA: palpite folgado de tokens que cada pesquisa traz
/** Nanodólares por token (inteiros, para a soma não errar centavos). Haiku 5.5 custa 5 vezes mais quando o pedido passa de 100 mil tokens. */
export function precoDe(modelo, entrada = 0) {
  const k = Object.keys(PRECOS).find((x) => modelo === x || modelo.startsWith(`${x}-`)), [e, s] = k ? PRECOS[k] : CARO, x = k === 'claude-haiku-5-5' && entrada > LONGO ? 5 : 1; return { entrada: e * 1000 * x, saida: s * 1000 * x };
}
const n = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
/** Custo real de uma resposta, ou null se ela veio sem os números. */
export function custoReal(modelo, u) {
  if (!u || !Number.isFinite(u.input_tokens) || !Number.isFinite(u.output_tokens)) return null;
  const nova = n(u.input_tokens), lida = n(u.cache_read_input_tokens), hora = n(u.cache_creation?.ephemeral_1h_input_tokens), escrita = Math.max(0, n(u.cache_creation_input_tokens) - hora), p = precoDe(modelo, nova + lida + hora + escrita);
  return Math.ceil(p.entrada * (nova + lida * 0.1 + escrita * 1.25 + hora * 2) + p.saida * n(u.output_tokens) + BUSCA * n(u.server_tool_use?.web_search_requests));
}
/** O máximo que a chamada pode custar. Um token tem pelo menos um byte, então os bytes do pedido são um limite folgado da entrada. */
export function custoMaximo(modelo, corpo) {
  const buscas = (corpo.tools || []).reduce((s, t) => s + (/^web_search/.test(t.type || '') ? n(t.max_uses) || 5 : 0), 0), entrada = Buffer.byteLength(JSON.stringify(corpo)) + 1000 + buscas * LEITURA, p = precoDe(modelo, entrada);
  return Math.ceil(p.entrada * entrada + p.saida * n(corpo.max_tokens) + BUSCA * buscas);
}
/** "2", "2.50" ou "2,50". Vazio ou estranho vale 1; zero desliga o Claude. */
export function lerTeto(v) { const t = String(v ?? '').trim().replace(',', '.'), x = Number(t); return t && Number.isFinite(x) && x >= 0 ? x : 1; }

export function criarGasto({ db, env = process.env, agora = () => new Date() }) {
  const mes = () => diaLocal(agora()).slice(0, 7), teto = () => Math.floor(lerTeto(env.TETO_HAIKU_USD) * 1e9); let ultimo = null;
  const soma = (m, provedor, c) => db.rodar('INSERT INTO gasto_ia_mes (mes,provedor,chamadas,respostas,falhas,nano,incerto) VALUES (?,?,?,?,?,?,?) ON CONFLICT(mes,provedor) DO UPDATE SET chamadas=chamadas+excluded.chamadas,respostas=respostas+excluded.respostas,falhas=falhas+excluded.falhas,nano=nano+excluded.nano,incerto=incerto+excluded.incerto', m, provedor, c.chamadas || 0, c.respostas || 0, c.falhas || 0, c.nano || 0, c.incerto || 0);
  const usado = (m = mes()) => db.um("SELECT COALESCE(SUM(nano),0) x FROM gasto_ia_mes WHERE mes=? AND provedor='anthropic'", m).x;
  return {
    acabou: () => usado() >= teto(),
    /**
     * Anota a chamada antes de ela sair. Para o Claude, devolve null se o máximo dela não couber no que falta do teto.
     * O acerto volta para o mês em que a chamada SAIU, mesmo que a resposta chegue depois da virada.
     */
    abrir(provedor, modelo, corpo) {
      const m = mes(), max = provedor === 'anthropic' ? custoMaximo(modelo, corpo) : 0;
      const coube = db.transacao(() => { if (max && usado(m) + max > teto()) return false; soma(m, provedor, { chamadas: 1, nano: max }); return true; }); if (!coube) return null;
      return {
        certo(uso) { const real = max ? custoReal(modelo, uso) : 0; soma(m, provedor, { respostas: 1, nano: real === null ? 0 : real - max, incerto: real === null ? max : 0 }); ultimo = { provedor, em: +agora() }; },
        /** recusada: a empresa respondeu com erro, sem gerar nada. Sem resposta nenhuma, o máximo continua contado. */
        falhou(recusada) { soma(m, provedor, { falhas: 1, nano: recusada ? -max : 0, incerto: recusada ? 0 : max }); },
      };
    },
    ver() {
      const m = mes(), g = usado(m), t = teto(), usd = (x) => Math.round(x / 1e5) / 1e4, l = Object.fromEntries(db.todos('SELECT provedor,chamadas,respostas,falhas,incerto FROM gasto_ia_mes WHERE mes=?', m).map((x) => [x.provedor, x])), de = (p) => ({ chamadas: l[p]?.chamadas || 0, respostas: l[p]?.respostas || 0, falhas: l[p]?.falhas || 0 });
      return { mes: m, teto: usd(t), gasto: usd(g), falta: usd(Math.max(0, t - g)), incerto: usd(l.anthropic?.incerto || 0), provedores: { anthropic: de('anthropic'), gemini: de('gemini') }, ultimo };
    },
  };
}
