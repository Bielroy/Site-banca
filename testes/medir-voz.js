// Mede o acerto do "quem está falando". Fora da bateria: demora e precisa de programas a mais.
//   node testes/medir-voz.js            vozes sintéticas (espeak-ng e, se o ffmpeg tiver, flite)
//   node testes/medir-voz.js PASTA      gravações de verdade: PASTA/pessoa/*.wav (PCM 16 bits), 6 para cadastrar e o resto para testar
import { execFileSync as rodar } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resumir, juntar, comparar, distancia, TAXA, AMOSTRAS, LIMIAR, MARGEM } from '../comum/timbre.js';

let s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
function ler(f) { const b = fs.readFileSync(f); let p = 12, sr = 0, ca = 1; while (p < b.length - 8) { const id = b.toString('latin1', p, p + 4); let n = b.readUInt32LE(p + 4); if (id === 'fmt ') { ca = b.readUInt16LE(p + 10); sr = b.readUInt32LE(p + 12); } if (id === 'data') { n = Math.min(n, b.length - p - 8); return { sr, x: Float32Array.from({ length: Math.floor(n / 2 / ca) }, (_, i) => b.readInt16LE(p + 8 + 2 * ca * i) / 32768) }; } p += 8 + n + (n & 1); } throw new Error(`Não li ${f}`); }
/** Suja o som como numa casa: voz um pouco mais grave ou aguda, outro microfone, eco e barulho (de 30 a 10 dB). m: quanto. */
function sujar({ x, sr }, m) {
  const r = sr / TAXA * (1 + g() * 0.03 * m), a = g() * 0.12 * m, eco = Math.round(TAXA * (0.01 + rnd() * 0.03)), ge = rnd() * 0.3 * m; let y = 0, e = 0, q = 0;
  const o = Float32Array.from({ length: Math.floor(x.length / r) }, (_, i) => { const p = i * r, k = Math.floor(p), v = x[k] * (1 - p + k) + (x[k + 1] || 0) * (p - k), z = v + a * y; y = v; return z; });
  for (let i = eco; i < o.length; i++) o[i] += ge * o[i - eco]; for (const v of o) e += v * v; const nv = Math.sqrt(e / o.length) * 10 ** (-(30 - 20 * m * rnd()) / 20), gan = 0.3 + rnd() * 0.7, pad = 4800;
  return Float32Array.from({ length: o.length + 2 * pad }, (_, i) => { q = 0.7 * q + g() * 0.7; return ((o[i - pad] || 0) + q * nv) * gan; });
}
const PT = ['Jarvis, liga a luz da sala e abaixa o volume da televisão', 'Que horas começa a chover amanhã de tarde', 'Coloca o ar do quarto em vinte e três graus', 'Quanto a gente gastou de energia essa semana', 'Me ajuda a fazer um bolo de cenoura com chocolate', 'Desliga tudo e boa noite, até amanhã cedo', 'Liga a televisão da sala por favor', 'Como está a geladeira hoje', 'Apaga a luz do quarto das crianças', 'Abre a netflix na televisão', 'Está muito quente, aumenta o vento do ar', 'Quais aparelhos estão ligados agora', 'Toca uma música calma na caixa de som', 'Vai chover no fim de semana'];
const EN = ['Turn on the living room light and lower the volume', 'What time does the rain start tomorrow afternoon', 'Set the bedroom air conditioner to twenty three degrees', 'How much energy did we spend this week', 'Help me bake a carrot cake with chocolate', 'Turn everything off and good night, see you tomorrow', 'Turn on the television please', 'How is the refrigerator doing today', 'Switch off the light in the kids bedroom', 'Open the movie app on the television', 'It is too hot, raise the fan speed', 'Which devices are on right now', 'Play some calm music on the speaker', 'Is it going to rain this weekend'];
const VOZES = 'Adam Alex Alicia Andrea Andy Annie antonio aunty belinda benjamin boris caleb david Denis Diogo ed edward Gene Henrique Hugo john Lee linda marcelo Marco Mario max Michael michel miguel Mike Nguyen pablo paul pedro quincy rob robert sandro shelby steph steph2 steph3 travis victor zac anika norbert f1 f2 f3 f4 f5 m1 m2 m3 m4 m5 m6 m7 m8 grandma grandpa'.split(' ');
function sinteticas(d) {
  for (const v of VOZES) { fs.mkdirSync(`${d}/es-${v}`); PT.forEach((f, i) => rodar('espeak-ng', ['-p', String(38 + (i * 7 + v.length * 5) % 25), '-s', String(145 + (i * 13) % 45), '-v', `pt-br+${v}`, '-w', `${d}/es-${v}/${String(i).padStart(2, '0')}.wav`, f])); }
  try { for (const v of ['kal16', 'awb', 'rms', 'slt']) { fs.mkdirSync(`${d}/fl-${v}`); EN.forEach((f, i) => { fs.writeFileSync(`${d}/t.txt`, f); rodar('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `flite=textfile=${d}/t.txt:voice=${v}`, `${d}/fl-${v}/${String(i).padStart(2, '0')}.wav`]); }); } } catch { console.log('Sem flite: só espeak-ng.'); }
}
const real = process.argv[2], pasta = real || fs.mkdtempSync(path.join(os.tmpdir(), 'vozes-')); let ms = 0, som = 0, n = 0, curtas = 0;
try {
  if (!real) sinteticas(pasta);
  const soma = (t) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7); let gente = fs.readdirSync(pasta).filter((p) => fs.statSync(path.join(pasta, p)).isDirectory()).sort((a, b) => soma(a) - soma(b));
  if (!real) gente = gente.filter((_, i) => i % 2 === 0); // a outra metade serviu para acertar os números do timbre.js: não vale como prova
  const G = {}; let recusadas = 0;
  for (const p of gente) {
    const w = fs.readdirSync(path.join(pasta, p)).filter((f) => f.endsWith('.wav')).sort().map((f) => ler(path.join(pasta, p, f))), passa = (o, m) => { const x = sujar(o, m), t = performance.now(), r = resumir(x); ms += performance.now() - t; som += x.length / TAXA; n++; if (!r.v) curtas++; return r.v; }; // áudio de verdade já vem sujo
    const m = juntar(w.slice(0, AMOSTRAS).map((o) => passa(o, real ? 0 : 0.4)).filter(Boolean)); if (!m) { recusadas++; continue; }
    G[p] = { m, p, testes: w.slice(AMOSTRAS).flatMap((o) => (real ? [passa(o, 0)] : [passa(o, 1), passa(o, 1), passa(o, 1)])).filter(Boolean) };
  }
  const l = Object.values(G), pc = (a, b) => `${(100 * a / b).toFixed(1)}%`; console.log(`${l.length} vozes, ${n} falas (${curtas} sem som bastante), ${recusadas} cadastros recusados, ${(ms / n).toFixed(1)} ms por fala de ${(som / n).toFixed(1)} s; limiar ${LIMIAR}, margem ${MARGEM}`);
  for (const casa of [1, 2, 3, 5]) {
    let certo = 0, troca = 0, nada = 0, aceito = 0, fora = 0;
    for (let c = 0; c < 400; c++) { const q = l.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), dentro = q.slice(0, casa); for (const x of dentro) for (const v of x.testes) { const r = comparar(v, dentro); if (!r) nada++; else if (r === x) certo++; else troca++; } for (const x of q.slice(casa, casa + 3)) for (const v of x.testes) { fora++; if (comparar(v, dentro)) aceito++; } }
    const t = certo + troca + nada; console.log(`${casa} cadastrada(s): certo ${pc(certo, t)}, "não sei" ${pc(nada, t)}, nome trocado ${(100 * troca / t).toFixed(2)}%, estranho aceito ${pc(aceito, fora)}`);
  }
  if (process.env.PARES) { const o = []; for (const a of l) for (const b of l) if (a.p < b.p) o.push([distancia(a.m, b.m), a.p, b.p]); console.log(o.sort((a, b) => a[0] - b[0]).slice(0, 12)); }
} finally { if (!real) fs.rmSync(pasta, { recursive: true, force: true }); }
