// O caminho do vídeo até virar gravação, com um "ffmpeg" de mentira: desligar, trocar de gravador, análise que não termina, disco e nuvem.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import v8 from 'node:v8';
import vm from 'node:vm';

const casaDoFalso = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-')), falso = path.join(casaDoFalso, 'ffmpeg'), jeito = path.join(casaDoFalso, 'jeito.json');
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), ate = async (fn, ms = 8000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await fn()) return true; await espera(20); } return false; };
/** sair: quanto demora para obedecer; analise: "trava", "erro" ou quantos quadros mudaram. */
const comportar = (x = {}) => { fs.writeFileSync(jeito, JSON.stringify({ sair: 0, analise: 3, ...x })); fs.rmSync(path.join(casaDoFalso, 'gravadores'), { force: true }); };
const gravadores = () => { try { return fs.readFileSync(path.join(casaDoFalso, 'gravadores'), 'utf8').trim().split('\n').map(Number); } catch { return []; } };
fs.writeFileSync(falso, `#!${process.execPath}
const fs = require('node:fs'), path = require('node:path'), a = process.argv.slice(2), j = JSON.parse(fs.readFileSync(${JSON.stringify(jeito)}, 'utf8'));
if (a.at(-1) === '-') { // análise de movimento
  if (j.analise === 'trava') { process.on('SIGTERM', () => process.exit(255)); setInterval(() => {}, 1000); }
  else if (j.analise === 'erro') process.exit(183); else console.log('lavfi.scene_score=1\\n'.repeat(j.analise));
} else { // gravador: um pedaço em andamento, que só fica pronto quando ele sai
  const arq = a.find((x) => x.endsWith('%05d.mp4')).replace('%05d', '00000'); fs.writeFileSync(arq, 'v'.repeat(3000)); fs.writeFileSync(a.at(-1), 'q');
  process.on('SIGTERM', () => setTimeout(() => { if (fs.existsSync(arq)) fs.appendFileSync(arq, 'FIM'); process.exit(255); }, j.sair)); setInterval(() => {}, 1000);
  fs.appendFileSync(${JSON.stringify(path.join(casaDoFalso, 'gravadores'))}, process.pid + '\\n');
}
`, { mode: 0o755 });
comportar(); process.env.FFMPEG = falso;
const { montar } = await import('./ajuda.js'), { criarCameras, movimento } = await import('../servidor/camera.js'), { abrirCofre } = await import('../servidor/cofre.js'), { abrirBanco } = await import('../servidor/banco.js'), { criarRegistro } = await import('../servidor/registro.js');
test.after(() => fs.rmSync(casaDoFalso, { recursive: true, force: true }));

function bancada(t, { r2 = null, ...opc } = {}) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'grav-')), cofre = abrirCofre(pasta, {}), db = abrirBanco(path.join(pasta, 'casa.db')), registro = criarRegistro({ escrever: () => {} });
  db.rodar("INSERT INTO aparelhos (id,nome,tipo,conexao,config,criado) VALUES ('cam','Cam','camera','camera','x',1)");
  const cam = criarCameras({ db, cofre, r2, pasta, aparelhoDe: () => [], livre: () => 5e10, registro, ...opc }), ap = { id: 'cam', config: { urlTeste: 'video' } };
  t.after(async () => { await cam.pararTudo(); db.fechar(); fs.rmSync(pasta, { recursive: true, force: true }); });
  return { pasta, db, cam, ap, registro, dir: path.join(pasta, 'rascunho', 'cam'), todas: () => db.todos('SELECT * FROM gravacoes ORDER BY rowid'), pedaco: (n = 'p') => { const f = path.join(pasta, `${n}.mp4`); fs.writeFileSync(f, 'v'.repeat(3000)); return f; } };
}
const conteudo = async (b, g) => (await b.cam.abrir(g)).toString();

test('desligar espera o gravador sair e guarda o pedaço em andamento', async (t) => {
  comportar({ sair: 700 }); const b = bancada(t); b.cam.iniciar(b.ap); assert.ok(await ate(() => gravadores().length));
  await b.cam.pararTudo(); const l = b.todas(); assert.equal(l.length, 1); assert.match(await conteudo(b, l[0]), /FIM$/, 'o pedaço inteiro'); assert.deepEqual(fs.readdirSync(b.dir).filter((f) => f.endsWith('.mp4')), [], 'nada aberto sobra');
  const [pid] = gravadores(); assert.throws(() => process.kill(pid, 0), 'o gravador já saiu');
});
test('desligar tem prazo: gravador que não sai não prende a central', async (t) => {
  comportar({ sair: 1500 }); const b = bancada(t); b.cam.iniciar(b.ap); assert.ok(await ate(() => gravadores().length)); const t0 = Date.now(); await b.cam.pararTudo(200); assert.ok(Date.now() - t0 < 1200);
});
test('a central desliga por inteiro com a câmera gravando, sem perder o último pedaço', async (t) => {
  comportar({ sair: 700 }); const m = await montar(), i = m.ap('Cam', 'camera', '', { ip: '192.168.0.30' }, 'camera'); t.after(() => fs.rmSync(m.pasta, { recursive: true, force: true }));
  m.c.cameras.iniciar({ ...m.c.casa.aparelho(i), config: { urlTeste: 'video' } }); assert.ok(await ate(() => gravadores().length)); await m.c.descer();
  const db = abrirBanco(path.join(m.pasta, 'casa.db')); assert.equal(db.um('SELECT COUNT(*) n FROM gravacoes').n, 1); db.fechar();
});
test('pausar e voltar logo: o gravador antigo saindo não leva o pedaço que o novo está escrevendo', async (t) => {
  comportar({ sair: 800 }); const b = bancada(t); b.cam.iniciar(b.ap); assert.ok(await ate(() => gravadores().length === 1)); const [velho] = gravadores();
  b.cam.parar('cam'); b.cam.iniciar(b.ap); assert.ok(await ate(() => gravadores().length === 2)); assert.ok(await ate(() => { try { process.kill(velho, 0); return false; } catch { return true; } }));
  assert.ok(await ate(() => b.todas().length === 1)); assert.match(await conteudo(b, b.todas()[0]), /FIM$/); assert.equal(fs.readdirSync(b.dir).filter((f) => f.endsWith('.mp4')).length, 1, 'o do gravador novo continua lá');
  await b.cam.pararTudo(); assert.equal(b.todas().length, 2); assert.match(await conteudo(b, b.todas()[1]), /FIM$/);
});
test('não conseguir anotar o gravador não abre um segundo', async (t) => {
  comportar(); const b = bancada(t); fs.mkdirSync(path.join(b.dir, 'gravador.pid'), { recursive: true }); b.cam.iniciar(b.ap); assert.ok(await ate(() => gravadores().length)); assert.equal(b.cam.estado('cam').gravando, true);
  await b.cam.pararTudo(); for (const pid of gravadores()) assert.throws(() => process.kill(pid, 0), 'parar encerra o gravador'); assert.equal(b.todas().length, 1);
});
test('análise interrompida não é "parado": na dúvida, guarda; vídeo sem movimento ou ilegível continua fora', async (t) => {
  const b = bancada(t), f = b.pedaco(); comportar({ analise: 'trava' }); assert.equal(await movimento(f, 0.012, 400), null); comportar({ analise: 0 }); assert.equal(await movimento(f), 0); comportar({ analise: 'erro' }); assert.equal(await movimento(f), 0); comportar({ analise: 4 }); assert.equal(await movimento(f), 4);
  let r = null; const c = bancada(t, { mexe: async () => r }); await c.cam.guardar('cam', c.pedaco('a')); assert.equal(c.todas().length, 1); assert.equal(c.todas()[0].movimento, null); assert.equal(c.registro.ver().erros[0].area, 'camera_analise');
  r = 0; await c.cam.guardar('cam', c.pedaco('b')); assert.equal(c.todas().length, 1);
});
test('gravação que não entra no banco não deixa arquivo ocupando espaço', async (t) => {
  const b = bancada(t, { mexe: async () => 3 }); b.db.rodar("CREATE TRIGGER cheio BEFORE INSERT ON gravacoes BEGIN SELECT RAISE(ABORT,'cheio'); END"); await assert.rejects(b.cam.guardar('cam', b.pedaco())); assert.deepEqual(fs.readdirSync(path.join(b.pasta, 'gravacoes')), []);
});
test('duas varreduras juntas: pedaço já guardado pela outra não vira falha', async (t) => {
  const solta = []; const b = bancada(t, { mexe: () => new Promise((r) => { solta.push(() => r(3)); }) }); comportar(); b.cam.iniciar(b.ap); assert.ok(await ate(() => gravadores().length));
  for (const n of ['1-00000', '1-00001']) fs.writeFileSync(path.join(b.dir, `${n}.mp4`), 'v'.repeat(3000)); const um = b.cam.recolher('cam', false); assert.ok(await ate(() => solta.length === 1)); const dois = b.cam.recolher('cam', false); assert.ok(await ate(() => solta.length === 2));
  solta[1](); await dois; solta[0](); await um; assert.equal(b.todas().length, 2); assert.deepEqual(b.registro.ver().erros, []); const p = b.cam.pararTudo(); assert.ok(await ate(() => solta.length === 3)); solta[2](); await p;
});
test('banco voltou de uma cópia: gravação que já está na nuvem não some da lista', async (t) => {
  const nuvem = new Set(['gravacoes/cam/subiu.enc']); let fora = true; const b = bancada(t, { r2: { existe: async (n) => { if (fora) throw new Error('sem internet'); return nuvem.has(n); }, enviar: async () => {}, apagar: async () => {} } });
  for (const i of ['subiu', 'perdida']) b.db.rodar("INSERT INTO gravacoes (id,aparelho,inicio,chave) VALUES (?,'cam',?,'k')", i, Date.now()); await b.cam.subir(); assert.equal(b.todas().length, 2, 'sem internet não decide');
  fora = false; await b.cam.subir(); assert.deepEqual(b.todas().map((g) => [g.id, g.na_nuvem, g.local]), [['subiu', 1, 0]]);
});
test('câmera pausada logo depois de editada continua pausada', async (t) => {
  comportar(); const m = await montar(); t.after(m.fim); const i = m.ap('Cam', 'camera', '', { ip: '192.168.0.30' }, 'camera'); assert.equal((await m.dono.post('/api/aparelhos', { id: i, nome: 'Cam 2' })).st, 200);
  await m.c.cameras.comandar(m.c.casa.aparelho(i), 'pausar_gravacao'); await espera(1300); assert.deepEqual(gravadores(), []); assert.equal(m.c.cameras.estado(i).gravando, false);
});
test('vídeo que saiu do limite de memória é solto de verdade, não só da conta', async (t) => {
  v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc'), b = bancada(t, { mexe: async () => 3 }), usado = async () => { await espera(20); gc(); await espera(20); gc(); return process.memoryUsage().arrayBuffers; };
  const f = path.join(b.pasta, 'g.mp4'); for (let i = 0; i < 6; i++) { fs.writeFileSync(f, Buffer.alloc(20e6, i)); await b.cam.guardar('cam', f); } const l = b.todas(), antes = await usado();
  for (const g of l) await b.cam.abrir(g); const cheio = await usado() - antes; assert.ok(cheio < 60e6, `${Math.round(cheio / 1e6)} MB presos`); for (const g of l) await b.cam.apagar(g); const vazio = await usado() - antes; assert.ok(vazio < 10e6, `${Math.round(vazio / 1e6)} MB depois de apagar`);
});
