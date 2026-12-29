// O que ficou pela metade: guarda cifrado e por pessoa, retoma depois de cair, vence, e não mexe na casa sem um toque.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { montar } from './ajuda.js';
import { criarTarefas } from '../servidor/tarefas.js';

const texto = (x) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: x }] }), usa = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u', name, input }] });
async function ia(t) { const f = { pedidos: [], fora: false, fn: () => texto('pronto') }, s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); const c = JSON.parse(Buffer.concat(p)); f.pedidos.push(c); const x = f.fora ? null : await f.fn(c, f.pedidos.length); r.setHeader('content-type', 'application/json'); if (!x) { r.statusCode = 529; return r.end('{}'); } r.end(JSON.stringify(x)); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); }); return Object.assign(f, { opc: { urlIA: `http://127.0.0.1:${s.address().port}`, env: { ANTHROPIC_API_KEY: 'x' } } }); }
const diz = async (x, frase) => (await x.post('/api/conversa', { frase })).d, total = (c) => c.db.um('SELECT COUNT(*) n FROM tarefas').n, VOLTA = 'continua de onde paramos';

test('pedido que falhou volta com o mesmo agente, e some quando termina', async (t) => {
  const f = await ia(t), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m; assert.match((await diz(dono, VOLTA)).texto, /Não ficou nada/); await diz(dono, 'traduz mesa para inglês'); assert.equal(total(c), 0, 'terminou: nada fica');
  f.fora = true; const r = await diz(dono, 'traduz abacaxi para inglês'); assert.equal(r.humor, 'atento'); assert.deepEqual(r.sugestoes, ['Continua de onde paramos']); assert.equal(total(c), 1); await diz(dono, 'traduz abacaxi para inglês'); assert.equal(total(c), 1, 'o mesmo pedido não acumula');
  c.db.rodar('PRAGMA wal_checkpoint(TRUNCATE)'); for (const a of fs.readdirSync(m.pasta).filter((x) => x.startsWith('casa.db'))) assert.ok(!fs.readFileSync(path.join(m.pasta, a)).includes('abacaxi'), a);
  assert.match((await diz(await m.gente('morador'), VOLTA)).texto, /Não ficou nada/, 'é de cada pessoa'); f.fora = false; f.fn = () => texto('pineapple'); const v = await diz(dono, 'Jarvis, continua de onde a gente parou'); assert.match(v.texto, /abacaxi.*pineapple/); assert.equal(v.agente.id, 'tradutor'); assert.equal(total(c), 0);
});
test('central que caiu no meio: o pedido fica para retomar; o que está andando agora não', async (t) => {
  const m = await montar(); t.after(m.fim); const { c } = m, p = c.contas.listar()[0].id, a = criarTarefas({ db: c.db, cofre: c.cofre }), i = a.comecar(p, 'guia', { tipo: 'ia', frase: 'roteiro' }); assert.equal(a.ultima(p), null, 'ainda andando'); const b = criarTarefas({ db: c.db, cofre: c.cofre }); assert.equal(b.ultima(p).frase, 'roteiro', 'depois de reiniciar'); assert.equal(b.ultima(p, Date.now() + 25 * 3600000), null, 'vence em 24 horas'); b.limpar(Date.now() + 25 * 3600000); assert.equal(total(c), 0); a.parou(i, {}); assert.equal(total(c), 0, 'apagada não volta');
  for (let k = 0; k < 9; k++) a.pronta(null), b.parou(b.comecar(p, 'casa', { tipo: 'ia', frase: `f${k}` })); assert.equal(total(c), 5); assert.equal(b.ultima(p).frase, 'f8');
});
test('retomar não liga nada sozinho e conta o que já foi feito', async (t) => {
  const f = await ia(t), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m, luz = m.ap('Luz', 'luz', 'Sala'), tv = m.ap('TV', 'tv', 'Sala'); await c.casa.lerTudo();
  f.fn = (_, n) => (n === 1 ? usa('comandar_aparelho', { aparelho_id: luz, acao: 'ligar' }) : null); const r = await diz(dono, 'arruma a sala do jeito bom'); assert.match(r.texto, /Luz: ligado/); assert.equal(total(c), 1);
  f.fn = (x) => (typeof x.messages.at(-1).content === 'string' ? usa('comandar_aparelho', { aparelho_id: tv, acao: 'ligar' }) : texto('ok')); const v = await diz(dono, VOLTA); assert.ok(v.pendencia, 'pede toque'); assert.equal(c.casa.estados.get(tv).estado.ligado, false); assert.match(f.pedidos.at(-1).system, /Já foi feito.*Luz: ligado/);
});
test('receita: volta no passo certo, só para a própria pessoa, e acaba quando termina', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, r = await diz(dono, 'receita de bolo de cenoura'); assert.ok(r.tarefa); assert.equal(r.agente.id, 'cozinha'); const passo = async (x, corpo) => (await x.post('/api/tarefa/passo', { id: r.tarefa, ...corpo })).d.ok; assert.equal(await passo(dono, { passo: 6 }), true);
  for (const p of [-1, 99, 1.5, 'x', null]) assert.equal(await passo(dono, { passo: p }), false, String(p)); const mor = await m.gente('morador'); assert.equal(await passo(mor, { passo: 1 }), false); assert.equal(await passo(mor, { fim: true }), false);
  const v = await diz(dono, 'retoma a receita de onde paramos'); assert.equal(v.passo, 6); assert.equal(v.tarefa, r.tarefa); assert.match(v.texto, /passo 7/); assert.equal(v.cena.passos.length, r.cena.passos.length); assert.equal(await passo(dono, { fim: true }), true); assert.match((await diz(dono, VOLTA)).texto, /Não ficou nada/); assert.equal(total(c), 0);
});
test('some ao esquecer tudo, sair ou ser removido, e não vai para a cópia', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, abre = (x) => diz(x, 'receita de omelete'); await abre(dono); const arq = await c.copias.fazer('2026-12-01'), p = path.join(m.pasta, 'x.db'); fs.writeFileSync(p, c.cofre.abrirCopia(fs.readFileSync(arq))); const b = new DatabaseSync(p); assert.equal(b.prepare('SELECT COUNT(*) n FROM tarefas').get().n, 0); b.close(); assert.equal(total(c), 1);
  await diz(dono, 'esquece tudo'); await diz(dono, 'sim'); assert.equal(total(c), 0); const x = await m.gente('morador'), y = await m.gente('morador'); await abre(x); await x.post('/api/sair'); assert.equal(total(c), 0); await abre(y); await dono.post('/api/pessoas/remover', { id: (await y.get('/api/inicio')).d.eu.id }); assert.equal(total(c), 0);
});
test('banco sem conseguir guardar a tarefa não impede a resposta', async (t) => { const f = await ia(t), m = await montar(f.opc); t.after(m.fim); m.c.db.rodar("CREATE TRIGGER trava BEFORE INSERT ON tarefas BEGIN SELECT RAISE(ABORT,'trava'); END"); assert.equal((await diz(m.dono, 'inventa um apelido engraçado')).texto, 'pronto'); assert.ok((await diz(m.dono, 'receita de omelete')).cena); });
