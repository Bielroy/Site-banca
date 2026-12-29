// Conta grátis da ElevenLabs: voz da biblioteca é recusada pela API. A central tenta a sua, e se nada servir usa a voz feita aqui.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { montar } from './ajuda.js';
import { criarVoz } from '../servidor/voz.js';

async function eleven(t, vozes, aceita) {
  const u = [], s = http.createServer(async (q, r) => { for await (const _ of q); u.push(q.url.split('?')[0]); if (q.url.startsWith('/v1/voices')) return r.end(JSON.stringify({ voices: vozes })); const v = q.url.split('?')[0].split('/')[3]; if (aceita.includes(v)) return r.end('mp3'); r.statusCode = 402; r.end('{"detail":{"status":"paid_plan_required","message":"Free users cannot use library voices via the API."}}'); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); }); return { u, base: `http://127.0.0.1:${s.address().port}` };
}
const LOCAL = { ligada: () => true, vozes: () => [{ id: 'local:faber', nome: 'Faber' }], falar: async () => Buffer.from('RIFFxxxxWAVE') };
async function par(t, vozes, aceita, local) { const f = await eleven(t, vozes, aceita), m = await montar(); t.after(m.fim); const eu = m.c.contas.pessoa(m.c.contas.listar()[0].id); return { f, eu, v: criarVoz({ db: m.c.db, cofre: m.c.cofre, pasta: m.pasta, env: { ELEVENLABS_API_KEY: 'x' }, base: f.base, local }) }; }

test('voz da biblioteca recusada: usa a voz criada pelo dono', async (t) => {
  const { v, eu } = await par(t, [{ voice_id: 'bib', name: 'Da biblioteca', category: 'professional' }, { voice_id: 'minha', name: 'Minha', category: 'generated' }], ['minha']); const r = await v.falar('Oi, tudo bem?', '', eu); assert.equal(Buffer.from(r.audio, 'base64').toString(), 'mp3');
});
test('nenhuma voz aceita: fala com a voz feita aqui e diz por quê', async (t) => {
  const { v, eu } = await par(t, [{ voice_id: 'bib', name: 'Da biblioteca', category: 'professional' }], [], LOCAL); const r = await v.falar('Oi, tudo bem?', '', eu); assert.match(Buffer.from(r.audio, 'base64').toString(), /WAVE/); assert.equal(r.jeito, 'local'); const x = await v.testar(eu); assert.equal(x.ok, false); assert.match(x.porque, /plano|grátis|gratuit/i);
});
test('sem voz nenhuma: erro com motivo, para o celular falar com a voz dele', async (t) => { const { v, eu } = await par(t, [], []); await assert.rejects(v.falar('Oi, tudo bem?', '', eu)); });
