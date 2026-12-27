// O rosto da assistente: uma cabeça 3D feita de pontos, calculada aqui mesmo. Sem imagem, sem biblioteca, sem internet.
// Numa cena, parte das bolinhas vira um rosto pequeno no canto e o resto monta objetos (formas.js).
// Estados: calmo, ouvindo, pensando (o rosto se desfaz em esfera) e falando (a boca segue as letras do texto).
import { forma as montarForma } from '/formas.js';
const g = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Ponto da pele para uma direção da esfera (y para cima, z para a frente). */
function pele(dx, dy, dz) {
  const frente = suave(0.05, 0.55, dz), y = dy * 1.12; let x = dx * 0.79, z = dz * 0.86;
  const baixo = suave(0.05, -0.95, dy); x *= 1 - 0.24 * baixo ** 1.8; if (dz < 0) z *= 1 - 0.18 * baixo; // queixo mais fino que a testa
  const lado = Math.abs(x); let r = 0;
  r += 0.27 * g(x, y, 0, -0.12, 0.1, 0.13) + 0.15 * g(x, y, 0, 0.08, 0.07, 0.2); // nariz
  r -= 0.2 * g(lado, y, 0.28, 0.13, 0.17, 0.11); // olhos fundos
  r += 0.09 * g(lado, y, 0.27, 0.32, 0.22, 0.08); // sobrancelhas
  r += 0.06 * g(lado, y, 0.4, -0.14, 0.15, 0.13); // maçãs do rosto
  r += 0.08 * g(x, y, 0, -0.47, 0.19, 0.075) - 0.05 * g(x, y, 0, -0.63, 0.2, 0.05) + 0.1 * g(x, y, 0, -0.82, 0.18, 0.12); // lábios e queixo
  return [x, y, z + r * frente];
}
function montar(linhas) {
  const p = [];
  for (let i = 0; i < linhas; i++) {
    const dy = -0.985 + (i + 0.5) / linhas * 1.97, raio = Math.sqrt(1 - dy * dy), n = Math.max(6, Math.round(raio * linhas * 2.9));
    for (let k = 0; k < n; k++) {
      const a = (k + (i % 2) / 2) / n * Math.PI * 2, dx = Math.sin(a) * raio, dz = Math.cos(a) * raio, P = pele(dx, dy, dz), e = 0.02;
      // normal pela inclinação da pele, para a luz desenhar o relevo
      const A = pele(Math.sin(a + e) * raio, dy, Math.cos(a + e) * raio), d2 = Math.min(0.995, dy + e), r2 = Math.sqrt(1 - d2 * d2), B = pele(Math.sin(a) * r2, d2, Math.cos(a) * r2);
      const u = [A[0] - P[0], A[1] - P[1], A[2] - P[2]], v = [B[0] - P[0], B[1] - P[1], B[2] - P[2]]; let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const m = Math.hypot(...N) || 1; N = N.map((t) => t / m); if (N[0] * dx + N[1] * dy + N[2] * dz < 0) N = N.map((t) => -t);
      p.push({ P, N, S: [dx, dy, dz], f: Math.random() * 6.28, olho: P[2] > 0.3 && g(Math.abs(P[0]), P[1], 0.27, 0.13, 0.135, 0.065) > 0.4 });
    }
  }
  // pescoço e ombros, que somem para baixo
  for (let i = 0; i < 17; i++) { const h = i / 16, y = -0.8 - h * 0.72, r = 0.36 + 0.62 * Math.max(0, h - 0.42) ** 1.5 * 2.4, n = Math.round(r * linhas * 2.6); for (let k = 0; k < n; k++) { const a = (k + (i % 2) / 2) / n * Math.PI * 2, s = Math.sin(a), d = Math.cos(a); if (y > -1.06 && d > 0) continue; /* o queixo tapa */ p.push({ P: [s * r, y, d * Math.min(r, 0.42) - 0.12], N: [s, 0.25 * h, d], S: [s * 0.9, 0.95 - h * 1.9, d * 0.9], f: a, corpo: 1 - h }); } }
  return p;
}
// Formato da boca por letra: [abertura, largura]
const BOCA = { a: [1, 0.62], e: [0.6, 0.85], i: [0.32, 1], o: [0.8, 0.4], u: [0.42, 0.28], m: [0, 0.6], b: [0, 0.6], p: [0, 0.6], f: [0.12, 0.7], v: [0.12, 0.7], ' ': [0.05, 0.6] }, MEIO = [0.26, 0.66], LETRAS = 14.5;
const formato = (c) => (c ? BOCA[c.normalize('NFD')[0].toLowerCase()] || (/[.,!?;:]/.test(c) ? [0, 0.6] : MEIO) : [0, 0.6]);

// Objetos vistos um pouco de cima, para aparecer o que tem dentro
const DE_CIMA = new Set(['panela', 'frigideira', 'tigela', 'forma', 'prato', 'barra', 'bolo', 'cubos', 'bolinhas', 'ovos', 'copo', 'fogo']);
const passa = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function criarRosto(tela, { aoMudar = () => {} } = {}) {
  const c = tela.getContext('2d'), quieto = matchMedia('(prefers-reduced-motion:reduce)'); let pontos = null, linhas = 0, L = 0, H = 0, cor = ['#fff', '#f50'], claro = false, quadro = 0, antes = 0, visivel = true;
  let modo = 'calmo', texto = '', ini = 0, fimFala = 0, nivelMic = 0; const v = { rosto: 1, abre: 0, larg: 0.6, som: 0, atento: 0, giro: 0, pisca: 0, cena: 0, tomba: 0.16 }; let emCena = false, atual = null, tomba = 0.16, mudou = -1e9, progresso = null; let proxPisca = 2000;
  const ir = (k, alvo, vel, dt) => { v[k] += (alvo - v[k]) * (1 - Math.exp(-vel * dt)); };
  const muda = (m) => { if (m !== modo) { modo = m; aoMudar(m); } acorda(); };
  function medir() { const r = tela.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width) return false; if (L !== r.width || H !== r.height || tela.width !== Math.round(r.width * d)) { L = r.width; H = r.height; tela.width = Math.round(L * d); tela.height = Math.round(H * d); c.setTransform(d, 0, 0, d, 0, 0); const n = Math.min(L, H) > 420 ? 58 : 44; if (n !== linhas) { pontos = montar(linhas = n); separar(); } } const s = getComputedStyle(tela); cor = [s.getPropertyValue('--ponto').trim() || '#fff', s.getPropertyValue('--luz').trim() || '#f50']; claro = s.colorScheme === 'light'; return true; }
  /** Uma em cada três continua sendo rosto; as outras formam o objeto. */
  function separar() { let k = 0; for (const p of pontos) { p.d = Math.random(); p.u = Math.random() * 2 - 1; p.i = Math.random() < 0.34 ? -1 : k++; p.A = p.B = null; } vestir(); }
  function vestir() { for (const p of pontos || []) if (p.i >= 0) { p.A = p.agora || null; p.B = atual?.[p.i] || null; } }
  /** Onde a bolinha do objeto está agora, antes de girar. */
  function alvoDe(p, s) {
    const b = p.B; if (!b) { const a = p.f + s * 0.05, r = 1.15 + 0.35 * p.d; return [Math.sin(a) * r, p.u, Math.cos(a) * r]; }
    let [x, y, z] = b; if (b[7] === 1) { const a = s * (1.6 + 0.7 * p.d), c = Math.cos(a), d = Math.sin(a); [x, z] = [x * c + z * d, z * c - x * d]; y += 0.02 * Math.sin(s * 5 + p.f); } else if (b[7] === 2) y += ((s * 0.45 + p.d) % 1) * 0.42; else if (b[7] === 3) y -= ((s * 0.8 + p.d) % 1) * 0.4; return [x, y, z];
  }
  function desenhar(t) {
    const dt = Math.min(0.05, (t - antes) / 1000 || 0.016), falando = modo === 'falando', s = t / 1000, parado = quieto.matches; antes = t;
    if (falando && t > fimFala) muda('calmo');
    const alvo = falando ? formato(texto[Math.floor((t - ini) / 1000 * LETRAS)]) : [0, 0.6];
    ir('abre', alvo[0], 22, dt); ir('larg', alvo[1], 16, dt); ir('som', falando ? 0.25 + alvo[0] * 0.75 : modo === 'ouvindo' ? 0.15 + nivelMic : 0, 14, dt); ir('rosto', modo === 'pensando' ? 0 : 1, 5, dt); ir('atento', modo === 'ouvindo' ? 1 : 0, 6, dt); nivelMic *= 0.9;
    if (parado) { v.cena = emCena ? 1 : 0; v.tomba = tomba; } else { v.cena += Math.sign((emCena ? 1 : 0) - v.cena) * Math.min(dt / 1.1, Math.abs((emCena ? 1 : 0) - v.cena)); ir('tomba', tomba, 4, dt); }
    if (t > proxPisca) { proxPisca = t + 2600 + Math.random() * 3200; v.pisca = 1; } ir('pisca', 0, 9, dt);
    if (!parado) v.giro += dt * (modo === 'pensando' ? 2.2 : 0); if (modo !== 'pensando') { v.giro %= Math.PI * 2; if (v.giro > Math.PI) v.giro -= Math.PI * 2; ir('giro', 0, 5, dt); }
    const ry = v.giro + (parado ? 0.3 : 0.3 * Math.sin(s * 0.45) + (falando ? 0.07 * Math.sin(s * 2.1) : 0)), rx = (parado ? 0 : 0.05 * Math.sin(s * 0.7) + (falando ? 0.04 * Math.sin(s * 3.3) : 0)) + 0.1 * v.atento, rz = 0.09 * v.atento;
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), lado = Math.min(L, H * 1.06), R = lado * 0.315, X = L / 2, Y = H * 0.46, m = v.rosto;
    c.clearRect(0, 0, L, H);
    const N = 7, lote = Array.from({ length: N }, () => []), quente = [], tam = lado / linhas * 0.17;
    const poe = (x, y, z) => { let a = x * cz - y * sz, b = x * sz + y * cz; const x1 = a * cy + z * sy, z1 = -a * sy + z * cy, y1 = b * cx - z1 * sx, z2 = b * sx + z1 * cx, k = 3.4 / (3.4 - z2); return [X + x1 * R * k, Y - y1 * R * k, z2, k]; };
    const w = passa(v.cena), peq = 1 - 0.7 * w, cantoX = Math.max(58, L * 0.17), cantoY = 74, mini = (q) => { if (w) { q[0] = X + (q[0] - X) * peq + (cantoX - X) * w; q[1] = Y + (q[1] - Y) * peq + (cantoY - Y) * w; q[3] *= w ? Math.max(peq, 1 - w * 0.55) : 1; } return q; };
    const R2 = Math.min(L, H) * 0.34, gy = parado ? 0.35 : 0.5 * Math.sin(s * 0.55), oc = Math.cos(gy), os = Math.sin(gy), tc = Math.cos(v.tomba), ts = Math.sin(v.tomba), loteQ = Array.from({ length: N }, () => []), corre = parado ? 9 : (t - mudou) / 1000;
    for (const p of pontos) {
      let naCena = 0, ox = 0, oy = 0, ok = 0, obr = 0;
      if (v.cena > 0 && p.i >= 0) {
        naCena = passa(v.cena * 1.6 - p.d * 0.6); const e = passa(corre * 1.15 - p.d * 0.55), B = alvoDe(p, s), P = p.A && e < 1 ? p.A.map((a, i) => a + (B[i] - a) * e + (i === 1 ? 0.22 : 0.16) * Math.sin(Math.PI * e) * Math.sin(p.f + i * 2.1)) : B; p.agora = P;
        const x1 = P[0] * oc + P[2] * os, z1 = -P[0] * os + P[2] * oc, y1 = P[1] * tc - z1 * ts, z2 = P[1] * ts + z1 * tc; ok = 3.6 / (3.6 - z2); ox = X + x1 * R2 * ok; oy = H * 0.53 - y1 * R2 * ok;
        if (!p.B) obr = p.d < 0.12 ? 0.16 : 0; else { const b = p.B, a1 = b[3] * oc + b[5] * os, a3 = -b[3] * os + b[5] * oc, b1 = b[4] * tc - a3 * ts, b3 = b[4] * ts + a3 * tc, livre = b[7] > 0; if (livre || b3 > -0.02) { const lz = Math.min(1, Math.max(0, a1 * -0.5 + b1 * 0.52 + b3 * 0.69)); obr = livre ? 0.6 : claro ? 0.22 + 0.72 * (1 - lz) : 0.16 + 0.84 * lz ** 1.5; if (b[7] === 2 || b[7] === 3) obr *= Math.sin(Math.PI * ((s * (b[7] === 2 ? 0.45 : 0.8) + p.d) % 1)); } }
        if (naCena >= 1) { if (obr > 0.04) (p.B?.[6] ? loteQ : lote)[Math.min(N - 1, Math.floor(obr * N))].push(ox, oy, tam * ok * (0.7 + 0.5 * obr)); continue; }
      }
      let [x, y, z] = p.P; const [a, b, d] = p.S, [nx, ny, nz] = p.N;
      let some = 0; if (z > 0.25 && y < -0.3) { const boca = g(x, y, 0, -0.47, 0.11 + 0.13 * v.larg, 0.03 + 0.1 * v.abre); some = boca > 0.5 ? v.abre : 0; }
      if (y < -0.47) y -= v.abre * 0.11 * suave(-0.2, 0.5, z); // a mandíbula desce
      const onda = 1 + (1 - m) * 0.07 * Math.sin(s * 3 + p.f + b * 5); x = x * m + a * (1 - m) * onda * 0.92; y = y * m + b * (1 - m) * onda * 0.92; z = z * m + d * (1 - m) * onda * 0.92;
      const n = [nx * m + a * (1 - m), ny * m + b * (1 - m), nz * m + d * (1 - m)], q = poe(x, y, z), na = n[0] * cz - n[1] * sz, nb = n[0] * sz + n[1] * cz, n1 = na * cy + n[2] * sy, n2 = -na * sy + n[2] * cy, n3 = nb * sx + n2 * cx, n4 = nb * cx - n2 * sx;
      if (n3 < 0.02 && !naCena) continue; // de costas para quem olha
      const luz = Math.min(1, Math.max(0, n1 * -0.5 + n4 * 0.52 + n3 * 0.69)), borda = (1 - Math.min(1, n3)) ** 3; let br = claro ? 0.1 + 0.8 * (1 - luz) ** 1.25 + 0.15 * borda : 0.08 + 0.88 * luz ** 2.2 + 0.3 * borda; br *= 1 - 0.95 * some; if (p.corpo !== undefined) br *= p.corpo * 0.75 * (0.25 + 0.75 * m);
      if (p.olho && m > 0.6) { br *= 0.15; }
      if (n3 < 0.02) br = 0;
      if (naCena) { const f = 1 - naCena; br = br * f + obr * naCena; q[0] = q[0] * f + ox * naCena; q[1] = q[1] * f + oy * naCena; q[3] = q[3] * f + ok * naCena; } else mini(q);
      if (br < 0.05) continue; (naCena > 0.5 && p.B?.[6] ? loteQ : lote)[Math.min(N - 1, Math.floor(br * N))].push(q[0], q[1], tam * q[3] * (0.55 + 0.6 * br));
    }
    const ponto = (l) => { c.beginPath(); for (let i = 0; i < l.length; i += 3) { c.moveTo(l[i] + l[i + 2], l[i + 1]); c.arc(l[i], l[i + 1], l[i + 2], 0, 6.29); } c.fill(); };
    c.fillStyle = cor[0]; lote.forEach((l, i) => { c.globalAlpha = (i + 0.9) / N; ponto(l); });
    if (v.cena > 0) { c.fillStyle = cor[1]; loteQ.forEach((l, i) => { c.globalAlpha = Math.min(1, 0.3 + (i + 0.9) / N * 0.7); ponto(l); }); }
    if (m > 0.35) {
      const ab = 1 - v.pisca; for (const l of [-1, 1]) for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) { if (Math.abs(i) === 2 && j) continue; const q = mini(poe(l * 0.275 + i * 0.05, 0.13 + j * 0.045 * ab, 0.7 - Math.abs(i) * 0.012)); quente.push(q[0], q[1], tam * 1.35 * (w ? q[3] * 0.72 : 1) * (j ? Math.max(0.3, ab) : 1)); } // olhos
      const wb = 0.11 + 0.15 * v.larg, op = 0.014 + 0.12 * v.abre; for (let i = -7; i <= 7; i++) { const u = i / 7, arco = Math.sqrt(1 - u * u); for (const k of [1, -1]) { const q = mini(poe(u * wb, -0.47 + k * op * arco * (k > 0 ? 0.55 : 1.25) + 0.012 * u * u, 0.83 - 0.1 * u * u)); quente.push(q[0], q[1], tam * 1.05 * (w ? q[3] * 0.72 : 1)); } } // lábios
    }
    // anel de som em volta
    const nA = 72, r0 = Math.min(L, H) * 0.485; for (let i = 0; i < nA; i++) { const a = i / nA * Math.PI * 2 + (progresso !== null ? -Math.PI / 2 : parado ? 0 : s * 0.05), f = v.som * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + s * 7) * Math.sin(i * 0.61 - s * 4.300))), k = 1 + Math.round(f * 3); for (let j = 0; j < k; j++) { const r = r0 - j * tam * 4.2; (j || (progresso !== null && !j && i / nA < progresso) || (modo === 'pensando' && (i + Math.floor(s * 30)) % nA < 12) ? quente : lote[0]).push(X + Math.cos(a) * r, H / 2 + Math.sin(a) * r, tam * 0.8); } }
    c.globalAlpha = 0.35; c.fillStyle = cor[0]; ponto(lote[0].slice(-nA * 3)); c.globalAlpha = Math.max(0.25, m); c.fillStyle = cor[1]; ponto(quente); c.globalAlpha = 1;
  }
  let ultimo = 0;
  function passo(t) { quadro = 0; if (!tela.isConnected || document.hidden || !visivel) return; if (modo === 'calmo' && !emCena && t - ultimo < 30) { quadro = requestAnimationFrame(passo); return; } ultimo = t; if ((!L || Math.floor(t / 500) !== Math.floor(antes / 500)) && !medir()) return void (quadro = requestAnimationFrame(passo)); desenhar(t); if (!(quieto.matches && modo === 'calmo' && v.abre < 0.01 && !emCena)) quadro = requestAnimationFrame(passo); }
  function acorda() { if (!quadro && tela.isConnected) { L = 0; quadro = requestAnimationFrame(passo); } }
  new IntersectionObserver((e) => { visivel = e.at(-1).isIntersecting; if (visivel) acorda(); }).observe(tela); document.addEventListener('visibilitychange', acorda); new ResizeObserver(acorda).observe(tela); quieto.addEventListener?.('change', acorda);
  return {
    /** Mostra um objeto feito das bolinhas (nome de forma ou emoji). null = volta a ser só rosto. */
    formar(nome, icone) { if (!nome && !icone) { emCena = false; progresso = null; return acorda(); } const f = montarForma(nome, icone) || montarForma('lampada'); if (!pontos) medir(); if (v.cena <= 0) for (const p of pontos || []) p.agora = null; atual = f; vestir(); mudou = performance.now(); tomba = DE_CIMA.has(nome) ? 0.5 : 0.16; emCena = true; acorda(); },
    get formando() { return emCena; },
    /** 0 a 1 acende o anel em volta; null apaga. */
    progresso(p) { progresso = p; acorda(); },
    acorda, get modo() { return modo; },
    dizer(t) { texto = String(t || ''); ini = performance.now(); fimFala = ini + texto.length / LETRAS * 1000 + 250; if (texto) muda('falando'); },
    /** A voz avisou em que letra está: acerta o passo da boca. */
    marca(i) { if (modo !== 'falando' || !(i >= 0)) return; ini = performance.now() - i / LETRAS * 1000; fimFala = ini + texto.length / LETRAS * 1000 + 1500; },
    ouvir: () => muda('ouvindo'), pensar: () => muda('pensando'), calar: () => muda('calmo'), nivel(x) { nivelMic = Math.max(nivelMic, Math.min(1, x)); },
  };
}
