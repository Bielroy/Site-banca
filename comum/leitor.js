// Lê um artigo e acha a frase que responde a pergunta. É conta e regra, não um modelo de IA: ele COPIA uma frase do artigo, nunca escreve uma nova.
// Na dúvida fica calado. A frase só serve se fala do mesmo assunto, traz tudo o que foi perguntado e tem o tipo de coisa pedido ("quantos" pede número, "quando" pede data).
import { limpar } from './entender.js';

const VAZIAS = new Set('o a os as um uma uns umas de do da dos das e em no na nos nas ao aos por para pra pro com sem que se foi e eh era sao foram ser esta estao tem ha existe existem possui possuem ter seu sua seus suas ele ela eles elas isso esse essa este esta mesmo mais entao me diz fala jarvis voce sabe favor qual quais quem quando onde aonde como quanto quanta quantos quantas porque oque tempo ano anos dia lugar cidade pais nome'.split(' '));
export const raiz = (w) => { if (w.length > 4) w = w.replace(/(?:amentos?|imentos?|acoes|acao|adas?|ados?|idas?|idos?|aram|eram|iram|ando|endo|indo|ou|eu|iu|ar|er|ir|am|em|as|os|es|is|a|o|e|s)$/, (f) => (w.length - f.length >= 3 ? '' : f)); else if (w.length === 4 && w.endsWith('s')) w = w.slice(0, 3); return w; };
export const partes = (t) => limpar(t).replace(/(\d)[ .](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.').replace(/[^a-z0-9.]+/g, ' ').replace(/\.(?!\d)/g, ' ').trim().split(/\s+/).filter(Boolean);
// Jeitos diferentes de dizer a mesma coisa num artigo.
const IGUAIS = ['lua satelite', 'lingua idioma', 'comecou inicio iniciou eclodiu iniciada comeca', 'terminou fim acabou encerrou encerrada rendicao termino terminada', 'altura altitude alto alta', 'peso pesa pesam pesar massa', 'pintou pintada pintado pintura pintor pintadas', 'escreveu escrito escrita autor autoria publicado', 'inventou invencao inventor inventado inventada', 'descobriu descoberta descoberto descobridor descobrimento', 'nasceu nascido nascida nascimento', 'morreu morte faleceu falecido falecimento', 'fundada fundado fundou fundacao inaugurada inaugurado inaugurou inauguracao', 'comem come comer alimenta alimentam alimentacao dieta herbivoro herbivoros carnivoro', 'pata perna', 'gravidez gestacao', 'dura duracao', 'vive vivem viver longevidade expectativa', 'feito feita composto composta constituido fabricado', 'longo extenso comprido comprimento extensao', 'projetou projetada projetado projeto arquiteto urbanista planejada', 'construiu construida construido construcao construtor engenheiro', 'pisou pisar pousou pouso pousar', 'velocidade rapido', 'ceu atmosfera', 'moeda monetaria', 'homem humano astronauta', 'osso ossos', 'criou criada criado criador criacao'];
const GRUPO = new Map(); for (const l of IGUAIS) { const r = [...new Set(l.split(' ').map(raiz))]; for (const x of r) GRUPO.set(x, r); }
const NUMERO = 'zero dois duas tres quatro cinco seis sete oito nove dez onze doze treze quatorze catorze quinze dezesseis dezessete dezoito dezenove vinte trinta quarenta cinquenta sessenta setenta oitenta noventa cem cento duzentos trezentos mil'.split(' '), ehNumero = (w) => /^\d+(\.\d+)?$/.test(w) || NUMERO.includes(w);
const MEDIDA = { altura: /\d+(\.\d+)? ?(m|metros?|km|quilometros?|cm|centimetros?|pes)\b/, peso: /\d+(\.\d+)? ?(kg|quilos?|quilogramas?|toneladas?|t|g|gramas?)\b/, distancia: /\d+(\.\d+)? ?(milhoes de |bilhoes de |mil )?(km|quilometros?|m|metros?|anos luz|ua)\b/, temperatura: /\d+(\.\d+)? ?(k|c|kelvins?|graus|celsius)\b/, velocidade: /\d+(\.\d+)? ?(km|m|quilometros|metros) ?(h|s|por)/, tempo: /\b\d+(\.\d+)? ?((a|e|ou) \d+ )?(anos?|mes(es)?|semanas?|dias?|horas?|minutos?)\b/ };
MEDIDA.tamanho = MEDIDA.comprimento = MEDIDA.profundidade = MEDIDA.altitude = MEDIDA.altura; MEDIDA.massa = MEDIDA.peso; MEDIDA.area = /\d+(\.\d+)? ?(milhoes de )?(km|quilometros?|m|metros?|hectares)/; MEDIDA.duracao = MEDIDA.tempo;
const CAUSA = /\b(porque|devido|por causa|causad[oa]s?|gracas a|pois|resultado|resulta\w*|em razao|uma vez que|ja que|explica\w*|responsave(l|is)|origem|prov(em|eniente)\w*|faz com que)\b/;

/** A pergunta em pedaços: { tipo, termos: [raiz], alvo, medida, crus } ou null se não dá para procurar num artigo. */
export function lerPergunta(frase) {
  const t = partes(frase).join(' ').replace(/\b(por que|pq|por qual motivo|por qual razao)\b/g, 'porque').replace(/\b(o que|oq)\b/g, 'oque').replace(/^(?:(?:jarvis|me|voce|sabe|diz|fala|explica|por favor|entao|e) )+/, ''); let tipo = 'qual', medida = null, resto = t, alvo = null, m;
  if ((m = /\b(?:quanto|qual (?:e )?(?:o|a)?) ?(pesa|peso|mede|altura|altitude|distancia|temperatura|velocidade|massa|tamanho|comprimento|profundidade|area|duracao)\b/.exec(t))) { tipo = 'medida'; medida = { pesa: 'peso', mede: 'altura' }[m[1]] || m[1]; }
  else if (/\bquanto tempo\b/.test(t)) { tipo = 'medida'; medida = 'tempo'; } else if ((m = /\bquant[oa]s (\w+)/.exec(t))) { tipo = 'quantos'; alvo = raiz(m[1]); }
  else if (/\b(quando|que ano|que dia|que data|qual (a )?data)\b/.test(t)) tipo = 'quando'; else if (/\b(onde|aonde|que (pais|cidade|lugar|continente|estado))\b/.test(t)) tipo = 'onde'; else if (/\bquem\b/.test(t)) tipo = 'quem'; else if (/\bporque\b/.test(t)) tipo = 'porque';
  else if (/^oque (?:e|eh|sao|foi|foram|significa) /.test(t)) tipo = 'oque'; else if (/\boque\b/.test(t)) tipo = 'coisa'; else if (/\bcomo\b/.test(t)) return null;
  const crus = resto.split(' ').filter((w) => w.length > 1 && !VAZIAS.has(w) && w !== 'oque'), termos = [...new Set(crus.map(raiz))]; if (!termos.length) return null;
  return { tipo, medida, alvo, termos, crus };
}
const jeitosDe = (x) => GRUPO.get(x) || [x];
/** Os traços de um texto para o índice: só as raízes das palavras que contam. */
export function tracosDe(texto, titulo = '') { const m = new Map(); for (const w of partes(texto)) if (w.length > 1 && !VAZIAS.has(w)) { const r = raiz(w); m.set(r, 1); } for (const w of partes(titulo)) if (!VAZIAS.has(w)) { const r = raiz(w); m.set(r, Math.max(m.get(r) || 0, 0.6)); } return m; }
export function tracosDaPergunta(p) { const m = new Map(); for (const x of p.termos) for (const y of jeitosDe(x)) m.set(y, y === x ? 1 : 0.5); return m; }

const TROCA = [['maior', 'menor'], ['primeir', 'segund'], ['quent', 'fri']], ORDINAL = /\b(segund[oa]|terceir[oa]|quart[oa]|quint[oa]) (maior|menor|mais)/, ANO = /^(1\d{3}|20\d\d|[1-9]\d{2})$/;
const semParenteses = (t) => String(t).replace(/\s*\([^)]*\)\s*$/, ''), doTitulo = (t) => partes(semParenteses(t)).filter((w) => !VAZIAS.has(w)).map(raiz);
/** O artigo é sobre a coisa perguntada? "guerra" sozinha não é "Segunda Guerra Mundial", e "Marte" não é o assunto de quem pergunta do Everest. */
export function sobreIsto(p, titulo) { const tit = doTitulo(titulo); return tit.length > 0 && (tit.every((x) => p.termos.includes(x)) || (tit.length > 1 && p.termos.includes(tit.at(-1)) && !tit.some((x) => /^(primeir|segund|terceir|guerr|human|mundial|sol)$/.test(x)))); }
/** "Fulano (Cidade, 14 de março de 1879 — Outra, 18 de abril de 1955) foi...": o começo de quase toda biografia. */
export function vidaDe(frase) {
  const m = /^[^(]{3,80}\(([^()]{8,160})\)/.exec(frase); if (!m) return null; const [n, ...o] = m[1].split(/\s[—–-]\s/), data = (s) => /(\d{1,2}º? de \p{L}+ de \d{3,4}|\b\d{4})\b/u.exec(s || '')?.[1], onde = (s) => { const x = String(s || '').split(/\d/)[0].replace(/[,;\s]+$/, '').trim(); return /^\p{Lu}/u.test(x) && x.length < 60 ? x : null; }, d = o.length ? o.at(-1) : null;
  return data(n) ? { nasceu: data(n), nasceuEm: onde(n), morreu: d ? data(d) : null, morreuEm: d ? onde(d) : null } : null;
}
/**
 * Serve esta frase do artigo como resposta? 0 = não. De propósito é rígido: melhor calar do que ler a frase errada.
 * trecho: { texto, i }   titulo: do artigo
 */
export function notaDe(p, trecho, titulo) {
  if (!sobreIsto(p, titulo)) return 0; const tit = doTitulo(titulo), fora = p.termos.filter((x) => !tit.includes(x)), cru = trecho.texto, pt = ` ${p.crus.join(' ')} `;
  if (!fora.length) return ['oque', 'quem'].includes(p.tipo) && trecho.i === 0 ? 2 : 0; if (['coisa', 'oque'].includes(p.tipo) || cru.length > 420) return 0;
  const ws = partes(cru), t = ws.join(' '), rs = ws.map(raiz), tem = new Set(rs), casa = (x) => rs.flatMap((r, i) => (jeitosDe(x).includes(r) ? [i] : [])), onde = fora.map(casa); if (onde.some((l) => !l.length)) return 0;
  // A frase tem de ser sobre o assunto do artigo: diz o nome dele, ou é das primeiras.
  if (!tit.some((x) => tem.has(x)) && trecho.i > 3) return 0; if (tit.length > 1 && trecho.i > 8 && !tit.every((x) => tem.has(x))) return 0; /* "a guerra", lá no meio, pode ser outra guerra */
  if (/\b(nao|nunca|jamais|sem|exceto)\b/.test(t) && !/ (nao|nunca) /.test(pt)) return 0; if (/\b(cerca de \d+ anos (apos|depois|antes)|se fosse|seria|poderia|acreditava|supost\w+|talvez|lenda|segundo ele)\b/.test(t)) return 0;
  if (ORDINAL.test(t) && !ORDINAL.test(pt)) return 0; for (const [a, b] of TROCA) if (p.termos.includes(a) !== p.termos.includes(b) && tem.has(p.termos.includes(a) ? b : a)) return 0;
  // O começo da frase diz de quem ela fala. "Os quatro planetas mais próximos do Sol..." não é "o Sistema Solar tem...".
  const cab = rs.slice(0, 4); if (!tit.some((x) => cab.includes(x)) && !(['quando', 'onde'].includes(p.tipo) && onde.some((l) => l[0] < 2))) return 0;
  const alvo = onde[0], perto = (f, antes, depois) => onde.every((l) => l.some((i) => ws.slice(Math.max(0, i - antes), i + depois + 1).some(f))); let n = 1;
  if (p.tipo === 'quantos') { if (!casa(p.alvo).some((i) => ws.slice(Math.max(0, i - 3), i).some((w) => ehNumero(w) && !ANO.test(w))) || !/\b(tem|possui|possuem|existem|total de|formad\w+ por|compost\w+ (por|de)|constituid\w+|dividid\w+ em)\b/.test(t)) return 0; if (/\b(pelo menos|alem|outr[oa]s|dess[ae]s|dest[ae]s|destas|algumas|primeir\w+|maiores|pares|an[ao]\w*s|principais|mais)\b/.test(t)) return 0; }
  else if (p.tipo === 'medida') { const r = MEDIDA[p.medida]; if (!r || !r.test(t) || !alvo.some((i) => r.test(ws.slice(Math.max(0, i - 7), i + 8).join(' ')))) return 0; if (/\b(vezes|ultrapass\w+|variaca\w+|diferenca)\b/.test(t)) return 0; }
  else if (p.tipo === 'quando') { if (!perto((w) => ANO.test(w), 5, 7) || (t.match(/\b(1\d{3}|20\d\d)\b/g) || []).length > 2) return 0; }
  else if (p.tipo === 'onde') { if (!/\b(localizad\w+|situad\w+|fica|nasc\w+) (\w+ ){0,3}(em|no|na|nos|nas|entre)\b/.test(t)) return 0; if (fora[0] === 'nasc' && tit.some((x) => rs.slice(alvo[0] + 1, alvo[0] + 4).includes(x))) return 0; /* "nasceu em Santos Dumont o desejo" */ }
  else if (p.tipo === 'quem') { if (!onde.some((l) => l.some((i) => { const depois = ws.slice(i + 1, i + 4), k = depois.findIndex((w) => ['por', 'pelo', 'pela', 'pelos', 'pelas'].includes(w)); return k >= 0 && k < 2; })) || !/\bpel[oa]s?\s+(?:\p{L}+\s+){0,5}\p{Lu}|\bpor\s+(?:\p{L}+\s+){0,3}\p{Lu}/u.test(cru)) return 0; }
  else if (p.tipo === 'porque') { if (!CAUSA.test(t)) return 0; }
  else { // "qual a capital de X": a palavra pedida encostada num nome, número ou símbolo
    if (fora.length !== 1 || /^(feit|melhor|pior)$/.test(fora[0])) return 0; const w = ws[alvo[0]], c = limpar(cru), a = c.indexOf(w); if (a < 0) return 0; const dep = cru.slice(a + w.length, a + w.length + 60), ant = cru.slice(Math.max(0, a - 40), a);
    if (!/^(?:\s+(?:oficial|federal|nacional|atual|\p{Ll}{1,3}))*\s*(?:é|são|,|:|\()\s*(?:(?:o|a|de|em)\s+)?["“']?(?:\p{Lu}|\d|[a-zà-ÿ]+\b)/u.test(dep) && !/\p{Lu}\p{L}+,?\s+(?:é\s+)?a\s+(?:sua\s+)?$/u.test(ant)) return 0; if (/^\s*(?:,|e)\s+\p{Ll}+/u.test(dep)) return 0;
  }
  if (tit.every((x) => tem.has(x))) n += 0.3; if (cru.length < 220) n += 0.1; return n + 0.5 / (1 + trecho.i / 6);
}
/** A resposta de um artigo inteiro: { texto, nota, i } ou null. */
export function lerArtigo(p, titulo, trechos) {
  if (!sobreIsto(p, titulo) || !trechos.length) return null; const nome = semParenteses(titulo), fora = p.termos.filter((x) => !doTitulo(titulo).includes(x)), v = fora.length === 1 && ['nasc', 'morr'].includes(fora[0]) && ['quando', 'onde'].includes(p.tipo) ? vidaDe(trechos[0]) : null;
  if (v) { const verbo = fora[0] === 'nasc' ? 'nasceu' : 'morreu', x = p.tipo === 'quando' ? v[verbo] : v[`${verbo}Em`]; if (x) return { texto: p.tipo === 'quando' ? `${nome} ${verbo} em ${x}.` : `${nome} ${verbo} em ${x}.`, nota: 3, i: 0 }; }
  if (fora.length === 1 && p.tipo === 'quando' && ['comec', 'termin'].includes(fora[0])) for (const f of trechos.slice(0, 3)) { const d = /\b(?:de|entre)\s+(?:\d{1,2}º? de \p{L}+ de )?(\d{4})\s+(?:a|e|até)\s+(?:\d{1,2}º? de \p{L}+ de )?(\d{4})\b/u.exec(f); if (d) return { texto: `${nome} ${fora[0] === 'comec' ? 'começou' : 'terminou'} em ${fora[0] === 'comec' ? d[1] : d[2]}.`, nota: 3, i: 0 }; }
  let m = null; trechos.forEach((texto, i) => { const nota = notaDe(p, { texto, i }, titulo); if (nota > 0 && (!m || nota > m.nota)) m = { texto, nota, i }; }); return m;
}
/** A resposta pronta traz o tipo de coisa pedido? "Quando" sem data e "quantos" sem número não respondem nada, venha de regra ou de modelo. */
export function respondeOTipo(p, resposta) {
  const ws = partes(resposta), t = ws.join(' '); if (p.tipo === 'quando') return /\b(1\d{3}|20\d\d|[1-9]\d{2})\b|\bseculo\b|\b\d+ (mil|milhoes|bilhoes) de anos\b|\ba c\b/.test(t);
  if (p.tipo === 'quantos') { const js = jeitosDe(p.alvo), rs = ws.map(raiz); return ws.some((w, i) => (ehNumero(w) || w === 'um' || w === 'uma') && !ANO.test(w) && rs.slice(i + 1, i + 5).some((r) => js.includes(r))) || (ws.length < 8 && ws.some(ehNumero)); }
  if (p.tipo === 'qual' && p.termos.some((x) => /^(gravidad|densidad|pressa|idad|pont|fusa|ebulica|populaca|numer|percentual|porcentag|valor)$/.test(x))) return ws.some(ehNumero);
  if (p.tipo === 'medida') return MEDIDA[p.medida] ? MEDIDA[p.medida].test(t) : /\d/.test(t); return true;
}
/** De qual trecho saiu esta resposta, e ele fala mesmo de tudo o que foi perguntado? "Quantos dentes tem o leão" não se responde com o trecho do elefante. Devolve o trecho ou null. */
export function apoioDe(p, resposta, trechos) {
  const r = new Set(partes(resposta).filter((w) => !VAZIAS.has(w)).map(raiz)); let m = null; for (const x of trechos) { const t = new Set(partes(`${x.titulo} ${x.texto}`).map(raiz)), tem = [...r].filter((y) => t.has(y)).length, cobre = p.termos.filter((y) => jeitosDe(y).some((z) => t.has(z))).length, n = tem + cobre; if (!m || n > m.n) m = { x, n, t, tem }; }
  if (!m || m.tem < r.size * 0.4) return null; const falta = p.termos.filter((y) => !jeitosDe(y).some((z) => m.t.has(z) || r.has(z) && !p.termos.includes(z))); return falta.length === 0 || (falta.length === 1 && p.termos.length >= 3 && doTitulo(m.x.titulo).some((y) => p.termos.includes(y))) ? m.x : null;
}
/** Depois do índice, a segunda peneira: quanto da pergunta o trecho cobre (sinônimo conta), se o artigo é o assunto e se traz o tipo de coisa pedido. */
export function peneirar(p, l, max = 6) {
  return l.map((x) => {
    const ws = partes(x.texto), tem = new Set(ws.map(raiz)), tit = doTitulo(x.titulo), t = ws.join(' '), noTit = tit.filter((y) => p.termos.includes(y)).length, fora = p.termos.filter((y) => !tit.includes(y));
    let n = fora.length ? fora.filter((y) => jeitosDe(y).some((z) => tem.has(z))).length / fora.length * 2 : 0; if (noTit) n += noTit / tit.length * 1.5; if (x.i === 0) n += 0.7; else if (x.i < 12) n += 0.2;
    if (p.tipo === 'quantos' && ws.some((w, i) => ehNumero(w) && jeitosDe(p.alvo).some((z) => ws.slice(i + 1, i + 4).map(raiz).includes(z)))) n += 0.8; if (p.tipo === 'medida' && MEDIDA[p.medida]?.test(t)) n += 0.8; if (p.tipo === 'quando' && /\b(1\d{3}|20\d\d)\b/.test(t)) n += 0.4; if (p.tipo === 'porque' && CAUSA.test(t)) n += 0.4;
    return { ...x, n: n + (x.nota || 0) };
  }).sort((a, b) => b.n - a.n).slice(0, max);
}
