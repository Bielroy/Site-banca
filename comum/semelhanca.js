// Semelhança: cada frase vira um ponto num espaço de palavras e pedaços de palavra, e a mais perto diz o que a pessoa quis.
// É conta (TF-IDF e cosseno), não um modelo de IA: não aprende sozinho, não inventa frase e roda sem internet.
// Só SUGERE. Quem decide o que fazer com a sugestão é servidor/palpite.js, e ação em aparelho sempre passa por um "sim".
import { limpar, NEGACAO } from './entender.js';
import { INTENCOES, VAGAS, exemplosDaBase } from './exemplos.js';

const GIRIA = { vc: 'voce', ce: 'voce', cê: 'voce', ocê: 'voce', oce: 'voce', tu: 'voce', vcs: 'voces', ta: 'esta', tah: 'esta', to: 'estou', tou: 'estou', tava: 'estava', tao: 'estao', pra: 'para', pro: 'para', pras: 'para', pros: 'para', q: 'que', oq: 'que', oque: 'que', pq: 'porque', eh: 'e', n: 'nao', nn: 'nao', naum: 'nao', num: 'nao', hj: 'hoje', oje: 'hoje', agr: 'agora', mt: 'muito', mto: 'muito', mta: 'muito', mo: 'muito', td: 'tudo', tb: 'tambem', tbm: 'tambem', kd: 'cade', qto: 'quanto', qnto: 'quanto', qt: 'quanto', hrs: 'horas', hr: 'hora', blz: 'beleza', vlw: 'valeu', obg: 'obrigado', msm: 'mesmo', aki: 'aqui', msg: 'mensagem', zap: 'whatsapp', zapzap: 'whatsapp', fds: 'fimdesemana', afim: 'fim', ne: '', viu: '', uai: '', oxe: '', mano: '', cara: '', po: '', entao: '', ai: '', ei: '', o: '', a: '', os: '', as: '', um: '', uma: '', uns: '', umas: '', de: '', do: '', da: '', dos: '', das: '', e: '', eu: '', me: '', se: '', favor: '', por: '' };
const JUNTAS = [[/\bfi(m|nal) de semana\b/g, 'fimdesemana'], [/\bar[ -]?condicionado\b|\bcondicionado\b|\bsplit\b/g, 'ar'], [/\bguarda[ -]?chuva\b|\bsombrinha\b/g, 'guardachuva'], [/\b(conta|gasto|consumo|gastei|gastando|gastou|fatura|pag\w+|quanto|menos) (?:muita |muito |demais |de |com )*(luz|energia|eletricidade)\b/g, '$1 energia'], [/\bdar? pra\b/g, 'da para'], [/\bbom dia\b|\bboa tarde\b/g, ' ']];
// Palavras que querem dizer o mesmo aqui dentro. A primeira é a que vale.
const IGUAIS = ['tv teve televisao televisor telinha telona telao tevezona', 'liga ligar ligue ligo ascende ascender acende acender acenda ativa ativar aciona acionar', 'desliga desligar desligue desligo apaga apagar apague apago desativa encerra encerrar', 'ligado ligada ligados ligadas aceso acesa acesos acesas funcionando', 'desligado desligada desligados apagado apagada', 'luz luzes lampada lampadas abajur', 'geladeira refrigerador freezer', 'camera cameras', 'volume som barulho audio', 'aumenta aumentar sobe subir levanta levantar', 'diminui diminuir abaixa abaixar baixa baixar reduz reduzir maneira', 'alto alta altos', 'baixo baixinho baixa', 'chuva chover chove chovendo chuvarada garoa garoando temporal tempestade toro', 'tempo clima previsao', 'calor calorao quente quentinho abafado abafada', 'frio friozinho fria gelado gelada geladinho gelo', 'gasto gastos gastar gastei gastou gastando gasta gastamos consumo consumir consumi consumiu consumindo consome', 'energia eletricidade kwh', 'economizar economizo economia poupar', 'roupa roupas', 'janela janelas', 'estender pendurar estendo penduro varal', 'receita receitas', 'rotina rotinas automacao automacoes', 'habitos costumes', 'mostra mostrar mostre projeta projetar passa', 'bota botar bote coloca colocar coloque poe por ponha joga', 'quero queria', 'ver olhar assistir vendo assistindo olha espiar espia vejo', 'ouvir escutar ouvindo escutando ouve escuta', 'musica musicas musiquinha playlist', 'piada piadinha piadas anedota', 'obrigado obrigada obrigadao brigado brigada brigadao', 'triste tristinho tristinha', 'aberta aberto abertas abertos', 'fechada fechado fechadas', 'escuro escura escurinho escuridao breu', 'garagem portao', 'aparelho aparelhos', 'semana semanas', 'grau graus', 'fala falar fale diz diga conta contar', 'hora horas', 'esta estao estamos', 'voce voces', 'faz fazer faco', 'filme filmes', 'youtube iutube iutubi yutube', 'netflix netflics netiflix', 'legal bacana massa show', 'ajuda ajudar ajude', 'serve servem'];
const RAIZ = new Map(IGUAIS.flatMap((l) => { const p = l.split(' '); return p.map((x) => [x, p[0]]); }));
/** Frase -> palavras que contam, já sem acento, gíria e palavrinha solta. */
export function palavras(f) {
  let t = limpar(f).replace(/[^a-z0-9 ]/g, ' ').replace(/([a-z])\1{2,}/g, '$1').replace(/\s+/g, ' ').trim(); for (const [r, p] of JUNTAS) t = t.replace(r, p);
  return t.split(' ').map((w) => (Object.hasOwn(GIRIA, w) ? GIRIA[w] : w)).filter(Boolean).map((w) => (/^\d+$/.test(w) ? '#' : RAIZ.get(w) || w));
}
export const NEGA = { test: (t) => NEGACAO.test(limpar(t)) || /\bsem (?!vento|som)\b/.test(limpar(t)) };

const PALAVRA = 1, PAR = 0.55, PEDACO = 0.3, NOVA = 0.8;
/** Uma letra trocada, sobrando, faltando ou fora de lugar. */
function quase(a, b) { const d = a.length - b.length; if (d > 1 || d < -1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); }
function tracos(ws, poe) {
  for (let i = 0; i < ws.length; i++) { const w = ws[i]; poe(w, PALAVRA); if (i) poe(`${ws[i - 1]} ${w}`, PAR); if (w.length > 3) { const p = `<${w}>`; for (let k = 0; k + 3 <= p.length; k++) poe(`~${p.slice(k, k + 3)}`, PEDACO); } }
}

/** Monta o índice: para cada traço, em que exemplos ele aparece. Listas de números, não objetos: cabe num celular antigo. */
export function criarIndice(exemplos = exemplosDaBase()) {
  // Tudo em listas de números que crescem dobrando: guardar um Map por exemplo gastaria dezenas de MB só para montar.
  const num = new Map(), ids = [], chaves = new Set(), vistos = new Set(), m = new Map(); let dono = new Uint8Array(8192), fim = new Uint32Array(8193), tr = new Uint32Array(1 << 17), va = new Float32Array(1 << 17), N = 0, k = 0;
  const dobra = (x) => { const y = new x.constructor(x.length * 2); y.set(x); return y; }, soma1 = (t, p) => { let n = num.get(t); if (n === undefined) num.set(t, n = num.size); m.set(n, (m.get(n) || 0) + p); };
  for (const [f, id] of exemplos) {
    const ws = palavras(f), c = `${id}|${ws.join(' ')}`; if (!ws.length || vistos.has(c)) continue; vistos.add(c); let q = ids.indexOf(id); if (q < 0) q = ids.push(id) - 1; if (N + 1 >= dono.length) { dono = dobra(dono); fim = dobra(fim); }
    m.clear(); tracos(ws, soma1); while (k + m.size > tr.length) { tr = dobra(tr); va = dobra(va); } for (const [n, p] of m) { tr[k] = n; va[k++] = p; } dono[N] = q; fim[++N] = k; for (const w of ws) chaves.add(w);
  }
  vistos.clear(); const F = num.size, df = new Uint32Array(F + 1); for (let i = 0; i < k; i++) df[tr[i]]++;
  const idf = new Float32Array(F); for (let n = 0; n < F; n++) idf[n] = Math.log(1 + N / (df[n] + 1)); const novo = Math.log(1 + N / 2);
  const ini = new Uint32Array(F + 1); for (let n = 0; n < F; n++) ini[n + 1] = ini[n] + df[n]; const cab = ini.slice(), doc = new Uint16Array(k), peso = new Float32Array(k);
  for (let d = 0; d < N; d++) { let s = 0; for (let i = fim[d]; i < fim[d + 1]; i++) s += (va[i] * idf[tr[i]]) ** 2; s = Math.sqrt(s); for (let i = fim[d]; i < fim[d + 1]; i++) { const n = tr[i]; doc[cab[n]] = d; peso[cab[n]++] = va[i] * idf[n] / s; } }
  const porTamanho = new Map(); for (const w of chaves) if (w.length > 3) { const l = porTamanho.get(w.length); if (l) l.push(w); else porTamanho.set(w.length, [w]); }
  const donos = dono.slice(0, N), soma = new Float32Array(N);
  const arruma = (w) => { if (w.length < 5 || chaves.has(w)) return w; for (const n of [w.length, w.length - 1, w.length + 1]) for (const c of porTamanho.get(n) || []) if (quase(w, c)) return c; return w; };
  /** Frase -> [traço, peso] já com tamanho 1. Palavra que a base nunca viu pesa contra: é sinal de outro assunto. */
  function vetor(f) {
    const ws = palavras(f).map(arruma), m = new Map(); let fora = 0; tracos(ws, (t, p) => { const n = num.get(t); if (n === undefined) { if (p === PALAVRA) fora += (NOVA * novo) ** 2; else if (p === PAR) fora += (0.2 * novo) ** 2; } else m.set(n, (m.get(n) || 0) + p); });
    let s = fora; for (const [n, p] of m) { const v = p * idf[n]; m.set(n, v); s += v * v; } s = Math.sqrt(s) || 1; for (const [n, v] of m) m.set(n, v / s); return m;
  }
  return {
    exemplos: N, tracos: F, bytes: doc.byteLength + peso.byteLength + ini.byteLength + idf.byteLength + donos.byteLength, palavras, vetor,
    /** As intenções mais perto: [{ id, nota }], nota de 0 a 1. */
    buscar(f, max = 5) {
      const v = vetor(f); soma.fill(0); for (const [n, p] of v) for (let i = ini[n]; i < ini[n + 1]; i++) soma[doc[i]] += p * peso[i];
      const melhor = new Float32Array(ids.length); for (let d = 0; d < N; d++) if (soma[d] > melhor[donos[d]]) melhor[donos[d]] = soma[d];
      return [...melhor].map((nota, q) => ({ id: ids[q], nota })).filter((x) => x.nota > 0.05).sort((a, b) => b.nota - a.nota).slice(0, max);
    },
    /** Quão perto duas frases estão, sem passar pela base. Serve para o que a pessoa ensinou. */
    perto(a, b) { const x = a instanceof Map ? a : vetor(a), y = b instanceof Map ? b : vetor(b); let s = 0; for (const [n, p] of x) s += p * (y.get(n) || 0); return s; },
  };
}
/**
 * Um segundo espaço de pontos, vazio no começo, para o que a central aprende. Separado do de cima de propósito: aqui só há pergunta e resposta, nunca intenção da casa.
 * Cada frase entra ou sai sozinha, sem refazer o resto. O peso de cada traço (quanto mais raro, mais vale) é calculado na hora da busca.
 */
export function criarIndiceVivo() {
  const onde = new Map(), pontos = new Map(); // traço -> Map(ponto -> peso); ponto -> [[traço, peso]]
  const vetorDe = (t) => { const m = new Map(); tracos(limpar(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean), (x, p) => m.set(x, (m.get(x) || 0) + p)); return m; }, raro = (x) => Math.log(1 + pontos.size / ((onde.get(x)?.size || 0) + 1)) + 0.1;
  function tirar(id) { const l = pontos.get(id); if (!l) return false; for (const [x] of l) { const m = onde.get(x); m.delete(id); if (!m.size) onde.delete(x); } return pontos.delete(id); }
  return {
    por(id, texto) { tirar(id); const l = [...vetorDe(texto)]; pontos.set(id, l); for (const [x, p] of l) { const m = onde.get(x); if (m) m.set(id, p); else onde.set(x, new Map([[id, p]])); } }, tirar,
    /** Os pontos mais perto: [{ id, nota }], nota de 0 a 1. */
    buscar(texto, max = 5) {
      const v = [...vetorDe(texto)].map(([x, p]) => [x, p * raro(x)]), soma = new Map(); let q = 0; for (const [x, w] of v) { q += w * w; const m = onde.get(x); if (m) { const r = raro(x); for (const [id, p] of m) soma.set(id, (soma.get(id) || 0) + w * p * r); } } if (!q) return [];
      const fortes = [...soma].sort((a, b) => b[1] - a[1]).slice(0, 60); return fortes.map(([id, s]) => { let n = 0; for (const [x, p] of pontos.get(id)) n += (p * raro(x)) ** 2; return { id, nota: s / Math.sqrt(q * n) }; }).sort((a, b) => b.nota - a.nota).slice(0, max);
    },
    get tamanho() { return pontos.size; },
  };
}
let pronto = null;
/** O índice da base, montado uma vez, na primeira frase difícil (ou logo depois de ligar). */
export const indice = () => (pronto ||= criarIndice());

// Limiares escolhidos com as frases de AJUSTE de testes/frases.js. Subir = entende menos e erra menos.
export const CERTO = 0.72, TALVEZ = 0.45, PERTO = 0.36, FOLGA = 0.04;
const CITA = new Set(['tv', 'ar', 'luz', 'tomada', 'geladeira', 'camera', 'energia']);
const DES = /\b(desliga\w*|desligue|apaga\w*|apague|encerra\w*|desativa\w*)\b/, LIG = /\b(liga|ligar|ligue|acend\w+|ascend\w+|ativa\w*)\b/;
/**
 * Lê a frase por semelhança. Devolve { nivel, id, nota, perto }:
 *   certo: dá para RESPONDER direto (nunca vale para o que mexe em aparelho); talvez: pergunte; nada: não entendeu, e "perto" traz ideias.
 * serve(id): a intenção existe nesta casa para esta pessoa?
 */
export function adivinhar(f, { serve = () => true, ix = indice() } = {}) {
  const t = limpar(f), nega = NEGA.test(t), fala = palavras(f), citados = fala.filter((w) => CITA.has(w));
  // "não estou ouvindo nada" é pedido de volume; qualquer outra negação nunca vira comando.
  const queixa = !nega ? null : /\b(ouv|escut)/.test(t) ? 'tv.mais' : /\bar\b.*\bnao (esta |ta )?(gela|esfria|refresca|da )/.test(t) ? 'ar.frio' : /\b(enxerg\w+|vendo|vejo) (nada|direito)/.test(t) ? 'luz.ligar' : null;
  let barrada = 0; // a melhor que existe, mas não nesta casa ou não para esta pessoa
  const boa = ix.buscar(f, 12).filter(({ id, nota }) => {
    const x = INTENCOES[id]; if (!x) return false; if (VAGAS.includes(id)) return true; if (nega && x.mexe && id !== queixa) return false;
    if (x.mexe && ((DES.test(t) && x.acao === 'ligar') || (LIG.test(t) && !DES.test(t) && x.acao === 'desligar'))) return false;
    if (x.mexe && !x.tipo && citados.some((w) => w !== 'energia')) return false; // citou um aparelho: não é "desliga tudo"
    if (x.tipo && citados.length && !citados.some((w) => w === x.tipo)) return false; // falou da TV: não é o ar
    if (serve(id)) return true; barrada = Math.max(barrada, nota); return false;
  });
  const [a, b] = boa, idade = a && { id: a.id, nota: a.nota }, ideias = boa.filter((x) => x.nota >= PERTO && !VAGAS.includes(x.id) && !INTENCOES[x.id].naoFaz).slice(0, 3).map((x) => x.id);
  if (nega && !queixa && (LIG.test(t) || DES.test(t) || (a && a.nota < 0.6))) return { nivel: 'nada', ...idade, perto: [], nega };
  if (a && barrada > a.nota + 0.08) return { nivel: 'nada', perto: [] }; // melhor calar do que oferecer outra coisa
  if (!a || a.nota < TALVEZ || VAGAS.includes(a.id)) return { nivel: 'nada', ...idade, perto: VAGAS.includes(a?.id) ? [] : ideias };
  const x = INTENCOES[a.id], certo = !x.mexe && a.nota >= CERTO && (!b || a.nota - b.nota >= FOLGA) && (!nega || a.nota >= 0.85);
  return { nivel: certo ? 'certo' : 'talvez', ...idade, perto: ideias.filter((i) => i !== a.id && boa.find((y) => y.id === i).nota >= a.nota - 0.15) };
}
