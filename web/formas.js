// Objetos feitos de bolinhas: cada forma é uma nuvem de pontos em 3D, calculada aqui. Sem modelo pronto, sem imagem de fora.
// Ponto: [x, y, z, nx, ny, nz, quente, jeito]. y para cima, tamanho perto de 1.
// jeito: 0 parado, 1 gira em pé (redemoinho), 2 sobe (vapor, fogo), 3 cai (chuva), 4 vira para quem olha (sem costas)
const PI2 = Math.PI * 2, E = 0.064;
const lin = (a, b, t) => a + (b - a) * t;
class Obra {
  constructor() { this.l = []; }
  poe(x, y, z, nx, ny, nz, q = 0, j = 0) { this.l.push([x, y, z, nx, ny, nz, q, j]); return this; }
  /** Gira um perfil [[raio, altura], ...] em volta do eixo. */
  gira(perfil, { x = 0, z = 0, q = 0, j = 0, dentro = false, e = E } = {}) {
    for (let i = 0; i < perfil.length - 1; i++) {
      const [r0, y0] = perfil[i], [r1, y1] = perfil[i + 1], c = Math.hypot(r1 - r0, y1 - y0), n = Math.max(1, Math.round(c / e)); let ny = -(r1 - r0) / (c || 1), nr = (y1 - y0) / (c || 1); if (dentro) { ny = -ny; nr = -nr; }
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, r = lin(r0, r1, t), y = lin(y0, y1, t), m = Math.max(1, Math.round(PI2 * r / e)); for (let a = 0; a < m; a++) { const g = (a + (k % 2) / 2) / m * PI2, s = Math.sin(g), d = Math.cos(g); this.poe(x + s * r, y, z + d * r, s * nr, ny, d * nr, q, j); } }
    }
    return this;
  }
  disco(r, y, o = {}) { return this.gira([[r, y], [0.001, y]], o); }
  bola(x, y, z, rx, ry = rx, o = {}) { const n = 14, p = Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI; return [Math.max(0.001, Math.cos(a) * rx), y + Math.sin(a) * ry]; }); return this.gira(p, { x, z, ...o }); }
  caixa(x, y, z, l, a, p, { q = 0, j = 0, e = E, faces = 'fbedct' } = {}) {
    const face = (u, v, f) => { const nu = Math.max(1, Math.round(u / e)), nv = Math.max(1, Math.round(v / e)); for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) f((i / nu - 0.5) * u, (k / nv - 0.5) * v); };
    if (faces.includes('f')) face(l, a, (u, v) => this.poe(x + u, y + v, z + p / 2, 0, 0, 1, q, j)); if (faces.includes('t')) face(l, a, (u, v) => this.poe(x + u, y + v, z - p / 2, 0, 0, -1, q, j));
    if (faces.includes('e')) face(p, a, (u, v) => this.poe(x - l / 2, y + v, z + u, -1, 0, 0, q, j)); if (faces.includes('d')) face(p, a, (u, v) => this.poe(x + l / 2, y + v, z + u, 1, 0, 0, q, j));
    if (faces.includes('c')) face(l, p, (u, v) => this.poe(x + u, y + a / 2, z + v, 0, 1, 0, q, j)); if (faces.includes('b')) face(l, p, (u, v) => this.poe(x + u, y - a / 2, z + v, 0, -1, 0, q, j)); return this;
  }
  /** Fio grosso passando pelos pontos. */
  tubo(pts, r = 0.05, { q = 0, j = 0, e = E } = {}) {
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], c = Math.hypot(...d) || 1, u = d.map((v) => v / c), h = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let p = [u[1] * h[2] - u[2] * h[1], u[2] * h[0] - u[0] * h[2], u[0] * h[1] - u[1] * h[0]]; const pm = Math.hypot(...p) || 1; p = p.map((v) => v / pm); const w = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]], n = Math.max(1, Math.round(c / e)), m = Math.max(3, Math.round(PI2 * r / e));
      for (let k = 0; k < n; k++) for (let g = 0; g < m; g++) { const t = (k + 0.5) / n, s = Math.sin(g / m * PI2), o = Math.cos(g / m * PI2), N = [0, 1, 2].map((z) => p[z] * s + w[z] * o); this.poe(a[0] + d[0] * t + N[0] * r, a[1] + d[1] * t + N[1] * r, a[2] + d[2] * t + N[2] * r, ...N, q, j); } }
    return this;
  }
  aro(r, y, g = 0.035, { x = 0, z = 0, q = 0, deitado = true } = {}) { const n = 40; return this.tubo(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI2; return deitado ? [x + Math.sin(a) * r, y, z + Math.cos(a) * r] : [x + Math.sin(a) * r, y + Math.cos(a) * r, z]; }), g, { q }); }
  /** Placa reta com o desenho dado por dentro(x,y). */
  chapa(dentro, { x0 = -1, x1 = 1, y0 = -1, y1 = 1, z = 0, g = 0.1, q = 0, e = E } = {}) { for (let y = y0; y <= y1; y += e) for (let x = x0; x <= x1; x += e) if (dentro(x, y)) { this.poe(x, y, z + g / 2, 0, 0, 1, q, 0); this.poe(x, y, z - g / 2, 0, 0, -1, q, 0); } return this; }
  solta(n, f) { for (let i = 0; i < n; i++) this.poe(...f(i, Math.random, i / n)); return this; }
  vapor(n = 90, r = 0.35, y = 0.45) { return this.solta(n, (i, a) => { const g = a() * PI2, d = Math.sqrt(a()) * r; return [Math.sin(g) * d, y + a() * 0.55, Math.cos(g) * d, 0, 0, 1, 0, 2]; }); }
  /** Copia o que foi feito até aqui em outros lugares. */
  repete(lugares) { const b = this.l; this.l = []; for (const [x, y, z, k = 1, inc = 0] of lugares) { const c = Math.cos(inc), s = Math.sin(inc); for (const p of b) this.l.push([x + (p[0] * c - p[1] * s) * k, y + (p[0] * s + p[1] * c) * k, z + p[2] * k, p[3] * c - p[4] * s, p[3] * s + p[4] * c, p[5], p[6], p[7]]); } return this; }
  move(dx, dy, dz = 0, k = 1) { for (const p of this.l) { p[0] = p[0] * k + dx; p[1] = p[1] * k + dy; p[2] = p[2] * k + dz; } return this; }
}
const o = () => new Obra(), nuvem = () => o().bola(-0.42, 0.32, 0, 0.34).bola(0.02, 0.5, 0, 0.44).bola(0.46, 0.34, 0, 0.36).bola(0.05, 0.22, 0.12, 0.4, 0.26);
const chama = (x, z, k = 1) => (i, a) => { const h = a(), g = a() * PI2, r = 0.2 * k * Math.sin(Math.PI * Math.min(1, h * 0.8 + 0.18)) * Math.sqrt(a()); return [x + Math.sin(g) * r, -0.45 + h * 0.75 * k, z + Math.cos(g) * r, 0, 0, 1, h < 0.75 ? 1 : 0, 2]; };
const LISTA = {
  panela: () => o().gira([[0.7, -0.5], [0.74, -0.44], [0.74, 0.22]]).disco(0.7, -0.5).aro(0.76, 0.24, 0.04).disco(0.7, 0.18, { q: 1, j: 1 }).tubo([[-0.74, 0.08, 0.16], [-1, 0.1, 0.12], [-1, 0.1, -0.12], [-0.74, 0.08, -0.16]], 0.045).tubo([[0.74, 0.08, 0.16], [1, 0.1, 0.12], [1, 0.1, -0.12], [0.74, 0.08, -0.16]], 0.045).vapor(),
  frigideira: () => o().gira([[0.55, -0.12], [0.66, 0.1]]).disco(0.55, -0.12, { dentro: true }).aro(0.67, 0.11, 0.03).tubo([[0.68, 0.08, 0], [1.02, 0.16, 0], [1.42, 0.22, 0]], 0.055).gira([[0.36, -0.06], [0.3, -0.03], [0.001, -0.03]]).bola(0.02, -0.02, 0.02, 0.14, 0.09, { q: 1 }).move(-0.28, 0),
  tigela: () => o().gira([[0.3, -0.55], [0.55, -0.38], [0.74, -0.08], [0.82, 0.24]]).disco(0.3, -0.55).aro(0.83, 0.25, 0.03).disco(0.79, 0.19, { q: 1, j: 1 }),
  forma: () => o().caixa(0, -0.2, 0, 1.6, 0.42, 1.05, { faces: 'fetdb' }).tubo([[-0.82, 0.02, 0.54], [0.82, 0.02, 0.54], [0.82, 0.02, -0.54], [-0.82, 0.02, -0.54], [-0.82, 0.02, 0.54]], 0.035).caixa(0, -0.08, 0, 1.5, 0.02, 0.95, { faces: 'c', q: 1 }),
  liquidificador: () => o().gira([[0.44, -0.95], [0.4, -0.55], [0.26, -0.45]]).disco(0.44, -0.95).gira([[0.26, -0.42], [0.42, 0.62]]).gira([[0.44, 0.62], [0.44, 0.72], [0.14, 0.74], [0.14, 0.86], [0.001, 0.86]]).tubo([[0.38, 0.48, 0], [0.66, 0.42, 0], [0.62, -0.08, 0], [0.32, -0.16, 0]], 0.04).solta(620, (i, a) => { const h = a(), r = (0.05 + 0.3 * h) * Math.sqrt(0.25 + 0.75 * a()), g = a() * PI2; return [Math.sin(g) * r, -0.36 + h * 0.62, Math.cos(g) * r, 0, 0, 1, 1, 1]; }).bola(0, -0.72, 0.43, 0.06, 0.06, { q: 1 }),
  forno: () => o().caixa(0, 0, 0, 1.6, 1.5, 1, { faces: 'edc' }).chapa((x, y) => Math.abs(x) < 0.8 && Math.abs(y) < 0.75 && !(Math.abs(x) < 0.6 && y < 0.3 && y > -0.52), { z: 0.5, g: 0.02 }).tubo([[-0.55, 0.38, 0.6], [0.55, 0.38, 0.6]], 0.03).solta(420, (i, a) => [(a() - 0.5) * 1.1, -0.48 + a() * 0.7, 0.3 + a() * 0.1, 0, 0, 1, 1, 2]).repete([[0, 0, 0]]).bola(-0.45, 0.58, 0.54, 0.06, 0.06, { q: 1 }).bola(0, 0.58, 0.54, 0.06, 0.06, { q: 1 }).bola(0.45, 0.58, 0.54, 0.06, 0.06, { q: 1 }),
  fogo: () => o().solta(1500, chama(0, 0, 1.7)).solta(420, chama(-0.42, 0.1, 0.9)).solta(420, chama(0.42, 0.05, 1)).aro(0.6, -0.62, 0.05).move(0, -0.1),
  batedor: () => { const b = o().tubo([[0, -1.05, 0], [0, -0.2, 0]], 0.08); for (let k = 0; k < 4; k++) { const g = k / 4 * Math.PI, s = Math.sin(g), c = Math.cos(g), p = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * Math.PI * 2, r = 0.36 * Math.sin(t) * (0.8 + 0.2 * Math.cos(t)); p.push([s * r, 0.4 - 0.6 * Math.cos(t), c * r]); } b.tubo(p, 0.022, { q: k % 2, e: 0.045 }); } return b.repete([[0, 0, 0, 1, -0.45]]); },
  colher: () => o().bola(0, 0.62, 0, 0.36, 0.34).repete([[0, 0, 0]]).tubo([[0, 0.3, 0], [0, -1.1, 0]], 0.06).solta(260, (i, a) => { const g = a() * PI2, r = Math.sqrt(a()) * 0.3; return [Math.sin(g) * r, 0.86 + (0.3 - r) * 0.8 * a(), Math.cos(g) * r, 0, 1, 0, 1, 0]; }).repete([[0, 0, 0, 1, -0.5]]),
  faca: () => o().chapa((x, y) => y > -0.25 && y < 1.05 && x > -0.16 && x < 0.17 - Math.max(0, y - 0.55) * 0.62, { g: 0.05, x0: -0.2, x1: 0.2, y1: 1.1, e: 0.05 }).caixa(0, -0.62, 0, 0.24, 0.7, 0.14, { q: 1 }).repete([[0, 0, 0, 1, -0.5]]),
  copo: () => o().gira([[0.4, -0.75], [0.52, 0.7]]).disco(0.4, -0.75).aro(0.53, 0.7, 0.025).disco(0.47, 0.28, { q: 1 }).gira([[0.4, -0.7], [0.47, 0.28]], { q: 1, e: 0.09 }),
  prato: () => o().gira([[0.45, -0.14], [0.6, -0.1], [0.98, 0.06]], { dentro: true }).disco(0.45, -0.14).aro(0.98, 0.07, 0.03).gira([[0.42, -0.1], [0.36, 0.08], [0.001, 0.14]], { q: 1 }),
  garrafa: () => o().gira([[0.34, -0.9], [0.36, -0.84], [0.36, 0.1], [0.3, 0.32], [0.12, 0.56], [0.12, 0.84]]).disco(0.34, -0.9).gira([[0.15, 0.84], [0.15, 0.98], [0.001, 0.98]], { q: 1 }).gira([[0.375, -0.5], [0.375, 0]], { q: 1 }),
  lata: () => o().gira([[0.5, -0.68], [0.5, 0.68]]).disco(0.5, 0.68).disco(0.5, -0.68).aro(0.51, 0.68, 0.035).aro(0.51, -0.68, 0.035).gira([[0.515, -0.32], [0.515, 0.32]], { q: 1 }),
  saco: () => { const s = o().caixa(0, -0.1, 0, 1, 1.35, 0.6); for (const p of s.l) { const t = Math.max(0, (p[1] - 0.25) / 0.45); p[2] *= 1 - 0.75 * t; p[0] *= 1 + 0.04 * Math.sin(p[1] * 9); } return s.tubo([[-0.5, 0.62, 0], [0.5, 0.62, 0]], 0.06).chapa((x, y) => x * x + (y + 0.15) ** 2 < 0.09, { z: 0.34, g: 0.01, q: 1 }); },
  cubos: () => o().caixa(0, 0, 0, 0.52, 0.52, 0.52, { e: 0.058 }).repete([[-0.4, -0.38, 0.1], [0.36, -0.38, 0.16], [-0.02, -0.38, -0.45], [-0.03, 0.17, 0.02]]).solta(140, (i, a) => [(a() - 0.5) * 1.9, -0.66 + a() * 0.05, (a() - 0.5) * 1.5, 0, 1, 0, 1, 0]),
  sal: () => o().gira([[0.36, -0.6], [0.28, 0.32]]).gira([[0.3, 0.32], [0.3, 0.44], [0.2, 0.62], [0.001, 0.66]], { q: 1 }).disco(0.36, -0.6).repete([[0.2, 0.25, 0, 1, 2.3]]).solta(150, (i, a) => [-0.45 + (a() - 0.5) * 0.3, -0.25 - a() * 0.7, (a() - 0.5) * 0.3, 0, 0, 1, 0, 3]),
  caixa: () => o().caixa(0, -0.12, 0, 0.72, 1.2, 0.72).tubo([[-0.36, 0.78, 0], [0.36, 0.78, 0]], 0.05).chapa((x, y) => Math.abs(x) < 0.3 && Math.abs(y + 0.15) < 0.24, { z: 0.37, g: 0.01, q: 1 }).solta(420, (i, a) => { const t = a(), l = a() < 0.5 ? 1 : -1; return [(a() - 0.5) * 0.72, 0.48 + t * 0.28, l * 0.36 * (1 - t), 0, 0.6, l * 0.8, 0, 0]; }),
  barra: () => o().caixa(0, -0.12, 0, 1.5, 0.2, 0.86).repete([[0, 0, 0]]).caixa(-0.5, 0.06, 0.2, 0.38, 0.14, 0.32, { q: 1 }).caixa(0, 0.06, 0.2, 0.38, 0.14, 0.32, { q: 1 }).caixa(0.5, 0.06, 0.2, 0.38, 0.14, 0.32, { q: 1 }).caixa(-0.5, 0.06, -0.2, 0.38, 0.14, 0.32, { q: 1 }).caixa(0, 0.06, -0.2, 0.38, 0.14, 0.32, { q: 1 }).caixa(0.5, 0.06, -0.2, 0.38, 0.14, 0.32, { q: 1 }),
  ovos: () => { const p = Array.from({ length: 17 }, (_, i) => { const a = -Math.PI / 2 + i / 16 * Math.PI, y = Math.sin(a); return [Math.max(0.001, Math.cos(a) * 0.4 * (1 - 0.16 * y)), y * 0.54]; }); return o().gira(p).repete([[-0.5, -0.15, 0.1, 1, 0.12], [0.48, -0.15, 0.15, 1, -0.14], [0, 0.12, -0.42]]); },
  cenouras: () => o().gira([[0.02, -0.95], [0.1, -0.6], [0.2, 0.05], [0.24, 0.36], [0.16, 0.48], [0.001, 0.5]], { q: 1 }).tubo([[0, 0.48, 0], [-0.1, 0.8, 0.02], [-0.22, 0.95, 0.04]], 0.03).tubo([[0, 0.48, 0], [0.02, 0.85, 0], [0.04, 1.05, 0]], 0.03).tubo([[0, 0.48, 0], [0.12, 0.78, -0.02], [0.24, 0.92, -0.04]], 0.03).repete([[-0.62, 0, 0, 0.95, 0.24], [0, 0.03, 0.2, 1], [0.62, 0, 0, 0.95, -0.24]]),
  bolo: () => o().gira([[0.86, -0.42], [0.88, 0.1]]).gira([[0.9, 0.02], [0.88, 0.2], [0.6, 0.28], [0.32, 0.2], [0.3, -0.1]], { q: 1 }).disco(0.86, -0.42).gira([[1.05, -0.46], [1.08, -0.42]]).solta(110, (i, a) => { const g = a() * PI2, d = Math.floor(a() * 9) / 9; return [Math.sin(d * PI2) * 0.92 + a() * 0.02, 0.05 - a() * 0.22, Math.cos(d * PI2) * 0.92, Math.sin(d * PI2), 0, Math.cos(d * PI2), 1, 0]; }),
  bolinhas: () => o().bola(0, 0, 0, 0.32, 0.31).solta(70, (i, a) => { const y = a() * 2 - 1, g = a() * PI2, r = Math.sqrt(1 - y * y); return [Math.sin(g) * r * 0.35, y * 0.34, Math.cos(g) * r * 0.35, Math.sin(g) * r, y, Math.cos(g) * r, 1, 0]; }).repete([[-0.62, -0.3, 0.2], [0.05, -0.3, 0.42], [0.68, -0.3, 0.16], [-0.3, -0.3, -0.4], [0.4, -0.3, -0.42], [-0.02, 0.2, 0]]),
  gota: () => o().gira([[0.001, 0.9], [0.1, 0.62], [0.32, 0.18], [0.5, -0.2], [0.5, -0.48], [0.34, -0.76], [0.001, -0.88]].reverse()).bola(-0.16, -0.42, 0.42, 0.09, 0.14, { q: 1 }),
  relogio: () => { const r = o().aro(0.88, 0, 0.07, { deitado: false }).chapa((x, y) => x * x + y * y < 0.68, { z: -0.04, g: 0.02, e: 0.085 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; r.tubo([[Math.sin(a) * 0.68, Math.cos(a) * 0.68, 0.06], [Math.sin(a) * (i % 3 ? 0.76 : 0.8), Math.cos(a) * (i % 3 ? 0.76 : 0.8), 0.06]], i % 3 ? 0.02 : 0.04, { q: i % 3 ? 0 : 1 }); } return r.tubo([[0, 0, 0.1], [0, 0.58, 0.1]], 0.04, { q: 1 }).tubo([[0, 0, 0.1], [0.36, 0.2, 0.1]], 0.05, { q: 1 }).tubo([[-0.6, 0.86, 0], [-0.42, 1.02, 0]], 0.1).tubo([[0.6, 0.86, 0], [0.42, 1.02, 0]], 0.1); },
  termometro: () => { const m = o().gira([[0.1, -0.5], [0.1, 0.9], [0.06, 0.96], [0.001, 0.98]], { e: 0.05 }).bola(0, -0.68, 0, 0.22, 0.22, { q: 1 }).tubo([[0, -0.5, 0.06], [0, 0.3, 0.06]], 0.05, { q: 1, e: 0.045 }); for (let i = 0; i < 9; i++) m.tubo([[0.17, -0.3 + i * 0.14, 0], [i % 4 ? 0.28 : 0.42, -0.3 + i * 0.14, 0]], 0.018); return m.repete([[0, 0, 0, 1, -0.3]]); },
  nuvem, chuva: () => nuvem().move(0, 0.1).solta(230, (i, a) => [(a() - 0.5) * 1.3, -0.05 - a() * 0.95, (a() - 0.5) * 0.4, 0, 0, 1, 1, 3]),
  sol: () => { const s = o().bola(0, 0, 0, 0.5, 0.5, { q: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; s.tubo([[Math.sin(a) * 0.66, Math.cos(a) * 0.66, 0], [Math.sin(a) * (i % 2 ? 0.86 : 1), Math.cos(a) * (i % 2 ? 0.86 : 1), 0]], 0.045); } return s; },
  lampada: () => o().gira([[0.2, -0.36], [0.26, -0.18], [0.48, 0.12], [0.55, 0.42], [0.44, 0.72], [0.24, 0.9], [0.001, 0.95]]).gira([[0.001, -0.76], [0.14, -0.74], [0.2, -0.64], [0.2, -0.36]]).aro(0.21, -0.44, 0.025).aro(0.21, -0.56, 0.025).tubo([[-0.1, -0.2, 0.1], [-0.16, 0.36, 0.3], [0, 0.22, 0.34], [0.16, 0.36, 0.3], [0.1, -0.2, 0.1]], 0.03, { q: 1 }).solta(160, (i, a) => { const g = a() * PI2, r = 0.75 + a() * 0.2; return [Math.sin(g) * r, 0.42 + Math.cos(g) * r * 0.72, 0, 0, 0, 1, 1, 4]; }),
  tv: () => o().chapa((x, y) => Math.abs(x) < 1.1 && Math.abs(y - 0.1) < 0.66 && !(Math.abs(x) < 1.02 && Math.abs(y - 0.1) < 0.58), { x0: -1.15, x1: 1.15, g: 0.1, e: 0.045 }).chapa((x, y) => Math.abs(x) < 1 && Math.abs(y - 0.1) < 0.56, { x0: -1.05, x1: 1.05, z: -0.02, g: 0.01, e: 0.08 }).chapa((x, y) => x > -0.18 && x < 0.3 - Math.abs(y - 0.1) * 0.9 && Math.abs(y - 0.1) < 0.32, { z: 0.04, g: 0.02, q: 1 }).tubo([[-0.5, -0.56, 0], [-0.62, -0.76, 0.2]], 0.04).tubo([[0.5, -0.56, 0], [0.62, -0.76, 0.2]], 0.04),
  ar: () => o().caixa(0, 0.38, 0, 2, 0.58, 0.42).tubo([[-0.85, 0.16, 0.24], [0.85, 0.16, 0.24]], 0.035, { q: 1 }).solta(330, (i, a) => { const t = a(); return [(a() - 0.5) * 1.6, 0.02 - t * 0.85, 0.22 + t * 0.5, 0, 0, 1, a() < 0.3 ? 1 : 0, 3]; }),
  geladeira: () => o().caixa(0, 0, 0, 0.92, 1.9, 0.74).tubo([[-0.46, 0.3, 0.38], [0.46, 0.3, 0.38]], 0.025).tubo([[0.32, 0.42, 0.44], [0.32, 0.78, 0.44]], 0.035, { q: 1 }).tubo([[0.32, -0.3, 0.44], [0.32, 0.18, 0.44]], 0.035, { q: 1 }),
  tomada: () => o().chapa((x, y) => Math.abs(x) < 0.7 && Math.abs(y) < 0.7, { g: 0.16 }).aro(0.46, 0, 0.035, { z: 0.1, deitado: false }).bola(-0.2, 0, 0.12, 0.07, 0.07, { q: 1 }).bola(0, -0.06, 0.12, 0.07, 0.07, { q: 1 }).bola(0.2, 0, 0.12, 0.07, 0.07, { q: 1 }),
  casa: () => o().caixa(0, -0.35, 0, 1.3, 0.9, 1, { faces: 'fetd' }).solta(1100, (i, a) => { const l = a() < 0.5 ? 1 : -1, t = a(); return [l * t * 0.82, 0.72 - t * 0.66, (a() - 0.5) * 1.15, l * 0.62, 0.78, 0, 0, 0]; }).chapa((x, y) => Math.abs(x) < 0.16 && y < -0.28 && y > -0.8, { z: 0.53, g: 0.01, q: 1 }).chapa((x, y) => Math.abs(Math.abs(x) - 0.42) < 0.12 && Math.abs(y + 0.25) < 0.13, { z: 0.53, g: 0.01, q: 1 }).chapa((x, y) => y > 0.1 && y < 0.7 - Math.abs(x) * 0.8, { z: 0.5, g: 0.01 }),
  raio: () => o().chapa((x, y) => (y >= 0 ? x > -0.42 + y * 0.42 && x < 0.1 + y * 0.42 : x > -0.02 + y * 0.42 - 0.08 && x < 0.42 + y * 0.44 + 0.02 && x > -0.4 + (y + 1) * 0.3) || (Math.abs(y) < 0.1 && Math.abs(x) < 0.4), { q: 1, g: 0.2, e: 0.055 }),
  chave: () => o().chapa((x, y) => (Math.abs(x) < 0.13 && Math.abs(y) < 0.6) || (Math.hypot(x, y - 0.78) < 0.34 && !(Math.abs(x) < 0.14 && y > 0.74)) || (Math.hypot(x, y + 0.78) < 0.3 && Math.hypot(x, y + 0.78) > 0.14), { y0: -1.1, y1: 1.15, g: 0.16, e: 0.055 }).repete([[0, 0, 0, 0.95, -0.6]]),
  parafuso: () => { const p = o().gira([[0.36, 0.5], [0.38, 0.6], [0.3, 0.72], [0.001, 0.76]]).disco(0.36, 0.5, { dentro: true }).gira([[0.001, -0.95], [0.14, -0.66], [0.15, 0.5]]).tubo([[-0.26, 0.77, 0], [0.26, 0.77, 0]], 0.04, { q: 1 }), h = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * PI2 * 7; h.push([Math.sin(a) * 0.2, -0.66 + i / 90 * 1.05, Math.cos(a) * 0.2]); } return p.tubo(h, 0.028, { q: 1 }).repete([[0, 0.05, 0, 1, -0.35]]); },
  globo: () => { const b = o().bola(0, 0, 0, 0.82, 0.82, { e: 0.085 }); for (const y of [-0.45, 0, 0.45]) b.aro(Math.sqrt(0.85 ** 2 - y * y), y, 0.02); for (let k = 0; k < 3; k++) { const g = k / 3 * Math.PI; b.tubo(Array.from({ length: 41 }, (_, i) => { const a = i / 40 * PI2; return [Math.sin(a) * 0.85 * Math.sin(g), Math.cos(a) * 0.85, Math.sin(a) * 0.85 * Math.cos(g)]; }), 0.018, { q: 1 }); } return b; },
  coracao: () => { const c = o(), e = 0.055; for (let y = -1; y <= 1.05; y += e) for (let x = -1.05; x <= 1.05; x += e) { const X = x * 1.2, Y = y * 1.2 + 0.12, k = (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3; if (k > 0) continue; const z = 0.5 * Math.sqrt(Math.min(1, -k * 1.6 + 0.02)); c.poe(x, y, z, x * 0.8, y * 0.8, 0.35 + z, 1, 0); c.poe(x, y, -z, x * 0.8, y * 0.8, -0.35 - z, 1, 0); } return c; },
  alerta: () => o().chapa((x, y) => y > -0.7 && y < 0.9 - Math.abs(x) * 1.7 && !(Math.abs(x) < 0.09 && ((y < 0.42 && y > -0.2) || (y < -0.33 && y > -0.52))), { g: 0.16, e: 0.055 }).chapa((x, y) => Math.abs(x) < 0.08 && ((y < 0.4 && y > -0.18) || (y < -0.35 && y > -0.5)), { q: 1, g: 0.22, e: 0.045 }),
};
/** Emoji vira bolinhas: desenha pequeno, lê os pontos pintados e dá um relevo leve. */
function doEmoji(txt) {
  const N = 44, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.font = `${N * 0.8}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#888'; x.fillText(txt, N / 2, N / 2 + 2);
  const d = x.getImageData(0, 0, N, N).data, b = o(); let cheios = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4; if (d[k + 3] < 110) continue; cheios++; const [r, g, a] = [d[k], d[k + 1], d[k + 2]], mx = Math.max(r, g, a), mn = Math.min(r, g, a), luz = (r * 0.3 + g * 0.59 + a * 0.11) / 255, q = mx - mn > 70 && r === mx && g < r * 0.78 ? 1 : 0; const X = (i / N - 0.5) * 2.1, Y = (0.5 - j / N) * 2.1; b.poe(X, Y, 0.1 + luz * 0.16, 0.5 - luz, 0.35 * luz, 0.35 + luz, q, 4); }
  return cheios > 60 ? b : null;
}
const feitas = new Map();
/** nome de FORMAS ou um emoji. null = não dá para montar. */
export function forma(nome, icone = '') {
  const k = nome || icone; if (!k) return null; if (feitas.has(k)) return feitas.get(k);
  let f = null; try { f = (Object.hasOwn(LISTA, nome || '') ? LISTA[nome]() : icone ? doEmoji(icone) : null)?.l || null; } catch { f = null; }
  if (f) for (let i = f.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [f[i], f[j]] = [f[j], f[i]]; } // embaralha: se faltar bolinha, falta por igual
  feitas.set(k, f); return f;
}
export const NOMES = Object.keys(LISTA);
/** Objetos vistos um pouco de cima, para aparecer o que tem dentro. */
export const DE_CIMA = new Set(['panela', 'frigideira', 'tigela', 'forma', 'prato', 'barra', 'bolo', 'cubos', 'bolinhas', 'ovos', 'copo', 'fogo']);
// Miúdos: o objeto que fica ao lado do rosto. Tem uns 35 px de raio, então é traço e pouca bolinha, não volume.
// Ponto: [x, y, z, tom, jeito, fase]. tom: 0 forte, 1 cor do agente, 2 apagado. jeito: 0 parado, 1 gira em pé, 2 sobe, 3 cai
const F = 0.092;
/** Bolinhas ao longo dos traços: [[x, y, z?], ...]. */
const risco = (pts, tom = 0, e = F) => { const l = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0)) / e)); for (let k = i ? 1 : 0; k <= n; k++) l.push([lin(a[0], b[0], k / n), lin(a[1], b[1], k / n), lin(a[2] || 0, b[2] || 0, k / n), tom, 0, 0]); } return l; };
const arco = (x, y, rx, ry = rx, tom = 0, a0 = 0, a1 = PI2, e = F) => { const n = Math.max(3, Math.round(Math.abs(a1 - a0) * (rx + ry) / 2 / e)), l = []; for (let i = 0; i < n + (a1 - a0 < PI2 ? 1 : 0); i++) { const a = a0 + (a1 - a0) * i / n; l.push([x + Math.sin(a) * rx, y + Math.cos(a) * ry, 0, tom, 0, 0]); } return l; };
const cheio = (dentro, tom = 2, e = 0.13) => { const l = []; let j = 0; for (let y = -1; y <= 1; y += e * 0.87, j++) for (let x = -1 + (j % 2) * e / 2; x <= 1; x += e) if (dentro(x, y)) l.push([x, y, 0, tom, 0, 0]); return l; };
const fundo = (l, z) => l.map((p) => [p[0], p[1], p[2] + z, p[3], p[4], p[5]]);
const MIUDO = {
  nuvem: () => {
    const B = [[-0.5, -0.02, 0.27], [-0.1, 0.2, 0.37], [0.36, 0.02, 0.32]], na = (x, y, f = 0) => (y > -0.26 - f && y < 0 && x > -0.52 - f && x < 0.4 + f) || B.some(([a, b, r]) => Math.hypot(x - a, y - b) < r + f), l = [];
    for (const [a, b, r] of B) l.push(...arco(a, b, r).filter((p) => p[1] > (Math.abs(p[0] + 0.05) < 0.4 ? 0 : -0.24) && !B.some(([c, d, q]) => (c !== a) && Math.hypot(p[0] - c, p[1] - d) < q - 0.02))); l.push(...risco([[-0.5, -0.28], [0.36, -0.28]]), ...cheio((x, y) => na(x, y, -0.07)));
    const sx = 0.42, sy = 0.5; l.push(...[...arco(sx, sy, 0.24, 0.24, 1), ...arco(sx, sy, 0.13, 0.13, 1), [sx, sy, 0, 1, 0, 0]].filter((p) => !na(p[0], p[1], 0.06))); for (let i = 0; i < 9; i++) { const a = i / 9 * PI2 + 0.2; l.push(...risco([[sx + Math.sin(a) * 0.37, sy + Math.cos(a) * 0.37], [sx + Math.sin(a) * 0.5, sy + Math.cos(a) * 0.5]], 1, 0.1).filter((p) => !na(p[0], p[1], 0.08))); }
    for (let i = 0; i < 15; i++) l.push([-0.5 + (i % 5) * 0.21, -0.42, 0, 1, 3, (i * 0.37 + Math.floor(i / 5) / 3) % 1]); return l;
  },
  globo: () => {
    const l = [], pt = (la, lo, tom) => l.push([Math.cos(la) * Math.sin(lo) * 0.78, Math.sin(la) * 0.78 + 0.1, Math.cos(la) * Math.cos(lo) * 0.78, tom, 1, 0]), terra = [[0.7, -1.3, 0.42, 0.6], [-0.25, -0.8, 0.5, 0.32], [0.75, 0.9, 0.38, 1], [0, 0.45, 0.55, 0.36], [-0.45, 2.3, 0.22, 0.36], [0.5, 1.7, 0.3, 0.4]];
    for (let la = -1.4; la <= 1.41; la += 0.156) { const n = Math.round(Math.cos(la) * 46); for (let i = 0; i < n; i++) { const lo = i / n * PI2 - Math.PI; if (terra.some(([a, o2, h, w]) => ((la - a) / h) ** 2 + ((lo - o2) / w) ** 2 < 1)) pt(la, lo, 1); else if (i % 3 === 0) pt(la, lo, 2); } }
    return [...l, ...arco(0, 0.1, 0.78, 0.78, 2), ...arco(0, 0.1, 0.88, 0.88, 0, 0.35, 3.5), ...risco([[0, -0.78], [0, -0.92]]), ...risco([[-0.32, -0.96], [0.32, -0.96]])];
  },
  panela: () => [...risco([[-0.62, 0.12], [-0.6, -0.55], [-0.48, -0.7], [0.48, -0.7], [0.6, -0.55], [0.62, 0.12]]), ...risco([[-0.72, 0.14], [0.72, 0.14]], 1), ...arco(0, 0.18, 0.6, 0.24, 0, -Math.PI / 2, Math.PI / 2), ...arco(0, 0.49, 0.07, 0.07, 1), ...risco([[-0.66, -0.08], [-0.9, -0.08], [-0.9, -0.26], [-0.64, -0.26]]), ...risco([[0.66, -0.08], [0.9, -0.08], [0.9, -0.26], [0.64, -0.26]]), ...cheio((x, y) => Math.abs(x) < 0.52 && y < 0.04 && y > -0.62), ...Array.from({ length: 18 }, (_, i) => [[-0.3, 0, 0.3][i % 3] + 0.05 * Math.sin(i * 2.1), 0.62, 0, 1, 2, Math.floor(i / 3) / 6 + (i % 3) * 0.05])],
  claquete: () => { const c = Math.cos(0.26), s = Math.sin(0.26), gira = ([x, y, ...r]) => [-0.78 + (x + 0.78) * c - (y - 0.26) * s, 0.26 + (x + 0.78) * s + (y - 0.26) * c, ...r]; const faixa = (y0, f = (p) => p) => [...risco([[-0.78, y0], [0.78, y0], [0.78, y0 + 0.24], [-0.78, y0 + 0.24], [-0.78, y0]]), ...[-0.5, -0.1, 0.3].flatMap((x) => [0, 0.09, 0.18].flatMap((d) => risco([[x + d - 0.06, y0 + 0.05], [x + d + 0.06, y0 + 0.19]], 1, 0.075)))].map(f); return [...faixa(0.3, gira), ...faixa(0), ...risco([[-0.78, 0], [-0.78, -0.8], [0.78, -0.8], [0.78, 0]]), ...risco([[-0.55, -0.26], [0.55, -0.26]], 2), ...risco([[-0.55, -0.53], [-0.1, -0.53]], 2), ...risco([[0.12, -0.53], [0.55, -0.53]], 2)]; },
  controle: () => { const P = [[-0.42, 0.42], [0.42, 0.42], [0.66, 0.34], [0.82, 0.08], [0.93, -0.38], [0.86, -0.6], [0.68, -0.62], [0.42, -0.24], [-0.42, -0.24], [-0.68, -0.62], [-0.86, -0.6], [-0.93, -0.38], [-0.82, 0.08], [-0.66, 0.34], [-0.42, 0.42]]; return [...risco(P), ...risco([[-0.6, 0.08], [-0.26, 0.08]], 1), ...risco([[-0.43, 0.25], [-0.43, -0.09]], 1), ...[[0.43, 0.24], [0.43, -0.08], [0.27, 0.08], [0.59, 0.08]].flatMap(([x, y]) => [...arco(x, y, 0.055, 0.055, 1, 0, PI2, 0.085)]), ...risco([[-0.08, 0.16], [0.08, 0.16]], 2), ...risco([[-0.55, 0.52], [-0.35, 0.54]]), ...risco([[0.35, 0.54], [0.55, 0.52]])]; },
  mapa: () => { const X = [-0.9, -0.3, 0.3, 0.9], z = [0, 0.3, 0, 0.3], d = [0, -0.14, 0, -0.14], l = []; for (const y of [0.5, -0.62]) l.push(...risco(X.map((x, i) => [x, y + d[i], z[i]]))); X.forEach((x, i) => l.push(...risco([[x, 0.5 + d[i], z[i]], [x, -0.62 + d[i], z[i]]], i % 3 ? 2 : 0))); l.push(...risco([[-0.7, -0.45, 0.1], [-0.42, -0.2, 0.24], [-0.12, -0.32, 0.2], [0.1, -0.5, 0.1], [0.36, -0.3, 0.03]], 1, 0.15)); const a = 0.4, b = 0.42; return [...l.filter((p) => Math.hypot(p[0] - a, p[1] - b) > 0.36), ...fundo([...arco(a, b, 0.27, 0.27, 1, -2.2, 2.2), ...risco([[a - 0.22, b - 0.17], [a, b - 0.6], [a + 0.22, b - 0.17]], 1), ...arco(a, b, 0.09, 0.09, 0)], 0.15)]; },
  bussola: () => { const l = [...arco(0, -0.05, 0.84), ...arco(0, -0.05, 0.7, 0.7, 2, 0, PI2, 0.16), ...arco(0, 0.9, 0.08)], n = 0.62, a = 0.55, u = [Math.sin(a), Math.cos(a)], v = [u[1], -u[0]]; for (let i = 0; i < 4; i++) { const g = i / 4 * PI2; l.push(...risco([[Math.sin(g) * 0.6, Math.cos(g) * 0.6 - 0.05], [Math.sin(g) * 0.7, Math.cos(g) * 0.7 - 0.05]])); } for (const s of [1, -1]) for (let i = 0; i <= 7; i++) { const t = i / 7, h = 0.15 * (1 - t), k = Math.round(h / 0.075); for (let j = -k; j <= k; j++) l.push([u[0] * n * t * s + v[0] * (k ? j / k * h : 0), u[1] * n * t * s + v[1] * (k ? j / k * h : 0) - 0.05, 0.1, s > 0 ? 1 : 0, 0, 0]); } return l; },
  casa: () => [...risco([[-0.92, 0.02], [0, 0.82], [0.92, 0.02]], 1), ...risco([[-0.8, -0.04], [0, 0.66], [0.8, -0.04]], 1), ...risco([[0.42, 0.62], [0.42, 0.8], [0.6, 0.8], [0.6, 0.44]]), ...risco([[-0.66, -0.06], [-0.66, -0.8], [0.66, -0.8], [0.66, -0.06]]), ...risco([[-0.16, -0.74], [-0.16, -0.3], [0.16, -0.3], [0.16, -0.74]], 1), ...[-0.42, 0.42].flatMap((x) => risco([[x - 0.1, -0.2], [x + 0.1, -0.2], [x + 0.1, -0.42], [x - 0.1, -0.42], [x - 0.1, -0.2]])), ...cheio((x, y) => y < 0.5 - Math.abs(x) * 0.86 && y > -0.08)],
};
export const MIUDOS = Object.keys(MIUDO);
const miudos = new Map();
/** Pontos do objeto pequeno; null = não existe. */
export function miudo(nome) { if (!Object.hasOwn(MIUDO, nome || '')) return null; if (!miudos.has(nome)) miudos.set(nome, MIUDO[nome]()); return miudos.get(nome); }
const desenhos = new Map();
/** O objeto parado, em SVG leve, para a TV: ela é fraca demais para animar milhares de bolinhas. '' = não existe. */
export function desenho(nome) {
  if (!Object.hasOwn(LISTA, nome || '')) return ''; if (desenhos.has(nome)) return desenhos.get(nome);
  const N = 5, lotes = [0, 1].map(() => Array.from({ length: N }, () => '')), gy = 0.35, a = DE_CIMA.has(nome) ? 0.5 : 0.16, oc = Math.cos(gy), os = Math.sin(gy), tc = Math.cos(a), ts = Math.sin(a);
  for (const [x, y, z, nx, ny, nz, q, j] of forma(nome)) { // mesma conta de rosto.js
    const x1 = x * oc + z * os, z1 = -x * os + z * oc, z2 = y * ts + z1 * tc, k = 3.6 / (3.6 - z2), a1 = nx * oc + nz * os, a3 = -nx * os + nz * oc, b1 = ny * tc - a3 * ts, b3 = ny * ts + a3 * tc; if (!j && b3 <= -0.02) continue;
    const luz = j ? 0.6 : 0.16 + 0.84 * Math.min(1, Math.max(0, a1 * -0.5 + b1 * 0.52 + b3 * 0.69)) ** 1.5; lotes[q ? 1 : 0][Math.min(N - 1, Math.floor(luz * N))] += `M${Math.round(500 + x1 * 340 * k)} ${Math.round(500 - (y * tc - z1 * ts) * 340 * k)}h0`;
  }
  const s = `<svg viewBox="0 0 1000 1000" fill="none" stroke-linecap="round" stroke-width="11">${lotes.map((l, q) => l.map((d, i) => (d ? `<path stroke="${q ? '#ff6a3d' : '#f4f1ec'}" stroke-opacity="${(0.25 + (i + 1) / N * 0.75).toFixed(2)}" d="${d}"/>` : '')).join('')).join('')}</svg>`;
  desenhos.set(nome, s); return s;
}
