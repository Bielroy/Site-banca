// O que a central leu: artigos inteiros da Wikipédia, por pessoa, cifrados e só neste aparelho.
// O texto fica no disco, comprimido. Na memória fica só o mapa de pontos (comum/compacto.js), uns 3 bytes por palavra, para caber num celular.
// O que alguém estuda diz muito sobre essa pessoa: ninguém vê os assuntos do outro, e "esquece tudo" apaga.
import zlib from 'node:zlib';
import { criarCompacto, apertar } from '../comum/compacto.js';
import { tracosDe, tracosDaPergunta, lerPergunta, lerArtigo, peneirar, sobreIsto, respondeOTipo } from '../comum/leitor.js';
import { limpar } from '../comum/entender.js';
import { id as novoId, hash } from './util.js';
import { criarRegistro } from './registro.js';
import { emFrases } from './pesquisa.js';

const MAX = 200, FRASES = 600, JANELA = 3, PULO = 2, VALE = 120 * 86400000, ACABA = /^=*\s*(ver tamb[eé]m|refer[eê]ncias|bibliografia|liga[cç][oõ]es externas|notas|leitura adicional)\s*=*$/i;
/** O artigo em frases, sem títulos de seção, referências nem restos de fórmula. */
export function partirArtigo(texto) {
  const l = []; for (const par of String(texto || '').split('\n')) { const x = par.trim(); if (ACABA.test(x)) break; if (!x || /^=+.*=+$/.test(x)) continue; for (const f of emFrases(x.replace(/\s+/g, ' '))) if (f.length > 25 && f.length < 900 && !/[{}\\]/.test(f)) { l.push(f); if (l.length >= FRASES) return l; } } return l;
}
const trechoDe = (frases, k) => frases.slice(k * PULO, k * PULO + JANELA).join(' ');
const guardar = (o) => zlib.deflateSync(Buffer.from(JSON.stringify(o))).toString('base64url'), tirarDe = (s) => JSON.parse(zlib.inflateSync(Buffer.from(s, 'base64url'), { maxOutputLength: 4e6 }).toString());
/** Os pontos de um artigo numa tripa só, para ligar de novo sem reler tudo. */
function empacotar(pontos) { const n = pontos.reduce((s, x) => s + x.q.length, 0), b = Buffer.alloc(pontos.length * 2 + n * 3); let o = 0; for (const { q, p } of pontos) { b.writeUInt16LE(q.length, o); o += 2; for (const v of q) { b.writeUInt16LE(v, o); o += 2; } for (const v of p) b[o++] = v; } return b.toString('base64url'); }
function desempacotar(s) { const b = Buffer.from(s, 'base64url'), l = []; for (let o = 0; o < b.length;) { const n = b.readUInt16LE(o); o += 2; const q = new Uint16Array(n), p = new Uint8Array(n); for (let i = 0; i < n; i++, o += 2) q[i] = b.readUInt16LE(o); for (let i = 0; i < n; i++) p[i] = b[o++]; l.push({ q, p }); } return l; }

export function criarSaber({ db, cofre, registro = criarRegistro(), max = MAX }) {
  const abertos = new Map(), rotulo = (l) => `estudo:${l.id}:${l.pessoa}`, rotuloV = (l) => `estudo-pontos:${l.id}:${l.pessoa}`; // pessoa -> { artigos: Map(id -> { titulo, url, em, usado, n }), ix }: só a última pessoa fica na memória
  function abrir(p) {
    let a = abertos.get(p); if (a) return a; abertos.clear(); a = { artigos: new Map(), ix: criarCompacto(), lidos: new Map() };
    for (const l of db.todos('SELECT id,pessoa,em,usado,pontos FROM estudos WHERE pessoa=?', p)) try { const d = cofre.abrir(l.pontos, rotuloV(l)), pts = desempacotar(d.p); a.artigos.set(l.id, { id: l.id, titulo: d.t, url: d.u, em: l.em, usado: l.usado, n: pts.length }); pts.forEach((x, k) => a.ix.por(`${l.id}|${k}`, x)); } catch (e) { registro.falha('estudos', e); }
    abertos.set(p, a); return a;
  }
  /** O texto só sai do disco quando precisa; ficam os 6 últimos à mão. */
  function frasesDe(p, id) { const a = abrir(p); let f = a.lidos.get(id); if (!f) { const l = db.um('SELECT id,pessoa,dados FROM estudos WHERE id=? AND pessoa=?', id, p); if (!l) return []; f = tirarDe(cofre.abrir(l.dados, rotulo(l))); } a.lidos.delete(id); a.lidos.set(id, f); if (a.lidos.size > 6) a.lidos.delete(a.lidos.keys().next().value); return f; }
  function tirar(p, id) { const a = abrir(p), x = a.artigos.get(String(id || '')); if (!x) return false; for (let k = 0; k < x.n; k++) a.ix.tirar(`${x.id}|${k}`); a.artigos.delete(x.id); a.lidos.delete(x.id); db.rodar('DELETE FROM estudos WHERE id=? AND pessoa=?', x.id, p); return true; }
  const seguro = (fn, padrao) => { try { return fn(); } catch (e) { registro.falha('estudos', e); return padrao; } }, fontes = (x) => [{ url: x.url, nome: `Wikipédia: ${x.titulo}` }, { url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br', nome: 'CC BY-SA 4.0' }];
  const kNao = (p) => `estudo_nao:${p}`, marca = (t) => hash(limpar(t)).slice(0, 16), recusada = (p, t) => (db.ajuste(kNao(p)) || []).includes(marca(t));
  function usou(p, x) { x.usado = Date.now(); db.rodar('UPDATE estudos SET usado=? WHERE id=? AND pessoa=?', x.usado, x.id, p); }
  return {
    fontes,
    /** Guarda um artigo lido. O mesmo artigo de novo troca o velho. Devolve quantas frases ficaram. */
    guardar(p, { titulo, url, texto }, agora = Date.now()) {
      return seguro(() => {
        const frases = partirArtigo(texto); if (frases.length < 2) return 0; const a = abrir(p); for (const x of a.artigos.values()) if (x.url === url) tirar(p, x.id);
        const pts = []; for (let k = 0; k * PULO < frases.length && (k === 0 || k * PULO + 1 < frases.length); k++) pts.push(apertar(tracosDe(trechoDe(frases, k), titulo))); const l = { id: novoId(), pessoa: p };
        db.rodar('INSERT INTO estudos (id,pessoa,em,usado,pontos,dados) VALUES (?,?,?,?,?,?)', l.id, p, agora, agora, cofre.fechar({ t: titulo, u: url, p: empacotar(pts) }, rotuloV(l)), cofre.fechar(guardar(frases), rotulo(l)));
        a.artigos.set(l.id, { id: l.id, titulo, url, em: agora, usado: agora, n: pts.length }); pts.forEach((x, k) => a.ix.por(`${l.id}|${k}`, x)); a.lidos.set(l.id, frases);
        const sobra = [...a.artigos.values()].filter((x) => x.id !== l.id).sort((x, y) => x.usado - y.usado).slice(0, Math.max(0, a.artigos.size - max)); for (const x of sobra) tirar(p, x.id); return frases.length;
      }, 0);
    },
    tem: (p, url) => seguro(() => [...abrir(p).artigos.values()].some((x) => x.url === url && Date.now() - x.em < VALE), false),
    /** Resposta certeira, copiada de um artigo já lido: { texto, fontes } ou null. Na hora e sem internet. */
    responder(p, frase) {
      const q = lerPergunta(frase); if (!q) return null; return seguro(() => {
        const a = abrir(p); let m = null; for (const x of a.artigos.values()) { if (!sobreIsto(q, x.titulo)) continue; const r = lerArtigo(q, x.titulo, frasesDe(p, x.id)); if (r && (!m || r.nota > m.r.nota)) m = { r, x }; }
        if (!m) return null; let t = m.r.texto.replace(/\s*\([^()]*\)/g, '').replace(/\s+([,.;])/g, '$1').replace(/\s+/g, ' ').trim(); const nome = m.x.titulo.replace(/\s*\([^)]*\)$/, ''), dito = limpar(nome).split(' ').at(-1); if (!limpar(t).includes(dito)) t = `Sobre ${nome}: ${t}`; if (!respondeOTipo(q, t)) return null; /* o número podia estar nos parênteses que tirei */ if (t.length > 330) t = `${t.slice(0, 320).replace(/\s+\S*$/, '').replace(/[,;:]$/, '')}...`; if (recusada(p, t)) return null;
        usou(p, m.x); return { texto: t, fontes: fontes(m.x) };
      }, null);
    },
    /** Os trechos que mais têm a ver com a pergunta, para o cérebro local ler: [{ titulo, texto, artigo }]. */
    trechos(p, frase, quantos = 5) {
      const q = lerPergunta(frase); if (!q) return []; return seguro(() => {
        const a = abrir(p), l = a.ix.buscar(apertar(tracosDaPergunta(q)), 60).map(({ id, nota }) => { const [art, k] = id.split('|'), x = a.artigos.get(art); return { x, k: Number(k), nota }; }), textos = new Map(); for (const y of l) if (!textos.has(y.x.id) && textos.size < 8) textos.set(y.x.id, frasesDe(p, y.x.id));
        const c = l.filter((y) => textos.has(y.x.id)).map((y) => ({ titulo: y.x.titulo, texto: trechoDe(textos.get(y.x.id), y.k).slice(0, 700), i: y.k, nota: y.nota, artigo: y.x })); return peneirar(q, c, quantos).filter((y) => y.n >= 1.5);
      }, []);
    },
    recusada, /** "Isso está errado": não repete esta frase. */
    recusar(p, texto) { const l = db.ajuste(kNao(p)) || [], m = marca(texto); if (!l.includes(m)) db.ajustar(kNao(p), [...l, m].slice(-300)); },
    listar: (p) => seguro(() => [...abrir(p).artigos.values()].sort((x, y) => y.em - x.em).map(({ id, titulo, url, em, n }) => ({ id, titulo, url, em, trechos: n })), []),
    tirar, quantos: () => db.um('SELECT COUNT(*) n FROM estudos').n, memoria: (p) => abrir(p).ix.bytes,
    esquecer(p) { abertos.delete(p); db.rodar('DELETE FROM estudos WHERE pessoa=?', p); db.ajustar(kNao(p), null); },
    limpar(agora = Date.now()) { for (const l of db.todos('SELECT id,pessoa FROM estudos WHERE usado<?', agora - 2 * VALE)) tirar(l.pessoa, l.id); },
  };
}
