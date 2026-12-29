import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarCentral } from '../servidor/index.js';

const u = (b) => Buffer.from(b).toString('base64url');
const cab = (mt, n) => (n < 24 ? Buffer.from([mt << 5 | n]) : n < 256 ? Buffer.from([mt << 5 | 24, n]) : Buffer.from([mt << 5 | 25, n >> 8, n & 255]));
const cbor = (v) => typeof v === 'number' ? (v >= 0 ? cab(0, v) : cab(1, -1 - v)) : Buffer.isBuffer(v) ? Buffer.concat([cab(2, v.length), v]) : typeof v === 'string' ? Buffer.concat([cab(3, Buffer.byteLength(v)), Buffer.from(v)]) : Buffer.concat([cab(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
/** Um "celular" de mentira que cria e usa passkeys de verdade (mesma conta matemática). */
export class Celular {
  constructor() { this.k = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }); this.cred = crypto.randomBytes(16); }
  cd(type, desafio, origin) { return Buffer.from(JSON.stringify({ type, challenge: u(desafio), origin })); }
  ad(rpId, cadastro, sinais) { const h = crypto.createHash('sha256').update(rpId).digest(), j = this.k.publicKey.export({ format: 'jwk' }); const b = Buffer.concat([h, Buffer.from([sinais | (cadastro ? 0x40 : 0)]), Buffer.alloc(4)]); if (!cadastro) return b; const cose = new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(j.x, 'base64url')], [-3, Buffer.from(j.y, 'base64url')]]); return Buffer.concat([b, Buffer.alloc(16), Buffer.from([0, 16]), this.cred, cbor(cose)]); }
  criar(d, origin, sinais = 5) { return { id: u(this.cred), response: { clientDataJSON: u(this.cd('webauthn.create', d.desafio, origin)), attestationObject: u(cbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', this.ad(d.rpId, true, sinais)]]))) } }; }
  usar(d, origin, sinais = 5) { const cd = this.cd('webauthn.get', d.desafio, origin), ad = this.ad(d.rpId, false, sinais); return { id: u(this.cred), response: { clientDataJSON: u(cd), authenticatorData: u(ad), signature: u(crypto.sign('sha256', Buffer.concat([ad, crypto.createHash('sha256').update(cd).digest()]), this.k.privateKey)) } }; }
}
export async function montar(opc = {}) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'casa-')), c = criarCentral({ pasta, passo: 20, opcPesquisa: { url: 'http://127.0.0.1:1/w' } /* teste nunca fala com a Wikipédia de verdade */, ...opc, testarRede: async () => true, env: { ORIGEM: 'http://localhost:8787', SENTIDO: 'nao', PERGUNTAS_PRONTAS: 'nao' /* os testes da IA usam perguntas que ela já sabe */, VOZ_LOCAL: 'nao', ...(opc.env || {}) } });
  const porta = await c.subir(0), base = `http://127.0.0.1:${porta}`;
  const cliente = () => {
    let ck = ''; const cel = new Celular();
    const p = async (metodo, rota, corpo, h = {}) => { const r = await fetch(base + rota, { method: metodo, headers: { ...(metodo === 'POST' ? { origin: c.origem, 'content-type': 'application/json' } : {}), cookie: ck, ...h }, body: corpo === undefined ? (metodo === 'POST' ? '{}' : undefined) : typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }); const s = r.headers.get('set-cookie'); if (s) ck = s.split(';')[0]; const t = r.headers.get('content-type') || ''; return { st: r.status, h: r.headers, d: t.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) }; };
    return { cel, get: (r, h) => p('GET', r, undefined, h), post: (r, b, h) => p('POST', r, b, h), get cookie() { return ck; }, set cookie(v) { ck = v; },
      async aceitar(codigo, nome) { const d = await p('POST', '/api/convite/desafio', { codigo }); if (d.st !== 200) return d; return p('POST', '/api/convite/aceitar', { codigo, nome, resposta: cel.criar(d.d, c.origem) }); },
      async digital() { const d = await p('POST', '/api/entrar/desafio'); return p('POST', '/api/entrar', { resposta: cel.usar(d.d, c.origem) }); } };
  };
  const dono = cliente(); await dono.aceitar(c.conviteDeDono().split('=')[1], 'Alex');
  const gente = async (papel, extra = {}) => { const x = cliente(); await x.aceitar(c.contas.convidar({ papel, ...extra }), papel); return x; };
  const ap = (nome, tipo, comodo = '', config = {}, conexao = 'simulado') => c.casa.salvarAparelho({ nome, tipo, comodo, conexao, config }).id;
  return { c, base, pasta, cliente, dono, gente, ap, fim: async () => { await c.descer(); fs.rmSync(pasta, { recursive: true, force: true }); } };
}
