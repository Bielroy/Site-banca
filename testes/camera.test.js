// Câmera: gravador que sobrou de uma queda, limite de disco, vídeo aberto por pouco tempo. Usa um "ffmpeg" de mentira quando dá.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { montar } from './ajuda.js';
import { abrirCofre } from '../servidor/cofre.js';
import { abrirBanco } from '../servidor/banco.js';
import { criarCameras } from '../servidor/camera.js';

const GB = 1e9, espera = (ms) => new Promise((r) => setTimeout(r, ms)), ate = async (fn, ms = 6000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await fn()) return true; await espera(25); } return false; };
const vivo = (pid) => { try { process.kill(pid, 0); return !/^\d+ \(.*\) Z/.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8')); } catch { return false; } };
/** Câmeras com banco e cofre de verdade, sem servidor, disco e nuvem de mentira. */
function bancada(t, { livre = () => 50 * GB, r2 = null, mexe = async () => 3 } = {}) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cam-')), cofre = abrirCofre(pasta, {}), db = abrirBanco(path.join(pasta, 'casa.db')), avisos = {}; t.after(() => { cam.pararTudo(); db.fechar(); fs.rmSync(pasta, { recursive: true, force: true }); });
  db.rodar("INSERT INTO aparelhos (id,nome,tipo,conexao,config,criado) VALUES ('cam','Cam','camera','camera','x',1)"); const cam = criarCameras({ db, cofre, r2, pasta, aparelhoDe: () => [], livre, mexe, aviso: (m, area = 'nuvem') => { avisos[area] = m; } });
  let n = 0; const guardada = (id, inicio, bytes, na_nuvem = 0) => { fs.writeFileSync(path.join(pasta, 'gravacoes', `${id}.enc`), 'x'); db.rodar('INSERT INTO gravacoes (id,aparelho,inicio,bytes,na_nuvem,chave) VALUES (?,?,?,?,?,?)', id, 'cam', inicio, bytes, na_nuvem, 'k'); };
  const pedaco = (corpo = 'v'.repeat(3000)) => { const f = path.join(pasta, `p${n++}.mp4`); fs.writeFileSync(f, corpo); return f; };
  return { pasta, db, cam, avisos, guardada, pedaco, ids: () => db.todos('SELECT id FROM gravacoes ORDER BY inicio').map((x) => x.id), local: () => fs.readdirSync(path.join(pasta, 'gravacoes')).map((x) => x.replace('.enc', '')).sort() };
}

test('gravador que sobrou de uma queda é encerrado; processo de outro programa, não', { skip: process.platform !== 'linux' && process.platform !== 'android' ? 'só no Linux/Termux' : false }, async (t) => {
  const b = bancada(t), dir = path.join(b.pasta, 'rascunho', 'cam'), outro = path.join(b.pasta, 'rascunho', 'cam2'), teimoso = path.join(b.pasta, 'rascunho', 'cam3'); for (const d of [dir, outro, teimoso]) fs.mkdirSync(d, { recursive: true });
  const solta = (...a) => { const p = spawn(process.execPath, a, { stdio: ['ignore', 'pipe', 'ignore'] }); t.after(() => p.kill('SIGKILL')); return new Promise((r) => p.stdout.once('data', () => r(p))); }, fica = "setInterval(()=>{},1000);console.log('ok')";
  const orfao = await solta('-e', fica, 'x', path.join(dir, '1-%05d.mp4')), alheio = await solta('-e', fica, 'x', '/outra/pasta/1.mp4'), duro = await solta('-e', `process.on('SIGTERM',()=>{});${fica}`, 'x', path.join(teimoso, '1-%05d.mp4'));
  fs.writeFileSync(path.join(dir, 'gravador.pid'), String(orfao.pid)); fs.writeFileSync(path.join(outro, 'gravador.pid'), String(alheio.pid)); fs.writeFileSync(path.join(teimoso, 'gravador.pid'), String(duro.pid));
  await b.cam.reiniciar(); assert.equal(vivo(orfao.pid), false); assert.equal(vivo(duro.pid), false, 'quem ignora o pedido é encerrado à força'); assert.equal(vivo(alheio.pid), true, 'número de processo reaproveitado por outro programa'); assert.equal(fs.existsSync(dir), false);
  for (const lixo of ['', '0', '-1', 'abc']) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'gravador.pid'), lixo); await b.cam.reiniciar(); }
});
test('a central anota quem está gravando', async (t) => {
  const m = await montar(); t.after(m.fim); const i = m.ap('Cam', 'camera', '', { ip: '192.168.0.30' }, 'camera'), f = path.join(m.pasta, 'mudo.mp4'); fs.writeFileSync(f, 'nada'); m.c.cameras.iniciar({ ...m.c.casa.aparelho(i), config: { urlTeste: f } });
  const pid = path.join(m.pasta, 'rascunho', i, 'gravador.pid'); if (m.c.cameras.estado(i).problema) return t.skip('sem ffmpeg'); assert.ok(Number(fs.readFileSync(pid, 'utf8')) > 1); m.c.cameras.parar(i); assert.ok(await ate(() => !fs.existsSync(pid)));
});
test('sem limite escolhido: pouco espaço só avisa, não apaga nem deixa de gravar', async (t) => {
  let livre = 1 * GB; const b = bancada(t, { livre: () => livre }); b.guardada('velha', Date.now() - 5 * 86400000, 90 * GB); b.guardada('subiu', Date.now() - 86400000, 90 * GB, 1);
  await b.cam.faxina(); assert.match(b.avisos.disco, /pouco espaço/i); assert.deepEqual(b.local(), ['subiu', 'velha']); await b.cam.guardar('cam', b.pedaco()); assert.equal(b.ids().length, 3); assert.equal(b.cam.estado('cam').aviso, undefined);
  livre = 50 * GB; await b.cam.faxina(); assert.equal(b.avisos.disco, null, 'o aviso some'); assert.equal(b.ids().length, 3);
});
test('com limite: tira do celular só o que já está na nuvem; o que só existe aqui fica, e avisa que parou de guardar', async (t) => {
  const b = bancada(t, { r2: { enviar: async () => { throw new Error('sem internet'); }, apagar: async () => {} } }), agora = Date.now(); b.db.ajustar('camera_teto_gb', 10); b.guardada('a', agora - 4000, 4 * GB, 1); b.guardada('b', agora - 3000, 4 * GB); b.guardada('c', agora - 2000, 4 * GB, 1);
  await b.cam.faxina(); assert.deepEqual(b.local(), ['b', 'c'], 'a mais antiga já enviada sai daqui'); assert.deepEqual(b.ids(), ['a', 'b', 'c'], 'e continua na lista, pela nuvem'); assert.equal(b.avisos.disco, null);
  b.guardada('d', agora - 1000, 9 * GB); await b.cam.guardar('cam', b.pedaco()); assert.deepEqual(b.local(), ['b', 'd']); assert.equal(b.ids().length, 4, 'pedaço novo não foi guardado'); assert.match(b.avisos.disco, /não estou guardando/i); assert.match(b.cam.estado('cam').aviso, /limite/i);
  b.db.ajustar('camera_teto_gb', 20); await b.cam.guardar('cam', b.pedaco()); assert.equal(b.ids().length, 5); assert.equal(b.avisos.disco, null); assert.equal(b.cam.estado('cam').aviso, undefined);
});
test('ajuste do limite: só o dono, dentro do razoável, e vazio volta a só avisar', async (t) => {
  const m = await montar({ discoLivre: () => 1 * GB }); t.after(m.fim); const { dono, c } = m, le = async () => (await dono.get('/api/ajustes')).d; assert.equal((await le()).tetoGb, null);
  for (const v of [0.5, -1, 5000, 'x']) assert.equal((await dono.post('/api/ajustes', { tetoGb: v })).st, 400, String(v)); assert.equal((await dono.post('/api/ajustes', { tetoGb: 20 })).st, 200); assert.equal((await le()).tetoGb, 20); assert.equal((await dono.post('/api/ajustes', { tetoGb: null })).st, 200); assert.equal((await le()).tetoGb, null);
  await c.cameras.faxina(); assert.match((await le()).aviso, /pouco espaço/i); assert.equal((await (await m.gente('morador')).post('/api/ajustes', { tetoGb: 1 })).st, 403);
});
test('vídeo aberto some sem esperar a nuvem, e o que chega durante um envio também sobe', async (t) => {
  let solta; const subiu = [], b = bancada(t, { r2: { enviar: async (nome) => { if (!solta) await new Promise((r) => { solta = r; }); subiu.push(nome); }, apagar: async (nome) => { subiu.splice(subiu.indexOf(nome), 1); } } });
  await Promise.race([b.cam.guardar('cam', b.pedaco()), espera(1500).then(() => assert.fail('ficou esperando a nuvem'))]); assert.ok(await ate(() => solta)); await b.cam.guardar('cam', b.pedaco()); assert.equal(subiu.length, 0);
  const [g1] = b.db.todos('SELECT * FROM gravacoes ORDER BY rowid'); await b.cam.apagar(g1); solta(); assert.ok(await ate(() => b.db.um('SELECT COUNT(*) n FROM gravacoes WHERE na_nuvem=1').n === 1)); await espera(50); assert.equal(subiu.length, 1, 'apagada durante o envio não fica na nuvem');
});
test('câmera removida enquanto o pedaço era analisado não deixa gravação', async (t) => {
  const b = bancada(t, { mexe: async () => { b.db.rodar("DELETE FROM aparelhos WHERE id='cam'"); return 3; } }); await b.cam.guardar('cam', b.pedaco()); assert.equal(b.ids().length, 0); assert.deepEqual(b.local(), []);
});
test('vídeos abertos: teto em bytes, um pedido só decifra, e apagado sai da memória', async (t) => {
  const b = bancada(t), corpo = 'v'.repeat(20e6); for (let i = 0; i < 4; i++) { await b.cam.guardar('cam', b.pedaco(corpo)); await espera(5); } const l = b.db.todos('SELECT * FROM gravacoes ORDER BY rowid'), [x, y] = await Promise.all([b.cam.abrir(l[0]), b.cam.abrir(l[0])]);
  assert.equal(x, y, 'o mesmo, sem decifrar em dobro'); for (const g of l) await b.cam.abrir(g); assert.ok(b.cam.memoria() <= 48e6, String(b.cam.memoria())); assert.equal(await b.cam.abrir(l[3]), await b.cam.abrir(l[3])); await b.cam.apagar(l[3]); await assert.rejects(b.cam.abrir(l[3])); assert.ok(b.cam.memoria() <= 20e6 + 100);
});
