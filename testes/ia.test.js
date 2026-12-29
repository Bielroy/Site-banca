// IA e voz paga: trava depois da internet, cota por pessoa e por chamada, histórico enxuto e tokens anotados.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { montar } from './ajuda.js';
import { diaLocal } from '../servidor/util.js';

const texto = (x, usage) => ({ stop_reason: 'end_turn', ...(usage ? { usage } : {}), content: [{ type: 'text', text: x }] }), usa = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u', name, input }] });
const buscou = [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'x' } }, { type: 'web_search_tool_result', tool_use_id: 's1', content: [] }];
async function falso(t, fn) { const pedidos = [], s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); const b = Buffer.concat(p), c = b.length ? JSON.parse(b) : null; pedidos.push({ url: q.url, c }); await fn(q, r, c, pedidos.length); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); }); return { pedidos, url: `http://127.0.0.1:${s.address().port}` }; }
const ia = async (t, fn) => { const f = await falso(t, async (q, r, c, n) => { const x = await fn(c, n); r.setHeader('content-type', 'application/json'); if (x === null) { r.statusCode = 529; return r.end('{"error":{"type":"overloaded_error"}}'); } r.end(JSON.stringify(x)); }); return { ...f, opc: (env = {}) => ({ urlIA: f.url, env: { ANTHROPIC_API_KEY: 'x', ...env } }) }; };
const ultima = (c) => c.messages.at(-1).content, diz = async (x, frase) => (await x.post('/api/conversa', { frase })).d;

test('texto da internet continua sem mandar na casa nas perguntas seguintes', async (t) => {
  let tv; const f = await ia(t, (c) => { const u = ultima(c); if (typeof u !== 'string') return texto('ok'); return /tempo/.test(u) ? { stop_reason: 'end_turn', usage: { server_tool_use: { web_search_requests: 1 } }, content: [...buscou, { type: 'text', text: 'Vai chover.' }] } : usa('comandar_aparelho', { aparelho_id: tv, acao: 'ligar' }); });
  const m = await montar(f.opc()); t.after(m.fim); const { c, dono } = m; tv = m.ap('TV da sala', 'tv', 'Sala'); await c.casa.lerTudo(); await diz(dono, 'como vai ficar o tempo por aí');
  const r = await diz(dono, 'faz aquilo que eu gosto'); assert.ok(r.pendencia, 'pede toque'); assert.equal(c.casa.estados.get(tv).estado.ligado, false); assert.match((await diz(dono, 'liga a tv')).texto, /ligado/, 'regra local não muda'); await diz(dono, 'desliga a tv');
  c.db.rodar('DELETE FROM conversas'); assert.equal((await diz(dono, 'faz aquilo que eu gosto')).pendencia, undefined, 'sem página no histórico, volta ao normal');
});
test('cota conta chamadas, é dividida por pessoa e guarda a parte do dono', async (t) => {
  let n = 0; const f = await ia(t, (c) => { n++; return typeof ultima(c) === 'string' ? usa('listar_aparelhos', {}) : texto('pronto'); }), m = await montar(f.opc({ IA_PEDIDOS_POR_DIA: '10' })); t.after(m.fim); const cri = await m.gente('crianca'), mor = await m.gente('morador'), mor2 = await m.gente('morador');
  assert.match((await diz(cri, 'inventa um apelido engraçado')).texto, /pronto/); assert.match((await diz(cri, 'inventa outro apelido engraçado')).texto, /limite/); assert.equal(n, 2, 'criança: 20% das chamadas');
  for (let i = 0; i < 4; i++) await diz(mor, `inventa o apelido ${i} engraçado`); assert.equal(n, 7, 'morador: metade'); await diz(mor2, 'inventa um apelido engraçado'); await diz(mor2, 'inventa outro apelido engraçado'); assert.equal(n, 8, 'os outros juntos não passam de 80%');
  assert.match((await diz(m.dono, 'inventa um apelido engraçado')).texto, /pronto/); assert.match((await diz(m.dono, 'inventa outro apelido engraçado')).texto, /limite/); assert.equal(n, 10, 'o teto da casa vale para todos');
});
test('voz paga: "Só ver" não usa, e ninguém gasta a parte do dono', async (t) => {
  const f = await falso(t, (q, r) => (q.url === '/v1/voices' ? r.end('{"voices":[{"voice_id":"a","name":"Ana"}]}') : r.end('mp3'))), m = await montar({ urlVoz: f.url, env: { ELEVENLABS_API_KEY: 'k', OPENAI_API_KEY: 'k', VOZ_LETRAS_POR_DIA: '100' } }); t.after(m.fim); const lei = await m.gente('leitura'), cri = await m.gente('crianca'), fala = async (x, l) => (await x.post('/api/falar', { texto: l.repeat(20) })).st;
  assert.equal(await fala(lei, 'a'), 403); assert.equal((await lei.get('/api/vozes')).st, 403); assert.equal((await lei.post('/api/voz', 'xx', { 'content-type': 'audio/webm' })).st, 403); assert.equal(f.pedidos.length, 0); const ini = (await lei.get('/api/inicio')).d; assert.equal(ini.vozNatural, false); assert.equal(ini.transcricao, false); assert.equal((await cri.get('/api/inicio')).d.vozNatural, true);
  assert.equal(await fala(cri, 'a'), 200); assert.equal(await fala(cri, 'b'), 429); for (const l of 'cdef') await fala(await m.gente('morador'), l); assert.equal(await fala(m.dono, 'g'), 200, 'sobrou para o dono'); assert.equal(await fala(m.dono, 'h'), 429);
});
test('histórico enviado tem teto, em pares inteiros, e falha não entra', async (t) => {
  let fora = false; const f = await ia(t, () => (fora ? null : texto('resposta '.repeat(60)))), m = await montar(f.opc()); t.after(m.fim); const { dono } = m; m.c.db.ajustar(`janela:${m.c.contas.listar()[0].id}`, 'curta'); for (let i = 0; i < 15; i++) await diz(dono, `inventa o apelido ${i} engraçado`);
  const msgs = f.pedidos.at(-1).c.messages; assert.equal(msgs.length % 2, 1); assert.equal(msgs[0].role, 'user'); assert.equal(msgs.at(-3).content, 'inventa o apelido 13 engraçado'); const letras = msgs.slice(0, -1).reduce((s, x) => s + x.content.length, 0); assert.ok(letras <= 6000 && letras > 4500, String(letras));
  fora = true; assert.match((await diz(dono, 'inventa o que falhou engraçado')).texto, /IA/); fora = false; await diz(dono, 'inventa mais um engraçado'); assert.ok(!JSON.stringify(f.pedidos.at(-1).c).includes('falhou'));
});
test('tokens anotados por dia, pessoa e modelo; sem resposta fica a estimativa', async (t) => {
  let fora = false; const f = await ia(t, () => (fora ? null : texto('oi', { input_tokens: 100, cache_read_input_tokens: 20, output_tokens: 7 }))), m = await montar(f.opc({ MODELO_IA: 'modelo-x', TETO_HAIKU_USD: '50' /* modelo inventado conta como o mais caro */ })); t.after(m.fim); const { c, dono } = m; await diz(dono, 'inventa um apelido engraçado'); await diz(dono, 'inventa outro apelido engraçado'); fora = true; await diz(dono, 'inventa mais outro engraçado');
  const l = c.db.todos('SELECT * FROM uso_ia_dia'); assert.equal(l.length, 1); const eu = (await dono.get('/api/inicio')).d.eu.id; assert.deepEqual({ ...l[0], estimada: 0 }, { dia: diaLocal(), pessoa: eu, agente: 'jarvis', modelo: 'modelo-x', chamadas: 3, falhas: 1, estimada: 0, entrada: 240, saida: 14 }); assert.ok(l[0].estimada > 1000 && l[0].estimada < 12000, String(l[0].estimada));
  c.db.rodar("INSERT INTO uso_ia_dia (dia,pessoa,agente,modelo) VALUES ('2020-01-01','p','jarvis','m')"); await c.manutencao(); assert.equal(c.db.um('SELECT COUNT(*) n FROM uso_ia_dia').n, 1, 'guarda por 90 dias');
});
test('no máximo duas perguntas à IA por pessoa ao mesmo tempo', async (t) => {
  let junto = 0, pico = 0; const f = await ia(t, async () => { pico = Math.max(pico, ++junto); await new Promise((r) => setTimeout(r, 200)); junto--; return texto('pronto'); }), m = await montar(f.opc()); t.after(m.fim);
  const l = await Promise.all([1, 2, 3, 4].map((i) => diz(m.dono, `inventa o apelido ${i} engraçado`))); assert.equal(pico, 2); assert.equal(l.filter((x) => /pedido anterior/.test(x.texto)).length, 2); assert.equal((await diz(m.dono, 'inventa mais um engraçado')).texto, 'pronto');
});
test('erro que a IA corrigiu não aparece na resposta', async (t) => {
  let ar; const f = await ia(t, (c, n) => (n === 1 ? usa('comandar_aparelho', { aparelho_id: ar, acao: 'temperatura' }) : n === 2 ? usa('comandar_aparelho', { aparelho_id: ar, acao: 'temperatura', valor: 23 }) : n === 3 ? texto('ok') : n === 4 ? usa('comandar_aparelho', { aparelho_id: ar, acao: 'temperatura' }) : texto('ok'))), m = await montar(f.opc()); t.after(m.fim); ar = m.ap('Ar', 'ar', 'Quarto');
  assert.equal((await diz(m.dono, 'deixa fresquinho pra dormir')).texto, 'Ar: em 23 graus.'); assert.match((await diz(m.dono, 'deixa gostosinho pra dormir')).texto, /Faltou dizer/, 'sem correção, o erro aparece');
});
