// O único lugar que chama a IA: confere a cota antes, anota os tokens depois. Como falar com cada empresa fica em provedores.js.
import { erro, diaLocal } from './util.js';
import { criarRegistro } from './registro.js';
import { criarProvedores, partirModelo, modeloDe } from './provedores.js';

const PARTE = { dono: 1, morador: 0.5, visitante: 0.2, crianca: 0.2, leitura: 0.1 }, DOS_OUTROS = 0.8, JUNTAS = 2, LETRAS_HISTORICO = 6000;
/** Cabe mais "pede" no dia? O teto é da casa; cada papel tem a sua fatia, e 20% só o dono usa. Sem papel (uso interno), vale só o teto. */
export function cabe({ teto, papel = null, total, meu = 0, outros = 0, pede = 1 }) {
  if (total + pede > teto) return false; if (!papel || papel === 'dono') return true;
  return meu + pede <= Math.max(1, Math.round(teto * (PARTE[papel] || 0))) && outros + pede <= Math.floor(teto * DOS_OUTROS);
}
/** Conta de padaria (português dá perto de 3,5 letras por token): serve quando a resposta não vem com o número de verdade. */
export const estimar = (x) => Math.ceil((typeof x === 'string' ? x : JSON.stringify(x)).length / 3.5);
/** Os turnos mais novos que cabem no orçamento, sempre inteiros (pergunta e resposta). */
export function recortar(turnos, letras = LETRAS_HISTORICO) {
  const l = []; let n = 0; for (const t of turnos.toReversed()) { n += t.eu.length + t.ela.length; if (n > letras) break; l.unshift(t); } return l;
}

export function criarIA({ db, env = process.env, url, registro = criarRegistro(), provedores = criarProvedores({ env, ...(url ? { url } : {}) }) }) {
  const andando = new Map(); // pessoa -> perguntas em andamento
  function temCota(pessoa) {
    const u = db.um("SELECT COALESCE(SUM(u.chamadas),0) total, COALESCE(SUM(CASE WHEN u.pessoa=? THEN u.chamadas END),0) meu, COALESCE(SUM(CASE WHEN p.papel IS NOT 'dono' THEN u.chamadas END),0) outros FROM uso_ia_dia u LEFT JOIN pessoas p ON p.id=u.pessoa WHERE u.dia=? AND (u.agente='jarvis' OR u.agente LIKE 'jarvis:%')", pessoa.id, diaLocal());
    return cabe({ teto: Number(env.IA_PEDIDOS_POR_DIA || 150), papel: pessoa.papel, ...u });
  }
  /** Uma chamada. "jarvis" e "jarvis:<agente>" gastam a mesma cota de conversa; a análise tem o limite dela. */
  async function chamar({ pessoa, agente = 'jarvis', modelo: pedido = modeloDe(null, env), prazo = 60000, ...corpo }) {
    const { provedor, modelo } = partirModelo(pedido), p = Object.hasOwn(provedores, provedor) ? provedores[provedor] : null; if (!p) throw erro(501, `Esta central ainda não sabe usar o provedor "${provedor}". Confira o modelo no arquivo .env.`); if (!p.ligado()) throw erro(501, 'A IA ainda não está ligada.');
    if (/^jarvis(:|$)/.test(agente) && !temCota(pessoa)) throw erro(429, 'Cheguei no limite de conversas de hoje. Os comandos simples continuam funcionando.');
    const k = [diaLocal(), pessoa.id, agente, modelo], soma = (falhas, entrada, saida) => db.rodar('UPDATE uso_ia_dia SET falhas=falhas+?,entrada=entrada+?,saida=saida+? WHERE dia=? AND pessoa=? AND agente=? AND modelo=?', falhas, entrada, saida, ...k);
    // Conta antes de chamar: pedidos ao mesmo tempo não passam juntos pela última vaga.
    db.rodar('INSERT INTO uso_ia_dia (dia,pessoa,agente,modelo,chamadas,estimada) VALUES (?,?,?,?,1,?) ON CONFLICT(dia,pessoa,agente,modelo) DO UPDATE SET chamadas=chamadas+1,estimada=estimada+excluded.estimada', ...k, estimar(corpo));
    const t0 = Date.now(); let d; try {
      d = await p.pedir({ modelo, corpo, prazo }); registro.ok('ia', Date.now() - t0);
    } catch (e) { registro.falha('ia', e); soma(1, 0, 0); throw e; }
    const u = d?.usage || {}, n = (x) => (Number.isFinite(x) && x > 0 ? Math.round(x) : 0); soma(0, n(u.input_tokens) + n(u.cache_read_input_tokens) + n(u.cache_creation_input_tokens), n(u.output_tokens));
    return d;
  }
  return {
    chamar,
    /** null = pode usar; 'sem_chave' ou 'sem_provedor' dizem o que falta. */
    falta(pedido = modeloDe(null, env)) { const { provedor } = partirModelo(pedido); return !Object.hasOwn(provedores, provedor) ? 'sem_provedor' : provedores[provedor].ligado() ? null : 'sem_chave'; },
    modeloDe: (ag) => modeloDe(ag, env),
    /** No máximo duas perguntas por pessoa ao mesmo tempo; a terceira é recusada na hora. */
    async vez(pessoa, fn) {
      const n = andando.get(pessoa.id) || 0; if (n >= JUNTAS) throw erro(429, 'Ainda estou pensando no seu pedido anterior.'); andando.set(pessoa.id, n + 1);
      try { return await fn(); } finally { const x = andando.get(pessoa.id) - 1; if (x) andando.set(pessoa.id, x); else andando.delete(pessoa.id); }
    },
    limpar: () => db.rodar('DELETE FROM uso_ia_dia WHERE dia<?', diaLocal(new Date(Date.now() - 90 * 86400000))),
  };
}
