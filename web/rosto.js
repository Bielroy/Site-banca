// O rosto da assistente: uma cabeça 3D feita de pontos, calculada aqui mesmo. Sem imagem, sem biblioteca, sem internet.
// Numa cena, parte das bolinhas vira um rosto pequeno no canto e o resto monta objetos (formas.js).
// Estados: calmo, ouvindo, pensando (o rosto se desfaz em esfera) e falando (a boca segue as letras do texto).
// Por cima do estado vai o humor (olhos, testa, boca, cabeça) e o agente da vez (cor de destaque e um objeto pequeno ao lado).
import { forma as montarForma, miudo, poses, carregar, falta } from '/formas.js';
const g = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const OLHO = { x: 0.275, y: 0.13 }, LABIO = -0.47;

/** Ponto da pele para uma direção da esfera (y para cima, z para a frente). */
const afina = (dy) => 1 - 0.23 * suave(0.05, -0.95, dy) ** 1.7; // queixo mais fino que a testa
function pele(dx, dy, dz) {
  const frente = suave(0.05, 0.55, dz), y = dy * 1.12, x = dx * 0.79 * afina(dy), lado = Math.abs(x); let z = dz * 0.86, r = 0; if (dz < 0) z *= 1 - 0.18 * suave(0.05, -0.95, dy);
  r += 0.23 * g(x, y, 0, -0.13, 0.095, 0.11) + 0.15 * g(x, y, 0, 0.07, 0.07, 0.2) + 0.05 * g(lado, y, 0.1, -0.17, 0.05, 0.05); // nariz: ponta, osso e asas
  r -= 0.19 * g(lado, y, 0.28, 0.13, 0.165, 0.1); // olhos fundos
  r += 0.09 * g(lado, y, 0.27, 0.32, 0.21, 0.08); // osso da testa
  r += 0.08 * g(lado, y, 0.4, -0.13, 0.15, 0.12) - 0.03 * g(lado, y, 0.44, -0.4, 0.13, 0.15); // maçãs do rosto e o vão embaixo delas
  r += 0.07 * g(x, y, 0, LABIO, 0.19, 0.08) - 0.05 * g(x, y, 0, -0.64, 0.19, 0.05) + 0.1 * g(x, y, 0, -0.83, 0.19, 0.11); // boca e queixo
  return [x, y, z + r * frente];
}
// Altura da pele vista de frente, já calculada numa grade: a boca pousa nela sem refazer a conta a cada quadro.
const GX = 57, GY = 81, grade = new Float32Array(GX * GY); for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const x = (i / 28 - 1) * 0.7, dy = Math.max(-0.98, (j / 40 - 1.1) / 1.12), dx = Math.max(-0.99, Math.min(0.99, x / 0.79 / afina(dy))), q = 1 - dx * dx - dy * dy; grade[j * GX + i] = pele(dx, dy, Math.sqrt(Math.max(0.01, q)))[2]; }
const altura = (x, y) => { const a = Math.min(GX - 1.01, Math.max(0, (x / 0.7 + 1) * 28)), b = Math.min(GY - 1.01, Math.max(0, (y + 1.1) * 40)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * GX + i; return (grade[k] * (1 - u) + grade[k + 1] * u) * (1 - v) + (grade[k + GX] * (1 - u) + grade[k + GX + 1] * u) * v; };
function montar(linhas) {
  const p = [], bota = (P, N, S, extra) => p.push({ x: P[0], y: P[1], z: P[2], nx: N[0], ny: N[1], nz: N[2], sx: S[0], sy: S[1], sz: S[2], f: Math.random() * 6.28, olho: false, boca: false, riso: 0, queixo: 0, testa: 0, corpo: -1, ...extra });
  for (let i = 0; i < linhas; i++) {
    const dy = -0.985 + (i + 0.5) / linhas * 1.97, raio = Math.sqrt(1 - dy * dy), n = Math.max(6, Math.round(raio * linhas * 2.9));
    for (let k = 0; k < n; k++) {
      const a = (k + (i % 2) / 2) / n * Math.PI * 2, dx = Math.sin(a) * raio, dz = Math.cos(a) * raio, P = pele(dx, dy, dz), e = 0.02;
      // normal pela inclinação da pele, para a luz desenhar o relevo
      const A = pele(Math.sin(a + e) * raio, dy, Math.cos(a + e) * raio), d2 = Math.min(0.995, dy + e), r2 = Math.sqrt(1 - d2 * d2), B = pele(Math.sin(a) * r2, d2, Math.cos(a) * r2);
      const u = [A[0] - P[0], A[1] - P[1], A[2] - P[2]], v = [B[0] - P[0], B[1] - P[1], B[2] - P[2]]; let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const m = Math.hypot(...N) || 1; N = N.map((t) => t / m); if (N[0] * dx + N[1] * dy + N[2] * dz < 0) N = N.map((t) => -t);
      const [x, y, z] = P, l = Math.abs(x), nf = z > 0.25;
      bota(P, N, [dx, dy, dz], { olho: z > 0.3 && g(l, y, 0.27, 0.13, 0.15, 0.08) > 0.4, boca: nf && l < 0.4 && y < -0.3 && y > -0.78, riso: nf ? g(l, y, 0.31, -0.3, 0.15, 0.16) : 0, testa: nf ? g(l, y, 0.28, 0.33, 0.2, 0.13) : 0, queixo: suave(-0.3, -0.85, y) * suave(-0.9, 0.1, z) });
    }
  }
  // pescoço e ombros, que somem para baixo
  for (let i = 0; i < 17; i++) { const h = i / 16, y = -0.8 - h * 0.72, r = 0.36 + 0.62 * Math.max(0, h - 0.42) ** 1.5 * 2.4, n = Math.round(r * linhas * 1.3); for (let k = 0; k <= n; k++) { if (y > -1.06) break; /* o queixo tapa */ const a = ((k + (i % 2) / 2) / n - 0.5) * Math.PI, s = Math.sin(a), d = Math.cos(a); bota([s * r, y, d * Math.min(r, 0.42) - 0.12], [s, 0.25 * h, d], [s * 0.9, 0.95 - h * 1.9, d * 0.9], { corpo: 1 - h }); } }
  return p;
}
// Formato da boca por letra: [abertura, largura, bico]
const BOCA = { a: [1, 0.66, 0], e: [0.58, 0.86, 0], i: [0.3, 1, 0], o: [0.74, 0.36, 0.7], u: [0.36, 0.16, 1], m: [0, 0.58, 0], b: [0, 0.58, 0], p: [0, 0.58, 0], f: [0.1, 0.7, 0], v: [0.1, 0.7, 0], l: [0.36, 0.66, 0], r: [0.3, 0.62, 0.1], s: [0.14, 0.8, 0], z: [0.14, 0.8, 0], t: [0.2, 0.7, 0], d: [0.22, 0.7, 0], n: [0.2, 0.7, 0], ' ': [0.08, 0.6, 0] }, MEIO = [0.26, 0.62, 0.1], FECHADA = [0, 0.6, 0], LETRAS = 14.5;
function formato(t, i) { let c = t[i]; if (c && /h/i.test(c)) c = t[i + 1]; /* h não tem som: já arma a próxima */ return c ? BOCA[c.normalize('NFD')[0].toLowerCase()] || (/[.,!?;:\n]/.test(c) ? FECHADA : MEIO) : FECHADA; }
/** Boca no meio do caminho entre a letra de agora e a próxima. pos em letras, com fração. */
export function bocaEm(t, pos) { const i = Math.floor(pos), k = suave(0.35, 1, pos - i), a = formato(t, i), b = formato(t, i + 1); return [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * k); }

// Humor, só com o que o rosto já tem: sor = curva da boca e bochecha, torto = canto da boca, olho = tamanho do bloco de pontos, arco = olho sorrindo, se/sd = altura de cada olho e da testa em cima dele, rolo = cabeça de lado, cede = queixo para dentro, perto = cabeça à frente
const HUMOR = {
  neutro: { sor: 0.3, torto: 0, olho: 1, arco: 0, se: 0, sd: 0, rolo: 0, cede: 0, perto: 0 },
  feliz: { sor: 1, torto: 0, olho: 1, arco: 1, se: 0.1, sd: 0.1, rolo: -0.05, cede: -0.03, perto: 0.01 },
  duvida: { sor: -0.12, torto: 1, olho: 1, arco: 0, se: 0.5, sd: -0.55, rolo: 0.19, cede: 0.02, perto: 0 },
  atento: { sor: 0.12, torto: 0, olho: 1.25, arco: 0, se: 0.22, sd: 0.22, rolo: 0, cede: 0.07, perto: 0.09 },
}, CARA = Object.keys(HUMOR.neutro);
export const HUMORES = Object.keys(HUMOR);
/** '#rgb', '#rrggbb' ou 'rgb(...)' em números; null = não entendi. */
function lerCor(t) { t = String(t || '').trim(); const h = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(t)?.[1]; if (h) return [0, 1, 2].map((i) => parseInt(h.length === 3 ? h[i] + h[i] : h.slice(i * 2, i * 2 + 2), 16)); const n = /^rgba?\(/i.test(t) && t.match(/[\d.]+/g); return n && n.length >= 3 ? n.slice(0, 3).map(Number) : null; }
/** Clareia ou escurece até dar para ler no fundo do tema. No claro, amarelo vai para o âmbar: só escurecer daria mostarda. */
function legivel(c, claro) {
  const [r, g, b] = c; if (claro && r > b * 1.6 && g > r * 0.5) { const G = r * (0.5 + (Math.min(1, g / r) - 0.5) * 0.25), k = Math.min(1, 0.53 * 255 / (r * 0.3 + G * 0.59 + b * 0.03)); return [r * k, G * k, b * 0.25 * k]; }
  const luz = (v) => (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / 255; let k = c; for (let i = 0; i < 12 && (claro ? luz(k) > 0.46 : luz(k) < 0.42); i++) k = k.map((v) => (claro ? v * 0.9 : v + (255 - v) * 0.12)); return k;
}

const passa = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function criarRosto(tela, { aoMudar = () => {} } = {}) {
  const c = tela.getContext('2d'), quieto = matchMedia('(prefers-reduced-motion:reduce)'); let pontos = null, linhas = 0, L = 0, H = 0, cor = ['#fff', '#f50'], claro = false, quadro = 0, antes = 0, visivel = true;
  let modo = 'calmo', texto = '', ini = 0, fimFala = 0, nivelMic = 0; const v = { rosto: 1, abre: 0, larg: 0.6, bico: 0, queixo: 0, som: 0, atento: 0, giro: 0, pisca: 0, cena: 0, tomba: 0.16, ox: 0, oy: 0, vira: 0, ergue: 0, lado: 0, ...HUMOR.neutro }; let emCena = false, atual = null, tomba = 0.16, mudou = -1e9, progresso = null, troca = 0, pedido = 0;
  let humor = 'neutro', piscaEm = 2000, piscou = -1e9, olharEm = 1500, voltaEm = 0, alvoOlho = [0, 0], dedo = -1e9, luzTema = [255, 80, 0], luzAgora = null, agente = null, coisa = null, coisaNome = '', refaz = true;
  const ir = (k, alvo, vel, dt) => { v[k] += (alvo - v[k]) * (1 - Math.exp(-vel * dt)); };
  const muda = (m) => { if (m !== modo) { modo = m; aoMudar(m); } acorda(); };
  function medir() { const r = tela.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width) return false; if (L !== r.width || H !== r.height || tela.width !== Math.round(r.width * d)) { L = r.width; H = r.height; tela.width = Math.round(L * d); tela.height = Math.round(H * d); c.setTransform(d, 0, 0, d, 0, 0); const n = Math.min(L, H) > 420 ? 58 : 44; if (n !== linhas) { pontos = montar(linhas = n); separar(); } } const s = getComputedStyle(tela); const era = claro; cor[0] = s.getPropertyValue('--ponto').trim() || '#fff'; claro = s.colorScheme === 'light'; luzTema = lerCor(s.getPropertyValue('--luz')) || [255, 80, 0]; if (era !== claro) luzAgora = null; return true; }
  /** Uma em cada três continua sendo rosto; as outras formam o objeto. */
  function separar() { let k = 0; for (const p of pontos) { p.d = Math.random(); p.u = Math.random() * 2 - 1; p.i = Math.random() < 0.34 ? -1 : k++; p.A = p.B = null; } vestir(); }
  function vestir() { for (const p of pontos || []) if (p.i >= 0) { p.A = p.agora ? p.agora.slice() : null; p.B = atual?.[p.i] || null; } }
  /** Humor, olhar, piscada e agente andam um pouco a cada quadro. Com movimento reduzido, chegam de uma vez. */
  function viver(t, dt, parado) {
    const H0 = HUMOR[humor]; for (const k of CARA) if (parado) v[k] = H0[k]; else ir(k, H0[k], k === 'rolo' || k === 'cede' ? 4 : 7, dt);
    if (parado) { v.pisca = v.ox = v.oy = v.vira = v.ergue = 0; } else {
      if (t > piscaEm) { piscou = t; piscaEm = Math.random() < 0.14 ? t + 330 : t + 2400 + Math.random() * 3400; } // às vezes pisca duas vezes
      const d = t - piscou; v.pisca = d < 80 ? suave(0, 80, d) : d < 115 ? 1 : 1 - suave(115, 290, d); // fecha depressa, abre devagar
      const comDedo = t - dedo < 1600; if (!comDedo) { if (voltaEm && t > voltaEm) { alvoOlho = [0, 0]; voltaEm = 0; } if (t > olharEm) { olharEm = t + 2600 + Math.random() * 3800; if (modo !== 'ouvindo' && !emCena) { alvoOlho = agente?.objeto && Math.random() < 0.4 ? [0.8, -0.1] : [(Math.random() * 2 - 1) * 0.75, (Math.random() * 2 - 1) * 0.4]; voltaEm = t + 500 + Math.random() * 700; } } if (!voltaEm && modo === 'ouvindo') alvoOlho = [0, 0]; } else voltaEm = dedo + 1600;
      ir('ox', alvoOlho[0], 24, dt); ir('oy', alvoOlho[1], 24, dt); ir('vira', alvoOlho[0] * (comDedo ? 0.26 : 0.07), 4, dt); ir('ergue', alvoOlho[1] * (comDedo ? 0.16 : 0.03), 4, dt);
    }
    const alvo = agente?.cor ? legivel(agente.cor, claro) : luzTema; if (!luzAgora || parado) luzAgora = alvo.slice(); else for (let i = 0; i < 3; i++) luzAgora[i] += (alvo[i] - luzAgora[i]) * (1 - Math.exp(-6 * dt)); cor[1] = `rgb(${luzAgora.map(Math.round)})`;
    const quer = agente?.objeto || ''; if (quer !== coisaNome && (parado || v.lado < 0.02)) { coisaNome = quer; coisa = miudo(quer); } // troca só depois de encolher
    const l = quer && quer === coisaNome ? 1 : 0; if (parado) v.lado = l; else v.lado += Math.sign(l - v.lado) * Math.min(dt / 0.45, Math.abs(l - v.lado)); refaz = false;
  }
  function desenhar(t) {
    const dt = Math.min(0.05, (t - antes) / 1000 || 0.016), falando = modo === 'falando', s = t / 1000, parado = quieto.matches; antes = t;
    if (falando && t > fimFala) muda('calmo'); viver(t, dt, parado);
    const alvo = falando ? bocaEm(texto, (t - ini) / 1000 * LETRAS + 0.6) : FECHADA; // um pouco adiantada, para compensar a suavização
    ir('abre', alvo[0], alvo[0] < 0.05 ? 30 : 20, dt); ir('larg', alvo[1], 15, dt); ir('bico', alvo[2], 15, dt); ir('queixo', alvo[0], 13, dt); ir('som', falando ? 0.25 + alvo[0] * 0.75 : modo === 'ouvindo' ? 0.15 + nivelMic : 0, 14, dt); ir('rosto', modo === 'pensando' ? 0 : 1, 5, dt); ir('atento', modo === 'ouvindo' ? 1 : 0, 6, dt); nivelMic *= 0.9;
    if (parado) { v.cena = emCena ? 1 : 0; v.tomba = tomba; } else { v.cena += Math.sign((emCena ? 1 : 0) - v.cena) * Math.min(dt / 1.1, Math.abs((emCena ? 1 : 0) - v.cena)); ir('tomba', tomba, 4, dt); }
    if (!parado) v.giro += dt * (modo === 'pensando' ? 2.2 : 0); if (modo !== 'pensando') { v.giro %= Math.PI * 2; if (v.giro > Math.PI) v.giro -= Math.PI * 2; ir('giro', 0, 5, dt); }
    const balanco = (parado ? 0.2 : 0.24 * Math.sin(s * 0.45) + (falando ? 0.06 * Math.sin(s * 2.1) : 0)) + v.vira, ry = v.giro + balanco, rx = (parado ? 0 : 0.035 * Math.sin(s * 0.7) + (falando ? 0.035 * Math.sin(s * 3.3) : 0)) + 0.06 * v.atento + v.cede - v.ergue, rz = 0.07 * v.atento + v.rolo;
    const m = v.rosto, w = passa(v.cena), ag = passa(v.lado) * (1 - w), lado = Math.min(L, H * 1.06), R = lado * 0.315 * (1 + v.perto), X = L / 2 - ag * Math.min(18, L * 0.05), Y = H * (0.46 + v.perto * 0.12), N = 7, lote = Array.from({ length: N }, () => []), quente = [], tam = lado / linhas * 0.17;
    const giro3 = (y, x, z) => { const cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), cz = Math.cos(z), sz = Math.sin(z); return [cz * cy, -sz * cy, sy, sz * cx + cz * sy * sx, cz * cx - sz * sy * sx, -cy * sx, sz * sx - cz * sy * cx, cz * sx + sz * sy * cx, cy * cx]; };
    const MC = giro3(ry, rx, rz), MT = giro3(v.giro + balanco * 0.3, 0, rz * 0.12 * m + rz * (1 - m)); // a cabeça vira; o pescoço quase não
    c.clearRect(0, 0, L, H);
    const peq = 1 - 0.7 * w, cantoX = Math.max(58, L * 0.17), cantoY = 74, encolhe = Math.max(peq, 1 - w * 0.55);
    const R2 = Math.min(L, H) * 0.34, gy = parado ? 0.35 : 0.5 * Math.sin(s * 0.55), oc = Math.cos(gy), os = Math.sin(gy), tc = Math.cos(v.tomba), ts = Math.sin(v.tomba), loteQ = Array.from({ length: N }, () => []), corre = parado ? 9 : (t - mudou) / 1000, S = parado ? 3 : s, pecas = v.cena > 0 && atual ? poses(atual, parado ? atual.foto : Math.max(0, corre - 1.1)) : null, meioX = L / 2, meioY = H * 0.53; // as peças esperam o objeto se formar
    // contorno da boca de agora: meia largura, abertura e altura dos cantos
    const wb = (0.11 + 0.15 * v.larg - 0.03 * v.bico) * (1 + 0.22 * Math.max(0, v.sor)), op = 0.115 * v.abre, fresta = 0.007 + 0.022 * Math.max(0, v.sor - 0.35) * (1 - v.abre), sobeLabio = fresta * 0.4 + op * (0.55 + 0.75 * v.bico), desceLabio = fresta * 1.6 + op, desce = 0.075 * v.queixo, canto = (u) => v.sor * (1 - 0.85 * Math.max(v.bico, v.abre)) * 0.085 * (u * u - 0.35) + v.torto * 0.024 * u, vivo = m > 0.98;
    for (const p of pontos) {
      let naCena = 0, ox = 0, oy = 0, ok = 0, obr = 0;
      if (v.cena > 0 && p.i >= 0) {
        naCena = passa(v.cena * 1.6 - p.d * 0.6); const e = passa(corre * 1.15 - p.d * 0.55), b = p.B, P = p.agora ||= [0, 0, 0]; let x, y, z, nx = 0, ny = 0, nz = 0, a = 1, livre = false;
        if (!b) { const g = p.f + S * 0.05, r = 1.15 + 0.35 * p.d; x = Math.sin(g) * r; y = p.u; z = Math.cos(g) * r; } else {
          x = b[0]; y = b[1]; z = b[2]; nx = b[3]; ny = b[4]; nz = b[5]; const j = b[7], M = pecas[b[8]]; livre = j > 0;
          if (j === 1) { const g = S * (1.6 + 0.7 * p.d), c1 = Math.cos(g), s1 = Math.sin(g), X = x; x = X * c1 + z * s1; z = z * c1 - X * s1; y += 0.02 * Math.sin(S * 5 + p.f); } else if (j === 2) { const u = (S * 0.45 + p.d) % 1; y += u * 0.42; a = Math.sin(Math.PI * u); } else if (j === 3) { const u = (S * 0.8 + p.d) % 1; y -= u * 0.4; a = Math.sin(Math.PI * u); }
          if (M) { if (M.v) { const u = (S * M.r + p.d) % 1; x += M.v[0] * u; y += M.v[1] * u - M.g * u * u; z += M.v[2] * u; a *= Math.sin(Math.PI * u); } else { const X = x, Y = y, A = nx, B = ny; x = M[0] * X + M[1] * Y + M[2] * z + M[18]; y = M[3] * X + M[4] * Y + M[5] * z + M[19]; z = M[6] * X + M[7] * Y + M[8] * z + M[20]; nx = M[9] * A + M[10] * B + M[11] * nz; ny = M[12] * A + M[13] * B + M[14] * nz; nz = M[15] * A + M[16] * B + M[17] * nz; a *= M[21]; } }
        }
        if (p.A && e < 1) { // de um objeto para o outro: espiral, estouro ou tudo junto no meio antes de abrir
          const E = Math.sin(Math.PI * e), A = p.A; x = A[0] + (x - A[0]) * e; y = A[1] + (y - A[1]) * e; z = A[2] + (z - A[2]) * e;
          if (troca === 0) { const g = E * (1.3 + 1.5 * p.d), c1 = Math.cos(g), s1 = Math.sin(g), X = x; x = X * c1 + z * s1; z = z * c1 - X * s1; y += E * 0.35 * p.u; } else { const k = troca === 1 ? 1 + E * (0.25 + 0.75 * p.d) : 1 - 0.8 * E; x = x * k + 0.12 * E * Math.sin(p.f); y = y * k + 0.12 * E * p.u; z = z * k + 0.12 * E * Math.cos(p.f); }
        }
        P[0] = x; P[1] = y; P[2] = z; const x1 = x * oc + z * os, z1 = z * oc - x * os, z2 = y * ts + z1 * tc; ok = 3.6 / (3.6 - z2); ox = meioX + x1 * R2 * ok; oy = meioY - (y * tc - z1 * ts) * R2 * ok;
        if (!b) obr = p.d < 0.12 ? 0.16 : 0; else { const a1 = nx * oc + nz * os, a3 = nz * oc - nx * os, b3 = ny * ts + a3 * tc; if (livre) obr = 0.6 * a; else if (b3 > -0.02) { const lz = Math.min(1, Math.max(0, a1 * -0.5 + (ny * tc - a3 * ts) * 0.52 + b3 * 0.69)); obr = (claro ? 0.22 + 0.72 * (1 - lz) : 0.16 + 0.84 * lz * Math.sqrt(lz)) * a; } }
        if (naCena >= 1) { if (obr > 0.04) (p.B?.[6] ? loteQ : lote)[Math.min(N - 1, Math.floor(obr * N))].push(ox, oy, tam * ok * (0.7 + 0.5 * obr)); continue; }
      }
      const M = p.corpo < 0 ? MC : MT; let nx = p.nx, ny = p.ny, nz = p.nz; if (!vivo) { nx = nx * m + p.sx * (1 - m); ny = ny * m + p.sy * (1 - m); nz = nz * m + p.sz * (1 - m); }
      const n3 = M[6] * nx + M[7] * ny + M[8] * nz; if (n3 < 0.02 && !naCena) continue; // de costas para quem olha
      let x = p.x, y = p.y, z = p.z, some = p.olho ? 0.85 * m : 0;
      if (p.boca) { const u = x / (wb + 0.02); if (u > -1 && u < 1) { const arco = Math.sqrt(1 - u * u), d = y - LABIO - canto(u); if (d < 0.022 + sobeLabio * arco && d > -0.022 - desceLabio * arco) some = m; } }
      if (p.riso) { y += 0.042 * (v.sor - 0.3) * p.riso; z += 0.03 * (v.sor - 0.3) * p.riso; } if (p.testa) y += 0.09 * (x < 0 ? v.se : v.sd) * p.testa; y -= desce * p.queixo; // a bochecha sobe, a mandíbula desce
      if (!vivo) { const onda = (1 - m) * (1 + (1 - m) * 0.07 * Math.sin(s * 3 + p.f + p.sy * 5)) * 0.92; x = x * m + p.sx * onda; y = y * m + p.sy * onda; z = z * m + p.sz * onda; }
      if (some >= 0.95 && !naCena) continue;
      const z2 = M[6] * x + M[7] * y + M[8] * z; let k = 3.4 / (3.4 - z2), qx = X + (M[0] * x + M[1] * y + M[2] * z) * R * k, qy = Y - (M[3] * x + M[4] * y + M[5] * z) * R * k;
      const luz = Math.min(1, Math.max(0, (M[0] * nx + M[1] * ny + M[2] * nz) * -0.5 + (M[3] * nx + M[4] * ny + M[5] * nz) * 0.52 + n3 * 0.69)), b1 = 1 - Math.min(1, n3), borda = b1 * b1 * b1; let br = claro ? 0.1 + 0.8 * (1 - luz) ** 1.25 + 0.15 * borda : 0.08 + 0.88 * luz ** 2.2 + 0.3 * borda;
      br *= 1 - some; if (p.corpo >= 0) br *= p.corpo * 0.75 * (0.25 + 0.75 * m); if (n3 < 0.02) br = 0;
      if (naCena) { const f = 1 - naCena; br = br * f + obr * naCena; qx = qx * f + ox * naCena; qy = qy * f + oy * naCena; k = k * f + ok * naCena; if (!parado) { const g = Math.sin(Math.PI * naCena) * 0.55, c1 = Math.cos(g), s1 = Math.sin(g), dx = qx - meioX, dy = qy - meioY; qx = meioX + dx * c1 - dy * s1; qy = meioY + dx * s1 + dy * c1; } } else if (w) { qx = X + (qx - X) * peq + (cantoX - X) * w; qy = Y + (qy - Y) * peq + (cantoY - Y) * w; k *= encolhe; }
      if (br < 0.05) continue; (naCena > 0.5 && p.B?.[6] ? loteQ : lote)[Math.min(N - 1, Math.floor(br * N))].push(qx, qy, tam * k * (0.55 + 0.6 * br));
    }
    const ponto = (l) => { if (!l.length) return; c.beginPath(); for (let i = 0; i < l.length; i += 3) { c.moveTo(l[i] + l[i + 2], l[i + 1]); c.arc(l[i], l[i + 1], l[i + 2], 0, 6.29); } c.fill(); };
    c.fillStyle = cor[0]; lote.forEach((l, i) => { c.globalAlpha = (i + 0.9) / N; ponto(l); });
    if (v.cena > 0) { c.fillStyle = cor[1]; loteQ.forEach((l, i) => { c.globalAlpha = Math.min(1, 0.3 + (i + 0.9) / N * 0.7); ponto(l); }); }
    const feicao = suave(0.4, 0.95, m) * suave(0.15, 0.5, MC[8]);
    if (feicao > 0.02) {
      /** Pousa um pontinho na pele, um tico acima dela. */
      const poe = (l, x, y, r, z = altura(x, y) + 0.015) => { const k = 3.4 / (3.4 - (MC[6] * x + MC[7] * y + MC[8] * z)); let qx = X + (MC[0] * x + MC[1] * y + MC[2] * z) * R * k, qy = Y - (MC[3] * x + MC[4] * y + MC[5] * z) * R * k; if (w) { qx = X + (qx - X) * peq + (cantoX - X) * w; qy = Y + (qy - Y) * peq + (cantoY - Y) * w; } l.push(qx, qy, tam * r * k * (w ? encolhe * 0.85 : 1)); };
      // olhos: o mesmo bloco de pontos; a altura, a curva e o lugar dele é que dizem o humor e para onde olha
      const vesgo = v.ox * 0.05 - Math.max(-0.4, Math.min(0.4, ry)) * 0.06, ergueOlho = v.oy * 0.035;
      for (const l of [-1, 1]) { const lado = l < 0 ? v.se : v.sd, ab = (1 - v.pisca) * (1 + lado * 0.9) * (1 - 0.12 * v.arco), larg = 0.05 * (0.4 + 0.6 * v.olho); for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) { if (Math.abs(i) === 2 && j) continue; const x = l * OLHO.x + vesgo + i * larg, y = OLHO.y + 0.03 * lado + ergueOlho + j * 0.045 * v.olho * ab + v.arco * 0.05 * (0.35 - i * i / 4) * (1 - v.pisca); poe(quente, x, y, 1.3 * v.olho ** 0.8 * (j ? Math.max(0.3, Math.min(1, ab)) : 1) * (j < 0 ? 1 - v.arco : 1), 0.7 - Math.abs(i) * 0.012); } }
      // boca: duas linhas finas que quase se tocam; os cantos sobem no sorriso e o vão abre com a fala
      for (let i = -8; i <= 8; i++) { const u = i / 8, x = u * wb, arco = Math.sqrt(1 - u * u), y0 = LABIO + canto(u), z = altura(x, LABIO) + 0.03 + 0.04 * v.bico * arco; poe(quente, x, y0 + sobeLabio * arco, 1, z); if (arco) poe(quente, x, y0 - desceLabio * arco, 1, z); }
      c.fillStyle = cor[1]; c.globalAlpha = feicao; ponto(quente);
    }
    // objeto do agente, pequeno, ao lado do rosto
    const Q = R * 0.38, cxo = Math.min(X + R * 1.44, L - Q - 5), cyo = H * 0.6, q0 = [], q1 = [], q2 = [];
    if (ag > 0.01 && coisa) {
      const a = parado ? 0.2 : 0.3 * Math.sin(s * 0.8), co = Math.cos(a), se = Math.sin(a), g1 = parado ? 0.6 : s * 0.5, c1 = Math.cos(g1), s1 = Math.sin(g1), boia = parado ? 0 : Math.sin(s * 1.3) * 2, e = Q * ag;
      for (const [x, y, z, q, j, f] of coisa) { let yy = y, r = 1, X1, Z1; if (j === 1) { X1 = x * c1 + z * s1; Z1 = z * c1 - x * s1; if (Z1 < -0.05) continue; } else { X1 = x * co + z * se; Z1 = z * co - x * se; } if (j > 1) { const u = ((parado ? 0 : s * (j === 2 ? 0.4 : 0.9)) + f) % 1; yy += (j === 2 ? 0.45 : -0.5) * u; r = Math.sin(Math.PI * Math.min(0.95, u + 0.08)); } (q === 1 ? q1 : q === 2 ? q2 : q0).push(cxo + X1 * e, cyo + boia - yy * e, tam * (q === 2 ? 0.7 : 0.92) * r * (0.6 + 0.4 * ag)); }
      c.fillStyle = cor[0]; c.globalAlpha = 0.9 * ag; ponto(q0); c.globalAlpha = 0.4 * ag; ponto(q2); c.fillStyle = cor[1]; c.globalAlpha = ag; ponto(q1);
    }
    // anel de som em volta; abre espaço para o objeto
    const anel = [], aceso = [], nA = 72, r0 = Math.min(L, H) * 0.485, XA = Math.max(X, Math.min(L / 2, r0 + 4)), vao = ag > 0.01 ? (Q * 1.25) ** 2 : 0; for (let i = 0; i < nA; i++) { const a = i / nA * Math.PI * 2 + (progresso !== null ? -Math.PI / 2 : parado ? 0 : s * 0.05), f = v.som * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + s * 7) * Math.sin(i * 0.61 - s * 4.300))), k = 1 + Math.round(f * 3); for (let j = 0; j < k; j++) { const r = r0 - j * tam * 4.2, x = XA + Math.cos(a) * r, y = H / 2 + Math.sin(a) * r; if (vao && (x - cxo) ** 2 + (y - cyo) ** 2 < vao) continue; (j || (progresso !== null && !j && i / nA < progresso) || (modo === 'pensando' && (i + Math.floor(s * 30)) % nA < 12) ? aceso : anel).push(x, y, tam * 0.8); } }
    c.globalAlpha = 0.35; c.fillStyle = cor[0]; ponto(anel); c.globalAlpha = Math.max(0.25, m); c.fillStyle = cor[1]; ponto(aceso); c.globalAlpha = 1;
  }
  function por(nome, icone) { const f = montarForma(nome) || montarForma('', icone) || montarForma('lampada'); if (v.cena <= 0) for (const p of pontos || []) p.agora = null; if (f !== atual || !emCena) { mudou = performance.now(); troca = (troca + 1) % 3; } atual = f; vestir(); tomba = f.tomba; emCena = true; refaz = true; acorda(); }
  let ultimo = 0;
  function passo(t) { quadro = 0; if (!tela.isConnected || document.hidden || !visivel) return; if (modo === 'calmo' && !emCena && t - ultimo < 30) { quadro = requestAnimationFrame(passo); return; } ultimo = t; if ((!L || Math.floor(t / 500) !== Math.floor(antes / 500)) && !medir()) return void (quadro = requestAnimationFrame(passo)); desenhar(t); if (!(quieto.matches && modo === 'calmo' && v.abre < 0.01 && v.rosto > 0.99 && !refaz)) quadro = requestAnimationFrame(passo); }
  function acorda() { L = 0; /* mede de novo mesmo com quadro marcado: parado, só haverá esse */ if (!quadro && tela.isConnected) { quadro = requestAnimationFrame(passo); } }
  new IntersectionObserver((e) => { visivel = e.at(-1).isIntersecting; if (visivel) acorda(); }).observe(tela); document.addEventListener('visibilitychange', acorda); new ResizeObserver(acorda).observe(tela); quieto.addEventListener?.('change', acorda);
  // o olhar segue o dedo (ou o mouse) por um instante; só guarda o ponto, a conta é feita no próximo quadro
  const segue = (e) => { if (quieto.matches || !visivel || performance.now() - dedo < 60) return; const r = tela.getBoundingClientRect(); if (!r.width) return; dedo = performance.now(); alvoOlho = [Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 190)), Math.max(-1, Math.min(1, (r.top + r.height * 0.42 - e.clientY) / 190))]; };
  document.addEventListener('pointerdown', segue, { passive: true }); document.addEventListener('pointermove', segue, { passive: true });
  return {
    /** Mostra um objeto feito das bolinhas (nome de forma ou emoji). null = volta a ser só rosto. */
    formar(nome, icone) {
      const minha = ++pedido; if (!nome && !icone) { emCena = false; progresso = null; return acorda(); } if (!pontos) medir();
      if (falta(nome)) return void carregar().catch(() => 0).then(() => { if (minha === pedido) por(nome, icone); }); por(nome, icone); // forma pouco usada: busca e monta em seguida
    },
    get formando() { return emCena; },
    /** 0 a 1 acende o anel em volta; null apaga. */
    progresso(p) { progresso = p; acorda(); },
    /** neutro, feliz, duvida ou atento. Fica até mudar; nome desconhecido = neutro. */
    humor(nome) { humor = Object.hasOwn(HUMOR, nome || '') ? nome : 'neutro'; refaz = true; acorda(); },
    /** Quem está atendendo: { cor: '#rrggbb', objeto: nome de MIUDOS }. Os dois são opcionais; null = volta ao normal. */
    agente(a) { agente = a ? { cor: lerCor(a.cor), objeto: miudo(a.objeto) ? a.objeto : '' } : null; refaz = true; acorda(); },
    acorda, get modo() { return modo; },
    dizer(t) { texto = String(t || ''); ini = performance.now(); fimFala = ini + texto.length / LETRAS * 1000 + 250; if (texto) muda('falando'); },
    /** A voz avisou em que letra está: acerta o passo da boca. */
    marca(i) { if (modo !== 'falando' || !(i >= 0)) return; ini = performance.now() - i / LETRAS * 1000; fimFala = ini + texto.length / LETRAS * 1000 + 1500; },
    ouvir: () => muda('ouvindo'), pensar: () => muda('pensando'), calar: () => muda('calmo'), nivel(x) { nivelMic = Math.max(nivelMic, Math.min(1, x)); },
  };
}
