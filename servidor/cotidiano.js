// Perguntas do dia a dia já respondidas (livros/conversas/perguntas.json): casa, plantas, bichos, carro e ciência. Sem internet e sem IA.
// A pergunta não precisa vir igual: "como eu tiro cheiro de fritura" e "qual a melhor maneira de tirar cheiro de fritura" viram a mesma coisa, e o modelo de sentido acha as parecidas.
// O arquivo só é lido na primeira pergunta. Depois de mexer nele, rode: node modelos/gerar-perguntas.mjs
import fs from 'node:fs';
import { limpar } from '../comum/entender.js';
import { chaveDe, mesma } from '../comum/mesma.js';
import { perto, contradiz } from './sentido.js';

const ARQ = new URL('../livros/conversas/perguntas.json', import.meta.url), PONTOS = new URL('../livros/conversas/perguntas.bin', import.meta.url), DIM = 384;
export const LIVRO = 'Perguntas do dia a dia';
// Jeitos compridos de pedir a mesma coisa.
const TROCAS = [
  [/^(?:(?:oi|ei|jarvis|por favor|então|entao|me (?:diz|fala|explica|ensina|conta)|voc[êe] (?:sabe|pode me (?:dizer|explicar))|sabe(?: me dizer)?|queria saber|quero saber|gostaria de saber|explique|explica|descreva|defina)[\s,!.]+)+/i, ''],
  [/^(?:qual|quais)(?: (?:é|e|são|sao))?(?: (?:o|a|os|as|um|uma))?(?: algumas?| alguns)?(?: (?:melhor|melhores|mais f[áa]cil|jeito certo|forma certa))?(?: (?:maneira|maneiras|forma|formas|jeito|jeitos|modo|modos|dica|dicas|t[ée]cnica|t[ée]cnicas))(?: (?:certo|certa|correta|f[áa]cil|melhor|mais \S+))? (?:de|para|pra) (?:se )?/i, 'como '],
  [/^(?:o que (?:eu )?(?:posso|devo|preciso) fazer|o que (?:eu )?fa[çc]o|tem (?:como|jeito)(?: de)?|d[áa] (?:pra|para)|a? ?(?:fazer|faz) para) (?:para|pra)? ?/i, 'como '],
  [/^(?:dicas?|truques?|segredos?|(?:qual )?(?:o|a) (?:segredo|dica|truque)) (?:de|para|pra) (?:se )?(?:como )?/i, 'como '], [/^diferen[çc]as? (?:entre|de|do|da) /i, 'qual a diferença entre '],
  [/^(?:a|passo a passo (?:de|para|pra)) (?=como|fazer)/i, ''],
  [/^como (?:é|e) que (?:a gente |se |eu |n[óo]s )?/i, 'como '],
  [/^como (?:eu |a gente |n[óo]s |se |voc[êe] |algu[ée]m )?(?:posso|podemos|pode|devo|deve|consigo|consegue|poderia|fa[çc]o (?:para|pra)|faz (?:para|pra)|fazer (?:para|pra)|se faz para) /i, 'como '],
  [/^como (?:eu |a gente |n[óo]s |se |voc[êe] )/i, 'como '],
  [/\b(?:meu|minha|meus|minhas|seu|sua|seus|suas) /gi, ''], [/\b(?:remover|retirar)\b/gi, 'tirar'], [/\b(?:consertar|reparar|arrumar)\b/gi, 'consertar'], [/\b(?:se livrar|livrar)\b/gi, 'acabar'], [/\b(?:cultivar)\b/gi, 'plantar'], [/\b(?:c[ãa]o|c[ãa]es|dog)\b/gi, 'cachorro'],
];
/** A pergunta no jeito curto. É com ele que os pontos são feitos e comparados. */
export function jeitoCurto(frase) { let t = String(frase || '').normalize('NFC').replace(/[?!.]+\s*$/, '').replace(/\bwi[- ]?fi\b/gi, 'wifi').replace(/\bmicro-?ondas\b/gi, 'microondas').replace(/\s+/g, ' ').trim(); for (const [r, p] of TROCAS) t = t.replace(r, p); return t.trim().toLowerCase(); }
/** Pergunta de saber, que pode estar aqui: "como", "por que", "qual a diferença"... Ordem para a casa não é. */
export const parece = (frase) => { const t = limpar(jeitoCurto(frase)); return t.split(' ').length >= 3 && !/^(liga|ligue|desliga|desligue|acende|apaga|abre|fecha|aumenta|diminui|abaixa|toca|coloca|poe|bota|pausa|anota|lembra|marca|compra|manda|ativa|roda)\b/.test(t) && /\b(como|por ?que|porque|pq|qual|quais|quando|quanto|quantos|quantas|onde|quem|que|pode|posso|serve|vale|tem|furou|acendeu|quebrou|diferenca)\b/.test(t); };

// Palavras que não dizem do que é a pergunta. O que sobra tem de existir no assunto: "pneu de moto" não é "pneu do carro".
const SOLTAS = new Set(('a o as os um uma uns umas de do da dos das em no na nos nas com sem por para pra pro pelo pela e ou que se eu me mim voce ele ela isso esse essa este esta aquele aquela ao aos como qual quais quando quanto quantos quanta quantas onde quem porque ser sao foi era esta estao ta to tem tenho ter fica ficar fico deixar deixo deixa faz fazer faco fazendo feito agora hoje sempre muito muita mais bem bom boa melhor melhores certo certa direito facil rapido logo ja so ate mesmo aqui la gente pessoa pessoas coisa coisas jeito maneira forma tipo evitar resolver ajudar ajuda saber sei descobrir usar posso pode devo preciso precisa quero queria vou casa minha meu dia dias vez vezes tempo diferenca entre existe existem acontece funciona funcionam significa chama chamado tanto tanta assim entao depois antes gosta ainda nao vem vai veio parece aquilo quer dizer sao explica').split(' '));
const fortes = (t) => [...new Set(limpar(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 1 && !SOLTAS.has(w)))];
/** "afio" e "afiar", "correr" e "corrida", "formiga" e "formigas": a mesma raiz? */
export function mesmaRaiz(a, b) {
  if (a === b) return true; if (a === 'moto' || b === 'moto' || a === 'motos' || b === 'motos') return false; const [c, l] = a.length <= b.length ? [a, b] : [b, a]; let n = 0; while (n < c.length && c[n] === l[n]) n++;
  if (n === c.length && /^(s|es)$/.test(l.slice(n))) return true; if (c.length < 4) return false; if (n >= 4 && n >= c.length - 2 && l.length - n <= 5) return true;
  return n === c.length - 1 && n >= 3 && l.length - c.length <= 2 && /[aeiou]/.test(c[n]) && /[aeiou]/.test(l[n]);
}
export function criarCotidiano({ sentido, arquivo = ARQ, pontos: arqPontos = PONTOS } = {}) {
  let base;
  function abrir() {
    if (base !== undefined) return base;
    try {
      const itens = JSON.parse(fs.readFileSync(arquivo, 'utf8')), l = []; itens.forEach((x, i) => { for (const p of x.p) { const c = jeitoCurto(p); l.push({ i, c, k: chaveDe(c) }); } });
      itens.forEach((x) => { x.w = [...new Set([...x.p.flatMap((p) => fortes(jeitoCurto(p))), ...fortes(x.x || '')])]; x.t = fortes(x.r); }); let v = null; try { const b = fs.readFileSync(arqPontos); if (b.length === l.length * DIM) v = new Int8Array(b.buffer, b.byteOffset, b.length); } catch { /* sem os pontos, só a pergunta igual */ }
      base = { itens, l, v };
    } catch { base = null; }
    return base;
  }
  return {
    respostas: () => abrir()?.itens.map((x) => x.r) || [],
    total: () => abrir()?.itens.length || 0, frases: () => abrir()?.l.map((x) => x.c) || [],
    /** { texto, pergunta } ou null. Na dúvida, null: errar aqui é pior que dizer que não sabe. */
    async achar(frase, { prazo = 1500 } = {}) {
      if (!parece(frase)) return null; const b = abrir(); if (!b) return null; const c = jeitoCurto(frase), k = chaveDe(c), da = (x) => ({ texto: b.itens[x.i].r, pergunta: b.itens[x.i].p[0] });
      const igual = b.l.find((x) => x.c === c || mesma(x.k, k)); if (igual) return da(igual);
      const f = fortes(c); if (!f.length) return null; const cabe = new Map(); b.itens.forEach((x, i) => { const faltam = f.filter((w) => !x.w.some((y) => mesmaRaiz(w, y))); if (!faltam.length) cabe.set(i, f.length > 1 ? 0.55 : 0.8); else if (faltam.length === 1 && f.length > 1 && faltam[0].length > 4 && x.t.some((y) => mesmaRaiz(faltam[0], y))) cabe.set(i, 0.8); });
      if (!cabe.size) return null; // nenhum assunto tem as palavras da pergunta: nem abre o modelo
      const so = () => { if (cabe.size !== 1 || f.length < 2) return null; const [[i, piso]] = cabe, x = b.l.find((y) => y.i === i && !contradiz(c, y.c)); return piso < 0.8 && x ? da(x) : null; }; // sem o modelo, só quando um único assunto tem todas as palavras
      const p = b.v ? await sentido?.ponto(c, prazo) : null; if (!p) return so(); let y = null;
      b.l.forEach((x, n) => { if (!cabe.has(x.i)) return; const nota = perto(p, b.v.subarray(n * DIM, (n + 1) * DIM)); if (nota >= cabe.get(x.i) && nota > (y?.nota || 0) && !contradiz(c, x.c)) y = { x, nota }; });
      return y ? da(y.x) : null;
    },
  };
}
