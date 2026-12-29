// O rosto: boca que passa de uma letra para outra, humores, agente com objeto ao lado e nada da API antiga perdido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { miudo, MIUDOS, forma, poses, projetar } from '../web/formas.js';
import { FORMAS } from '../comum/cenas.js';

const fonte = readFileSync(new URL('../web/rosto.js', import.meta.url), 'utf8').replace("'/formas.js'", JSON.stringify(new URL('../web/formas.js', import.meta.url).href));
const { criarRosto, bocaEm, HUMORES } = await import(`data:text/javascript,${encodeURIComponent(fonte)}`);

/** Tela de mentira: guarda as cores e os círculos do último quadro. */
function comTela(t, { menos = false, tema = 'dark' } = {}) {
  let agora = 1000, fila = []; const visto = { cores: new Set(), arcos: 0, ruim: 0 }, antes = {};
  const c = { clearRect() { visto.cores.clear(); visto.arcos = 0; }, setTransform() {}, beginPath() {}, moveTo() {}, fill() { visto.cores.add(this.fillStyle); }, arc(x, y, r) { visto.arcos++; if (![x, y, r].every(Number.isFinite) || r < 0) visto.ruim++; } };
  const tela = { isConnected: true, width: 0, height: 0, getContext: () => c, getBoundingClientRect: () => ({ left: 0, top: 0, width: 362, height: 304 }) }, ouve = {};
  class Vigia { observe() {} } const falsos = { matchMedia: () => ({ matches: menos }), devicePixelRatio: 2, getComputedStyle: () => ({ getPropertyValue: (n) => (n === '--luz' ? '#ff5b2e' : '#f4f1ec'), colorScheme: tema }), requestAnimationFrame: (f) => fila.push(f), IntersectionObserver: Vigia, ResizeObserver: Vigia, document: { hidden: false, addEventListener: (n, f) => { ouve[n] = f; } } };
  for (const [k, v] of Object.entries(falsos)) { antes[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); }
  const relogio = t.mock.method(performance, 'now', () => agora); t.after(() => { relogio.mock.restore(); for (const k in falsos) if (antes[k]) Object.defineProperty(globalThis, k, antes[k]); else delete globalThis[k]; });
  const modos = [], r = criarRosto(tela, { aoMudar: (m) => modos.push(m) });
  return { r, visto, modos, ouve, quadros: () => fila.length, anda(ms) { for (; ms > 0; ms -= 33) { agora += 33; const l = fila; fila = []; l.forEach((f) => f(agora)); } } };
}

test('boca: fecha no m, abre no a, faz bico no u e não dá salto entre letras', () => {
  assert.equal(bocaEm('ma', 0)[0], 0); assert.equal(bocaEm('á', 0)[0], 1); assert.equal(bocaEm('u', 0)[2], 1); assert.deepEqual(bocaEm('ha', 0), bocaEm('aa', 0)); assert.deepEqual(bocaEm('', 3), [0, 0.6, 0]);
  const t = 'Olá, amanhã chove às 9h!'; let a = bocaEm(t, 0); for (let p = 0; p < t.length + 2; p += 0.02) { const b = bocaEm(t, p); b.forEach((x, i) => { assert.ok(Number.isFinite(x) && Math.abs(x - a[i]) < 0.06, `${p}`); }); a = b; }
});
test('objetos pequenos: todos existem, cabem ao lado do rosto e são leves', () => {
  for (const n of ['nuvem', 'globo', 'panela', 'claquete', 'controle', 'mapa', 'bussola', 'casa']) assert.ok(MIUDOS.includes(n), n);
  for (const n of MIUDOS) { const l = miudo(n); assert.ok(l.length > 60 && l.length < 620, `${n}: ${l.length}`); for (const p of l) { assert.equal(p.length, 6, n); assert.ok(p.every(Number.isFinite) && Math.abs(p[0]) < 1.05 && Math.abs(p[1]) < 1.1, `${n}: ${p}`); } }
  for (const n of [undefined, null, '', 'dragao', 'constructor', '__proto__']) assert.equal(miudo(n), null);
});
test('API antiga inteira e fala que termina sozinha', (t) => {
  const { r, visto, modos, anda } = comTela(t); r.acorda(); anda(500); assert.ok(visto.arcos > 1500); assert.equal(r.modo, 'calmo'); assert.equal(r.formando, false);
  r.dizer('Bom dia'); r.marca(3); anda(300); assert.equal(r.modo, 'falando'); anda(3000); assert.equal(r.modo, 'calmo'); r.ouvir(); r.nivel(0.8); anda(200); r.pensar(); anda(900); r.calar(); assert.deepEqual(modos, ['falando', 'calmo', 'ouvindo', 'pensando', 'calmo']);
  r.formar('panela'); r.progresso(0.5); anda(2500); assert.equal(r.formando, true); r.formar(null); anda(2500); assert.equal(r.formando, false); assert.equal(visto.ruim, 0);
});
test('humor e agente: qualquer combinação desenha, valor estranho não quebra e null volta ao normal', (t) => {
  const { r, visto, ouve, anda } = comTela(t); assert.deepEqual(HUMORES, ['neutro', 'feliz', 'duvida', 'atento']); r.acorda(); anda(600); const base = [...visto.cores];
  for (const h of [...HUMORES, 'raiva', null, 'constructor']) for (const a of [{ cor: '#3aa0ff', objeto: 'nuvem' }, { objeto: 'globo' }, { cor: 'xx', objeto: 'dragao' }, {}]) { r.humor(h); r.agente(a); anda(400); }
  assert.equal(base.length, 2, 'só a cor dos pontos e a de destaque');
  r.humor('neutro'); r.agente({ cor: '#3aa0ff', objeto: 'mapa' }); ouve.pointermove({ clientX: 5, clientY: 5 }); anda(2500); assert.ok(visto.cores.has('rgb(58,160,255)'), [...visto.cores].join()); r.agente(null); anda(4000); assert.deepEqual([...visto.cores].sort(), base.sort()); assert.equal(visto.ruim, 0);
});
test('movimento reduzido: muda de uma vez e para de desenhar', (t) => {
  const { r, visto, quadros, anda } = comTela(t, { menos: true }); r.acorda(); anda(200); assert.equal(quadros(), 0); r.agente({ cor: '#3aa0ff', objeto: 'casa' }); r.humor('feliz'); anda(70); assert.ok(visto.cores.has('rgb(58,160,255)')); assert.equal(quadros(), 0);
});
test('tema claro: amarelo do agente vira âmbar, não mostarda, e continua escuro o bastante para ler', (t) => {
  const { r, visto, anda } = comTela(t, { menos: true, tema: 'light' }); r.agente({ cor: '#ffcf3d', objeto: 'mapa' }); anda(200);
  const [R, G, B] = [...visto.cores].find((c) => c.startsWith('rgb')).match(/\d+/g).map(Number); assert.ok(G / R < 0.65 && B < 40, `${R},${G},${B}`); assert.ok((R * 0.3 + G * 0.59 + B * 0.11) / 255 < 0.56);
});
test('cada humor muda o desenho, e só com o que o rosto já tinha', () => {
  const H = Object.fromEntries([...fonte.matchAll(/^  (\w+): \{ sor: (-?[\d.]+), .*?olho: ([\d.]+), .*?rolo: (-?[\d.]+), .*?perto: ([\d.]+)/gm)].map((m) => [m[1], m.slice(2).map(Number)]));
  assert.ok(H.feliz[0] > H.neutro[0] && H.neutro[0] > 0); assert.ok(H.duvida[2] > 0.1); assert.ok(H.atento[1] > 1.2 && H.atento[3] > 0.05); assert.doesNotMatch(fonte, /cabelo|cílio|íris/i);
});
const abre = async (n) => import(`data:text/javascript,${encodeURIComponent(readFileSync(new URL(`../web/${n}`, import.meta.url), 'utf8').replace("'/formas.js'", JSON.stringify(new URL('../web/formas.js', import.meta.url).href)).replace("'/comum/moldes.js'", JSON.stringify(new URL('../comum/moldes.js', import.meta.url).href)))}`);
test('objetos: todos montam, cabem na tela, têm bolinha que chega e as peças andam sem pular para fora', () => {
  assert.equal(new Set(FORMAS).size, FORMAS.length); assert.ok(FORMAS.length >= 100); let mexem = 0;
  for (const n of FORMAS) {
    const f = forma(n); assert.ok(f?.length > 400 && f.length < 4600, `${n}: ${f?.length}`); for (const p of f) assert.ok(p.length === 9 && p.every(Number.isFinite) && p[8] >= 0 && p[8] <= f.partes.length, n);
    if (f.partes.length || f.corpo || f.some((p) => p[7] && p[7] < 4)) mexem++;
    for (const t of [f.foto, 0, 0.7, 1.9, 3.3, 5.1, 8.6]) { for (const m of poses(f, t)) if (m && !m.v) assert.ok(m.every(Number.isFinite), `${n} em ${t}`); let vistas = 0, fora = 0; projetar(f, { t, s: t }, (x, y, k, luz) => { vistas++; if (!(Math.abs(x) < 1.6 && Math.abs(y) < 1.75 && k > 0 && luz >= 0)) fora++; }); assert.ok(vistas > 120 && fora < vistas * 0.12, `${n} em ${t} s: ${fora} de ${vistas} fora`); }
  }
  assert.ok(mexem >= 95, `${mexem} com movimento`);
});
test('objetos: a pose pedida é a pose feita', () => {
  const f = Object.assign([], { partes: [{ c: [1, 0, 0], f: (t) => ({ rz: t }) }, { v: [0, -1, 0], r: 1, g: 0 }], corpo: { c: [0, 0, 0], f: () => ({ y: 2 }) } }), [corpo, gira, agua] = poses(f, Math.PI / 2), em = (m, [x, y, z]) => [0, 3, 6].map((l, i) => Math.round((m[l] * x + m[l + 1] * y + m[l + 2] * z + m[18 + i]) * 1000) / 1000);
  assert.deepEqual(em(corpo, [0, 0, 0]), [0, 2, 0]); assert.deepEqual(em(gira, [1, 0, 0]), [1, 2, 0], 'o eixo não sai do lugar'); assert.deepEqual(em(gira, [2, 0, 0]), [1, 3, 0]); assert.deepEqual(agua.v, [0, -1, 0]); assert.equal(poses(f, 1)[1], gira, 'sem memória nova a cada quadro');
});
test('objetos: trocar no meio do caminho, nome estranho e movimento reduzido', (t) => {
  const { r, visto, anda } = comTela(t); r.acorda(); anda(300); for (const n of ['pizza', 'foguete', 'gato', 'nada', 'constructor', 'panela', 'aviao']) { r.formar(n); anda(260); assert.equal(r.formando, true); } anda(4000); assert.equal(visto.ruim, 0); assert.ok(visto.arcos > 800); r.formar(null); anda(2500); assert.equal(r.formando, false); assert.equal(visto.ruim, 0);
});
test('movimento reduzido: o objeto aparece pronto e parado, sem gastar quadro', (t) => {
  const { r, visto, quadros, anda } = comTela(t, { menos: true }); r.acorda(); anda(200); r.pensar(); anda(900); r.calar(); r.formar('ventilador'); anda(60); assert.equal(quadros(), 1, 'espera o rosto se refazer'); anda(2000); assert.equal(quadros(), 0); assert.ok(visto.arcos > 800); r.progresso(0.4); assert.equal(quadros(), 1); anda(70); assert.equal(quadros(), 0); r.formar(null); anda(100); assert.equal(r.formando, false); assert.equal(quadros(), 0);
});
test('galeria mostra cada objeto uma vez, e o app guarda os arquivos para abrir sem rede', async () => {
  const { GRUPOS } = await abre('galeria.js'), l = Object.values(GRUPOS).flatMap(Object.keys); assert.deepEqual(l.sort(), [...FORMAS].sort());
  const sw = readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8'); for (const f of ['/formas.js', '/formas-mais.js', '/galeria.js', '/montar.js', '/esboco.js', '/comum/pecas.js', '/comum/moldes.js', '/comum/moldes-mesa.js', '/comum/tracos.js', '/comum/combina.js']) assert.ok(sw.includes(`'${f}'`), f); assert.doesNotMatch(fonte + readFileSync(new URL('../web/app.js', import.meta.url), 'utf8'), /^import .*(formas-mais|galeria)/m, 'só vêm quando alguém pede');
});
