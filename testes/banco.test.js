// Banco e cópias: migrar sem perder linha, voltar atrás se falhar, cópia só vale conferida, restaurar só com a central desligada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { montar } from './ajuda.js';
import { abrirBanco, conferirBanco, MIGRACOES } from '../servidor/banco.js';
import { restaurar, centralLigada, restaurarComCuidado } from '../servidor/restaurar.js';

const pasta = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'banco-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const versao = (b) => b.um('PRAGMA user_version').user_version, antes = (d) => fs.readdirSync(d).filter((f) => f.includes('.antes-'));
/** Banco como o das centrais já instaladas: sem versão e, na mais antiga, sem as tabelas dos costumes. */
function antigo(d) {
  const arq = path.join(d, 'casa.db'); abrirBanco(arq).fechar(); const b = new DatabaseSync(arq); b.exec("PRAGMA user_version=0; DROP TABLE eventos; DROP TABLE dicas; INSERT INTO pessoas (id,nome,papel,criada) VALUES ('p','Alex','dono',1); INSERT INTO aparelhos (id,nome,tipo,conexao,config,criado) VALUES ('a','Luz','luz','simulado','x',1); INSERT INTO consumo VALUES ('a','2026-01-01',5,0); INSERT INTO auditoria (em,oque,resultado) VALUES (1,'x','y'); INSERT INTO ajustes VALUES ('nome','\"Jarvis\"')"); b.close(); for (const f of antes(d)) fs.rmSync(path.join(d, f)); return arq;
}
const linhas = (b) => ['pessoas', 'aparelhos', 'consumo', 'auditoria', 'ajustes'].map((x) => b.um(`SELECT COUNT(*) n FROM ${x}`).n);

test('banco sem versão migra sem perder linha, com cópia antes', (t) => {
  const d = pasta(t), arq = antigo(d), b = abrirBanco(arq); assert.equal(versao(b), MIGRACOES.length); assert.deepEqual(linhas(b), [1, 1, 1, 1, 1]); assert.equal(b.ajuste('nome'), 'Jarvis'); assert.equal(b.um('SELECT COUNT(*) n FROM eventos').n, 0); b.fechar();
  assert.equal(antes(d).length, 1); const c = path.join(d, antes(d)[0]); assert.equal(conferirBanco(c), 0); assert.equal(fs.statSync(c).mode & 0o77, 0); abrirBanco(arq).fechar(); assert.equal(antes(d).length, 1, 'só copia quando vai migrar');
  const novo = pasta(t); abrirBanco(path.join(novo, 'casa.db')).fechar(); assert.equal(antes(novo).length, 0, 'banco novo não precisa de cópia');
});
test('migração nova altera tabela existente; a que falha volta atrás inteira', (t) => {
  const d = pasta(t), arq = antigo(d), boa = (x) => x.exec("ALTER TABLE rotinas ADD COLUMN cor TEXT DEFAULT 'azul'"), ruim = (x) => { x.exec('ALTER TABLE rotinas ADD COLUMN som TEXT; DELETE FROM pessoas'); throw new Error('quebrou'); };
  assert.throws(() => abrirBanco(arq, { migracoes: [...MIGRACOES, boa, ruim] }), /quebrou/); const cru = new DatabaseSync(arq), cols = cru.prepare('PRAGMA table_info(rotinas)').all().map((x) => x.name); assert.equal(cru.prepare('PRAGMA user_version').get().user_version, MIGRACOES.length + 1, 'fica na última que deu certo'); cru.close(); assert.ok(cols.includes('cor') && !cols.includes('som'));
  const b = abrirBanco(arq, { migracoes: [...MIGRACOES, boa] }); assert.deepEqual(linhas(b), [1, 1, 1, 1, 1]); b.fechar();
});
test('refazer uma tabela na migração não apaga o que depende dela, e referência quebrada é recusada', (t) => {
  const d = pasta(t), arq = antigo(d), refaz = (x) => x.exec('CREATE TABLE n AS SELECT * FROM aparelhos; DROP TABLE aparelhos; CREATE TABLE aparelhos (id TEXT PRIMARY KEY, nome TEXT NOT NULL, tipo TEXT NOT NULL, comodo TEXT, modelo TEXT, conexao TEXT NOT NULL, config TEXT NOT NULL, watts REAL, estado TEXT, criado INTEGER NOT NULL); INSERT INTO aparelhos SELECT * FROM n; DROP TABLE n');
  const b = abrirBanco(arq, { migracoes: [...MIGRACOES, refaz] }); assert.deepEqual(linhas(b), [1, 1, 1, 1, 1]); assert.throws(() => b.rodar("INSERT INTO consumo VALUES ('zz','2026-01-01',5,0)"), /FOREIGN KEY/, 'referências voltam a valer'); b.fechar();
  assert.throws(() => abrirBanco(arq, { migracoes: [...MIGRACOES, refaz, (x) => x.exec('DELETE FROM aparelhos')] }), /referência/); const c = abrirBanco(arq, { migracoes: [...MIGRACOES, refaz] }); assert.deepEqual(linhas(c), [1, 1, 1, 1, 1]); c.fechar();
});
test('banco de uma versão mais nova é recusado sem ser tocado', (t) => { const d = pasta(t), arq = antigo(d), b = new DatabaseSync(arq); b.exec('PRAGMA user_version=999'); b.close(); assert.throws(() => abrirBanco(arq), /mais nova/); assert.equal(conferirBanco(arq), 999); });
test('transação: tudo ou nada', async (t) => {
  const m = await montar(); t.after(m.fim); const { c } = m, { db } = c; assert.throws(() => db.transacao(() => { db.ajustar('x', 1); db.transacao(() => db.ajustar('y', 1)); throw new Error('meio'); }), /meio/); assert.equal(db.ajuste('x'), null); assert.equal(db.ajuste('y'), null); assert.equal(db.transacao(() => 7), 7); assert.throws(() => db.transacao(async () => {}), /esperar/); db.ajustar('x', 2); assert.equal(db.ajuste('x'), 2);
  // Falha no último passo: nada pela metade.
  const a = m.ap('Luz', 'luz'), p = c.contas.listar()[0]; c.casa.salvarRotina({ nome: 'Uma rotina', acoes: [{ aparelhoId: a, acao: 'ligar' }] }, p); db.rodar("INSERT INTO consumo VALUES (?,'2026-01-01',5,0)", a);
  db.rodar("CREATE TRIGGER trava BEFORE DELETE ON rotinas BEGIN SELECT RAISE(ABORT,'trava'); END"); assert.throws(() => c.casa.removerAparelho(a), /trava/); assert.ok(c.casa.aparelho(a)); assert.equal(db.um('SELECT COUNT(*) n FROM consumo').n, 1); db.rodar('DROP TRIGGER trava'); c.casa.removerAparelho(a); assert.equal(c.casa.rotinas().length, 0);
  const k = c.contas.convidar({ papel: 'morador' }), x = m.cliente(); db.rodar("CREATE TRIGGER trava BEFORE INSERT ON passkeys BEGIN SELECT RAISE(ABORT,'trava'); END"); assert.equal((await x.aceitar(k, 'Ana')).st, 500); assert.equal(c.contas.listar().length, 1, 'sem pessoa pela metade'); db.rodar('DROP TRIGGER trava'); assert.equal((await x.aceitar(k, 'Ana')).st, 200, 'o convite continua valendo');
  const ana = (await x.get('/api/inicio')).d.eu.id; db.rodar("CREATE TRIGGER trava BEFORE DELETE ON passkeys BEGIN SELECT RAISE(ABORT,'trava'); END"); assert.throws(() => c.contas.remover(ana), /trava/); assert.equal(c.contas.pessoa(ana).removida, false); db.rodar('DROP TRIGGER trava');
});
test('cópia truncada é refeita, e só arquivo conferido fica', async (t) => {
  const nuvem = []; const s = http.createServer(async (q, r) => { const p = []; for await (const x of q) p.push(x); if (q.method === 'PUT') nuvem.push(Buffer.concat(p)); r.end(); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); });
  const m = await montar({ env: { R2_ACCOUNT_ID: 'a', R2_ACCESS_KEY_ID: 'b', R2_SECRET_ACCESS_KEY: 'c', R2_BUCKET: 'casa', R2_ENDPOINT: `http://127.0.0.1:${s.address().port}` } }); t.after(m.fim); const { c } = m, dir = path.join(m.pasta, 'copias'), so = () => assert.deepEqual(fs.readdirSync(dir), ['casa-2026-12-01.enc'], 'sem sobras');
  const arq = await c.copias.fazer('2026-12-01'), inteira = fs.readFileSync(arq); so(); await c.copias.fazer('2026-12-01'); assert.equal(nuvem.length, 1); assert.ok(fs.readFileSync(arq).equals(inteira), 'a boa não é refeita');
  fs.writeFileSync(path.join(dir, 'conferir.db'), 'resto de queda'); fs.writeFileSync(`${arq}.tmp`, 'resto'); fs.writeFileSync(arq, inteira.subarray(0, inteira.length >> 1)); await c.copias.fazer('2026-12-01'); so(); c.cofre.abrirCopia(fs.readFileSync(arq)); assert.equal(nuvem.length, 2, 'a refeita sobe de novo'); assert.ok(nuvem[1].equals(fs.readFileSync(arq)));
  const real = c.cofre.fecharCopia; c.cofre.fecharCopia = (b) => real(b).subarray(0, 100); await assert.rejects(c.copias.fazer('2026-12-02')); c.cofre.fecharCopia = real; so();
});
test('restaurar: recusa com a central ligada e guarda o banco anterior inteiro', async (t) => {
  const m = await montar(); let ligada = true; t.after(async () => { if (ligada) await m.c.descer(); fs.rmSync(m.pasta, { recursive: true, force: true }); }); const { c } = m, arq = await c.copias.fazer('2026-12-01'), porta = Number(new URL(m.base).port); c.db.ajustar('tarifa', 1.23);
  assert.throws(() => restaurar(arq, m.pasta, {}), /ligar\.sh parar/); assert.equal(await centralLigada(porta), true); await assert.rejects(restaurarComCuidado(arq, m.pasta, { PORTA: String(porta) }), /ligar\.sh parar/); c.db.ajustar('tarifa', 2.34); assert.equal(c.db.ajuste('tarifa'), 2.34); assert.equal(antes(m.pasta).length, 0);
  await c.descer(); ligada = false; assert.equal(await centralLigada(porta), false);
  const ruim = path.join(m.pasta, 'ruim.enc'), banco = path.join(m.pasta, 'casa.db'); for (const conteudo of [Buffer.alloc(9), fs.readFileSync(arq).subarray(0, 500), c.cofre.fecharCopia(Buffer.from('não é um banco'))]) { fs.writeFileSync(ruim, conteudo); assert.throws(() => restaurar(ruim, m.pasta, {})); assert.equal(conferirBanco(banco), MIGRACOES.length); } assert.equal(antes(m.pasta).length, 0, 'cópia ruim não mexe no banco');
  await restaurarComCuidado(arq, m.pasta, { PORTA: String(porta) }); let b = abrirBanco(banco); assert.equal(b.ajuste('tarifa'), null); assert.ok(b.todos('SELECT nome FROM pessoas').some((p) => p.nome === 'Alex')); b.fechar();
  assert.equal(antes(m.pasta).length, 1); b = abrirBanco(path.join(m.pasta, antes(m.pasta)[0])); assert.equal(b.ajuste('tarifa'), 2.34); b.fechar(); assert.ok(!fs.readdirSync(m.pasta).some((f) => /restaurando/.test(f)));
});
test('restaurar depois de queda forçada: o que só estava no diário do banco também fica guardado', async (t) => {
  const d = pasta(t), banco = path.join(d, 'casa.db'), m = await montar(); t.after(m.fim); m.c.db.ajustar('impressao', m.c.cofre.impressao); const arq = await m.c.copias.fazer('2026-12-01'); fs.copyFileSync(path.join(m.pasta, 'chave-mestra.txt'), path.join(d, 'chave-mestra.txt')); abrirBanco(banco).fechar();
  const p = spawn(process.execPath, ['--input-type=module', '-e', `import { abrirBanco } from ${JSON.stringify(new URL('../servidor/banco.js', import.meta.url).href)}; const b = abrirBanco(${JSON.stringify(banco)}); b.ajustar('ultima', 'sim'); console.log('pronto'); setInterval(() => {}, 1000);`], { stdio: ['ignore', 'pipe', 'ignore'] }), saiu = new Promise((r) => p.on('exit', r)); await new Promise((r) => p.stdout.once('data', r));
  assert.throws(() => restaurar(arq, d, {}), /ligar\.sh parar/, 'outro processo usando o banco, sem porta aberta'); p.kill('SIGKILL'); await saiu; restaurar(arq, d, {}); const b = abrirBanco(path.join(d, antes(d)[0])); assert.equal(b.ajuste('ultima'), 'sim'); b.fechar();
});
test('Node 22.13 a 22.15 (sem isTransaction): a transação que falha volta atrás, a de dentro funciona e a migração desfaz', (t) => {
  class Banco { constructor(a) { return new Proxy(new DatabaseSync(a), { get: (o, k) => (k === 'isTransaction' ? undefined : typeof o[k] === 'function' ? o[k].bind(o) : o[k]) }); } }
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'node-')), f = path.join(d, 'casa.db'), db = abrirBanco(f, { Banco }); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  assert.throws(() => db.transacao(() => { db.ajustar('a', 1); throw new Error('ops'); }), /ops/); assert.equal(db.ajuste('a'), null);
  db.transacao(() => { db.ajustar('b', 1); db.transacao(() => db.ajustar('c', 1)); }); assert.deepEqual([db.ajuste('b'), db.ajuste('c')], [1, 1]);
  assert.throws(() => db.transacao(() => { db.ajustar('b', 2); db.transacao(() => { throw new Error('dentro'); }); }), /dentro/); assert.equal(db.ajuste('b'), 1); db.fechar();
  assert.throws(() => abrirBanco(f, { Banco, migracoes: [...MIGRACOES, (x) => { x.exec('CREATE TABLE nova (a)'); throw new Error('migração ruim'); }] }), /migração ruim/); const de = abrirBanco(f); assert.equal(de.um("SELECT COUNT(*) n FROM sqlite_master WHERE name='nova'").n, 0); de.fechar();
});
