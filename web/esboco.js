// Desenhe com o dedo e as bolinhas dão volume. Tudo é calculado aqui: o desenho vira uma lista de contornos (comum/pecas.js), sem imagem e sem IA.
import { forma } from '/formas.js';
import { pintar } from '/galeria.js';
import { validarObjeto } from '/comum/pecas.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (x) => `&#${x.charCodeAt(0)};`);
/** Menos pontos, mesma forma (Douglas-Peucker). */
function simples(p, e) { if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], c = Math.hypot(dx, dy); let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = c > 1e-6 ? Math.abs((p[i][0] - a[0]) * dy - (p[i][1] - a[1]) * dx) / c : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > m) { m = d; k = i; } } return m <= e ? [a, b] : [...simples(p.slice(0, k + 1), e).slice(0, -1), ...simples(p.slice(k), e)]; }
/** Traço que fecha vira volume; traço aberto vira fio; toque vira bolinha. */
export function doDesenho(tracos, nome) {
  const pecas = []; for (const { pts, luz } of tracos.slice(0, 40)) {
    const X = pts.map((q) => q[0]), Y = pts.map((q) => q[1]), w = Math.max(...X) - Math.min(...X), h = Math.max(...Y) - Math.min(...Y), t = Math.hypot(w, h), cor = luz ? { cor: 'luz' } : {}; if (t < 0.05) { pecas.push({ f: 'bola', x: X[0], y: Y[0], z: 0.22, l: 0.11, a: 0.11, p: 0.11, ...cor }); continue; }
    let e = 0.012, p = simples(pts, e); while (p.length > 70) p = simples(pts, e *= 1.5); const fecha = Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < t * 0.28 && p.length > 3 && Math.min(w, h) > t * 0.12;
    if (fecha) pecas.push({ f: 'recorte', pts: p, z: luz ? 0.16 : 0, ...cor }); else pecas.push({ f: 'tubo', pts: p.map(([x, y]) => [x, y, luz ? 0.2 : 0]), r: 0.04, r2: 0.04, ...cor });
  }
  return validarObjeto({ nome, pecas });
}
export async function abrirEsboco(el, { api, nome = '', mostrar }) {
  el.innerHTML = `<p class="mini fraca">Desenhe o contorno. Traço que fecha ganha volume, traço aberto vira fio e um toque vira bolinha.</p><canvas class="papel" role="img" aria-label="Área para desenhar"></canvas>
    <div class="fila" style="margin:10px 0"><button type="button" class="op" data-e="cor" aria-pressed="false">Cor de destaque</button><button type="button" class="op" data-e="volta">Desfazer</button><button type="button" class="op" data-e="limpa">Limpar</button></div>
    <div class="palquinho"><canvas role="img" aria-label="Como fica em volume"></canvas></div><p class="erro mini" role="alert"></p><label>Nome<input maxlength="40" value="${esc(nome)}" placeholder="Ex.: foguinho" autocomplete="off"></label><button type="button" class="bt cheio" style="margin-top:12px" data-e="guarda">Guardar</button><div class="meus"></div>`;
  const [papel, palco] = el.querySelectorAll('canvas'), campo = el.querySelector('input'), aviso = el.querySelector('.erro'), d = Math.min(devicePixelRatio || 1, 2), tracos = [], est = getComputedStyle(el), cores = ['--ponto', '--luz'].map((n) => est.getPropertyValue(n).trim()), claro = est.colorScheme === 'light', quieto = matchMedia('(prefers-reduced-motion:reduce)'); let agora = null, luz = false, objeto = null, quadro = 0;
  const caber = (c) => { const r = c.getBoundingClientRect(); c.width = r.width * d; c.height = r.height * d; const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return [x, r.width, r.height]; }, [cp, L, H] = caber(papel), [cv, PL, PH] = caber(palco), K = Math.min(L, H) / 2;
  function risca() { cp.clearRect(0, 0, L, H); cp.lineWidth = 5; cp.lineCap = cp.lineJoin = 'round'; for (const { pts, luz: q } of agora ? [...tracos, agora] : tracos) { cp.strokeStyle = cp.fillStyle = cores[q ? 1 : 0]; cp.beginPath(); if (pts.length < 2) { cp.arc(L / 2 + pts[0][0] * K, H / 2 - pts[0][1] * K, 5, 0, 7); cp.fill(); continue; } pts.forEach(([x, y], i) => cp[i ? 'lineTo' : 'moveTo'](L / 2 + x * K, H / 2 - y * K)); cp.stroke(); } }
  function gira(t) { quadro = 0; if (!el.isConnected || !el.closest('dialog')?.open) return; cv.clearRect(0, 0, PL, PH); const f = objeto && forma(objeto); if (!f) return; pintar(cv, f, { x: PL / 2, y: PH / 2, R: PH * 0.46, tam: 1.3, cores, claro, giro: quieto.matches ? 0.4 : 0.8 * Math.sin(t / 1100) }); if (!quieto.matches) quadro = requestAnimationFrame(gira); }
  const refaz = () => { risca(); objeto = tracos.length ? doDesenho(tracos, campo.value.trim() || 'desenho') : null; quadro ||= requestAnimationFrame(gira); }, onde = (e) => { const r = papel.getBoundingClientRect(); return [(e.clientX - r.left - L / 2) / K, (H / 2 - e.clientY + r.top) / K].map((v) => Math.round(v * 1000) / 1000); };
  papel.onpointerdown = (e) => { e.preventDefault(); papel.setPointerCapture(e.pointerId); agora = { pts: [onde(e)], luz }; risca(); }; papel.onpointermove = (e) => { if (!agora) return; for (const x of e.getCoalescedEvents?.() || [e]) { const q = onde(x), u = agora.pts.at(-1); if (Math.hypot(q[0] - u[0], q[1] - u[1]) > 0.01 && agora.pts.length < 1500) agora.pts.push(q); } risca(); };
  papel.onpointerup = papel.onpointercancel = () => { if (agora && tracos.length < 40) tracos.push(agora); agora = null; refaz(); };
  async function meus() { const { formas } = await api('GET', '/api/formas').catch(() => ({ formas: [] })), alvo = el.querySelector('.meus'); if (!alvo) return; alvo.innerHTML = formas.length ? `<h2>O que já guardei</h2><ul class="lista">${formas.toReversed().map((f) => `<li><div><b>${esc(f.nome)}</b><br><span class="mini fraca">${f.de === 'mao' ? 'Seu desenho' : 'Montado com a IA'}</span></div><span class="fila"><button type="button" class="op" data-e="ver" data-i="${esc(f.id)}">Ver</button><button type="button" class="op" data-e="apaga" data-i="${esc(f.id)}">Apagar</button></span></li>`).join('')}</ul>` : ''; alvo.formas = formas; }
  el.onclick = async (e) => {
    const b = e.target.closest('[data-e]'); if (!b) return; const x = b.dataset.e; aviso.textContent = '';
    try {
      if (x === 'cor') { luz = !luz; b.setAttribute('aria-pressed', luz); } else if (x === 'volta') { tracos.pop(); refaz(); } else if (x === 'limpa') { tracos.length = 0; refaz(); }
      else if (x === 'guarda') { if (!objeto) throw new Error('Desenhe alguma coisa primeiro.'); if (campo.value.trim().length < 2) { campo.focus(); throw new Error('Dê um nome para eu saber como chamar.'); } const o = doDesenho(tracos, campo.value.trim()); await api('POST', '/api/formas', { objeto: o }); mostrar(o); }
      else if (x === 'ver') mostrar(el.querySelector('.meus').formas.find((f) => f.id === b.dataset.i).o);
      else if (x === 'apaga') { if (b.dataset.certeza) { await api('POST', '/api/formas/apagar', { id: b.dataset.i }); await meus(); } else { b.dataset.certeza = '1'; b.textContent = 'Apagar mesmo?'; } }
    } catch (er) { aviso.textContent = er.message; }
  };
  await meus();
}
