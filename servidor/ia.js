// O único lugar que chama a IA: confere a cota e o teto antes, anota os tokens depois. Como falar com cada empresa fica em provedores.js.
// Duas portas de saída: chamar() é o Claude, que pode ver a casa; geral() é o Gemini, que só recebe pergunta geral e confere isso de novo antes de sair.
import { erro, diaLocal } from './util.js';
import { criarRegistro } from './registro.js';
import { criarProvedores, partirModelo, modeloDe } from './provedores.js';
import { criarGasto } from './gasto.js';
import { limpar } from '../comum/entender.js';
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
// Conferido em 28/12/2026 em ai.google.dev (pricing, thinking, choosing-a-model): os dois têm entrada e saída grátis e aceitam "minimal". O Flash-Lite é o mais rápido; o Helium pensa melhor.
const RAPIDO = 'gemini-3.5-flash-lite', FORTE = 'gemini-helium', PRAZO_SIMPLES = 7000, PRAZO_DIFICIL = 16000;
/** Por que a chamada falhou, numa palavra que a central sabe explicar. */
export function motivoDe(e) {
  const t = e?.tipo || '', h = e?.http; if (e?.name === 'AbortError' || e?.code === 'cancelado') return 'cancelado'; if (e?.name === 'TimeoutError') return 'demorou';
  if (h === 401 || /api_key|authentication|unauthenticated/.test(t)) return 'chave'; if (h === 402 || h === 403 || t === 'failed_precondition') return 'projeto'; if (h === 429) return 'pausa'; if (h === 404) return 'modelo'; if (h >= 500) return 'fora'; if (h) return 'pedido';
  return e?.name === 'TypeError' ? 'rede' : 'outro'; // o fetch do Node avisa queda de rede com TypeError
}
export const PAUSAS = ['chave', 'projeto', 'pausa', 'demorou', 'fora', 'modelo', 'rede'];
export function criarIA({ db, env = process.env, url, urlGemini, agora = () => new Date(), registro = criarRegistro(), provedores = criarProvedores({ env, ...(url ? { url } : {}), ...(urlGemini ? { urlGemini } : {}) }) }) {
  const gasto = criarGasto({ db, env, agora }), descanso = { ate: 0, motivo: null }, modelos = new Map(), semSaldo = { ate: 0, motivo: 'saldo' }; // semSaldo: a conta da Anthropic está sem crédito, tenta de novo em 1 hora
  // descanso: vale para o Gemini todo (chave recusada, sem rede). modelos: cada modelo tem a própria cota e a própria pausa.
  const andando = new Map(); // pessoa -> perguntas em andamento
  function temCota(pessoa) {
    const u = db.um("SELECT COALESCE(SUM(u.chamadas),0) total, COALESCE(SUM(CASE WHEN u.pessoa=? THEN u.chamadas END),0) meu, COALESCE(SUM(CASE WHEN p.papel IS NOT 'dono' THEN u.chamadas END),0) outros FROM uso_ia_dia u LEFT JOIN pessoas p ON p.id=u.pessoa WHERE u.dia=? AND (u.agente='jarvis' OR u.agente LIKE 'jarvis:%')", pessoa.id, diaLocal());
    return cabe({ teto: Number(env.IA_PEDIDOS_POR_DIA || 150), papel: pessoa.papel, ...u });
  }
  /** O miolo comum: cota do dia, teto do mês, a chamada e as anotações. */
  async function sair({ provedor, modelo, rotulo, pessoa, agente, prazo, corpo, sinal }) {
    if (/^jarvis(:|$)/.test(agente) && !temCota(pessoa)) throw erro(429, 'Cheguei no limite de conversas de hoje. Os comandos simples continuam funcionando.', { motivo: 'cota' });
    const conta = gasto.abrir(provedor, modelo, corpo); if (!conta) throw erro(429, 'A IA chegou ao limite de gasto deste mês. Os comandos simples continuam funcionando.', { motivo: 'teto' });
    const area = provedor === 'gemini' ? 'gemini' : 'ia', k = [diaLocal(), pessoa.id, agente, rotulo], soma = (falhas, entrada, saida) => db.rodar('UPDATE uso_ia_dia SET falhas=falhas+?,entrada=entrada+?,saida=saida+? WHERE dia=? AND pessoa=? AND agente=? AND modelo=?', falhas, entrada, saida, ...k);
    // Conta antes de chamar: pedidos ao mesmo tempo não passam juntos pela última vaga.
    db.rodar('INSERT INTO uso_ia_dia (dia,pessoa,agente,modelo,chamadas,estimada) VALUES (?,?,?,?,1,?) ON CONFLICT(dia,pessoa,agente,modelo) DO UPDATE SET chamadas=chamadas+1,estimada=estimada+excluded.estimada', ...k, estimar(corpo));
    const t0 = Date.now(); let d; try {
      d = await provedores[provedor].pedir({ modelo, corpo, prazo, sinal }); registro.ok(area, Date.now() - t0);
    } catch (e) {
      if (sinal?.aborted) { conta.falhou(false); throw Object.assign(new Error('Cancelado.'), { code: 'cancelado' }); } // a pessoa já pediu outra coisa: não é defeito
      conta.falhou(!!e.recusada); if (provedor === 'anthropic') { const m = e.semSaldo ? 'saldo' : motivoDe(e) === 'chave' ? 'chave' : null; if (m) Object.assign(semSaldo, { ate: Date.now() + 3600000, motivo: m }); } registro.falha(area, e); soma(1, 0, 0); throw e;
    }
    conta.certo(d?.usage); const u = d?.usage || {}, n = (x) => (Number.isFinite(x) && x > 0 ? Math.round(x) : 0); soma(0, n(u.input_tokens) + n(u.cache_read_input_tokens) + n(u.cache_creation_input_tokens), n(u.output_tokens));
    return d;
  }
  /** Uma chamada ao Claude. "jarvis" e "jarvis:<agente>" gastam a mesma cota de conversa; a análise tem o limite dela. O teto do mês vale para todas. */
  async function chamar({ pessoa, agente = 'jarvis', modelo: pedido = modeloDe(null, env), prazo = 60000, sinal, ...corpo }) {
    const { provedor, modelo } = partirModelo(pedido), f = falta(pedido);
    if (f === 'sem_provedor') throw erro(501, `Esta central ainda não sabe usar o provedor "${provedor}". Confira o modelo no arquivo .env.`); if (f === 'so_geral') throw erro(501, 'O Gemini só recebe pergunta geral. Em MODELO_IA, no arquivo .env, use um modelo Claude.'); if (f === 'sem_chave') throw erro(501, 'A IA ainda não está ligada.'); if (f === 'chave') throw erro(429, 'A chave da IA foi recusada. Os comandos simples continuam funcionando.', { motivo: 'chave' }); if (f === 'saldo') throw erro(429, 'A conta da IA está sem saldo. Os comandos simples continuam funcionando.', { motivo: 'saldo' });
    return sair({ provedor, modelo, rotulo: modelo, pessoa, agente, prazo, corpo, sinal });
  }
  /** null = pode usar. 'sem_chave', 'sem_provedor', 'so_geral' (puseram o Gemini como modelo de um agente) e 'teto' dizem o que falta. */
  function falta(pedido = modeloDe(null, env)) {
    const { provedor } = partirModelo(pedido); if (provedor === 'gemini') return 'so_geral'; if (!Object.hasOwn(provedores, provedor)) return 'sem_provedor';
    return !provedores[provedor].ligado() ? 'sem_chave' : provedor === 'anthropic' && gasto.acabou() ? 'teto' : provedor === 'anthropic' && Date.now() < semSaldo.ate ? semSaldo.motivo : null;
  }

  const escolhido = () => { const m = env.MODELO_GEMINI?.trim(); return m === FORTE ? '' : m; }; // o Helium vinha escrito no .env de exemplo: ali ele não foi uma escolha
  const MODELOS = () => { const m = escolhido(); return [...new Set([...(m ? [m] : []), RAPIDO, FORTE])]; };
  /** Os modelos que podem tentar agora, na ordem. Pergunta curta começa pelo rápido; receita e comparação, pelo que pensa melhor. O do .env vem sempre primeiro. */
  const fila = (dificil) => { const l = MODELOS(), m = escolhido(); return (dificil && !m ? l.toReversed() : l).filter((x) => !(Date.now() < modelos.get(x)?.ate)); };
  function descansar(modelo, e) {
    const m = motivoDe(e), agoraMs = Date.now(); if (['chave', 'projeto'].includes(m)) return void Object.assign(descanso, { ate: agoraMs + 3600000, motivo: m }); // não insiste a cada frase: tenta de novo em uma hora, ou ao reiniciar
    if (m === 'rede') return void Object.assign(descanso, { ate: agoraMs + 10000, motivo: m }); if (!['pausa', 'modelo', 'fora', 'demorou'].includes(m)) return;
    const n = (modelos.get(modelo)?.n || 0) + 1, dura = m === 'modelo' ? 6 * 3600000 : m === 'pausa' ? (e.tipo === 'quota_exceeded' ? 1800000 : Math.min(1800000, 60000 * 2 ** (n - 1))) : Math.min(600000, 20000 * 2 ** (n - 1)); modelos.set(modelo, { ate: agoraMs + dura, motivo: m, n });
  }
  /** Por que o Gemini está fora para esta pessoa? null = pode. Os termos do Google proíbem serviço que menor de 18 possa usar: com um acesso de criança valendo, ele fica fora para todos. */
  function semGemini(pessoa = null) {
    if (!env.GEMINI_API_KEY?.trim()) return 'sem_chave'; if (!provedores.gemini?.ligado()) return 'desligado';
    if (db.um("SELECT 1 x FROM pessoas WHERE papel='crianca' AND removida=0 AND (vence IS NULL OR vence>?)", Date.now())) return 'crianca';
    if (pessoa && !PAPEL_GEMINI.includes(pessoa.papel)) return 'papel'; if (Date.now() < descanso.ate) return descanso.motivo;
    const l = fila(false); return l.length ? null : modelos.get(MODELOS()[0]).motivo;
  }
  const daCasa = (frase) => dadoDaCasa(frase, { pessoas: db.todos('SELECT nome FROM pessoas').map((x) => x.nome), aparelhos: db.todos('SELECT nome,comodo FROM aparelhos').flatMap((x) => [x.nome, x.comodo || '']) });
  /** As falas que o Gemini pode ver de novo: só as últimas que ele mesmo respondeu. */
  const doGemini = (turnos) => turnos.slice(turnos.findLastIndex((t) => !t.gemini) + 1);
  /** Quem tenta responder esta frase, na ordem. Lista vazia: "falta" diz por quê, e a central responde sem IA. */
  function rota({ pessoa, frase, ag = null, turnos = [], soClaude = false, local = false }) {
    const claude = falta(modeloDe(ag, env)), fora = semGemini(pessoa);
    const casa = soClaude || local || ag?.ferramentas.includes('prever_tempo') || !!daCasa(frase) || (seguimento(frase) && turnos.length > 0 && !turnos.at(-1).gemini), l = ordem({ claude: !claude, gemini: !fora && !casa, dificil: complexa(frase) });
    return { ordem: l, falta: l.length ? null : claude === 'sem_chave' && (!fora || PAUSAS.includes(fora)) ? (casa ? 'privado' : fora) : claude };
  }
  /** Uma chamada ao Gemini. A última conferência é aqui, com os nomes do banco: se algo da casa chegou até este ponto, não sai. */
  async function geral({ pessoa, ag, frase, antes = [], ferramentas = [], volta = [], sinal = null, montar = false }) {
    const fora = semGemini(pessoa); if (fora) throw Object.assign(new Error('Gemini fora.'), { code: `gemini_${fora}` }); if ([frase, ...antes.map((t) => t.eu)].some(daCasa)) throw Object.assign(new Error('Tem dado da casa.'), { code: 'gemini_barrado' });
    const system = `Você é uma assistente de voz. Fale português do Brasil, curto e natural, como numa conversa em voz alta: uma ou duas frases, sem listas nem símbolos.
Seu papel: ${ag.id === 'casa' ? 'responder perguntas gerais' : ag.faz}. Jeito: ${ag.jeito}.
Você não mexe em nada e não pesquisa na internet: nunca diga que fez algo. Se a resposta depender de um fato recente, diga que pode estar desatualizada. Não peça dados pessoais. Não dê conselho médico.${ferramentas.length ? '\nPara receita, conserto ou como fazer, use explicar_em_cena em vez de texto. Se envolver eletricidade, gás ou altura, o primeiro passo é o cuidado; se for perigoso para quem não é do ramo, diga para chamar um profissional.' : ''}`;
    const messages = [...antes.flatMap((t) => [{ role: 'user', content: t.eu }, { role: 'assistant', content: t.ela }]), { role: 'user', content: frase }, ...volta], dificil = montar || complexa(frase), l = fila(dificil); let ultima = null;
    for (const [i, modelo] of l.slice(0, 2).entries()) try { // o segundo só entra se o primeiro RECUSOU na hora (404, 429, 5xx). Numa pergunta curta, também se demorou
      const pensar = [RAPIDO, FORTE].includes(modelo) && !dificil ? 'minimal' : 'low', d = await sair({ provedor: 'gemini', modelo, rotulo: `gemini:${modelo}`, pessoa, agente: ag.id === 'casa' ? 'jarvis' : `jarvis:${ag.id}`, prazo: dificil ? PRAZO_DIFICIL : PRAZO_SIMPLES, sinal, corpo: { max_tokens: dificil ? 3500 : 1500, pensar, system: montar ? 'Você monta objetos com peças simples. Responda só usando montar_forma, com um objeto fácil de reconhecer.' : system, messages, ...(ferramentas.length ? { tools: ferramentas } : {}) } }); modelos.delete(modelo); return d;
    } catch (e) { ultima = e; descansar(modelo, e); if (i || !['modelo', 'pausa', 'fora', ...(dificil ? [] : ['demorou'])].includes(motivoDe(e))) throw e; }
    throw ultima || Object.assign(new Error('Gemini em pausa.'), { code: 'gemini_pausa' });
  }
  return {
    chamar, geral, rota, falta, doGemini, daCasa,
    /** Cita alguém ou algum aparelho daqui? Para o texto que a IA devolveu. */
    citaNomes: (texto) => { const t = ` ${limpar(texto).replace(/[^a-z0-9]+/g, ' ')} `; return [...db.todos('SELECT nome FROM pessoas'), ...db.todos('SELECT nome FROM aparelhos')].some(({ nome }) => { const n = limpar(nome).replace(/[^a-z0-9]+/g, ' ').trim(); return [n, n.split(' ')[0]].some((x, i) => x.length > (i ? 3 : 1) && t.includes(` ${x} `)); }); },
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
