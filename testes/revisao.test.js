// Uma prova para cada falha que a revisão de segurança achou na v1. Se voltar, o teste acusa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { montar } from './ajuda.js';
import { restaurar } from '../servidor/restaurar.js';
import { abrirBanco } from '../servidor/banco.js';
import { entrada, enderecos } from '../servidor/camera.js';

test('revisão', async (t) => {
  const m = await montar(), { dono, c } = m; t.after(m.fim); const luzes = [1, 2, 3, 4, 5].map((n) => m.ap(`Luz ${n}`, 'luz', 'Sala', { inicial: { ligado: true } })), acesas = async () => (await Promise.all(luzes.map((i) => c.casa.lerEstado(c.casa.aparelho(i))))).filter((e) => e.ligado).length;
  await t.test('dono removido não volta por convite guardado', async () => { const b = await m.gente('dono'), k = (await b.post('/api/pessoas/convidar', { papel: 'dono' })).d.link.split('=')[1], i = (await b.get('/api/inicio')).d.eu.id; assert.equal((await dono.post('/api/pessoas/remover', { id: i })).st, 200); assert.equal((await m.cliente().aceitar(k, 'B')).st, 400); });
  await t.test('nome vazio não queima o convite', async () => { const k = c.contas.convidar({ papel: 'morador' }), x = m.cliente(); assert.equal((await x.aceitar(k, '')).st, 400); assert.equal((await x.aceitar(k, 'Ana')).st, 200); });
  await t.test('Siri: agendar não foge da confirmação de grupo', async () => { const a = (await dono.post('/api/atalhos', { nome: 'S' })).d; const r = await m.cliente().post('/api/atalho', { frase: 'daqui a 1 minuto desliga tudo' }, { authorization: `Bearer ${a.token}` }); assert.match(r.d.texto, /pelo app/); assert.equal(c.casa.agenda().length, 0); });
  await t.test('na tela, agendar em grupo pede confirmação e funciona', async () => { const r = (await dono.post('/api/conversa', { frase: 'daqui a 1 minuto desliga tudo' })).d; assert.ok(r.pendencia); assert.equal(c.casa.agenda().length, 0); await dono.post('/api/confirmar', { id: r.pendencia.id }); const ag = (await dono.get('/api/agenda')).d; assert.equal(ag.length, 1); await dono.post('/api/agenda/apagar', { id: ag[0].id }); assert.equal(c.casa.agenda().length, 0); });
  await t.test('visitante não lota a agenda', async () => { const v = await m.gente('visitante'); let r; for (let i = 0; i < 12; i++) r = await v.post('/api/conversa', { frase: 'daqui a 9 minutos liga luz 1' }); assert.equal(r.st, 400); assert.equal((await dono.post('/api/conversa', { frase: 'daqui a 9 minutos liga luz 1' })).st, 200); });
  await t.test('rotina não sequestra comando', async () => { const mor = await m.gente('morador'), ac = [{ aparelhoId: luzes[0], acao: 'ligar' }]; for (const f of ['para de gravar a camera', 'desliga a luz', 'desliga tudo', 'sim']) assert.equal((await mor.post('/api/rotinas', { nome: 'x y z', frase: f, acoes: ac })).st, 400, f); assert.equal((await mor.post('/api/rotinas', { nome: 'camera', acoes: ac })).st, 200); assert.ok(!/ligado/.test((await dono.post('/api/conversa', { frase: 'para de gravar a camera' })).d.texto)); });
  await t.test('atividade: repetição vira uma linha com contagem', async () => { const v = await m.gente('visitante'); await v.post('/api/pessoas/convidar', { papel: 'dono' }); for (let i = 0; i < 30; i++) await v.post('/api/comando', { aparelhoId: luzes[0], acao: `inventada${i}` }); const l = (await dono.get('/api/auditoria')).d; assert.ok(l.some((x) => x.oque === 'convidar' && x.resultado === 'negado')); assert.equal(l.filter((x) => /não existe/.test(x.oque)).length, 1); });
  await t.test('editar e apagar a câmera depressa não derruba; gravações dela somem', async () => { await dono.digital(); const r = await dono.post('/api/aparelhos', { nome: 'Cam', tipo: 'camera', conexao: 'camera', config: { ip: '192.168.0.9' } }); c.db.rodar("INSERT INTO gravacoes (id,aparelho,inicio,chave) VALUES ('gx',?,?,'k')", r.d.id, Date.now()); await dono.post('/api/aparelhos/apagar', { id: r.d.id }); await new Promise((x) => setTimeout(x, 1000)); assert.equal((await dono.get('/api/saude')).st, 200); assert.equal((await dono.get('/api/camera/video?id=gx')).st, 404); });
  await t.test('gravação vencida fica ilegível mesmo que a nuvem recuse apagar', async () => { for (let i = 0; i < 700; i++) c.db.rodar('INSERT INTO gravacoes (id,aparelho,inicio,chave) VALUES (?,?,1,?)', `v${i}`, 'x', 'k'); await c.cameras.faxina(); assert.equal(c.db.um('SELECT COUNT(*) n FROM gravacoes WHERE inicio=1 AND chave IS NOT NULL').n, 0); });
  await t.test('cópia de segurança restaura do zero, e só com a chave', async () => { const arq = await c.copias.fazer('2026-01-01'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'rest-')); assert.throws(() => restaurar(arq, d, {})); fs.copyFileSync(path.join(m.pasta, 'chave-mestra.txt'), path.join(d, 'chave-mestra.txt')); restaurar(arq, d, {}); const b = abrirBanco(path.join(d, 'casa.db')); assert.ok(b.todos('SELECT nome FROM pessoas').some((p) => p.nome === 'Alex')); b.fechar(); fs.rmSync(d, { recursive: true }); assert.ok(!fs.readFileSync(arq).includes('SQLite')); });
  await t.test('estranho não bloqueia a entrada do dono', async () => { const x = m.cliente(); let r; for (let i = 0; i < 125; i++) r = await x.post('/api/entrar/desafio'); assert.equal(r.st, 429); assert.equal((await dono.digital()).st, 200); });
  assert.equal(await acesas(), 5);
});
test('IA não desliga 5 luzes sem confirmar, juntas ou uma a uma', async (t) => {
  for (const juntas of [true, false]) {
    let n = 0, ids; const s = http.createServer(async (q, r) => { for await (const _ of q); r.setHeader('content-type', 'application/json'); const u = (i) => ({ type: 'tool_use', id: `u${i}`, name: 'comandar_aparelho', input: { aparelho_id: ids[i], acao: 'desligar' } }); const k = n++; r.end(JSON.stringify({ content: juntas ? (k ? [{ type: 'text', text: 'ok' }] : ids.map((_, i) => u(i))) : k < 5 ? [u(k)] : [{ type: 'text', text: 'ok' }] })); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); });
    const m = await montar({ env: { ANTHROPIC_API_KEY: 'x' }, urlIA: `http://127.0.0.1:${s.address().port}` }); t.after(m.fim); ids = [1, 2, 3, 4, 5].map((i) => m.ap(`Luz ${i}`, 'luz', '', { inicial: { ligado: true } }));
    const r = (await m.dono.post('/api/conversa', { frase: 'quero escuridão' })).d; assert.ok(r.pendencia); const e = await Promise.all(ids.map((i) => m.c.casa.lerEstado(m.c.casa.aparelho(i)))); assert.equal(e.filter((x) => x.ligado).length, juntas ? 5 : 2);
  }
});
test('TV com defeito não derruba a central', async (t) => {
  const h = http.createServer((q, r) => r.end('{"device":{"PowerState":"on"}}')); await new Promise((r) => h.listen(0, '127.0.0.1', r)); const w = new WebSocketServer({ port: 0, host: '127.0.0.1' }); await new Promise((r) => w.on('listening', r)); t.after(() => { h.closeAllConnections(); h.close(); w.close(); }); w.on('connection', (s) => { for (const x of ['null', '1', '[]', 'x', '{"event":"ms.channel.connect","data":{"token":{"a":1}}}']) s.send(x); });
  const m = await montar(); t.after(m.fim); const i = m.ap('TV', 'tv', '', { ip: '192.168.0.2' }, 'samsung-tv'); m.c.db.rodar('UPDATE aparelhos SET config=? WHERE id=?', m.c.cofre.fechar({ ip: '127.0.0.1', portaHttp: h.address().port, wsBase: `ws://127.0.0.1:${w.address().port}` }, `ap:${i}`), i); await m.dono.post('/api/comando', { aparelhoId: i, acao: 'mudo' }); assert.equal((await m.dono.get('/api/saude')).st, 200); assert.equal(m.c.casa.aparelho(i).config.token, undefined);
});
test('senha da câmera não aparece na linha de comando', () => { const a = path.join(os.tmpdir(), `ent-${process.pid}`), args = entrada(enderecos({ ip: '192.168.0.9', senha: "se'gredo" })[0], a); assert.ok(!args.join(' ').includes('gredo')); assert.equal(fs.statSync(a).mode & 0o77, 0); fs.rmSync(a); });
