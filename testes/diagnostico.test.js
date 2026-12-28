// Diagnóstico só para o dono, registro sem segredo e edição de aparelho que não apaga o que não foi mexido.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { montar } from './ajuda.js';
import { criarRegistro, codigoDe } from '../servidor/registro.js';

const falso = async (t, fn) => { const s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); fn(q, r, Buffer.concat(p)); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); }); return `http://127.0.0.1:${s.address().port}`; };

test('diagnóstico: só o dono vê, com o que importa e sem nada pessoal', async (t) => {
  const url = await falso(t, (q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ stop_reason: 'end_turn', usage: { input_tokens: 90, output_tokens: 5 }, content: [{ type: 'text', text: 'resposta-secreta' }] })); });
  const m = await montar({ urlIA: url, env: { ANTHROPIC_API_KEY: 'chave-secreta' } }); t.after(m.fim); const { c, dono } = m; m.ap('Luz da Maria', 'luz'); await c.casa.lerTudo(); await dono.post('/api/conversa', { frase: 'inventa um apelido engraçado' }); await c.copias.fazer();
  for (const p of ['morador', 'visitante', 'crianca', 'leitura']) { const x = await m.gente(p); assert.equal((await x.get('/api/diagnostico')).st, 403, p); assert.equal((await x.get('/api/inicio')).d.eu.pode.diagnostico, false); }
  const r = await dono.get('/api/diagnostico'), d = r.d; assert.equal(r.st, 200); assert.equal(d.banco.inteiro, true); assert.ok(d.banco.versao >= 3); assert.ok(d.ligadaHa >= 0 && d.memoria > 1e6 && d.discoLivre > 0); assert.ok(Date.now() - d.copia < 60000); assert.equal(d.conversas, 1); assert.ok(d.sessoes >= 5); assert.deepEqual(d.aparelhos, { total: 1, semResposta: 0 });
  assert.deepEqual([d.ia.chamadas, d.ia.entrada, d.ia.saida, d.ia.falhas], [1, 90, 5, 0]); assert.ok(d.areas.ia.ok && d.areas.ia.media >= 0 && !d.areas.ia.falha); assert.ok(!/Maria|Alex|novidade|secreta|127\.0/.test(JSON.stringify(d)));
});
test('falha vira uma linha com data, área e código; nunca o texto do erro', () => {
  const l = []; let agora = 1e12; const r = criarRegistro({ escrever: (x) => l.push(x), agora: () => agora }), e = () => Object.assign(new Error('rtsp://admin:senha123@192.168.0.9 inventa um apelido engraçado'), { code: 'ECONNREFUSED' });
  for (let i = 0; i < 5; i++) r.falha('camera', e()); assert.equal(l.length, 1, 'repetida não enche o registro'); assert.deepEqual({ ...JSON.parse(l[0]), onde: undefined }, { em: new Date(agora).toISOString(), nivel: 'erro', area: 'camera', codigo: 'ECONNREFUSED', vezes: 1, onde: undefined }); assert.ok(!/senha|192|novidade/.test(l[0]));
  agora += 11 * 60000; const um = e(); r.falha('camera', um); r.falha('camera', um); /* o mesmo erro, visto em dois lugares, conta uma vez */ assert.equal(JSON.parse(l[1]).vezes, 5); assert.equal(r.ver().erros[0].vezes, 6); for (let i = 0; i < 80; i++) r.falha('x', { code: `c_${i}` }); assert.equal(r.ver().erros.length, 50); r.ok('camera', 40); r.ok('camera', 60); assert.equal(r.ver().areas.camera.media, 50);
  assert.equal(codigoDe(Object.assign(new Error('x'), { code: 'ERR_SQLITE_ERROR', errcode: 5 })), 'sqlite_5'); assert.equal(codigoDe(new Error('segredo')), 'Error'); assert.equal(codigoDe(new TypeError('fetch failed', { cause: { code: 'EHOSTUNREACH' } })), 'EHOSTUNREACH'); assert.equal(codigoDe({ code: 'a senha é <x>' }), 'desconhecido'); assert.equal(codigoDe(null), 'desconhecido'); assert.equal(codigoDe(new DOMException('x', 'TimeoutError')), 'TimeoutError');
});
test('erro da IA e do pedido não levam frase, corpo nem chave para o registro', async (t) => {
  const l = [], real = console.error; console.error = (...a) => l.push(a.join(' ')); t.after(() => { console.error = real; });
  const url = await falso(t, (q, r, b) => { r.statusCode = 400; r.end(JSON.stringify({ error: { type: 'invalid_request_error', message: `eco: ${b}` } })); }), m = await montar({ urlIA: url, env: { ANTHROPIC_API_KEY: 'chave-secreta' } }); t.after(m.fim); await m.dono.post('/api/conversa', { frase: 'frase bem particular aí' });
  m.c.db.rodar("CREATE TRIGGER trava BEFORE INSERT ON atalhos BEGIN SELECT RAISE(ABORT,'texto interno'); END"); assert.equal((await m.dono.post('/api/atalhos', { nome: 'Particular' })).st, 500); const tudo = l.join('\n'); assert.match(tudo, /http_400_invalid_request_error/); assert.match(tudo, /"area":"pedido"/); assert.ok(!/particular|secreta|texto interno/i.test(tudo), tudo); for (const x of l) JSON.parse(x);
  const d = (await m.dono.get('/api/diagnostico')).d; assert.ok(d.erros.some((e) => e.area === 'ia')); assert.ok(d.areas.ia.falha);
});
test('editar só o nome não apaga sensores nem o jeito da câmera', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, cfg = { entidade: 'climate.quarto', entidadePotencia: 'sensor.ar_w', entidadePorta: 'binary_sensor.porta' }, i = m.ap('Ar', 'ar', 'Quarto', cfg, 'home-assistant'), salva = (id, conexao, nome, config) => dono.post('/api/aparelhos', { id, conexao, nome, config });
  const v = (await dono.get('/api/inicio')).d.aparelhos[0]; assert.equal(v.entidadePotencia, 'sensor.ar_w'); assert.equal(v.entidadePorta, 'binary_sensor.porta'); assert.equal((await (await m.gente('morador')).get('/api/inicio')).d.aparelhos[0].entidadePotencia, undefined);
  assert.equal((await salva(i, 'home-assistant', 'Ar novo', { entidade: 'climate.quarto' })).st, 200); assert.deepEqual({ ...c.casa.aparelho(i).config }, cfg); assert.equal(c.casa.aparelho(i).nome, 'Ar novo'); await salva(i, 'home-assistant', 'Ar', { entidade: 'climate.quarto', entidadePotencia: '' }); assert.equal(c.casa.aparelho(i).config.entidadePotencia, undefined, 'vazio de propósito apaga'); assert.equal(c.casa.aparelho(i).config.entidadePorta, 'binary_sensor.porta');
  const cam = m.ap('Cam', 'camera', '', { ip: '192.168.0.9', usuario: 'casa', senha: 's3nha', jeito: 'intelbras', audio: true }, 'camera'); c.db.ajustar(`camera_ligada:${cam}`, false); assert.equal((await salva(cam, 'camera', 'Portão', { ip: '192.168.0.9' })).st, 200); assert.deepEqual({ ...c.casa.aparelho(cam).config }, { ip: '192.168.0.9', usuario: 'casa', senha: 's3nha', jeito: 'intelbras', audio: true });
  const w = (await dono.get('/api/inicio')).d.aparelhos.find((x) => x.id === cam); assert.equal(w.usuario, 'casa'); assert.equal(w.jeito, 'intelbras'); assert.ok(!JSON.stringify(w).includes('s3nha'));
});
test('papel, tipo e conexão inventados recebem 400', async (t) => {
  const m = await montar(); t.after(m.fim); for (const x of ['constructor', 'toString', '__proto__']) { assert.equal((await m.dono.post('/api/pessoas/convidar', { papel: x })).st, 400, x); assert.equal((await m.dono.post('/api/aparelhos', { nome: 'x', tipo: x, conexao: 'simulado' })).st, 400, x); assert.equal((await m.dono.post('/api/aparelhos', { nome: 'x', tipo: 'luz', conexao: x })).st, 400, x); }
});
test('link do primeiro acesso não vai para o registro em segundo plano', async (t) => {
  const { criarCentral, primeiroAcesso } = await import('../servidor/index.js'), fs = await import('node:fs'), pasta = fs.mkdtempSync('/tmp/dono-'), c = criarCentral({ pasta, env: { ORIGEM: 'http://localhost:8787' } }); t.after(() => { c.db.fechar(); fs.rmSync(pasta, { recursive: true, force: true }); });
  assert.ok(!/#convite=/.test(primeiroAcesso(c, false))); assert.equal(c.contas.convitesAbertos().length, 0); assert.match(primeiroAcesso(c, true), /#convite=/); c.db.rodar("INSERT INTO pessoas (id,nome,papel,criada) VALUES ('p','A','dono',1)"); assert.equal(primeiroAcesso(c, true), null);
});
