// Duas perguntas são a mesma? Compara o que sobra depois de tirar "me diz", "você sabe" e os artigos.
// Conservador de propósito: nada de "parecida". Número, nome, "não" ou qualquer palavra diferente quer dizer outra pergunta ("maior" e "menor" são quase iguais e pedem o contrário).
import { limpar } from './entender.js';
import { perguntaMundo, parecePergunta, cargo } from './pergunta.js';
import { ATUAL, seguimento } from './roteador.js';

const ENFEITE = /^(por favor|entao|me|voce|vc|ce|sabe|sabes|pode|podes|poderia|consegue|quero saber|queria saber|gostaria de saber|quero entender|diz|diga|dizer|fala|fale|falar|conta|conte|responde|responda|oi|ei|ai|jarvis|e verdade que) /, SOLTAS = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das', 'e', 'eh', 'que', 'mesmo', 'afinal', 'por', 'favor', 'ne', 'hein', 'ai', 'foi', 'sao', 'era']);
const IGUAL = { existem: 'tem', existe: 'tem', ha: 'tem', possui: 'tem', possuem: 'tem', pra: 'para', pro: 'para', pras: 'para', pros: 'para', no: 'em', na: 'em', nos: 'em', nas: 'em', oque: 'que', pq: 'porque', quantas: 'quantos', quais: 'qual' };
const DUPLAS = new Set(['pais', 'avo', 'avos', 'coco', 'sabia', 'secretaria', 'publico', 'maca', 'forma', 'pele', 'bebe', 'metro', 'serie']); // sem o acento, viram outra coisa
const temAcento = (s) => /[à-ÿ]/i.test(s);
/** { k: chave sem acento, a: chave com acento, acento: há acento nas palavras que contam } ou null, se a frase não diz nada sozinha. */
export function chaveDe(frase) {
  const cru = String(frase || '').toLowerCase().normalize('NFC').replace(/\bpor ?que\b/g, 'porque').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); if (!cru) return null; const q = perguntaMundo(frase);
  let l, tipo = ''; if (q && q.tipo !== 'sobre') { tipo = `${q.tipo}${q.verbo ? `:${limpar(q.verbo)}` : ''}|`; l = q.termo.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u); } else {
    l = cru.split(' '); for (let t = `${limpar(l.join(' '))} `, m; (m = ENFEITE.exec(t)) && m[0].length < t.length; t = `${limpar(l.join(' '))} `) l = l.slice(m[0].trim().split(' ').length);
  }
  const uteis = l.filter((w) => w && !SOLTAS.has(limpar(w))); if (!uteis.length || uteis.join('').length < 3) return null;
  const junta = (f) => tipo + uteis.map((w) => { const p = limpar(w); return Object.hasOwn(IGUAL, p) ? IGUAL[p] : f(w, p); }).join(' ');
  return { k: junta((_, p) => p), a: junta((w) => w), acento: uteis.some(temAcento) };
}
export const mesma = (x, y) => !!x && !!y && x.k === y.k && (x.a === y.a || ((!x.acento || !y.acento) && !x.k.split(/[ |]/).some((w) => DUPLAS.has(w))));

// O que muda com o tempo, mesmo sem dizer "hoje". Na dúvida, não guarda.
const MUDA = /\b(president\w*|governador\w*|prefeit\w*|ministr\w*|papa|rei|rainha|tecnico|campe\w+|recorde\w*|recordista|titulos?|ranking|lider|lidera\w*|elenco|seguidores|ric[oa]s?|famos[oa]s?|vivos?|vivas?|morreu|casad[oa]|namora\w*|idade|anos tem|tem \w+ anos|custa\w*|preco|valor|vale|salario|taxa|juros|selic|inflacao|imposto|bolsa|acoes|bitcoin|moeda|gasolina|eleic\w+|jogo d[eoa]|jogos|tabela|proxim[oa]s?|versao|lancou|tempo (em|no|na)|clima|temperatura (em|no|na)|chuva|chove\w*|transito|perto|horario|aberto|funciona hoje|mais (tocad|ouvid|vist|vendid|assistid|jogad)\w+|melhor(es)?|numero de|quantos habitantes|populacao)\b/;
const FALHA = /\b(nao (sei|tenho|consigo|posso|encontrei|achei|entendi|foi possivel|ha informac\w+)|desatualizad\w*|minha (ultima|base)|ultima atualizacao|ate onde (eu )?sei|como (uma )?(ia|inteligencia|modelo|assistente)|desculp\w*|infelizmente|talvez|depende|verifi(que|car)|consult(e|ar)|atualmente|neste momento|hoje em dia|no momento)\b/;
const PEDE = /^(explica|explique|define|defina|traduz\w*|como|qual|quais|quem|quando|quanto\w*|quanta\w*|onde|aonde|de onde|em que|o que|oque|que|por ?que|para que|pra que|a que|quem|cade)\b/;
/** Vale guardar esta pergunta? Só pergunta de conhecimento, que faz sentido sozinha e tem a mesma resposta amanhã. A parte "é da casa?" quem confere é ia.daCasa. */
export function duravel(frase) {
  const t = limpar(frase), q = perguntaMundo(frase); if (t.length < 8 || t.length > 200 || seguimento(frase) || ATUAL.test(t) || MUDA.test(t) || (q && cargo(q.termo))) return false;
  return !!q || PEDE.test(t.replace(/^((por favor|me|voce|vc|ce|sabe|diz|fala|conta|responde|quero saber|queria saber) )+/, '')) || parecePergunta(frase);
}
export const respostaBoa = (texto) => { const t = String(texto || '').trim(); return t.length > 1 && t.length <= 900 && !/[?:]$/.test(t) && !FALHA.test(limpar(t)); };
/** Dá para responder sem a conversa de antes? "qual a capital" não dá: capital de quê? */
const QUAL_DELES = /\b(o|a|do|da|no|na|desse|dessa) (pais|cidade|estado|livro|filme|serie|musica|banda|time|autor|pessoa|lugar|animal|planeta|empresa|palavra|frase|texto|assunto|primeir[oa]|segund[oa]|ultim[oa]|outr[oa])$/;
export const independente = (frase) => { if (seguimento(frase)) return false; if (perguntaMundo(frase)) return true; const t = limpar(frase); return !QUAL_DELES.test(t) && (/\b(existem?|ha)\b/.test(t) || (chaveDe(frase)?.k.split(' ').filter((w) => !/^(tem|qual|quantos|quanto|quem|como|onde|quando|porque|em|para|com|custa|fica)$/.test(w)).length || 0) >= 2); };
/** "pesquisa de novo", "procura outra vez o que é quasar": { resto } ou null. */
export function refazer(frase) { const m = /^(?:(?:entao|por favor) )?(?:pesquisa|pesquise|procura|procure|busca|busque|pergunta|consulta)(?: (?:isso|ai))?,? (?:de novo|novamente|outra vez)(?: (?:sobre )?(.+))?$/.exec(limpar(frase)); if (!m) return null; const n = m[1] ? m[1].split(' ').length : 0; return { resto: n ? String(frase).trim().split(/\s+/).slice(-n).join(' ') : null }; }
