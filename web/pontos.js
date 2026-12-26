// Números e medidores feitos de pontos, em SVG. Quem usa leitor de tela ouve o texto normal.
const F = { 0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00110 01000 10000 11111', 3: '01110 10001 00001 00110 00001 10001 01110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110', 6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100', ',': '0 0 0 0 0 1 1', '.': '0 0 0 0 0 0 1', ':': '0 0 1 0 1 0 0', '-': '000 000 000 111 000 000 000', '°': '010 101 010 000 000 000 000', R: '11110 10001 10001 11110 10100 10010 10001', $: '00100 01111 10100 01110 00101 11110 00100', '/': '00001 00001 00010 00100 01000 10000 10000', ' ': '00 00 00 00 00 00 00' };
F[0] = '01110 10001 10001 10001 10001 10001 01110';
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), bola = (x, y, r) => `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
export function pontos(txt, alt = txt, classe = '') {
  let x = 0, d = ''; for (const ch of String(txt)) { const l = (F[ch] || F[' ']).split(' '); l.forEach((ln, j) => [...ln].forEach((b, i) => { if (b === '1') d += bola(x + i + 0.5, j + 0.5, 0.4); })); x += l[0].length + 1; }
  return `<svg class="pts ${classe}" viewBox="0 0 ${Math.max(1, x - 1)} 7" style="aspect-ratio:${Math.max(1, x - 1)}/7" role="img" aria-label="${esc(alt)}"><path d="${d}"/></svg>`;
}
/** Arco de pontos: quanto está aceso de um total. abre = graus do arco. */
export function arco(n, cheio, { abre = 250, raio = 44, bolinha = 1.7 } = {}) {
  let a = '', b = ''; for (let i = 0; i < n; i++) { const g = (abre === 360 ? i / n * 360 - 90 : 90 + (360 - abre) / 2 + i / (n - 1) * abre) * Math.PI / 180, p = bola(50 + Math.cos(g) * raio, 50 + Math.sin(g) * raio, i === cheio - 1 && abre !== 360 ? bolinha * 1.5 : bolinha); if (i < cheio) a += p; else b += p; }
  return `<svg class="arco" viewBox="0 0 100 100" aria-hidden="true"><path class="resto" d="${b}"/><path class="cheio" d="${a}"/></svg>`;
}
/** Colunas de pontos, a última em destaque. */
export function colunas(vals, alt, h = 9) { const mx = Math.max(...vals, 0.001); let a = '', b = '', f = ''; vals.forEach((v, i) => { const k = Math.max(1, Math.round(v / mx * h)); for (let j = 0; j < h; j++) { const p = bola(i * 2.4 + 0.5, (h - 1 - j) * 1.2 + 0.5, 0.42); if (j >= k) f += p; else if (i === vals.length - 1) b += p; else a += p; } }); return `<svg class="cols" viewBox="-.2 -.2 ${((vals.length - 1) * 2.4 + 1.4).toFixed(1)} ${(h * 1.2 + 0.2).toFixed(1)}" role="img" aria-label="${esc(alt)}"><path class="resto" d="${f}"/><path d="${a}"/><path class="cheio" d="${b}"/></svg>`; }
