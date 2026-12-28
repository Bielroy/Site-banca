// A central cai, reinicia e volta: termux/ligar.sh, o app aberto no meio disso e o que o cache mostra.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pagina } from './pagina.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), ler = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });

// ------------------------------------------------------------------ termux/ligar.sh, com um servidor de mentira numa pasta própria
async function termux(t) {
  const p = fs.mkdtempSync(path.join(os.tmpdir(), 'ligar-')), s = net.createServer(); await new Promise((r) => { s.listen(0, '127.0.0.1', r); }); const porta = s.address().port; await new Promise((r) => { s.close(r); });
  for (const d of ['termux', 'servidor', 'dados']) fs.mkdirSync(path.join(p, d)); fs.copyFileSync(path.join(RAIZ, 'termux/ligar.sh'), path.join(p, 'termux/ligar.sh'));
  // Guarda "a gravação" por 1,5 s antes de sair e anota cada pedido de parada que recebe.
  const versao = (v) => fs.writeFileSync(path.join(p, 'servidor/index.js'), `const fs = require('fs'), nota = (x) => fs.appendFileSync('dados/paradas', x + '\\n'); require('http').createServer((q, r) => r.end(q.url === '/api/saude' ? '{"ok":true}' : '${v}')).listen(${porta}, '127.0.0.1'); process.on('SIGTERM', () => { nota('pedido ' + process.pid); setTimeout(() => { nota('guardou ' + process.pid); process.exit(0); }, 1500); });`); fs.writeFileSync(path.join(p, '.env'), `PORTA=${porta}\n`); versao('velha');
  const meus = () => fs.readdirSync('/proc').filter((x) => /^\d+$/.test(x)).filter((x) => { try { return fs.readlinkSync(`/proc/${x}/cwd`) === p; } catch { return false; } }).map(Number);
  t.after(() => { for (let i = 0; i < 3; i++) for (const x of meus()) try { process.kill(x, 'SIGKILL'); } catch { /* já saiu */ } fs.rmSync(p, { recursive: true, force: true }); });
  const roda = (...a) => new Promise((ok) => { const x = spawn('bash', [path.join(p, 'termux/ligar.sh'), ...a]); let s = ''; x.stdout.on('data', (d) => { s += d; }); x.stderr.on('data', (d) => { s += d; }); x.on('close', (rc) => ok({ rc, dito: s.trim() })); });
  const no = async () => fetch(`http://127.0.0.1:${porta}/`, { signal: AbortSignal.timeout(2000) }).then((r) => r.text()).catch(() => null), espera = async (v, ms = 8000) => { for (const f = Date.now() + ms; Date.now() < f; await dorme(100)) if (await no() === v) return true; return false; };
  const paradas = () => { try { return fs.readFileSync(path.join(p, 'dados/paradas'), 'utf8').trim().split('\n').map((x) => x.split(' ')[0]); } catch { return []; } };
  return { p, meus, paradas, versao, roda, no, espera, vigias: () => meus().filter((x) => { try { return fs.readFileSync(`/proc/${x}/cmdline`, 'utf8').includes('--vigiar'); } catch { return false; } }) };
}
// O laço da versão 0.2.0 (534d8ca), que ainda estará rodando na hora de atualizar.
const ANTIGO = `pasta="$(cd "$(dirname "\${BASH_SOURCE[0]}")/.." && pwd)"
pid="$pasta/dados/ligar.pid"; log="$pasta/dados/central.log"
if [ "$1" = "--vigiar" ]; then
  echo $$ > "$pid"; cd "$pasta" || exit 1
  trap 'kill $filho $porta 2>/dev/null; wait $filho 2>/dev/null; rm -f "$pid"; exit 0' TERM INT
  espera=5
  while :; do
    node --disable-warning=ExperimentalWarning servidor/index.js >> "$log" 2>&1 & filho=$!
    wait $filho; sleep $espera & filho=$!; wait $filho
    espera=$((espera * 2)); [ $espera -gt 300 ] && espera=300
  done
fi
`;
const semProc = !fs.existsSync('/proc/self/cwd');
test('ligar.sh: chamado duas vezes juntas (Boot e .bashrc), só uma fica, e "parar" para de verdade', { skip: semProc }, async (t) => {
  const m = await termux(t); // é uma corrida: repete para não depender da sorte
  for (let i = 0; i < 4; i++) {
    await Promise.all([m.roda(), m.roda(), m.roda()]); assert.ok(await m.espera('velha')); await dorme(300); assert.equal(m.vigias().length, 1, `vigias rodando na rodada ${i + 1}`);
    await m.roda('parar'); await dorme(300); assert.equal(await m.no(), null, 'continua respondendo depois de "parar"');
  }
});
const vigiaDe = (m) => Number(fs.readFileSync(path.join(m.p, 'dados/ligar.pid'), 'utf8'));
test('ligar.sh: o Android matou só o vigia; "reiniciar" troca a versão velha pela nova, e abrir o Termux também acerta', { skip: semProc }, async (t) => {
  const m = await termux(t); await m.roda(); assert.ok(await m.espera('velha')); process.kill(vigiaDe(m), 'SIGKILL'); await dorme(200);
  m.versao('nova'); assert.deepEqual(await m.roda('reiniciar'), { rc: 0, dito: 'Central ligada.' }); assert.equal(await m.no(), 'nova'); assert.deepEqual(m.paradas(), ['pedido', 'guardou'], 'um pedido só, e esperou guardar');
  process.kill(vigiaDe(m), 'SIGKILL'); await dorme(200); m.versao('mais nova'); assert.deepEqual(await m.roda(), { rc: 0, dito: '' }); assert.ok(await m.espera('mais nova')); assert.equal(m.vigias().length, 1); assert.deepEqual(await m.roda('parar'), { rc: 0, dito: 'Central parada.' }); assert.deepEqual(m.meus(), []); assert.match((await m.roda('parar')).dito, /já estava parada/);
});
test('ligar.sh: "reiniciar" diz se ligou, e mostra só o fim do registro novo quando não subiu', { skip: semProc }, async (t) => {
  const m = await termux(t); await m.roda(); assert.ok(await m.espera('velha')); fs.appendFileSync(path.join(m.p, 'dados/central.log'), 'linha antiga\n'); fs.writeFileSync(path.join(m.p, 'servidor/index.js'), "console.error('faltou a chave'); process.exit(1)");
  const r = await m.roda('reiniciar'); assert.equal(r.rc, 1); assert.match(r.dito, /NÃO ligou[^]*faltou a chave/); assert.doesNotMatch(r.dito, /linha antiga/); m.versao('nova'); assert.deepEqual(await m.roda('reiniciar'), { rc: 0, dito: 'Central ligada.' });
});
test('ligar.sh: atualiza com o vigia ANTIGO rodando, mesmo dobrado, sem interromper a gravação', { skip: semProc }, async (t) => {
  const m = await termux(t), sh = path.join(m.p, 'termux/ligar.sh'), novo = fs.readFileSync(sh); fs.rmSync(sh); fs.writeFileSync(sh, ANTIGO);
  for (let i = 0; i < 2; i++) spawn('setsid', ['bash', sh, '--vigiar'], { stdio: 'ignore', detached: true }).unref(); assert.ok(await m.espera('velha')); await dorme(500); assert.equal(m.vigias().length, 2);
  fs.rmSync(sh); fs.writeFileSync(sh, novo); /* como o git pull faz */ m.versao('nova'); assert.deepEqual(await m.roda('reiniciar'), { rc: 0, dito: 'Central ligada.' }); assert.equal(await m.no(), 'nova'); assert.equal(m.vigias().length, 1); assert.deepEqual(m.paradas(), ['pedido', 'guardou']);
});
test('ligar.sh: não encosta em outra central, na demonstração nem em outro node da pasta', { skip: semProc }, async (t) => {
  const m = await termux(t), outra = await termux(t); await outra.roda(); assert.ok(await outra.espera('velha')); fs.writeFileSync(path.join(m.p, 'outro.js'), 'setInterval(() => {}, 1000)'); fs.writeFileSync(path.join(m.p, 'servidor/index.js'), 'setInterval(() => {}, 1000)');
  const l = [['outro.js'], ['servidor/index.js', '--demo']].map((a) => spawn(process.execPath, a, { cwd: m.p, stdio: 'ignore' })); await dorme(300); m.versao('velha'); await m.roda(); assert.ok(await m.espera('velha')); await m.roda('reiniciar'); await m.roda('parar');
  assert.deepEqual(l.map((x) => [x.exitCode, x.signalCode]), [[null, null], [null, null]]); assert.equal(await outra.no(), 'velha');
});
test('ligar.sh: comando morto no meio não deixa a trava presa, e a central não a segura', { skip: semProc }, async (t) => {
  const m = await termux(t), dono = spawn('flock', [path.join(m.p, 'dados/ligar.trava'), 'sleep', '60'], { detached: true, stdio: 'ignore' }); await dorme(300); process.kill(-dono.pid, 'SIGKILL'); // o arquivo fica, como depois de uma queda
  const t0 = Date.now(); assert.deepEqual(await m.roda(), { rc: 0, dito: '' }); assert.ok(await m.espera('velha')); await m.roda(); await m.roda('parar'); assert.ok(Date.now() - t0 < 15000);
});

// ------------------------------------------------------------------ web/app.js e web/sw.js
test('app: aberto durante o reinício, entra sozinho quando a central volta', async (t) => {
  let fora = true; const m = await pagina(t, () => { if (fora) throw new TypeError('Failed to fetch'); return null; }); assert.match(m.tela.innerHTML, /A central não respondeu/); fora = false;
  await m.passa(180000); for (const f of m.ouve.visibilitychange) f(); for (const f of m.ouve.online || []) f(); await m.passa(5000); assert.doesNotMatch(m.tela.innerHTML, /A central não respondeu/, 'três minutos depois de a central voltar');
});
test('app: 502 do endereço dos outros celulares diz que a central está fora, não pede para entrar de novo', async (t) => {
  const m = await pagina(t, () => ({ st: 502, corpo: 'A central está desligada ou reiniciando.' })); assert.doesNotMatch(m.tela.innerHTML, /<p class="erro" role="alert"><\/p>/, 'tela de entrar sem explicação');
});
test('app: central congelada (aceita a conexão e não responde) vira mensagem, não "..." para sempre', async (t) => {
  const real = AbortSignal.timeout; AbortSignal.timeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(new DOMException('demorou', 'TimeoutError')), ms); return c.signal; }; t.after(() => { AbortSignal.timeout = real; });
  const m = await pagina(t, (r) => (r === '/api/conversa' ? new Promise(() => {}) : null)); await m.toca('dizer', 'liga a luz'); assert.match(m.fala.innerHTML, /<p>\.\.\.<\/p>/); await m.passa(180000); assert.doesNotMatch(m.fala.innerHTML, /<p>\.\.\.<\/p>/, 'três minutos depois');
});
test('sw: com a central desligada atrás do acesso.js (502), o app abre pelo cache', async () => {
  const ouve = {}, casca = { ok: true, status: 200, de: 'cache' }, ctx = vm.createContext({ URL, Promise, setTimeout, location: { origin: 'https://casa.exemplo' }, self: { addEventListener: (n, f) => { ouve[n] = f; }, skipWaiting() {}, clients: { claim() {} } }, caches: { open: async () => ({ put() {}, addAll() {} }), keys: async () => [], match: async () => casca }, fetch: async () => ({ ok: false, status: 502, clone() { return this; } }) });
  vm.runInContext(ler('web/sw.js'), ctx); let r; ouve.fetch({ request: { url: 'https://casa.exemplo/', method: 'GET' }, respondWith: (p) => { r = p; } }); assert.equal((await r).status, 200);
});
test('sw: com a central muda, o app abre pelo cache em poucos segundos; o que é da rede continua vindo dela', async (t) => {
  const ouve = {}, casca = { status: 200, de: 'cache' }, guardou = []; let rede = () => new Promise(() => {}); t.mock.timers.enable({ apis: ['setTimeout'] });
  const ctx = vm.createContext({ URL, Promise, setTimeout, location: { origin: 'https://casa.exemplo' }, self: { addEventListener: (n, f) => { ouve[n] = f; } }, caches: { open: async () => ({ put: (q) => guardou.push(q.url) }), match: async () => casca }, fetch: () => rede() }); vm.runInContext(ler('web/sw.js'), ctx);
  const pede = () => { let r; ouve.fetch({ request: { url: 'https://casa.exemplo/app.js', method: 'GET' }, respondWith: (p) => { r = p; } }); return r; }, a = pede(); t.mock.timers.tick(8000); assert.equal((await a).de, 'cache');
  rede = async () => ({ ok: true, status: 200, de: 'rede', clone() { return this; } }); assert.equal((await pede()).de, 'rede'); await new Promise((r) => { setImmediate(r); }); assert.equal(guardou.length, 1); rede = async () => { throw new TypeError('x'); }; assert.equal((await pede()).de, 'cache');
});
test('app: 502 que a própria central manda, com motivo, continua mostrando o motivo', async (t) => {
  const m = await pagina(t, (r) => (r === '/api/conversa' ? { st: 502, corpo: '{"erro":"Não consegui transcrever agora."}' } : null)); await m.toca('dizer', 'liga a luz'); assert.match(m.fala.innerHTML, /Não consegui transcrever agora/);
});
