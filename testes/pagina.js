// Abre o web/app.js de verdade numa página de mentira, com relógio, rede, som e microfone de mentira.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), ler = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
export async function pagina(t, servidor) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] }); const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'web-')), ouve = {}, abertas = [], toques = [], pedidos = [], antes = new Map();
  t.after(() => { for (const [k, d] of antes) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; fs.rmSync(pasta, { recursive: true, force: true }); });
  const por = (k, value) => { antes.set(k, Object.getOwnPropertyDescriptor(globalThis, k)); Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }); };
  class El {
    constructor() { Object.assign(this, { hidden: false, innerHTML: '', textContent: '', value: '', dataset: {}, style: {}, filhos: new Map(), classes: new Set(), elements: {} }); const c = this.classes; this.classList = { add: (x) => c.add(x), remove: (x) => c.delete(x), contains: (x) => c.has(x), toggle: (x, v = !c.has(x)) => (v ? c.add(x) : c.delete(x)) }; }
    querySelector(s) { if (/^(\.comodos|\.olho|#gasto|\.disse)/.test(s)) return null; if (!this.filhos.has(s)) this.filhos.set(s, new El()); return this.filhos.get(s); }
    querySelectorAll() { return []; } setAttribute() {} insertAdjacentHTML(o, h) { this.innerHTML = h + this.innerHTML; } append() {} replaceWith() {} replaceChildren() {} contains() { return false; } addEventListener() {} showModal() { this.open = true; } close() { this.open = false; } blur() {} focus() {}
  }
  const doc = Object.assign(new El(), { hidden: false, documentElement: new El(), body: new El(), createElement: () => new El(), addEventListener: (n, f) => { (ouve[n] ||= []).push(f); } });
  class SR { start() { abertas.push(this); this.onstart?.(); } abort() { const i = abertas.indexOf(this); if (i >= 0) { abertas.splice(i, 1); this.onend?.(); } } diz(x) { this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: x, confidence: 0.9 }], { isFinal: true })] }); } }
  const no = () => ({ connect: (x) => x, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: {}, start() {}, stop() {} });
  class AC { currentTime = 0; destination = {}; resume() {} createOscillator() { return no(); } createGain() { return no(); } decodeAudioData() { return Promise.resolve({}); } createBufferSource() { const f = { ...no(), start: () => toques.push({ microfoneAberto: abertas.length > 0, f }) }; return f; } }
  por('window', globalThis); por('document', doc); por('localStorage', {}); por('location', { hash: '', origin: 'https://casa.exemplo' }); por('history', { replaceState() {} }); por('addEventListener', (n, f) => { (ouve[n] ||= []).push(f); }); por('getComputedStyle', () => ({ colorScheme: 'light', getPropertyValue: () => '' })); por('matchMedia', () => ({ matches: false, addEventListener() {} })); por('scrollTo', () => {}); por('Image', El);
  por('navigator', { userAgent: 'Android', permissions: { query: async () => ({ state: 'granted' }) } }); por('SpeechRecognition', SR); por('AudioContext', AC); por('speechSynthesis', { getVoices: () => [], speak() {}, cancel() {} }); por('SpeechSynthesisUtterance', class {});
  const E = { eu: { id: 'a', nome: 'Alex', papel: 'dono', papelNome: 'Dono', pode: {} }, nome: 'Jarvis', aparelhos: [], vozNatural: true, ia: false };
  por('fetch', (rota, o = {}) => { const c = o.body && JSON.parse(o.body); pedidos.push({ rota, c }); return new Promise((ok, no) => { o.signal?.addEventListener('abort', () => no(o.signal.reason)); Promise.resolve(servidor(rota, c)).then((x) => { const r = x || (rota === '/api/inicio' ? E : {}); ok(r.st ? { ok: false, status: r.st, json: async () => JSON.parse(r.corpo) } : { ok: true, status: 200, json: async () => structuredClone(r) }); }, no); }); });
  const muda = (s) => s.replace(/(from |import\()'\/(comum\/)?([\w-]+\.js)'/g, (_, a, comum, f) => `${a}'${comum ? pathToFileURL(path.join(RAIZ, 'comum', f)) : `./${f}`}'`); for (const f of ['app.js', 'escuta.js', 'quem.js', 'pontos.js']) fs.writeFileSync(path.join(pasta, f), muda(ler(`web/${f}`)));
  fs.writeFileSync(path.join(pasta, 'package.json'), '{"type":"module"}'); fs.writeFileSync(path.join(pasta, 'rosto.js'), "export const criarRosto = () => new Proxy({ modo: 'calmo' }, { get: (o, k) => (k === 'modo' ? o.modo : () => {}) });");
  const assenta = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => { setImmediate(r); }); }, passa = async (ms) => { for (; ms > 0; ms -= 250) { t.mock.timers.tick(Math.min(ms, 250)); await assenta(); } };
  await import(pathToFileURL(path.join(pasta, 'app.js'))); await assenta(); const pega = (s) => doc.querySelector(s);
  return { E, doc, ouve, abertas, toques, pedidos, passa, assenta, tela: pega('#tela'), fala: pega('#fala'), doca: pega('#doca'), async toca(a, v) { const el = { dataset: { a, v } }; for (const f of ouve.click) f({ target: { closest: () => el } }); await assenta(); } };
}
/** Uma resposta que só chega quando o teste solta. */
export const segura = () => { let solta; const p = new Promise((r) => { solta = r; }); return { p, solta }; };
