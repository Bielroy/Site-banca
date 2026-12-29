// Um objeto é uma lista de peças simples com medidas. Só números e nomes daqui passam: nada vira código, HTML ou comando.
// Quem escreve a lista: os moldes (moldes.js), a IA ou o desenho feito com o dedo. Quem vira bolinha: web/montar.js.
// x para a direita, y para cima, z para quem olha. O tamanho não importa: no fim, tudo é ajustado para caber na tela.
export const TIPOS = ['bola', 'caixa', 'cilindro', 'cone', 'aro', 'tubo', 'torno', 'recorte', 'sobe', 'cai'];
export const JEITOS = ['gira', 'orbita', 'balanca', 'abana', 'pulsa', 'flutua'];
export const MAX_PECAS = 48;
const num = (v, a, b, d) => { const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v; return typeof n === 'number' && Number.isFinite(n) ? Math.min(b, Math.max(a, Math.round(n * 1000) / 1000)) : d; };
const nomeLimpo = (v) => String(v ?? '').replace(/[^\p{L}\p{N} .,'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
const ponto = (p, n) => (Array.isArray(p) && p.length >= 2 ? Array.from({ length: n }, (_, i) => num(p[i], -20, 20, 0)) : null);

/** Devolve a peça limpa ou null. */
function peca(p) {
  if (!p || typeof p !== 'object' || !TIPOS.includes(p.f)) return null; const r = { f: p.f };
  for (const k of ['x', 'y', 'z']) { const v = num(p[k], -20, 20, 0); if (v) r[k] = v; } for (const k of ['gx', 'gy', 'gz']) { const v = num(p[k], -360, 360, 0); if (v) r[k] = v; }
  for (const k of ['l', 'a', 'p', 'r', 'r2']) { const v = num(p[k], 0, 20, null); if (v !== null) r[k] = v; }
  if (['tubo', 'torno', 'recorte'].includes(p.f)) { r.pts = (Array.isArray(p.pts) ? p.pts : []).slice(0, 80).map((q) => ponto(q, p.f === 'tubo' ? 3 : 2)).filter(Boolean); if (r.pts.length < (p.f === 'recorte' ? 3 : 2)) return null; if (p.f === 'torno') r.pts = r.pts.map(([a, b]) => [Math.abs(a), b]); }
  if (p.cor === 'luz' || p.cor === 'manchas' || p.cor === 'listras') r.cor = p.cor; if (['x', 'z', 'xz'].includes(p.espelha)) r.espelha = p.espelha;
  const n = num(p.repete, 2, 24, 0); if (n) r.repete = Math.round(n);
  if (JEITOS.includes(p.mexe)) { r.mexe = p.mexe; for (const [k, a, b] of [['vel', -6, 6], ['quanto', 0, 90], ['fase', 0, 1]]) { const v = num(p[k], a, b, null); if (v !== null) r[k] = v; } if (['x', 'y', 'z'].includes(p.eixo)) r.eixo = p.eixo; const c = p.pivo && ponto(p.pivo, 3); if (c) r.pivo = c; }
  return r;
}
/** Aceita só o que tem o formato certo. null = não serve. */
export function validarObjeto(o) {
  if (Array.isArray(o?.juntos)) { const l = o.juntos.slice(0, 4).map((x) => (typeof x === 'string' ? (/^(m:)?[a-z0-9 ]{2,40}$/.test(x) ? x : null) : x?.juntos ? null : validarObjeto(x))).filter(Boolean); return l.length ? { nome: nomeLimpo(o.nome) || 'objetos', juntos: l } : null; } // até 4 objetos lado a lado
  if (!o || typeof o !== 'object' || !Array.isArray(o.pecas)) return null; const pecas = o.pecas.slice(0, MAX_PECAS).map(peca).filter(Boolean); if (!pecas.length) return null;
  const e = Array.isArray(o.escala) ? o.escala.slice(0, 3).map((v) => num(v, 0.2, 5, 1)) : null, t = num(o.cima, 0, 1.2, null);
  return { nome: nomeLimpo(o.nome) || 'objeto', pecas, ...(e?.length === 3 && e.some((v) => v !== 1) ? { escala: e } : {}), ...(t !== null ? { cima: t } : {}), ...(o.quadro ? { quadro: num(o.quadro, 0.1, 20, 1) } : {}) };
}
/** Como a IA deve escrever uma peça. */
export const COMO_MONTAR = `Peças simples que, juntas, lembram o objeto. x para a direita, y para cima, z para quem olha. Bicho e veículo ficam de lado, com a frente para +x. Use de 4 a 25 peças que se encostam; exagere o que identifica o objeto. f: bola (x,y,z centro; l,a,p largura, altura e profundidade), caixa (igual), cilindro e cone (x,y,z centro; r raio de baixo, r2 raio de cima, a altura; gx/gy/gz giram em graus), aro (r raio, r2 grossura, em pé), tubo (pts [[x,y,z],...], r grossura no começo, r2 no fim), torno (pts [[raio,altura],...] giram em volta do eixo: vaso, sino), recorte (pts [[x,y],...] contorno com volume, p grossura), sobe e cai (partículas numa caixa l,a,p: fumaça, lava, chuva). cor "luz" destaca. espelha "z" copia do outro lado (patas, rodas). repete n copia em volta do eixo y. mexe: gira, orbita, balanca, abana, pulsa ou flutua.`;
const N = { type: 'number' }, P = { type: 'array', items: { type: 'array', items: N } };
export const ESQUEMA_PECA = { type: 'object', properties: { f: { type: 'string', enum: TIPOS }, x: N, y: N, z: N, l: N, a: N, p: N, r: N, r2: N, gx: N, gy: N, gz: N, pts: P, cor: { type: 'string', enum: ['luz'] }, espelha: { type: 'string', enum: ['x', 'z', 'xz'] }, repete: N, mexe: { type: 'string', enum: JEITOS } }, required: ['f'] };
