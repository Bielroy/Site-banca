// Um espaço de pontos que gasta pouca memória. Em vez de guardar cada palavra e cada peso como objeto, cada traço vira 3 bytes:
//   2 bytes dizem QUAL traço (uma de 65.536 gavetas) e 1 byte diz QUANTO ele pesa.
// Dois traços podem cair na mesma gaveta. É raro e só mexe um pouco na nota: quem usa o índice sempre confere o texto depois.
const GAVETAS = 65536, PASSO = 50;
/** Texto -> gaveta, sempre a mesma em qualquer aparelho (FNV-1a, dobrado em 16 bits). */
export function gaveta(t) { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } return ((h >>> 16) ^ h) & 0xffff; }
/** Map(traço -> peso) -> as duas listas de números. */
export function apertar(m) {
  const g = new Map(); for (const [t, p] of m) { const k = typeof t === 'number' ? t : gaveta(t); g.set(k, (g.get(k) || 0) + p); }
  const q = new Uint16Array(g.size), p = new Uint8Array(g.size); let i = 0; for (const [k, v] of g) { q[i] = k; p[i++] = Math.max(1, Math.min(255, Math.round(v * PASSO))); } return { q, p };
}
export function criarCompacto() {
  let q = new Uint16Array(1024), p = new Uint8Array(1024), fim = 0, ini = new Uint32Array(64), tam = new Uint16Array(64), n = 0, mortos = 0, velho = true;
  const ids = [], onde = new Map(), df = new Uint32Array(GAVETAS); let raro = null, pede = null; // as duas mesas de conta só nascem na primeira busca
  const cresce = (x, min) => { let t = x.length; while (t < min) t = Math.ceil(t * 1.5); const y = new x.constructor(t); y.set(x); return y; };
  function arrumar() { // tira os buracos de quem saiu
    let f = 0, k = 0; for (let i = 0; i < n; i++) { if (ids[i] === null) continue; const a = ini[i], t = tam[i]; q.copyWithin(f, a, a + t); p.copyWithin(f, a, a + t); ini[k] = f; tam[k] = t; ids[k] = ids[i]; onde.set(ids[k], k); f += t; k++; }
    ids.length = n = k; fim = f; mortos = 0;
  }
  function tirar(id) { const i = onde.get(id); if (i === undefined) return false; for (let j = ini[i]; j < ini[i] + tam[i]; j++) df[q[j]]--; ids[i] = null; onde.delete(id); velho = true; if (++mortos > 64 && mortos > n / 4) arrumar(); return true; }
  function pesos() { raro ||= new Float32Array(GAVETAS); if (!velho) return; const N = onde.size; for (let i = 0; i < GAVETAS; i++) raro[i] = Math.log(1 + N / (df[i] + 1)) + 0.1; velho = false; }
  return {
    por(id, { q: a, p: b }) {
      tirar(id); if (fim + a.length > q.length) { q = cresce(q, fim + a.length); p = cresce(p, fim + a.length); } if (n + 1 > ini.length) { ini = cresce(ini, n + 1); tam = cresce(tam, n + 1); }
      q.set(a, fim); p.set(b, fim); ini[n] = fim; tam[n] = a.length; ids[n] = id; onde.set(id, n++); fim += a.length; for (const x of a) df[x]++; velho = true;
    }, tirar,
    /** Os pontos mais perto: [{ id, nota }], nota de 0 a 1. */
    buscar({ q: a, p: b }, max = 5) {
      if (!onde.size || !a.length) return []; pesos(); pede ||= new Float32Array(GAVETAS); let qq = 0; for (let i = 0; i < a.length; i++) { const v = b[i] * raro[a[i]]; pede[a[i]] = v; qq += v * v; }
      const l = []; for (let i = 0; i < n; i++) { if (ids[i] === null) continue; let s = 0, nn = 0; for (let j = ini[i], f = j + tam[i]; j < f; j++) { const g = q[j], v = p[j] * raro[g]; nn += v * v; if (pede[g]) s += v * pede[g]; } if (!s) continue; const nota = s / Math.sqrt(qq * nn); if (l.length < max || nota > l.at(-1).nota) { let k = l.length; while (k && l[k - 1].nota < nota) k--; l.splice(k, 0, { id: ids[i], nota }); if (l.length > max) l.pop(); } }
      for (const x of a) pede[x] = 0; return l;
    },
    get tamanho() { return onde.size; }, get bytes() { return q.byteLength + p.byteLength + ini.byteLength + tam.byteLength + df.byteLength + (raro?.byteLength || 0) + (pede?.byteLength || 0); },
  };
}
