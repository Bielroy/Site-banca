// Compara o SENTIDO das frases, não as palavras: "por que o céu fica azul" cai do lado de "por que o céu é azul".
// O modelo mora em modelos/sentido-pt e roda num fio à parte, sem internet. Parado por 6 horas, devolve a memória (reabrir custa segundos no celular).
// Sem ele (não instalou, ou SENTIDO=nao), tudo continua pelas regras de sempre: quem chama recebe null.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { limpar } from '../comum/entender.js';
import { criarRegistro } from './registro.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), DESCANSO = 6 * 3600000;
export function criarSentido({ env = process.env, pasta = path.join(RAIZ, 'modelos', 'sentido-pt'), registro = criarRegistro(), descanso = DESCANSO } = {}) {
  let w = null, abrindo = null, n = 0, relogio, quebrado = 0; const esperando = new Map(), guardados = new Map();
  const tem = (() => { if (env.SENTIDO === 'nao' || !fs.existsSync(path.join(pasta, 'sentido.onnx'))) return false; try { const r = createRequire(import.meta.url); r.resolve('onnxruntime-web/wasm'); r.resolve('@huggingface/tokenizers'); return true; } catch { return false; } })();
  function fechar() { const x = w; w = null; abrindo = null; clearTimeout(relogio); x?.terminate(); for (const e of esperando.values()) e(null); esperando.clear(); }
  function abrir() {
    if (abrindo) return abrindo; const t0 = Date.now(), x = new Worker(new URL('./sentido-fio.js', import.meta.url), { workerData: { pasta }, execArgv: [] }); w = x; x.unref();
    abrindo = new Promise((ok) => { x.on('message', (m) => { if (m.pronto) { registro.ok('sentido', Date.now() - t0); return ok(true); } const e = esperando.get(m.id); esperando.delete(m.id); if (m.erro) registro.falha('sentido', new Error(m.erro)); e?.(m.l || null); }); x.on('error', (e) => { registro.falha('sentido', e); quebrado = Date.now(); ok(false); if (w === x) fechar(); }); x.on('exit', () => { ok(false); if (w === x) fechar(); }); }); return abrindo;
  }
  /** Os pontos de várias frases, na ordem. null: sem modelo, ou passou do prazo (a conversa não espera). */
  async function pontos(frases, prazo = 1500) {
    if (!tem || Date.now() - quebrado < 600000) return null; const limpo = frases.map((f) => String(f).replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 600)), faltam = [...new Set(limpo.filter((f) => !guardados.has(f)))];
    if (faltam.length) { let r; const tempo = new Promise((ok) => { r = setTimeout(ok, prazo, null); }), l = await Promise.race([tempo, (async () => { if (!(await abrir()) || !w) return null; const i = ++n; return new Promise((ok) => { esperando.set(i, ok); w.postMessage({ id: i, frases: faltam }); }); })()]); clearTimeout(r); clearTimeout(relogio); relogio = setTimeout(() => { if (!esperando.size) fechar(); }, descanso); relogio.unref?.(); if (!l) return null; const agora = new Map(faltam.map((f, k) => [f, l[k]])), sai = limpo.map((f) => guardados.get(f) || agora.get(f)); for (const [f, v] of agora) guardados.set(f, v); while (guardados.size > 600) guardados.delete(guardados.keys().next().value); return sai; }
    return limpo.map((f) => guardados.get(f));
  }
  return { ligado: () => tem, vivo: () => !!w, pontos, ponto: async (f, prazo) => (await pontos([f], prazo))?.[0] || null, aquecer: () => { if (tem) void abrir(); }, fechar };
}
/** De -1 a 1: quanto os dois pontos olham para o mesmo lado. */
export function perto(a, b) { if (!a || !b || a.length !== b.length) return 0; let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return s / (Math.sqrt(x * y) || 1); }

// O modelo acha "quando nasceu" e "quando morreu" quase iguais. Estas travas não deixam trocar uma pela outra.
const OPOSTOS = [['nasc', 'morr|falec'], ['maior|maximo', 'menor|minimo'], ['mais', 'menos'], ['primeir', 'ultim'], ['antes', 'depois'], ['aument|sob', 'diminu|abaix|desc|baix'], ['lig|acend', 'deslig|apag'], ['abr', 'fech'], ['comec|inici', 'termin|acab'], ['quente|calor', 'frio|gelad'], ['norte', 'sul'], ['leste', 'oeste'], ['melhor', 'pior'], ['homem|menino|macho', 'mulher|menina|femea'], ['fazer|preparar', 'tirar|limpar|remover'], ['compr', 'vend'], ['entr', 'sai'], ['pai', 'mae'], ['rapid', 'lent|devagar'], ['sem', 'com']], CLASSE = [['quem', /\bquem\b/], ['quando', /\b(quando|que dia|que ano|que data|em que ano)\b/], ['onde', /\b(onde|aonde|em que (pais|cidade|lugar|estado))\b/], ['quanto', /\b(quant\w+|que horas|distancia|altura|peso)\b/], ['porque', /\b(por ?que|porque|motivo|razao|causa|o que faz)\b/], ['como', /\bcomo\b/]];
/** Uma pede o contrário da outra (maior e menor, ligar e desligar), outro tipo de resposta (quando e onde) ou outro número? */
export function contradiz(a, b) {
  const x = limpar(a), y = limpar(b), nums = (t) => (t.match(/\d+(?:[.,]\d+)?/g) || []).sort().join('|'), nega = (t) => /\b(nao|nunca|jamais|nem)\b/.test(t); if (nums(x) !== nums(y) || nega(x) !== nega(y)) return true;
  for (const [p, q] of OPOSTOS) { const P = new RegExp(`\\b(?:${p})`), Q = new RegExp(`\\b(?:${q})`); if ((P.test(x) && !Q.test(x) && Q.test(y) && !P.test(y)) || (Q.test(x) && !P.test(x) && P.test(y) && !Q.test(y))) return true; }
  const ca = CLASSE.find(([, r]) => r.test(x))?.[0], cb = CLASSE.find(([, r]) => r.test(y))?.[0]; return !!(ca && cb && ca !== cb);
}
export function mesmoSentido(a, b, nota) {
  if (nota < 0.84 || contradiz(a, b)) return false; const x = limpar(a), y = limpar(b);
  const fortes = (t) => new Set(t.replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 3 && !/^(qual|quais|quem|quando|onde|quanto\w*|quanta\w*|como|porque|para|sobre|voce|posso|pode|fazer|faco|tempo|minutos|horas|jeito|lugar|coisa|esse|essa|esta|isso|colocar|leva|fica|existe\w*|mundo)$/.test(w)).map((w) => w.slice(0, 5))), f = fortes(x), g = fortes(y), menor = f.size <= g.size ? f : g, outro = menor === f ? g : f; const soF = [...f].filter((w) => !g.has(w)), soG = [...g].filter((w) => !f.has(w)); if (soF.length === 1 && soG.length === 1) return false; // "rio mais longo" e "rio mais largo": a frase é a mesma, a pergunta não
  if (nota >= 0.93) return true; /* na faixa do meio, as palavras fortes têm de bater */ return menor.size > 0 && [...menor].every((w) => outro.has(w));
}
