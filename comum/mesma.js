// Duas perguntas são a mesma? Compara o que sobra depois de tirar "me diz", "você sabe" e os artigos.
// Conservador de propósito: nada de "parecida". Número, nome, "não" ou qualquer palavra diferente quer dizer outra pergunta ("maior" e "menor" são quase iguais e pedem o contrário).
import { limpar } from './entender.js';
import { perguntaMundo, parecePergunta, cargo } from './pergunta.js';
import { ATUAL, seguimento } from './roteador.js';

const ENFEITE = /^(por favor|entao|me|voce|vc|ce|sabe|sabes|pode|podes|poderia|consegue|quero saber|queria saber|gostaria de saber|quero entender|diz|diga|dizer|fala|fale|falar|conta|conte|responde|responda|oi|ei|ai|jarvis|e verdade que) /, SOLTAS = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das', 'e', 'eh', 'que', 'mesmo', 'afinal', 'por', 'favor', 'ne', 'hein', 'ai', 'foi', 'sao', 'era', 'exatamente', 'basicamente', 'tipo', 'assim', 'cara', 'mano', 'gente', 'verdade', 'sera']);
const IGUAL = { existem: 'tem', existe: 'tem', ha: 'tem', possui: 'tem', possuem: 'tem', pra: 'para', pro: 'para', pras: 'para', pros: 'para', no: 'em', na: 'em', nos: 'em', nas: 'em', oque: 'que', pq: 'porque', quantas: 'quantos', quais: 'qual', veloz: 'rapido', velozes: 'rapidos', bicho: 'animal', bichos: 'animais', possue: 'tem', possuir: 'ter', pessoa: 'pessoas' };
// Jeitos de perguntar que são o mesmo jeito.
const JEITOS = [[/\bpor ?qu[eê](?!\p{L})/gu, 'porque'], [/\bpor (?:qual|que|porque) (?:motivo|razão|razao|causa)(?!\p{L})/gu, 'porque'], [/\bporque (?:motivo|razão|razao)(?!\p{L})/gu, 'porque'], [/\b(?:qual|qual é|qual e) (?:o |a )?(?:motivo|razão|razao) d[eoa]s?(?!\p{L})/gu, 'porque'], [/\bde (?:que|qual) (?:jeito|maneira|modo|forma)(?!\p{L})/gu, 'como'], [/\b(?:em |a )?(?:que|qual) quantidade de(?!\p{L})/gu, 'quantos']], PERGUNTA = new Set(['porque', 'quando', 'onde', 'aonde', 'quem', 'como', 'quanto', 'quantos', 'quantas', 'qual']);
const DUPLAS = new Set(['pais', 'avo', 'avos', 'coco', 'sabia', 'secretaria', 'publico', 'maca', 'forma', 'pele', 'bebe', 'metro', 'serie']); // sem o acento, viram outra coisa
const temAcento = (s) => /[à-ÿ]/i.test(s);
/** { k: chave sem acento, a: chave com acento, acento: há acento nas palavras que contam } ou null, se a frase não diz nada sozinha. */
export function chaveDe(frase) {
  let cru = String(frase || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); for (const [r, p] of JEITOS) cru = cru.replace(r, p); if (!cru) return null; const q = perguntaMundo(String(frase).normalize('NFC').trim().replace(/^(?:(?:jarvis|me|voc[eê]|vc|c[eê]|sabe|pode|diz|fala|conta|explica|por favor|ent[aã]o)[\s,!.]+)+/i, ''));
  let l, tipo = ''; if (q && q.tipo !== 'sobre') { tipo = `${q.tipo}${q.verbo ? `:${limpar(q.verbo)}` : ''}|`; l = q.termo.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u); } else {
    l = cru.split(' '); for (let t = `${limpar(l.join(' '))} `, m; (m = ENFEITE.exec(t)) && m[0].length < t.length; t = `${limpar(l.join(' '))} `) l = l.slice(m[0].trim().split(' ').length);
    if (/^(explica|explique|explicar)$/.test(limpar(l[0])) && l.slice(1, 4).some((w) => PERGUNTA.has(limpar(w)))) l = l.slice(1); // "me explica por que..."
    const fim = limpar(l.at(-1)); if (l.length > 2 && PERGUNTA.has(fim) && !l.slice(0, 3).some((w) => PERGUNTA.has(limpar(w)))) l = [fim, ...l.slice(0, -1)]; // "o céu é azul por quê?"
  }
  const uteis = l.filter((w) => w && !SOLTAS.has(limpar(w))); if (!uteis.length || uteis.join('').length < 3) return null;
  const junta = (f) => tipo + uteis.map((w) => { const p = limpar(w); return Object.hasOwn(IGUAL, p) ? IGUAL[p] : f(w, p); }).join(' ');
  return { k: junta((_, p) => p), a: junta((w) => w), acento: uteis.some(temAcento) };
}
export const mesma = (x, y) => !!x && !!y && x.k === y.k && (x.a === y.a || ((!x.acento || !y.acento) && !x.k.split(/[ |]/).some((w) => DUPLAS.has(w))));

// O que muda com o tempo, mesmo sem dizer "hoje". Na dúvida, não guarda.
const MUDA = /\b(president\w*|governador\w*|prefeit\w*|ministr\w*|papa|rei|rainha|tecnico|campe\w+|recorde\w*|recordista|titulos?|ranking|lider|lidera\w*|elenco|seguidores|ric[oa]s?|famos[oa]s?|vivos?|vivas?|morreu|casad[oa]|namora\w*|idade|anos tem|tem \w+ anos|custa\w*|preco|valor|vale|salario|taxa|juros|selic|inflacao|imposto|bolsa|acoes|bitcoin|moeda|gasolina|eleic\w+|jogo d[eoa]|jogos|tabela|proxim[oa]s?|versao|lancou|tempo (em|no|na)|clima|temperatura (em|no|na)|chuva|chove\w*|transito|perto|horario|aberto|funciona hoje|mais (tocad|ouvid|vist|vendid|assistid|jogad)\w+|melhor(es)?|bo[ma]s? (filme|livro|serie|musica|lugar|nome|jogo)s?|indica\w*|sugest\w+|suger\w+|recomend\w+|numero de|quantos habitantes|populacao)\b/;
const FALHA = /\b(nao (sei|tenho|consigo|posso|encontrei|achei|entendi|foi possivel|ha informac\w+)|desatualizad\w*|minha (ultima|base)|ultima atualizacao|ate onde (eu )?sei|como (uma )?(ia|inteligencia|modelo|assistente)|desculp\w*|infelizmente|talvez|depende|verifi(que|car)|consult(e|ar)|atualmente|neste momento|hoje em dia|no momento)\b/;
const PEDE = /^(explica|explique|define|defina|traduz\w*|como|qual|quais|quem|quando|quanto\w*|quanta\w*|onde|aonde|de onde|em que|o que|oque|que|por ?que|para que|pra que|a que|quem|cade)\b/;
/** Vale guardar esta pergunta? Só pergunta de conhecimento, que faz sentido sozinha e tem a mesma resposta amanhã. A parte "é da casa?" quem confere é ia.daCasa. */
export function duravel(frase) {
  const t = limpar(frase), q = perguntaMundo(frase); if (t.length < 8 || t.length > 200 || seguimento(frase) || ATUAL.test(t) || MUDA.test(t) || (q?.tipo === 'quem' && cargo(q.termo))) return false;
  return !!q || PEDE.test(t.replace(/^((por favor|me|voce|vc|ce|sabe|diz|fala|conta|responde|quero saber|queria saber) )+/, '')) || parecePergunta(frase);
}
export const respostaBoa = (texto) => { const t = String(texto || '').trim(); return t.length > 1 && t.length <= 900 && !/[?:]$/.test(t) && !FALHA.test(limpar(t)); };
/** Dá para responder sem a conversa de antes? "qual a capital" não dá: capital de quê? */
const QUAL_DELES = /\b(o|a|do|da|no|na|desse|dessa) (pais|cidade|estado|livro|filme|serie|musica|banda|time|autor|pessoa|lugar|animal|planeta|empresa|palavra|frase|texto|assunto|primeir[oa]|segund[oa]|ultim[oa]|outr[oa])$/;
export const independente = (frase) => { if (seguimento(frase)) return false; if (perguntaMundo(frase)) return true; const t = limpar(frase); return !QUAL_DELES.test(t) && (/\b(existem?|ha)\b/.test(t) || (chaveDe(frase)?.k.split(' ').filter((w) => !/^(tem|qual|quantos|quanto|quem|como|onde|quando|porque|em|para|com|custa|fica)$/.test(w)).length || 0) >= 2); };
/** "pesquisa de novo", "procura outra vez o que é quasar": { resto } ou null. */
export function refazer(frase) { const m = /^(?:(?:entao|por favor) )?(?:pesquisa|pesquise|procura|procure|busca|busque|pergunta|consulta)(?: (?:isso|ai))?,? (?:de novo|novamente|outra vez)(?: (?:sobre )?(.+))?$/.exec(limpar(frase)); if (!m) return null; const n = m[1] ? m[1].split(' ').length : 0; return { resto: n ? String(frase).trim().split(/\s+/).slice(-n).join(' ') : null }; }
/** As duas respostas dizem o mesmo? Os números e os nomes têm de ser iguais, e a maior parte das palavras também. */
export function mesmaResposta(a, b) {
  const nums = (t) => (t.match(/\d+(?:[.,]\d+)*/g) || []).sort().join('|'), nomes = (t) => [...new Set([...t.matchAll(/(?<=[\p{L}\d,;)] )\p{Lu}[\p{L}]+/gu)].map((m) => limpar(m[0])))].sort().join('|'), pal = (t) => new Set(limpar(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 2 && !SOLTAS.has(w))), x = pal(a), y = pal(b), junto = [...x].filter((w) => y.has(w)).length;
  return nums(a) === nums(b) && nomes(a) === nomes(b) && /\bnao\b/.test(limpar(a)) === /\bnao\b/.test(limpar(b)) && junto / (x.size + y.size - junto || 1) >= 0.6;
}
/** "Isso está errado", "esquece essa", logo depois de uma resposta. */
export const erradoIsso = (frase) => /^(nao )?((isso|essa resposta|essa|isso ai|ta|esta|resposta)( (nao )?(esta|ta|e|foi))? )?(errad[oa]|incorret[oa]|mentira)( isso| essa resposta)?$|^(esquece|apaga|tira) (essa|isso|essa resposta|esta resposta)( ai)?$|^(nao e (verdade|isso nao)|isso nao (e|esta) (verdade|cert[oa]|corret[oa]))$/.test(limpar(frase).replace(/,/g, ''));
