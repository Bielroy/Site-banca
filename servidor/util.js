import crypto from 'node:crypto';
import fs from 'node:fs';
export const id = () => crypto.randomBytes(9).toString('base64url');
export const segredo = () => crypto.randomBytes(24).toString('base64url');
export const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const erro = (status, msg, extra = {}) => Object.assign(new Error(msg), { status, publico: true, extra });
export const diaLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const texto = (v, max, nome) => { const s = String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim(); if (!s || s.length > max) throw erro(400, `${nome} precisa ter de 1 a ${max} letras.`); return s; };

/** Bytes livres no disco da pasta; sem conseguir medir, Infinity. */
export const discoLivre = (pasta) => { try { const s = fs.statfsSync(pasta); return s.bavail * s.bsize; } catch { return Infinity; } };

/** Só endereços da rede de casa: a central nunca vira ponte para fora nem para si mesma. */
export function ipDeCasa(ip) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip || '').trim());
  if (!m || m.slice(1).some((n) => Number(n) > 255)) return false;
  const [a, b] = m.slice(1).map(Number);
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}
export function limitador() {
  const m = new Map();
  return (chave, max, ms) => {
    const agora = Date.now(), r = m.get(chave);
    if (m.size > 5000) for (const [k, v] of m) if (v.ate < agora) m.delete(k);
    if (!r || r.ate < agora) { m.set(chave, { n: 1, ate: agora + ms }); return; }
    if (++r.n > max) throw erro(429, 'Muitas tentativas seguidas. Espere um pouco.');
  };
}
/** Um fetch que insiste UMA vez quando a conexão nem abriu: no celular, a rede acorda atrasada e a primeira tentativa às vezes cai na hora. */
export async function buscar(url, opc = {}) {
  const t0 = Date.now(); try { return await fetch(url, opc); } catch (e) { if (e?.name !== 'TypeError' || opc.signal?.aborted || Date.now() - t0 > 2500 || /redirect/i.test(String(e.cause?.message || ''))) throw e; await new Promise((r) => { setTimeout(r, 250); }); return fetch(url, opc); }
}
