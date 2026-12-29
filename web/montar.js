// Transforma uma lista de peças (comum/pecas.js) em bolinhas, na hora. O total de bolinhas é sempre o mesmo, com 1 ou 48 peças:
// cada peça ganha a parte dela pelo tamanho, então nenhum objeto, venha de onde vier, deixa o celular lento.
const PI = Math.PI, PI2 = PI * 2, OURO = PI * (3 - Math.sqrt(5)), G = 0.7548776662, H = 0.5698402910, TOTAL = 2300, RAD = PI / 180;
const lin = (a, b, t) => a + (b - a) * t, norma = (x, y, z) => { const m = Math.hypot(x, y, z) || 1; return [x / m, y / m, z / m]; };
const girar = (p, gx, gy, gz) => { let [x, y, z] = p; if (gx) { const c = Math.cos(gx), s = Math.sin(gx); [y, z] = [y * c - z * s, y * s + z * c]; } if (gy) { const c = Math.cos(gy), s = Math.sin(gy); [x, z] = [x * c + z * s, z * c - x * s]; } if (gz) { const c = Math.cos(gz), s = Math.sin(gz); [x, y] = [x * c - y * s, x * s + y * c]; } return [x, y, z]; };
const desgirar = (p, gx, gy, gz) => { let [x, y, z] = p; if (gz) { const c = Math.cos(gz), s = -Math.sin(gz); [x, y] = [x * c - y * s, x * s + y * c]; } if (gy) { const c = Math.cos(gy), s = -Math.sin(gy); [x, z] = [x * c + z * s, z * c - x * s]; } if (gx) { const c = Math.cos(gx), s = -Math.sin(gx); [y, z] = [y * c - z * s, y * s + z * c]; } return [x, y, z]; };

/** Superfície de revolução: perfil [[raio, altura], ...]. */
function torno(perfil, tampas = false) {
  const P = tampas ? [[0.0001, perfil[0][1]], ...perfil, [0.0001, perfil.at(-1)[1]]] : perfil, area = []; let soma = 0; for (let i = 0; i < P.length - 1; i++) { soma += (P[i][0] + P[i + 1][0]) * PI * Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); area.push(soma); }
  return { area: soma, faz: (n) => Array.from({ length: n }, (_, k) => { const u = (k + 0.5) / n * soma; let i = 0; while (area[i] < u && i < area.length - 1) i++; const [r0, y0] = P[i], [r1, y1] = P[i + 1]; let t = (u - (i ? area[i - 1] : 0)) / (area[i] - (i ? area[i - 1] : 0) || 1); if (Math.abs(r1 - r0) > 1e-6) t = (Math.sqrt(lin(r0 * r0, r1 * r1, t)) - r0) / (r1 - r0); /* mesma quantidade por área */
    const r = lin(r0, r1, t), y = lin(y0, y1, t), g = k * OURO, s = Math.sin(g), c = Math.cos(g), m = Math.hypot(r1 - r0, y1 - y0) || 1; return [s * r, y, c * r, s * (y1 - y0) / m, (r0 - r1) / m, c * (y1 - y0) / m]; }) };
}
/** Curva macia que passa pelos pontos. */
function curva(p) { if (p.length < 3) return p; const l = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c; for (let k = 0; k < 6; k++) { const t = k / 6, t2 = t * t, t3 = t2 * t; l.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } l.push(p.at(-1)); return l; }
const TIPOS = {
  bola: ({ l = 1, a = l, p = l }) => { const A = l / 2, B = a / 2, C = p / 2, q = 1.6, area = 4 * PI * (((A * B) ** q + (A * C) ** q + (B * C) ** q) / 3) ** (1 / q); return { area, dentro: (x, y, z) => (x / A) ** 2 + (y / B) ** 2 + (z / C) ** 2 < 0.94, faz: (n) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), g = i * OURO, s = Math.sin(g) * r, c = Math.cos(g) * r; return [s * A, y * B, c * C, ...norma(s / A, y / B, c / C)]; }) }; },
  caixa: ({ l = 1, a = l, p = l }) => {
    const F = [[a * l, (u, v) => [u * l, v * a, p / 2, 0, 0, 1]], [a * l, (u, v) => [u * l, v * a, -p / 2, 0, 0, -1]], [a * p, (u, v) => [l / 2, v * a, u * p, 1, 0, 0]], [a * p, (u, v) => [-l / 2, v * a, u * p, -1, 0, 0]], [l * p, (u, v) => [u * l, a / 2, v * p, 0, 1, 0]], [l * p, (u, v) => [u * l, -a / 2, v * p, 0, -1, 0]]], soma = F.reduce((s, f) => s + f[0], 0) || 1, R = 0.5;
    const arestas = []; for (const s of [-R, R]) for (const t of [-R, R]) arestas.push([l, (u) => [u * l, s * a, t * p, 0, s * 1.4, t * 1.4]], [a, (u) => [s * l, u * a, t * p, s * 1.4, 0, t * 1.4]], [p, (u) => [s * l, t * a, u * p, s * 1.4, t * 1.4, 0]]); const comp = arestas.reduce((s, e) => s + e[0], 0) || 1;
    return { area: soma, dentro: (x, y, z) => Math.abs(x) < l * 0.485 && Math.abs(y) < a * 0.485 && Math.abs(z) < p * 0.485, faz: (n) => { const r = [], ne = n * 0.34; for (const [t, f] of arestas) { const k = Math.max(2, Math.round(ne * t / comp)); for (let i = 0; i < k; i++) r.push(f(i / (k - 1) - 0.5)); } let w = 0; for (const [t, f] of F) { const k = Math.round(n * 0.66 * t / soma); for (let i = 0; i < k; i++, w++) r.push(f((w * G) % 1 - 0.5, (w * H) % 1 - 0.5)); } return r; } };
  },
  cilindro: ({ r = 0.5, r2 = r, a = 1 }) => ({ ...torno([[r, -a / 2], [r2, a / 2]], true), dentro: (x, y, z) => Math.abs(y) < a * 0.485 && Math.hypot(x, z) < lin(r, r2, y / a + 0.5) * 0.96 }),
  cone: ({ r = 0.5, r2 = 0.001, a = 1 }) => TIPOS.cilindro({ r, r2: r2 || 0.001, a }),
  aro: ({ r = 0.5, r2 = 0.06 }) => ({ area: PI2 * r * PI2 * r2, faz: (n) => { const k = Math.max(3, Math.min(9, Math.round(Math.sqrt(n * r2 / (r || 1))))), m = Math.max(8, Math.floor(n / k)); return Array.from({ length: m * k }, (_, i) => { const g = (i % m + (Math.floor(i / m) % 2) / 2) / m * PI2, b = Math.floor(i / m) / k * PI2, s = Math.sin(g), c = Math.cos(g), d = r + Math.cos(b) * r2; return [s * d, c * d, Math.sin(b) * r2, s * Math.cos(b), c * Math.cos(b), Math.sin(b)]; }); } }),
  tubo: ({ pts, r = 0.05, r2 = r }) => {
    const l = curva(pts), c = [0]; for (let i = 1; i < l.length; i++) c.push(c[i - 1] + Math.hypot(...[0, 1, 2].map((j) => l[i][j] - l[i - 1][j]))); const T = c.at(-1) || 1;
    return { area: PI * (r + r2) * T, faz: (n) => Array.from({ length: n }, (_, k) => { const u = (k + 0.5) / n, d = u * T; let i = 1; while (c[i] < d && i < l.length - 1) i++; const t = (d - c[i - 1]) / (c[i] - c[i - 1] || 1), q = [0, 1, 2].map((j) => lin(l[i - 1][j], l[i][j], t)), v = norma(...[0, 1, 2].map((j) => l[i][j] - l[i - 1][j])), h = Math.abs(v[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const p = norma(v[1] * h[2] - v[2] * h[1], v[2] * h[0] - v[0] * h[2], v[0] * h[1] - v[1] * h[0]), w = [v[1] * p[2] - v[2] * p[1], v[2] * p[0] - v[0] * p[2], v[0] * p[1] - v[1] * p[0]], g = k * OURO, R = lin(r, r2, u), N = [0, 1, 2].map((j) => p[j] * Math.sin(g) + w[j] * Math.cos(g)); return [q[0] + N[0] * R, q[1] + N[1] * R, q[2] + N[2] * R, ...N]; }) };
  },
  torno: ({ pts }) => torno(pts),
  /** O contorno desenhado, com barriga: mais grosso longe da borda. */
  recorte: ({ pts, p = 0 }) => {
    const X = pts.map((q) => q[0]), Y = pts.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), dentro = (x, y) => { let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((Y[i] > y) !== (Y[j] > y) && x < (X[j] - X[i]) * (y - Y[i]) / (Y[j] - Y[i]) + X[i]) d = !d; return d; };
    const borda = (x, y) => { let m = 1e9, bx = 0, by = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const dx = X[i] - X[j], dy = Y[i] - Y[j], t = Math.min(1, Math.max(0, ((x - X[j]) * dx + (y - Y[j]) * dy) / (dx * dx + dy * dy || 1))), a = X[j] + dx * t, b = Y[j] + dy * t, d = Math.hypot(x - a, y - b); if (d < m) { m = d; bx = a; by = b; } } return [m, bx, by]; };
    let area = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) area += X[j] * Y[i] - X[i] * Y[j]; area = Math.abs(area) / 2;
    return { area: area * 2.4, faz: (n) => {
      const r = [], q = []; let maior = 0; for (let i = 0; i < n * 40 && q.length < n * 0.4; i++) { const x = lin(x0, x1, (i * G) % 1), y = lin(y0, y1, (i * H) % 1); if (!dentro(x, y)) continue; const b = borda(x, y); maior = Math.max(maior, b[0]); q.push([x, y, b]); } const alto = p ? p / 2 : maior * 0.8;
      for (const [x, y, [d, bx, by]] of q) { const t = 1 - d / (maior || 1), z = alto * Math.sqrt(Math.max(0, 1 - t * t)), m = d || 1, nx = (bx - x) / m * t, ny = (by - y) / m * t, N = norma(nx, ny, Math.sqrt(Math.max(0.02, 1 - t * t))); r.push([x, y, z, ...N], [x, y, -z, N[0], N[1], -N[2]]); }
      const c = pts.map((a, i) => Math.hypot(pts[(i + 1) % pts.length][0] - a[0], pts[(i + 1) % pts.length][1] - a[1])), T = c.reduce((a, b) => a + b, 0) || 1; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], k = Math.round(n * 0.2 * c[i] / T); for (let j = 0; j < k; j++) r.push([lin(a[0], b[0], j / k), lin(a[1], b[1], j / k), 0, 0, 0, 0.6]); }); return r;
    } };
  },
};
const soltas = (j) => ({ l = 0.5, a = 0.3, p = l }) => ({ area: (l * p + l * a) * 0.9, j, faz: (n) => Array.from({ length: n }, (_, i) => { const g = i * OURO, d = Math.sqrt((i + 0.5) / n); return [Math.sin(g) * d * l / 2, ((i * G) % 1 - 0.5) * a, Math.cos(g) * d * p / 2, 0, 0, 1]; }) });
TIPOS.sobe = soltas(2); TIPOS.cai = soltas(3);
const MEXE = {
  gira: ({ vel = 1.2, eixo = 'y', fase = 0 }) => (t) => ({ [`r${eixo}`]: t * vel + fase * PI2 }), orbita: ({ vel = 0.7, fase = 0 }) => (t) => ({ ry: t * vel + fase * PI2 }),
  balanca: ({ vel = 2, quanto = 14, eixo = 'z', fase = 0 }) => (t) => ({ [`r${eixo}`]: Math.sin(t * vel + fase * PI2) * quanto * RAD }), abana: ({ vel = 5, quanto = 32, eixo = 'x', fase = 0 }, lado) => (t) => ({ [`r${eixo}`]: Math.sin(t * vel + fase * PI2) * quanto * RAD * lado }),
  pulsa: ({ vel = 2.4, quanto = 8, fase = 0 }) => (t) => ({ k: 1 + Math.sin(t * vel + fase * PI2) * quanto / 100 }), flutua: ({ vel = 1.6, quanto = 8, fase = 0, eixo = 'y' }) => (t) => ({ [eixo]: Math.sin(t * vel + fase * PI2) * quanto / 100 }),
};
/** objeto: saída de validarObjeto. Devolve o mesmo que as formas prontas: { l, partes, corpo, foto, tomba }. */
export function montar({ pecas, escala = [1, 1, 1], cima = 0.16, quadro = 0 }) {
  const copias = [];
  for (const p of pecas) {
    const base = [{ sx: 1, sz: 1, gy: 0 }]; if (p.espelha?.includes('x')) base.push(...base.map((b) => ({ ...b, sx: -b.sx }))); if (p.espelha?.includes('z')) base.push(...base.map((b) => ({ ...b, sz: -b.sz })));
    const todas = p.repete ? base.flatMap((b) => Array.from({ length: p.repete }, (_, i) => ({ ...b, gy: i / p.repete * PI2 }))) : base; for (const b of todas) if (copias.length < 160) copias.push({ p, ...b });
  }
  for (const c of copias) { c.t = TIPOS[c.p.f](c.p); const g = [c.p.gx, c.p.gy, c.p.gz].map((v) => (v || 0) * RAD); c.g = g; c.leva = (q, lugar = true) => { let [x, y, z] = girar(q, ...g); if (lugar) { x += c.p.x || 0; y += c.p.y || 0; z += c.p.z || 0; } x *= c.sx; z *= c.sz; return girar([x, y, z], 0, c.gy, 0); }; c.traz = (q) => { let [x, y, z] = girar(q, 0, -c.gy, 0); x *= c.sx; z *= c.sz; return desgirar([x - (c.p.x || 0), y - (c.p.y || 0), z - (c.p.z || 0)], ...g); }; c.peso = Math.max(1e-6, c.t.area) ** 0.72; }
  const soma = copias.reduce((s, c) => s + c.peso, 0), firmes = copias.filter((c) => c.t.dentro && !c.p.mexe), l = [], partes = [];
  for (const c of copias) {
    const n = Math.max(copias.length > 60 ? 6 : 14, Math.round(TOTAL * c.peso / soma)); let k = 0;
    if (c.p.mexe && partes.length < 40) { const pv = c.p.pivo || (c.p.mexe === 'orbita' ? [0, 0, 0] : c.p.pts && c.p.f === 'tubo' ? c.p.pts[0].map((v, j) => v + (c.p['xyz'[j]] || 0)) : [c.p.x || 0, c.p.y || 0, c.p.z || 0]), q = girar([pv[0] * c.sx, pv[1], pv[2] * c.sz], 0, c.gy, 0); partes.push({ c: q, f: MEXE[c.p.mexe](c.p, c.sz * c.sx) }); k = partes.length; }
    for (const b of c.t.faz(n)) {
      const q = c.leva(b.slice(0, 3)), N = c.leva(b.slice(3), false); if (!c.p.mexe && !c.t.j && firmes.some((o) => o !== c && o.t.dentro(...o.traz(q)))) continue; // o que ficaria escondido dentro de outra peça não gasta bolinha
      const mancha = c.p.cor === 'luz' ? 1 : c.p.cor === 'listras' ? +(Math.sin((b[0] + b[1] * 0.35) * 21) > 0.25) : c.p.cor === 'manchas' ? +(Math.sin(b[0] * 13 + 1) * Math.sin(b[1] * 13) + 0.4 * Math.sin(b[2] * 11) > 0.3) : 0; l.push([...q, ...N, mancha, c.t.j || 0, k]);
    }
  }
  // Cabe na tela, seja qual for a medida usada. "quadro" fixa o tamanho, para os passos de uma explicação não darem zoom.
  const [ex, ey, ez] = escala; for (const q of l) { q[0] *= ex; q[1] *= ey; q[2] *= ez; } const lim = [0, 1].map((i) => { let a = 1e9, b = -1e9; for (const q of l) { a = Math.min(a, q[i]); b = Math.max(b, q[i]); } return [a, b]; });
  let raio = 0; const cx = quadro ? 0 : (lim[0][0] + lim[0][1]) / 2, cy = quadro ? 0 : (lim[1][0] + lim[1][1]) / 2; for (const q of l) raio = Math.max(raio, Math.hypot(q[0] - cx, q[2]) * 0.98, Math.abs(q[1] - cy)); const k = 0.86 / (quadro || raio || 1);
  for (const q of l) { q[0] = (q[0] - cx) * k; q[1] = (q[1] - cy) * k; q[2] *= k; } for (const p of partes) p.c = [(p.c[0] * ex - cx) * k, (p.c[1] * ey - cy) * k, p.c[2] * ez * k];
  return { l, partes, corpo: null, foto: 0.4, tomba: cima };
}
const LUGAR = [[], [[0, 0, 1]], [[-0.46, 0, 0.56], [0.46, 0, 0.56]], [[-0.46, 0.4, 0.5], [0.46, 0.4, 0.5], [0, -0.46, 0.5]], [[-0.46, 0.44, 0.48], [0.46, 0.44, 0.48], [-0.46, -0.46, 0.48], [0.46, -0.46, 0.48]]];
/** Põe até 4 objetos prontos lado a lado, cada um com a sua parte das bolinhas e com o seu movimento. */
export function juntar(l) {
  const r = [], partes = [], cota = Math.floor(TOTAL / Math.max(1, l.length)); l.forEach((o, i) => {
    const [dx, dy, k] = LUGAR[l.length][i], de = partes.length; for (const p of o.partes) partes.push(p.v ? { v: p.v.map((q) => q * k), r: p.r, g: p.g * k } : { c: [p.c[0] * k + dx, p.c[1] * k + dy, p.c[2] * k], f: (t) => { const q = p.f(t); return { ...q, x: (q.x || 0) * k, y: (q.y || 0) * k, z: (q.z || 0) * k }; } });
    const n = o.l.length, m = Math.min(n, cota); for (let q = 0; q < m; q++) { const p = o.l[n <= cota ? q : Math.floor(((q * 0.61803398875) % 1) * n)]; /* salteado: pular de tanto em tanto desenharia riscos */ r.push([p[0] * k + dx, p[1] * k + dy, p[2] * k, p[3], p[4], p[5], p[6], p[7], p[8] ? p[8] + de : 0]); }
  }); return { l: r, partes, corpo: null, foto: 0.4, tomba: 0.22 };
}
