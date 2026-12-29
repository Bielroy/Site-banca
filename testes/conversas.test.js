// Conversas: sobrevivem a reiniciar, ficam cifradas, são de cada pessoa, vencem sozinhas e somem quando a pessoa manda.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { montar } from './ajuda.js';
import { criarCentral } from '../servidor/index.js';

const H = 3600000, SEGREDO = 'abacaxi roxo do quintal';
/** IA de mentira: guarda o que recebeu e responde "ok N" (ou o que "responde" mandar, inclusive demorando). */
async function ia(t, responde = async (n) => `ok ${n}`) {
  const pedidos = [], s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); const c = JSON.parse(Buffer.concat(p)); pedidos.push(c); const x = await responde(pedidos.length, c); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(typeof x === 'string' ? { stop_reason: 'end_turn', content: [{ type: 'text', text: x }] } : x)); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); });
  return { pedidos, opc: { urlIA: `http://127.0.0.1:${s.address().port}`, env: { ANTHROPIC_API_KEY: 'x' } }, falas: () => pedidos.at(-1).messages.map((m) => m.content) };
}
const total = (c) => c.db.um('SELECT COUNT(*) n FROM conversas').n;

test('conversa sobrevive a reiniciar, e o "sim" de antes não', async (t) => {
  const f = await ia(t), pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'conv-')), liga = async () => { const c = criarCentral({ pasta, passo: 20, urlIA: f.opc.urlIA, env: { ORIGEM: 'http://localhost:8787', ...f.opc.env } }); await c.subir(0); return c; };
  let c = await liga(); t.after(async () => { await c.descer(); fs.rmSync(pasta, { recursive: true, force: true }); });
  c.db.rodar("INSERT INTO pessoas (id,nome,papel,criada) VALUES ('p','Alex','dono',1)"); for (const n of ['Ar da sala', 'Ar do quarto']) c.casa.salvarAparelho({ nome: n, tipo: 'ar', comodo: n.slice(6), conexao: 'simulado' });
  const diz = (frase) => c.assistente.conversar({ pessoa: c.contas.pessoa('p'), sessao: { hash: 's1' }, frase }); await diz(`o ${SEGREDO} é bonito`); assert.ok((await diz('liga o ar')).opcoes.length);
  await c.descer(); c = await liga(); await diz('do que a gente falava mesmo'); assert.deepEqual(f.falas().slice(0, 2), [`o ${SEGREDO} é bonito`, 'ok 1']); assert.equal(f.falas().length, 5);
  await diz('sim'); assert.ok(c.casa.todos().every((a) => !c.casa.estados.get(a.id)?.estado?.ligado), 'confirmação pendente não atravessa o reinício');
});
test('cada pessoa e cada sessão com a sua; nada legível no disco', async (t) => {
  const f = await ia(t), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m, mor = await m.gente('morador');
  await dono.post('/api/conversa', { frase: `guarda na cabeça o ${SEGREDO}` }); await mor.post('/api/conversa', { frase: 'inventa um apelido engraçado' }); assert.equal(f.falas().length, 1, 'outra pessoa começa do zero');
  await dono.digital(); await dono.post('/api/conversa', { frase: 'conta outra coisa aí' }); assert.equal(f.falas().length, 3); assert.equal(total(c), 2);
  const eu = (await dono.get('/api/inicio')).d.eu.id, outra = { hash: 'outro-celular' }; await c.assistente.conversar({ pessoa: c.contas.pessoa(eu), sessao: outra, frase: 'conta algo novo aí' }); assert.equal(f.falas().length, 1, 'outro celular da mesma pessoa');
  c.db.rodar('PRAGMA wal_checkpoint(TRUNCATE)'); for (const a of fs.readdirSync(m.pasta).filter((x) => x.startsWith('casa.db'))) assert.ok(!fs.readFileSync(path.join(m.pasta, a)).includes('abacaxi'), a);
  // Trocar o dono da linha no banco não abre a conversa de outra pessoa.
  c.db.rodar("UPDATE conversas SET pessoa=(SELECT id FROM pessoas WHERE papel='morador'), sessao='trocada' WHERE sessao='outro-celular'"); await c.assistente.conversar({ pessoa: c.contas.pessoa(c.db.um("SELECT id FROM pessoas WHERE papel='morador'").id), sessao: { hash: 'trocada' }, frase: 'conta algo novo aí' }); assert.equal(f.falas().length, 1);
});
test('vence sozinha no tempo da janela escolhida, e o uso renova', async (t) => {
  const f = await ia(t), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m; await dono.post('/api/conversa', { frase: 'inventa um apelido engraçado' }); const l = c.db.um('SELECT * FROM conversas'); assert.ok(Math.abs(l.vence - Date.now() - 24 * H) < 5000); c.db.ajustar(`janela:${l.pessoa}`, 'curta');
  c.db.rodar('UPDATE conversas SET vence=?', Date.now() + 1000); await dono.post('/api/conversa', { frase: 'inventa mais um engraçado' }); assert.equal(f.falas().length, 3); assert.ok(c.db.um('SELECT vence FROM conversas').vence > Date.now() + 3 * H); assert.ok(c.db.um('SELECT vence FROM conversas').vence < Date.now() + 5 * H);
  c.db.rodar('UPDATE conversas SET vence=1'); await dono.post('/api/conversa', { frase: 'inventa mais outro engraçado' }); assert.equal(f.falas().length, 1); c.db.rodar('UPDATE conversas SET vence=1'); await c.manutencao(); assert.equal(total(c), 0);
});
test('muitas conversas: só sai a mais antiga da própria pessoa', async (t) => {
  const f = await ia(t), m = await montar(f.opc); t.after(m.fim); const { c } = m; for (const p of ['a', 'b']) c.db.rodar('INSERT INTO pessoas (id,nome,papel,criada) VALUES (?,?,?,1)', p, p, 'morador');
  const diz = (p, s) => c.assistente.conversar({ pessoa: c.contas.pessoa(p), sessao: { hash: `${p}${s}` }, frase: 'inventa um apelido engraçado' }); await diz('b', 0); for (let i = 0; i < 11; i++) { await diz('a', i); c.db.rodar('UPDATE conversas SET usada=usada-1000'); }
  assert.deepEqual(c.db.todos('SELECT sessao FROM conversas ORDER BY sessao').map((x) => x.sessao), ['a1', 'a10', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'b0']);
  await diz('b', 0); assert.equal(f.falas().length, 3, 'a de b continua');
});
test('"esquece tudo" apaga as conversas da pessoa em todos os aparelhos, até a que está no meio', async (t) => {
  let solta; const f = await ia(t, async (n) => { if (n === 3) await new Promise((r) => { solta = r; }); return `ok ${n}`; }), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m, mor = await m.gente('morador'), eu = c.contas.pessoa((await dono.get('/api/inicio')).d.eu.id);
  await dono.post('/api/conversa', { frase: `sabia do ${SEGREDO} aí` }); await mor.post('/api/conversa', { frase: 'inventa um apelido engraçado' });
  const lenta = c.assistente.conversar({ pessoa: eu, sessao: { hash: 'tablet' }, frase: 'conta uma coisa demorada aí' }); while (!solta) await new Promise((r) => setTimeout(r, 10));
  assert.match((await dono.post('/api/conversa', { frase: 'esquece tudo' })).d.texto, /Apago mesmo/); const r = (await dono.post('/api/conversa', { frase: 'sim' })).d; assert.match(r.texto, /conversa/); assert.equal(r.esqueceu, true); solta(); await lenta; assert.deepEqual(c.db.todos('SELECT pessoa FROM conversas').map((x) => x.pessoa === eu.id), [false], 'só a do morador fica');
  await dono.post('/api/conversa', { frase: 'do que a gente falava mesmo' }); assert.ok(!JSON.stringify(f.pedidos.at(-1)).includes('abacaxi')); assert.equal(f.falas().length, 1);
});
test('sair, ser removido, trocar de celular ou apagar o atalho apaga a conversa', async (t) => {
  const f = await ia(t), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m, fala = (x) => x.post('/api/conversa', { frase: 'inventa um apelido engraçado' }), x = await m.gente('morador'), y = await m.gente('morador'), z = await m.gente('dono');
  await fala(x); await x.post('/api/sair'); assert.equal(total(c), 0); await fala(y); const iy = (await y.get('/api/inicio')).d.eu.id; await dono.post('/api/pessoas/remover', { id: iy }); assert.equal(total(c), 0);
  await fala(z); await m.cliente().aceitar(c.contas.convidar({ papel: 'dono', pessoa: (await z.get('/api/inicio')).d.eu.id })); assert.equal(total(c), 0);
  const a = (await dono.post('/api/atalhos', { nome: 'S' })).d; await m.cliente().post('/api/atalho', { frase: 'inventa um apelido engraçado' }, { authorization: `Bearer ${a.token}` }); assert.equal(total(c), 1); await dono.post('/api/atalhos/apagar'); assert.equal(total(c), 0);
});
test('cópia de segurança não leva conversas', async (t) => {
  const f = await ia(t), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m; await dono.post('/api/conversa', { frase: 'inventa um apelido engraçado' }); const dados = c.db.um('SELECT dados FROM conversas').dados, arq = await c.copias.fazer('2026-12-01'), aberta = c.cofre.abrirCopia(fs.readFileSync(arq)); assert.ok(!aberta.includes(dados.slice(0, 40)), 'nem nas páginas livres do arquivo');
  const p = path.join(m.pasta, 'x.db'); fs.writeFileSync(p, aberta); const b = new DatabaseSync(p); assert.equal(b.prepare('SELECT COUNT(*) n FROM conversas').get().n, 0); assert.ok(b.prepare('SELECT COUNT(*) n FROM pessoas').get().n); b.close(); assert.equal(total(c), 1, 'a de verdade continua');
});
test('duas falas ao mesmo tempo: pares inteiros, na ordem em que foram ditas, e as duas aprendidas', async (t) => {
  let tv, luz; const f = await ia(t, async (n, p) => { const u = p.messages.at(-1).content; if (typeof u !== 'string') return 'pronto'; const a = /telão/.test(u); await new Promise((r) => setTimeout(r, a ? 300 : 20)); return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u', name: 'comandar_aparelho', input: { aparelho_id: a ? tv : luz, acao: 'ligar' } }] }; });
  const m = await montar(f.opc); t.after(m.fim); const { c, dono } = m; tv = m.ap('TV', 'tv', 'Sala'); luz = m.ap('Luz', 'luz', 'Sala'); const l = dono.post('/api/conversa', { frase: 'faz o telão funfar' }); await new Promise((r) => setTimeout(r, 60)); await Promise.all([l, dono.post('/api/conversa', { frase: 'manda claridade bonita' })]);
  assert.equal(Object.keys(c.db.ajuste(`apelidos:${(await dono.get('/api/inicio')).d.eu.id}`)).length, 2); await dono.post('/api/conversa', { frase: 'inventa um apelido engraçado' });
  assert.deepEqual(f.pedidos.findLast((p) => p.messages.at(-1).content === 'inventa um apelido engraçado').messages.map((x) => x.content).slice(0, 4), ['faz o telão funfar', 'TV: ligado.', 'manda claridade bonita', 'Luz: ligado.']);
});
test('banco sem conseguir guardar a conversa não impede a resposta', async (t) => {
  const f = await ia(t), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m; m.ap('Luz', 'luz', 'Sala'); for (const e of ['INSERT', 'UPDATE']) { c.db.rodar(`CREATE TRIGGER trava BEFORE ${e} ON conversas BEGIN SELECT RAISE(ABORT,'trava'); END`); const r = await dono.post('/api/conversa', { frase: 'liga a luz' }); assert.equal(r.st, 200, e); assert.match(r.d.texto, /ligado/); c.db.rodar('DROP TRIGGER trava'); }
});
