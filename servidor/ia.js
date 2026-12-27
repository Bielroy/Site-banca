// O único lugar que chama a IA: confere a cota e o teto antes, anota os tokens depois. Como falar com cada empresa fica em provedores.js.
// Duas portas de saída: chamar() é o Claude, que pode ver a casa; geral() é o Gemini, que só recebe pergunta geral e confere isso de novo antes de sair.
import { erro, diaLocal } from './util.js';
import { criarRegistro } from './registro.js';
import { criarProvedores, partirModelo, modeloDe } from './provedores.js';
import { criarGasto } from './gasto.js';
import { dadoDaCasa, complexa, seguimento, ordem } from '../comum/roteador.js';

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

const PAPEL_GEMINI = ['dono', 'morador']; // nunca criança, visitante ou só ver
export function criarIA({ db, env = process.env, url, urlGemini, agora = () => new Date(), registro = criarRegistro(), provedores = criarProvedores({ env, ...(url ? { url } : {}), ...(urlGemini ? { urlGemini } : {}) }) }) {
  const gasto = criarGasto({ db, env, agora }), pausa = { ate: 0, n: 0 }, semSaldo = { ate: 0 }; // semSaldo: a conta da Anthropic está sem crédito, tenta de novo em 1 hora
  // pausa: o Gemini disse que a cota grátis acabou
  const andando = new Map(); // pessoa -> perguntas em andamento
  function temCota(pessoa) {
    const u = db.um("SELECT COALESCE(SUM(u.chamadas),0) total, COALESCE(SUM(CASE WHEN u.pessoa=? THEN u.chamadas END),0) meu, COALESCE(SUM(CASE WHEN p.papel IS NOT 'dono' THEN u.chamadas END),0) outros FROM uso_ia_dia u LEFT JOIN pessoas p ON p.id=u.pessoa WHERE u.dia=? AND (u.agente='jarvis' OR u.agente LIKE 'jarvis:%')", pessoa.id, diaLocal());
    return cabe({ teto: Number(env.IA_PEDIDOS_POR_DIA || 150), papel: pessoa.papel, ...u });
  }
  /** O miolo comum: cota do dia, teto do mês, a chamada e as anotações. */
  async function sair({ provedor, modelo, rotulo, pessoa, agente, prazo, corpo }) {
    if (/^jarvis(:|$)/.test(agente) && !temCota(pessoa)) throw erro(429, 'Cheguei no limite de conversas de hoje. Os comandos simples continuam funcionando.', { motivo: 'cota' });
    const conta = gasto.abrir(provedor, modelo, corpo); if (!conta) throw erro(429, 'A IA chegou ao limite de gasto deste mês. Os comandos simples continuam funcionando.', { motivo: 'teto' });
    const area = provedor === 'gemini' ? 'gemini' : 'ia', k = [diaLocal(), pessoa.id, agente, rotulo], soma = (falhas, entrada, saida) => db.rodar('UPDATE uso_ia_dia SET falhas=falhas+?,entrada=entrada+?,saida=saida+? WHERE dia=? AND pessoa=? AND agente=? AND modelo=?', falhas, entrada, saida, ...k);
    // Conta antes de chamar: pedidos ao mesmo tempo não passam juntos pela última vaga.
    db.rodar('INSERT INTO uso_ia_dia (dia,pessoa,agente,modelo,chamadas,estimada) VALUES (?,?,?,?,1,?) ON CONFLICT(dia,pessoa,agente,modelo) DO UPDATE SET chamadas=chamadas+1,estimada=estimada+excluded.estimada', ...k, estimar(corpo));
    const t0 = Date.now(); let d; try {
      d = await provedores[provedor].pedir({ modelo, corpo, prazo }); registro.ok(area, Date.now() - t0);
    } catch (e) { conta.falhou(!!e.recusada); if (e.semSaldo) semSaldo.ate = Date.now() + 3600000; registro.falha(area, e); soma(1, 0, 0); throw e; }
    conta.certo(d?.usage); const u = d?.usage || {}, n = (x) => (Number.isFinite(x) && x > 0 ? Math.round(x) : 0); soma(0, n(u.input_tokens) + n(u.cache_read_input_tokens) + n(u.cache_creation_input_tokens), n(u.output_tokens));
    return d;
  }
  /** Uma chamada ao Claude. "jarvis" e "jarvis:<agente>" gastam a mesma cota de conversa; a análise tem o limite dela. O teto do mês vale para todas. */
  async function chamar({ pessoa, agente = 'jarvis', modelo: pedido = modeloDe(null, env), prazo = 60000, ...corpo }) {
    const { provedor, modelo } = partirModelo(pedido), f = falta(pedido);
    if (f === 'sem_provedor') throw erro(501, `Esta central ainda não sabe usar o provedor "${provedor}". Confira o modelo no arquivo .env.`); if (f === 'so_geral') throw erro(501, 'O Gemini só recebe pergunta geral. Em MODELO_IA, no arquivo .env, use um modelo Claude.'); if (f === 'sem_chave') throw erro(501, 'A IA ainda não está ligada.'); if (f === 'saldo') throw erro(429, 'A conta da IA está sem saldo. Os comandos simples continuam funcionando.', { motivo: 'saldo' });
    return sair({ provedor, modelo, rotulo: modelo, pessoa, agente, prazo, corpo });
  }
  /** null = pode usar. 'sem_chave', 'sem_provedor', 'so_geral' (puseram o Gemini como modelo de um agente) e 'teto' dizem o que falta. */
  function falta(pedido = modeloDe(null, env)) {
    const { provedor } = partirModelo(pedido); if (provedor === 'gemini') return 'so_geral'; if (!Object.hasOwn(provedores, provedor)) return 'sem_provedor';
    return !provedores[provedor].ligado() ? 'sem_chave' : provedor === 'anthropic' && gasto.acabou() ? 'teto' : provedor === 'anthropic' && Date.now() < semSaldo.ate ? 'saldo' : null;
  }

  /** Por que o Gemini está fora para esta pessoa? null = pode. Os termos do Google proíbem serviço que menor de 18 possa usar: com um acesso de criança valendo, ele fica fora para todos. */
  function semGemini(pessoa = null) {
    if (!env.GEMINI_API_KEY?.trim()) return 'sem_chave'; if (!provedores.gemini?.ligado()) return 'desligado';
    if (db.um("SELECT 1 x FROM pessoas WHERE papel='crianca' AND removida=0 AND (vence IS NULL OR vence>?)", Date.now())) return 'crianca';
    if (pessoa && !PAPEL_GEMINI.includes(pessoa.papel)) return 'papel'; return Date.now() < pausa.ate ? 'pausa' : null;
  }
  const daCasa = (frase) => dadoDaCasa(frase, { pessoas: db.todos('SELECT nome FROM pessoas').map((x) => x.nome), aparelhos: db.todos('SELECT nome,comodo FROM aparelhos').flatMap((x) => [x.nome, x.comodo || '']) });
  /** As falas que o Gemini pode ver de novo: só as últimas que ele mesmo respondeu. */
  const doGemini = (turnos) => turnos.slice(turnos.findLastIndex((t) => !t.gemini) + 1);
  /** Quem tenta responder esta frase, na ordem. Lista vazia: "falta" diz por quê, e a central responde sem IA. */
  function rota({ pessoa, frase, ag = null, turnos = [], soClaude = false }) {
    const claude = falta(modeloDe(ag, env)), fora = semGemini(pessoa);
    const casa = soClaude || ag?.ferramentas.includes('prever_tempo') || !!daCasa(frase) || (seguimento(frase) && turnos.length > 0 && !turnos.at(-1).gemini), l = ordem({ claude: !claude, gemini: !fora && !casa, dificil: complexa(frase) });
    return { ordem: l, falta: l.length ? null : claude === 'sem_chave' && !fora ? 'privado' : claude === 'sem_chave' && fora === 'pausa' ? 'pausa' : claude };
  }
  /** Uma chamada ao Gemini. A última conferência é aqui, com os nomes do banco: se algo da casa chegou até este ponto, não sai. */
  async function geral({ pessoa, ag, frase, antes = [], ferramentas = [], volta = [] }) {
    const fora = semGemini(pessoa); if (fora) throw Object.assign(new Error('Gemini fora.'), { code: `gemini_${fora}` }); if ([frase, ...antes.map((t) => t.eu)].some(daCasa)) throw Object.assign(new Error('Tem dado da casa.'), { code: 'gemini_barrado' });
    const system = `Você é uma assistente de voz. Fale português do Brasil, curto e natural, como numa conversa em voz alta: uma ou duas frases, sem listas nem símbolos.
Seu papel: ${ag.id === 'casa' ? 'responder perguntas gerais' : ag.faz}. Jeito: ${ag.jeito}.
Você não mexe em nada e não pesquisa na internet: nunca diga que fez algo. Se a resposta depender de um fato recente, diga que pode estar desatualizada. Não peça dados pessoais. Não dê conselho médico.${ferramentas.length ? '\nPara receita, conserto ou como fazer, use explicar_em_cena em vez de texto. Se envolver eletricidade, gás ou altura, o primeiro passo é o cuidado; se for perigoso para quem não é do ramo, diga para chamar um profissional.' : ''}`;
    const messages = [...antes.flatMap((t) => [{ role: 'user', content: t.eu }, { role: 'assistant', content: t.ela }]), { role: 'user', content: frase }, ...volta], modelo = env.MODELO_GEMINI?.trim() || 'gemini-helium';
    try { const d = await sair({ provedor: 'gemini', modelo, rotulo: `gemini:${modelo}`, pessoa, agente: ag.id === 'casa' ? 'jarvis' : `jarvis:${ag.id}`, prazo: 25000, corpo: { max_tokens: 3500, system, messages, ...(ferramentas.length ? { tools: ferramentas } : {}) } }); pausa.n = 0; return d; } catch (e) {
      if (e.http === 429) pausa.ate = Date.now() + (e.tipo === 'quota_exceeded' ? 1800000 : Math.min(1800000, 60000 * 2 ** pausa.n++)); throw e; // cota do dia: meia hora. Por minuto: 1, 2, 4... minutos
    }
  }
  return {
    chamar, geral, rota, falta, doGemini,
    /** Para o dono: quem respondeu, gasto e teto do mês. Só números. */
    diagnostico: () => ({ ...gasto.ver(), claude: falta(), gemini: semGemini() }),
    modeloDe: (ag) => modeloDe(ag, env),
    /** No máximo duas perguntas por pessoa ao mesmo tempo; a terceira é recusada na hora. */
    async vez(pessoa, fn) {
      const n = andando.get(pessoa.id) || 0; if (n >= JUNTAS) throw erro(429, 'Ainda estou pensando no seu pedido anterior.'); andando.set(pessoa.id, n + 1);
      try { return await fn(); } finally { const x = andando.get(pessoa.id) - 1; if (x) andando.set(pessoa.id, x); else andando.delete(pessoa.id); }
    },
    limpar: () => db.rodar('DELETE FROM uso_ia_dia WHERE dia<?', diaLocal(new Date(Date.now() - 90 * 86400000))),
  };
}
