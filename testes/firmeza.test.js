// Não cair: falha numa tarefa de fundo, pedido torto ou aparelho removido não derruba nem atrapalha o resto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { montar } from './ajuda.js';
import { diaLocal } from '../servidor/util.js';

const ate = async (fn, ms = 5000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 25)); } return false; };

test('manutenção roda logo depois de ligar, e uma etapa com defeito não segura as outras', async (t) => {
  const m = await montar({ manutencaoEm: 1500 }); t.after(m.fim); const { c } = m; let faxinas = 0;
  c.contas.limpar = () => { throw new Error('database is locked'); }; c.habitos.faxina = () => { throw new Error('database is locked'); }; c.cameras.faxina = async () => { faxinas++; };
  assert.ok(await ate(() => faxinas && fs.existsSync(path.join(m.pasta, 'copias', `casa-${diaLocal()}.enc`))), 'cópia e faxina rodaram'); assert.equal((await m.dono.get('/api/saude')).st, 200);
  let solta; const lenta = new Promise((r) => { solta = r; }); c.cameras.faxina = () => { faxinas++; return lenta; }; const n = faxinas, a = c.manutencao(); await c.manutencao(); assert.equal(faxinas, n + 1, 'não sobrepõe'); solta(); await a;
});
test('aviso some quando o problema passa', async (t) => {
  let cheia = true; const s = http.createServer(async (q, r) => { for await (const _ of q); r.statusCode = cheia ? 507 : 200; r.end(); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); });
  const m = await montar({ env: { R2_ACCOUNT_ID: 'a', R2_ACCESS_KEY_ID: 'b', R2_SECRET_ACCESS_KEY: 'c', R2_BUCKET: 'casa', R2_ENDPOINT: `http://127.0.0.1:${s.address().port}` } }); t.after(m.fim); const { c } = m, aviso = async () => (await m.dono.get('/api/ajustes')).d.aviso;
  assert.equal(await aviso(), null); fs.writeFileSync(path.join(m.pasta, 'gravacoes', 'g1.enc'), 'x'); c.db.rodar("INSERT INTO gravacoes (id,aparelho,inicio,chave) VALUES ('g1','cam',?,'k')", Date.now());
  await c.manutencao(); assert.match(await aviso(), /cópia de segurança falhou/); assert.match(await aviso(), /507/);
  cheia = false; await c.manutencao(); assert.equal(await aviso(), null);
});
test('pedido torto recebe 400, não 500', async (t) => {
  const m = await montar(); t.after(m.fim); const a = (await m.dono.post('/api/atalhos', { nome: 'S' })).d, h = { authorization: `Bearer ${a.token}` };
  for (const corpo of ['{', 'null', '[]', '3', '']) assert.equal((await m.cliente().post('/api/atalho', corpo, h)).st, 400, corpo || 'vazio');
  const cru = (caminho) => new Promise((ok, no) => { const u = new URL(m.base); http.get({ host: u.hostname, port: u.port, path: caminho, agent: false }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no); });
  assert.equal(await cru('//'), 400); assert.equal(await cru('/'), 200);
});
test('aparelho removido durante a leitura não interrompe a energia dos outros', async (t) => {
  const m = await montar(); t.after(m.fim); const { c } = m, a = m.ap('A some', 'luz', '', { inicial: { ligado: true } }), b = m.ap('B fica', 'luz', '', { inicial: { ligado: true } }), T = Date.now(); await c.casa.lerTudo(T);
  const p = c.casa.lerTudo(T + 60000); c.casa.removerAparelho(a); await p; assert.deepEqual(c.db.todos('SELECT DISTINCT aparelho FROM consumo').map((x) => x.aparelho), [b]); assert.equal(c.casa.estados.has(a), false);
});
test('câmera que não consegue nem começar vira problema na tela, não queda', async (t) => {
  const m = await montar(); t.after(m.fim); const i = m.ap('Cam', 'camera', '', { ip: '192.168.0.30' }, 'camera'), trava = path.join(m.pasta, 'rascunho', i, 'entrada.txt'); fs.mkdirSync(trava, { recursive: true });
  m.c.cameras.iniciar({ ...m.c.casa.aparelho(i), config: { urlTeste: 'rtsp://127.0.0.1:1/x' } }); assert.match(m.c.cameras.estado(i).problema, /Não consegui/); fs.rmSync(trava, { recursive: true });
});
test('vigia do Termux: espera cada vez mais, até 5 minutos', { skip: process.platform !== 'linux' && process.platform !== 'android' ? 'só no Linux/Termux' : false }, async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-')), bin = path.join(d, 'bin'); for (const x of ['bin', 'termux']) fs.mkdirSync(path.join(d, x));
  fs.copyFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'termux', 'ligar.sh'), path.join(d, 'termux', 'ligar.sh'));
  const real = process.env.PATH, prog = (n, c) => fs.writeFileSync(path.join(bin, n), `#!/bin/sh\n${c}\n`, { mode: 0o755 }); prog('node', 'exit 1');
  prog('sleep', `echo "$1" >> "${d}/esperas"; [ "$(wc -l < "${d}/esperas")" -ge 9 ] && PATH="${real}" exec sleep 60; exit 0`);
  const p = spawn('bash', [path.join(d, 'termux', 'ligar.sh'), '--vigiar'], { env: { ...process.env, PATH: `${bin}:${real}` }, stdio: 'ignore' }), saiu = new Promise((r) => p.on('exit', r)); t.after(() => { p.kill('SIGKILL'); fs.rmSync(d, { recursive: true, force: true }); });
  const le = () => { try { return fs.readFileSync(path.join(d, 'esperas'), 'utf8').trim().split('\n').map(Number); } catch { return []; } };
  assert.ok(await ate(() => le().length >= 9)); assert.deepEqual(le(), [5, 10, 20, 40, 80, 160, 300, 300, 300]); p.kill('SIGTERM'); await saiu; assert.equal(fs.existsSync(path.join(d, 'dados', 'ligar.pid')), false, 'parar funciona no meio da espera');
});
test('vigia do Termux: "parar" só volta quando a central terminou de sair', { skip: process.platform !== 'linux' && process.platform !== 'android' ? 'só no Linux/Termux' : false }, async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-')), bin = path.join(d, 'bin'), sh = path.join(d, 'termux', 'ligar.sh'); for (const x of ['bin', 'termux']) fs.mkdirSync(path.join(d, x)); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.copyFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'termux', 'ligar.sh'), sh);
  fs.writeFileSync(path.join(bin, 'node'), `#!/bin/bash\ntrap 'sleep 1.5; echo ok > "${d}/saiu"; exit 0' TERM\necho ok > "${d}/ligou"\nwhile :; do sleep 0.05; done\n`, { mode: 0o755 });
  const p = spawn('bash', [sh, '--vigiar'], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, stdio: 'ignore' }); t.after(() => p.kill('SIGKILL')); assert.ok(await ate(() => fs.existsSync(path.join(d, 'ligou'))));
  let dito = ''; const q = spawn('bash', [sh, 'parar'], { stdio: ['ignore', 'pipe', 'ignore'] }); q.stdout.on('data', (x) => { dito += x; }); assert.equal(await new Promise((r) => q.on('close', r)), 0); assert.ok(fs.existsSync(path.join(d, 'saiu')), 'esperou'); assert.match(dito, /Central parada/);
});
