// "Que tipo de pedido é este?" pelas frases de treino do MASSIVE: olha as 5 mais parecidas no sentido e só responde quando 4 concordam.
// Serve para oferecer "você quis dizer...?". Daqui nunca sai uma ação sozinha.
import { readFileSync } from 'node:fs';

const PASTA = new URL('../modelos/sentido-pt/', import.meta.url), DIM = 384;
export function criarPedidos({ sentido, pasta = PASTA, votos = 4, minimo = 0.85 } = {}) {
  let base; // null: não há arquivo, e tudo segue como antes
  function abrir() {
    if (base !== undefined) return base;
    try { const { tipos, de } = JSON.parse(readFileSync(new URL('pedidos.json', pasta))), b = readFileSync(new URL('pedidos.bin', pasta)), v = new Int8Array(b.buffer, b.byteOffset, b.length); if (v.length !== de.length * DIM) return (base = null); const n = new Float64Array(de.length); for (let i = 0; i < de.length; i++) { let s = 0; for (let k = i * DIM; k < (i + 1) * DIM; k++) s += v[k] * v[k]; n[i] = Math.sqrt(s) || 1; } return (base = { tipos, de, v, n }); } catch { return (base = null); }
  }
  /** { tipo, nota } ou null: sem modelo, sem arquivo, ou sem certeza. */
  return async function adivinharPedido(frase) {
    if (!sentido?.ligado() || !abrir()) return null; const q = await sentido.ponto(frase, 1500); if (!q) return null; const { tipos, de, v, n } = base; let z = 0; for (const x of q) z += x * x; z = Math.sqrt(z) || 1;
    const perto = []; for (let i = 0; i < de.length; i++) { let s = 0; const o = i * DIM; for (let k = 0; k < DIM; k++) s += q[k] * v[o + k]; const nota = s / (z * n[i]); if (perto.length < 5 || nota > perto[4].nota) { perto.push({ nota, t: de[i] }); perto.sort((a, b) => b.nota - a.nota); if (perto.length > 5) perto.pop(); } }
    if (!perto.length || perto[0].nota < minimo) return null; const c = new Map(); for (const p of perto) c.set(p.t, (c.get(p.t) || 0) + 1); const [t, quantos] = [...c].sort((a, b) => b[1] - a[1])[0];
    return quantos >= votos ? { tipo: tipos[t], nota: perto[0].nota } : null;
  };
}
