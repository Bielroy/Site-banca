// Timbre: resume uma fala em poucos números (cor da voz e tom) e compara com as vozes cadastradas.
// Só serve de palpite para chamar pelo nome. Não é prova de quem fala: não dá acesso nem confirma nada.
export const TAXA = 16000, AMOSTRAS = 6, VERSAO = 1;
const N = 512, JANELA = 400, PASSO = 160, FILTROS = 24, CEPS = 14, MEIA = N / 2;
/** Quantos números tem o resumo: média e variação de cada coeficiente, tom e variação do tom. */
export const TAMANHO = CEPS * 2 + 2;

const hz2mel = (f) => 1127 * Math.log(1 + f / 700), mel2hz = (m) => 700 * (Math.exp(m / 1127) - 1);
let T = null;
/** Tabelas feitas uma vez só: janela, giros da FFT, filtros e cosseno. */
function tabelas() {
  if (T) return T; const jan = Float32Array.from({ length: JANELA }, (_, i) => 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (JANELA - 1)));
  const cos = Float32Array.from({ length: MEIA }, (_, i) => Math.cos(2 * Math.PI * i / N)), sen = Float32Array.from({ length: MEIA }, (_, i) => -Math.sin(2 * Math.PI * i / N)), inv = new Uint16Array(N);
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 1, x = i; b < N; b <<= 1, x >>= 1) r = r << 1 | (x & 1); inv[i] = r; }
  const a = hz2mel(120), z = hz2mel(6500), p = Array.from({ length: FILTROS + 2 }, (_, i) => mel2hz(a + (z - a) * i / (FILTROS + 1)) * N / TAXA), filtros = [];
  for (let f = 1; f <= FILTROS; f++) { const l = []; for (let k = Math.ceil(p[f - 1]); k < p[f + 1]; k++) l.push([k, k < p[f] ? (k - p[f - 1]) / (p[f] - p[f - 1]) : (p[f + 1] - k) / (p[f + 1] - p[f])]); filtros.push(l); }
  const dct = Array.from({ length: CEPS }, (_, c) => Float32Array.from({ length: FILTROS }, (_, f) => Math.sqrt(2 / FILTROS) * Math.cos(Math.PI * (c + 1) * (f + 0.5) / FILTROS)));
  return T = { jan, cos, sen, inv, filtros, dct, re: new Float32Array(N), im: new Float32Array(N), log: new Float32Array(FILTROS) };
}
function fft({ re, im, cos, sen }) {
  for (let n = 2; n <= N; n <<= 1) for (let i = 0, m = n >> 1, s = N / n; i < N; i += n) for (let j = 0; j < m; j++) { const a = i + j, b = a + m, c = cos[j * s], d = sen[j * s], x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; }
}
/** Tom em volta de um ponto, em Hz; 0 quando não é som com voz. Trabalha a 8 kHz, que basta. */
function tomEm(x, ini) {
  const Q = 480, L0 = 18, L1 = 130; if (ini < 0 || ini + (Q + 1) * 2 > x.length) return 0; const s = tomEm.s ||= new Float32Array(Q), r = tomEm.r ||= new Float32Array(L1 + 1); let media = 0;
  for (let i = 0; i < Q; i++) media += s[i] = (x[ini + 2 * i] + x[ini + 2 * i + 1]) / 2; media /= Q; for (let i = 0; i < Q; i++) s[i] -= media;
  const M = Q - L1; let e0 = 0, maior = 0; for (let i = 0; i < M; i++) e0 += s[i] * s[i]; if (e0 < 1e-7) return 0; let e = 0; for (let i = L0; i < L0 + M; i++) e += s[i] * s[i];
  for (let l = L0; l <= L1; l++) { let c = 0; for (let i = 0; i < M; i++) c += s[i] * s[i + l]; r[l] = c / Math.sqrt(e0 * e + 1e-12); if (r[l] > maior) maior = r[l]; if (l < L1) e += s[l + M] ** 2 - s[l] ** 2; }
  if (maior < 0.6) return 0; for (let l = L0 + 1; l < L1; l++) if (r[l] >= maior * 0.88 && r[l] >= r[l - 1] && r[l] > r[l + 1]) return TAXA / 2 / l; return 0; // o primeiro pico alto evita cair uma oitava
}
const mediana = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];

/** x: som a 16 kHz (Float32Array). Devolve { v, segundos } ou { falta: 'curta' | 'baixa' | 'ruido' }. O som não é guardado nem alterado. */
export function resumir(x) {
  const t = tabelas(), n = Math.floor((x.length - JANELA) / PASSO) + 1; if (!(n > 20)) return { falta: 'curta' };
  const db = new Float32Array(n); for (let q = 0; q < n; q++) { let e = 0; for (let i = q * PASSO, f = i + JANELA; i < f; i++) e += x[i] * x[i]; db[q] = 10 * Math.log10(e / JANELA + 1e-10); }
  const ord = Float32Array.from(db).sort(), chao = ord[Math.floor(n * 0.1)], topo = ord[Math.floor(n * 0.95)]; if (topo < -50) return { falta: 'baixa' }; if (topo - chao < 6) return { falta: 'ruido' };
  const corte = Math.max(topo - 25, chao + (topo - chao) * 0.35), som = new Float64Array(CEPS), qua = new Float64Array(CEPS), tons = []; let k = 0;
  for (let q = 0; q < n; q++) {
    if (db[q] < corte) continue; const ini = q * PASSO, f0 = tomEm(x, ini - 280); if (!f0) continue; tons.push(Math.log2(f0)); k++;
    t.im.fill(0); for (let i = 0; i < N; i++) t.re[t.inv[i]] = i < JANELA ? (x[ini + i] - 0.97 * (x[ini + i - 1] || 0)) * t.jan[i] : 0; fft(t);
    for (let f = 0; f < FILTROS; f++) { let s = 0; for (const [b, w] of t.filtros[f]) s += w * (t.re[b] * t.re[b] + t.im[b] * t.im[b]); t.log[f] = Math.log(s + 1e-9); }
    for (let c = 0; c < CEPS; c++) { let s = 0; const d = t.dct[c]; for (let f = 0; f < FILTROS; f++) s += d[f] * t.log[f]; som[c] += s; qua[c] += s * s; }
  }
  if (k < 60) return { falta: 'curta' }; const v = []; for (let c = 0; c < CEPS; c++) v.push(som[c] / k); for (let c = 0; c < CEPS; c++) v.push(Math.sqrt(Math.max(0, qua[c] / k - (som[c] / k) ** 2)));
  const tom = mediana(tons); v.push(tom, mediana(tons.map((y) => Math.abs(y - tom)))); return { v: v.map((y) => Math.round(y * 1000) / 1000), segundos: k * PASSO / TAXA };
}

// ------------------------------------------------------------------ comparação
// Quanto cada número costuma mudar na MESMA pessoa, e quanto ele ajuda a separar pessoas.
// Medido com vozes sintéticas e som sujo de propósito (testes/medir-voz.js); no tom, a folga é maior do que a medida, porque gente varia mais que robô.
const MUDA = [1.53, 0.84, 1.55, 0.72, 0.59, 0.5, 0.43, 0.4, 0.49, 0.4, 0.39, 0.36, 0.3, 0.29, 1.04, 0.66, 0.78, 0.63, 0.47, 0.42, 0.37, 0.34, 0.34, 0.25, 0.23, 0.21, 0.15, 0.16, 0.12, 0.026];
const PESA = [0.49, 0.65, 0.34, 0.83, 0.78, 0.75, 0.7, 0.71, 0.51, 0.61, 0.75, 0.77, 0.6, 0.68, 0.15, 0.43, 0.38, 0.4, 0.49, 0.57, 0.44, 0.52, 0.64, 0.69, 0.68, 0.6, 0.59, 0.65, 0.95, 0.39], PESO = PESA.reduce((a, b) => a + b);
/** Longe disto não é ninguém cadastrado; com o segundo perto demais do primeiro, também não digo. */
export const LIMIAR = 1.15, MARGEM = 0.25, COERENTE = 1.6;
export const valido = (v) => Array.isArray(v) && v.length === TAMANHO && v.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 100) && v[CEPS * 2] > 5 && v[CEPS * 2] < 9.5;
export const distancia = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + PESA[i] * ((x - b[i]) / MUDA[i]) ** 2, 0) / PESO);
/** Várias gravações da mesma pessoa viram um modelo só; null se uma delas destoa das outras (outra pessoa ou muito barulho). */
export function juntar(l) { const m = l[0].map((_, i) => Math.round(l.reduce((s, v) => s + v[i], 0) / l.length * 1000) / 1000); return l.some((v) => distancia(v, m) > COERENTE) ? null : m; }
/** lista: [{ m, ... }]. Devolve o item mais parecido, ou null ("não sei quem é"). */
export function comparar(v, lista, { limiar = LIMIAR, margem = MARGEM } = {}) {
  let a = null, da = Infinity, db = Infinity; for (const x of lista) { const d = distancia(v, x.m); if (d < da) { db = da; da = d; a = x; } else if (d < db) db = d; } return da < limiar && db - da > margem ? a : null;
}
