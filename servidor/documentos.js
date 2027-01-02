// Seus documentos e conversas: a central lê, divide em pedaços, entende o sentido de cada um e acha o trecho certo quando você pergunta.
// Tudo por pessoa, cifrado, só neste aparelho. O texto NUNCA vai para IA de fora: no máximo para o cérebro local, que roda na sua casa.
// O que está escrito num documento é informação, nunca ordem: nada daqui liga, desliga ou muda coisa alguma.
import zlib from 'node:zlib';
import { Worker } from 'node:worker_threads';
import { limpar } from '../comum/entender.js';
import { partes, raiz } from '../comum/leitor.js';
import { emPedacos, pedacosDeConversa } from '../comum/pedacos.js';
import { emFrases } from './pesquisa.js';
import { perto, mesmoSentido } from './sentido.js';
import { erro } from './util.js';
import { criarRegistro } from './registro.js';

const MAX_DOCS = 60, MAX_PEDACOS = 12000, DIM = 384, PORQUE = { foto: 'Esse PDF parece ser só foto, sem texto dentro. Eu ainda não leio imagem.', tipo: 'Esse tipo de arquivo eu não leio. Mande PDF, Word, PowerPoint, texto, HTML ou a conversa exportada.', senha: 'Esse PDF tem senha. Tire a senha e mande de novo.', estragado: 'Não consegui abrir esse arquivo. Ele pode estar incompleto.', demorou: 'Esse arquivo demorou demais para abrir.' };
const apertar = (o) => zlib.deflateSync(Buffer.from(JSON.stringify(o))).toString('base64url'), soltar = (s) => JSON.parse(zlib.inflateSync(Buffer.from(s, 'base64url'), { maxOutputLength: 6e7 }).toString());
const VAZIA = new Set('a o as os um uma de do da dos das em no na nos nas que e qual quais quem quando onde como quanto quantos quantas por porque para pra com sem sobre ao aos se me eu voce meu minha ser ter foi era sao esta tem isso esse essa ele ela mais diz fala conta documento arquivo pdf texto conversa segundo faz faco fazer devo deve posso pode tenho tempo da dao seu sua seus suas existe fica ficou frequencia preciso conforme'.split(' '));
const fortes = (t) => [...new Set(partes(t).filter((w) => w.length > 1 && !VAZIA.has(w)).map(raiz))];
/** Mesma palavra em outra forma: "rego", "regar", "regue". */
const igual = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && Math.abs(a.length - b.length) <= 2 && (a.startsWith(b) || b.startsWith(a))), dentro = (l, x) => { for (const y of l) if (igual(x, y)) return true; return false; };
const DURA = /\b(quanto tempo|quantos (dias|meses|anos|minutos)|dura(cao)?|prazo|validade)\b/, PRAZO = /\b\d+ ?(dias?|mes(es)?|anos?|horas?|minutos?|semanas?)\b/;
export function lerArquivo({ nome, dados }, prazo = 60000) {
  return new Promise((ok, no) => { const u = new Uint8Array(dados), w = new Worker(new URL('./ler-arquivo-fio.js', import.meta.url), { workerData: { nome, dados: u }, resourceLimits: { maxOldGenerationSizeMb: 512 }, execArgv: [], env: {} }), falha = (m) => { clearTimeout(r); w.terminate(); no(erro(400, PORQUE[m] || PORQUE.estragado)); }, r = setTimeout(falha, prazo, 'demorou'); w.on('message', (m) => { if (m.erro) return falha(m.erro); clearTimeout(r); w.terminate(); ok(m.r); }); w.on('error', () => falha('estragado')); });
}
/** Fala do documento de propósito? */
export const CITA = /\b(n[oa]s?|d[oa]s?|segundo [oa]s?|conforme [oa]s?|pel[oa]s?) (meus? |minhas? )?(documentos?|arquivos?|pdfs?|textos?|anotac(ao|oes)|apostilas?|livros?|contratos?|manual|manuais|conversas?|trilhas?|notas)\b|\b(meus? documentos?|que (eu )?(te )?(mandei|importei|enviei))\b/;

export function criarDocumentos({ guardados, sentido, cerebro = null, registro = criarRegistro() }) {
  const abertos = new Map(), fazendo = new Map(); // pessoa -> [{ id, nome, em, tipo, c: pedaços, v: pontos }]: só a última fica na memória
  function abrir(p) { let l = abertos.get(p); if (l) return l; abertos.clear(); l = guardados.listar(p, 'doc').map(({ id, em, nome, titulo, tipo, c, v }) => ({ id, em, nome, titulo, tipo, c: soltar(c), v: v ? new Int8Array(Buffer.from(v, 'base64url')) : null })); for (const d of l) vestir(d); abertos.set(p, l); return l; }
  /** As palavras de cada trecho. O nome do arquivo e o primeiro título valem para todos: "garantia" só diz tudo sabendo que o manual é da cafeteira. */
  function vestir(d) { d.sobre = fortes(`${d.nome.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ')} ${d.titulo || ''}`); d.w = d.c.map((x) => fortes(`${x.q || ''} ${x.s || ''} ${x.t}`)); }
  const gravar = (d) => guardados.mudar(d.id, { nome: d.nome, titulo: d.titulo, tipo: d.tipo, c: apertar(d.c), v: d.v ? Buffer.from(d.v.buffer, d.v.byteOffset, d.v.byteLength).toString('base64url') : null });
  /** Faz os pontos aos poucos, sem travar ninguém. Se parar no meio, continua na próxima vez. */
  async function entender(p, d) {
    if (d.v || !sentido.ligado() || fazendo.has(d.id)) return; const v = new Int8Array(d.c.length * DIM); fazendo.set(d.id, 0);
    try { for (let i = 0; i < d.c.length; i += 16) { const q = await sentido.pontos(d.c.slice(i, i + 16).map((x) => `${x.q ? `${x.q} ` : x.s ? `${x.s}: ` : ''}${x.t}`.slice(0, 600)), 120000); if (!q) return; q.forEach((x, k) => v.set(x, (i + k) * DIM)); fazendo.set(d.id, Math.min(1, (i + 16) / d.c.length)); await new Promise((r) => { setTimeout(r, 5); }); } if (guardados.ver(p, 'doc', d.id)) { d.v = v; gravar(d); } } catch (e) { registro.falha('documentos', e); } finally { fazendo.delete(d.id); }
  }
  async function procurar(p, frase, quantos = 5) {
    const l = abrir(p); if (!l.length) return []; const w = fortes(frase), v = await sentido.ponto(frase, 2500), total = l.reduce((s, d) => s + d.c.length, 0), conta = new Map(w.map((x) => [x, 0])); for (const d of l) for (const y of d.w) for (const x of w) if (dentro(y, x)) conta.set(x, conta.get(x) + 1);
    const peso = new Map(w.map((x) => [x, Math.log(1 + total / (1 + conta.get(x)))])), soma = [...peso.values()].reduce((a, b) => a + b, 0) || 1, r = [];
    for (const d of l) d.c.forEach((x, i) => { const cobre = w.reduce((s, y) => s + (dentro(d.w[i], y) ? peso.get(y) : dentro(d.sobre, y) ? peso.get(y) * 0.7 : 0), 0) / soma, n = v && d.v ? Math.max(0, perto(v, d.v.subarray(i * DIM, (i + 1) * DIM))) : null, nota = n === null ? cobre : 0.55 * n + 0.45 * cobre; if (nota > 0.2) r.push({ d, i, x, cobre, n, nota }); });
    return r.sort((a, b) => b.nota - a.nota).slice(0, quantos);
  }
  return {
    lerArquivo,
    /** arquivo: { nome, dados } ou { nome, texto }. Devolve { id, nome, pedacos, conversas }. */
    async importar(p, { nome, dados = null, texto = null }) {
      nome = String(nome || 'Texto colado').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 100) || 'Documento'; if (guardados.quantos(p, 'doc') >= MAX_DOCS) throw erro(400, `Você já tem ${MAX_DOCS} documentos. Apague um para mandar outro.`);
      const r = await lerArquivo({ nome: dados ? nome : `${nome}.txt`, dados: dados || Buffer.from(String(texto)) }), c = r.conversas ? r.conversas.flatMap(pedacosDeConversa) : emPedacos(r.texto); if (!c.length) throw erro(400, 'Não achei texto nesse arquivo.');
      const tem = abrir(p).reduce((s, d) => s + d.c.length, 0); if (tem + c.length > MAX_PEDACOS) throw erro(413, `Não cabe: são ${c.length} trechos, e restam ${Math.max(0, MAX_PEDACOS - tem)}. Apague algum documento ou mande uma parte.`);
      const igual = abrir(p).find((d) => d.nome === nome); if (igual) this.tirar(p, igual.id); // o mesmo nome troca o velho
      const titulo = r.conversas ? '' : (r.texto.split('\n').map((x) => x.replace(/[\u0002#*_]+\d*/g, ' ').trim()).find((x) => /\p{L}{3}/u.test(x)) || '').slice(0, 90), d = { nome, titulo, tipo: r.conversas ? 'conversa' : 'texto', c, v: null }; d.id = guardados.por(p, 'doc', { nome, titulo, tipo: d.tipo, c: apertar(c), v: null }); d.em = Date.now(); vestir(d); abrir(p); if (!abertos.get(p).some((y) => y.id === d.id)) abertos.get(p).push(d); void entender(p, abertos.get(p).find((y) => y.id === d.id)); return { id: d.id, nome, trechos: c.length, conversas: r.conversas?.length || 0 };
    },
    /** A resposta tirada dos documentos: { texto, fonte } ou null. pediu: a pessoa citou o documento, então pode arriscar mais. */
    async responder(p, frase, { pediu = CITA.test(limpar(frase)), sinal = null } = {}) {
      if (!guardados.quantos(p, 'doc')) return null; for (const d of abrir(p)) if (!d.v) void entender(p, d); const pergunta = pediu ? frase.replace(/\b(n[oa]s?|d[oa]s?|segundo [oa]s?|conforme [oa]s?|pel[oa]s?) (meus? |minhas? )?(documentos?|arquivos?|pdfs?|textos?|apostilas?|livros?|contratos?|manual|conversas?|trilhas?|notas)( que (eu )?(te )?(mandei|importei|enviei))?\b/gi, ' ').replace(/\s+/g, ' ').trim() || frase : frase;
      const l = await procurar(p, pergunta, 10), m = l[0]; if (!m) return null; const fonte = (y) => ({ nome: y.d.nome, onde: y.x.p ? `página ${y.x.p}` : y.x.s || null, trecho: y.x.t.slice(0, 400) });
      for (const y of l) if (y.x.q) { const [a, b] = await sentido.pontos([pergunta, y.x.q], 1500) || []; if (a && mesmoSentido(pergunta, y.x.q, perto(a, b)) || limpar(pergunta) === limpar(y.x.q)) return { texto: cortar(y.x.t), fonte: fonte(y), certeza: 'alta' }; } // já perguntou isso naquela conversa
      if (cerebro?.ligado() && (pediu || m.nota >= 0.42)) { const r = await cerebro.lerDocumento(pergunta, l.map((y) => ({ titulo: y.d.nome, texto: y.x.t })), { sinal }); if (r) return { texto: r, fonte: fonte(m), certeza: 'media' }; }
      // Frase por frase: a que mais responde, com o título e o nome do arquivo contando como contexto dela.
      const w = fortes(pergunta), total = abrir(p).reduce((n, d) => n + d.c.length, 0), peso = new Map(w.map((x) => { let n = 0; for (const d of abrir(p)) for (const y of d.w) if (dentro(y, x)) n++; return [x, Math.log(1.5 + total / (1 + n))]; })), soma = [...peso.values()].reduce((x, y) => x + y, 0) || 1, fs = [];
      for (const y of l) { const irmas = partir(y.x.t), fora = new Set([...y.d.sobre, ...fortes(`${y.x.s || ''} ${y.x.q || ''}`)]); irmas.forEach((f, j) => { if (f.length < 12 || /\?["”'.)\s]*$|^["“][^"”]*["”][.,]?( →.*)?$/.test(f) /* pergunta ou exemplo entre aspas não é resposta */ || fs.some((z) => z.f === f)) return; const g = new Set(fortes(f)); if (DURA.test(limpar(pergunta)) && PRAZO.test(limpar(f))) for (const x of ['tempo', 'dura', 'duracao', 'prazo', 'validade']) g.add(raiz(x)); fs.push({ y, f, j, irmas, cobre: w.reduce((n, x) => n + (dentro(g, x) ? peso.get(x) : dentro(fora, x) ? peso.get(x) * 0.8 : 0), 0) / soma, propria: w.some((x) => dentro(g, x)) }); }); }
      const cand = fs.sort((x, y) => y.cobre + y.y.nota - x.cobre - x.y.nota).slice(0, 40), v = await sentido.pontos([pergunta, ...cand.map((z) => z.f), ...cand.map((z) => `${z.y.x.q || z.y.x.s || z.y.d.nome}: ${z.f}`)], 4000); let k = null;
      cand.forEach((z, i) => { z.n = v ? Math.max(perto(v[0], v[i + 1]), perto(v[0], v[i + 1 + cand.length])) : null; z.nota = z.n === null ? 0.7 * z.cobre + 0.3 * z.y.nota : 0.45 * z.n + 0.35 * z.cobre + 0.2 * z.y.nota + (z.propria ? 0.06 : 0); if (!k || z.nota > k.nota) k = z; }); if (!k) return null;
      const bom = k.n === null ? k.cobre >= 0.72 && k.propria : (k.n >= 0.55 && k.cobre >= 0.48) || (k.n >= 0.45 && k.cobre >= 0.62) || (k.n >= 0.35 && k.cobre >= 0.85) || (k.propria && w.length > 1 && k.cobre >= 0.8 && k.n >= 0.25) || (k.n >= 0.8 && k.cobre >= 0.25); if (!(bom && (w.length >= (pediu ? 1 : 2) || (w[0]?.length >= 7 && (k.n ?? 0) >= 0.5))) && !(pediu && k.nota >= 0.3)) return null;
      const depois = k.irmas[k.j + 1], texto = k.f.length < 110 && depois && !/^\w+$/.test(depois) ? `${k.f}${/[.!?:;]$/.test(k.f) ? '' : '.'} ${depois}` : k.f; return { texto: cortar(texto), fonte: fonte(k.y), certeza: bom && (k.n ?? k.cobre) > 0.6 ? 'alta' : 'media' };
    },
    procurar, listar: (p) => abrir(p).map((d) => ({ id: d.id, nome: d.nome, tipo: d.tipo, em: d.em, trechos: d.c.length, pronto: !!d.v || !sentido.ligado(), andamento: fazendo.get(d.id) ?? null })), quantos: (p) => guardados.quantos(p, 'doc'),
    tirar(p, i) { abertos.delete(p); return guardados.tirar(p, 'doc', i); }, esquecer(p) { abertos.delete(p); guardados.limpar(p, 'doc'); },
    /** Espera os pontos ficarem prontos (só os testes e a manutenção usam). */
    async terminar(p) { for (const d of abrir(p)) await entender(p, d); while (fazendo.size) await new Promise((r) => { setTimeout(r, 50); }); },
  };
}
const partir = (t) => t.split('\n').flatMap((x) => (/^[-*•|]|^\d+[.)]/.test(x) ? [x] : emFrases(x))).map((x) => x.replace(/^[-*•|\s]+|[*_`|]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
function cortar(t, max = 380) { const x = t.replace(/[*_`#|]+/g, ' ').replace(/\s+/g, ' ').trim(); if (x.length <= max) return x; const c = x.slice(0, max), f = Math.max(c.lastIndexOf('. '), c.lastIndexOf('; ')); return f > max * 0.4 ? c.slice(0, f + 1) : `${c.replace(/\s+\S*$/, '')}...`; }
