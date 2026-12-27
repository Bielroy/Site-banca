// Porta para os outros celulares (Termux + Tailscale): só abre no endereço certo, só para o Tailscale, e não afrouxa nada da central.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { montar } from './ajuda.js';
import { doTailscale, lerConfig, envDoLego, criarPorta, atender } from '../termux/acesso.js';

const NOME = 'casa-teste.duckdns.org', RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), temOpenssl = spawnSync('openssl', ['version']).status === 0, sem = temOpenssl ? false : 'precisa do openssl';
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), ate = async (f) => { for (let i = 0; i < 100; i++) { if (await f()) return true; await espera(50); } return false; };
const livre = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const certo = (c, dias = 2) => { fs.mkdirSync(path.dirname(c.cert), { recursive: true }); execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-days', String(dias), '-subj', `/CN=${NOME}`, '-addext', `subjectAltName=DNS:${NOME}`, '-keyout', c.chave, '-out', c.cert], { stdio: 'ignore' }); };
async function cena(t, destino) { const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'acesso-')); t.after(() => fs.rmSync(pasta, { recursive: true, force: true })); const porta = await livre(), c = { ...lerConfig({ ORIGEM: `https://${NOME}:${porta}`, ACESSO_IP: '100.64.1.2', PORTA: String(destino) }, pasta), ip: '127.0.0.1' }; certo(c); return c; }
const pede = (c, rota, { metodo = 'GET', corpo, cab = {}, ca = fs.readFileSync(c.cert) } = {}) => new Promise((ok) => { const q = https.request({ host: c.ip, port: c.porta, servername: NOME, ca, path: rota, method: metodo, headers: { host: c.host, ...cab }, agent: false }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => ok({ st: r.statusCode, h: r.headers, b, serie: r.socket?.getPeerCertificate?.().serialNumber })); }); q.on('error', (e) => ok({ st: 0, erro: e.code })); q.end(corpo); });
const deCasa = (ip) => /127\.0\.0\.1$/.test(ip); // no teste, o "Tailscale" é este computador

test('só endereço do Tailscale vale', () => {
  for (const i of ['100.64.0.1', '100.127.255.254', '::ffff:100.100.1.2']) assert.ok(doTailscale(i), i); for (const i of ['100.63.0.1', '100.128.0.1', '192.168.0.2', '127.0.0.1', '0.0.0.0', '::', '8.8.8.8', '100.64.0.1.9', '100.64.0.300', '', null]) assert.ok(!doTailscale(i), String(i));
});
test('configuração errada não abre porta nenhuma', () => {
  const bom = { ORIGEM: `https://${NOME}:8443`, ACESSO_IP: '100.64.1.2' }; const c = lerConfig(bom, '/x'); assert.deepEqual([c.host, c.porta, c.destino, c.dns, c.cert], [`${NOME}:8443`, 8443, 8787, 'duckdns', `/x/.lego/certificates/${NOME}.crt`]);
  for (const [k, v] of [['ORIGEM', undefined], ['ORIGEM', 'http://localhost:8787'], ['ORIGEM', `http://${NOME}:8443`], ['ORIGEM', `https://${NOME}`], ['ORIGEM', 'https://100.64.1.2:8443'], ['ACESSO_IP', '0.0.0.0'], ['ACESSO_IP', '192.168.0.5'], ['ACESSO_IP', ''], ['ACESSO_DNS', '../x']]) assert.throws(() => lerConfig({ ...bom, [k]: v }), Error, `${k}=${v}`);
});
test('o lego não recebe as outras chaves da casa', () => {
  assert.deepEqual(Object.keys(envDoLego({ PATH: 'a', HOME: 'b', DUCKDNS_TOKEN_FILE: 'c', ANTHROPIC_API_KEY: 'd', R2_SECRET_ACCESS_KEY: 'e', OPENAI_API_KEY: 'f', CLOUDFLARE_DNS_API_TOKEN: 'g' }, 'duckdns')), ['PATH', 'HOME', 'DUCKDNS_TOKEN_FILE']);
});
test('entrar e usar a central pela porta nova', { skip: sem }, async (t) => {
  const porta = await livre(), origem = `https://${NOME}:${porta}`, m = await montar({ env: { ORIGEM: origem } }); t.after(m.fim); const c = await cena(t, new URL(m.base).port); c.porta = porta; c.host = `${NOME}:${porta}`; certo(c);
  const s = criarPorta(c, { aceita: deCasa }); await new Promise((r) => s.listen(c.porta, c.ip, r)); t.after(() => { s.close(); s.closeAllConnections(); });
  const post = (rota, corpo, cab = {}) => pede(c, rota, { metodo: 'POST', corpo: JSON.stringify(corpo), cab: { origin: origem, 'content-type': 'application/json', ...cab } }), cel = m.cliente().cel;
  assert.match((await pede(c, '/')).b, /Central da casa/); const codigo = m.c.contas.convidar({ papel: 'morador' }), d = JSON.parse((await post('/api/convite/desafio', { codigo })).b); assert.equal(d.rpId, NOME, 'a digital fica presa ao nome, sem a porta');
  const r = await post('/api/convite/aceitar', { codigo, nome: 'Bia', resposta: cel.criar(d, origem) }); assert.equal(r.st, 200, r.b); const ck = r.h['set-cookie'][0]; assert.match(ck, /^__Host-casa=.*HttpOnly.*Secure/); assert.equal(JSON.parse((await pede(c, '/api/inicio', { cab: { cookie: ck.split(';')[0] } })).b).eu.nome, 'Bia');
  assert.equal((await pede(c, '/api/inicio')).st, 401); assert.equal((await post('/api/entrar/desafio', {}, { origin: 'https://mal.example' })).st, 403); assert.equal((await pede(c, '/', { cab: { host: 'mal.example' } })).st, 421);
  assert.match(r.h['content-security-policy'], /default-src 'none'/); assert.ok(r.h['strict-transport-security']);
});
test('cabeçalhos: ninguém finge ser outra conta do Tailscale', { skip: sem }, async (t) => {
  let veio; const h = http.createServer((q, r) => { veio = q.headers; r.end('ok'); }); await new Promise((r) => h.listen(0, '127.0.0.1', r)); t.after(() => { h.close(); h.closeAllConnections(); }); const c = await cena(t, h.address().port), s = criarPorta(c, { aceita: deCasa }); await new Promise((r) => s.listen(c.porta, c.ip, r)); t.after(() => { s.close(); s.closeAllConnections(); });
  assert.equal((await pede(c, '/x', { cab: { 'Tailscale-User-Login': 'dono@x', 'tailscale-user-name': 'Dono', 'x-forwarded-for': '1.2.3.4' } })).b, 'ok'); assert.match(veio['tailscale-user-login'], /^ip:.*127\.0\.0\.1$/); assert.equal(veio['tailscale-user-name'], undefined); assert.equal(veio['x-forwarded-for'], undefined);
  h.close(); h.closeAllConnections(); const r = await pede(c, '/'); assert.equal(r.st, 502); assert.match(r.b, /desligada/);
});
test('quem não vem do Tailscale é cortado antes do HTTPS', { skip: sem }, async (t) => {
  const c = await cena(t, 1), s = criarPorta(c); await new Promise((r) => s.listen(c.porta, c.ip, r)); t.after(() => { s.close(); s.closeAllConnections(); }); assert.equal((await pede(c, '/')).st, 0);
});
test('certificado renovado entra sozinho; com defeito, segue o antigo', { skip: sem }, async (t) => {
  const h = http.createServer((q, r) => r.end('ok')); await new Promise((r) => h.listen(0, '127.0.0.1', r)); t.after(() => { h.close(); h.closeAllConnections(); }); const c = await cena(t, h.address().port), ditos = [], a = atender(c, { aceita: deCasa, tentar: 40, diz: (x) => ditos.push(x) }); t.after(async () => { a.parar(); await a.pronto; });
  assert.ok(await ate(() => a.aberto)); const s1 = (await pede(c, '/')).serie; certo(c, 3); assert.ok(await ate(async () => { const r = await pede(c, '/'); return r.st === 200 && r.serie !== s1; })); const ca = fs.readFileSync(c.cert); fs.writeFileSync(c.cert, 'lixo'); assert.ok(await ate(() => ditos.some((x) => /defeito/.test(x)))); assert.equal((await pede(c, '/', { ca })).st, 200); assert.ok(ditos.every((x) => !x.includes(NOME)), 'o registro não guarda o endereço');
});
test('sem certificado ou sem Tailscale, espera e tenta de novo', { skip: sem }, async (t) => {
  const c = await cena(t, 1), ditos = [], guarda = fs.readFileSync(c.cert); fs.rmSync(c.cert); const a = atender(c, { aceita: deCasa, tentar: 40, diz: (x) => ditos.push(x) }); t.after(async () => { a.parar(); await a.pronto; }); await espera(200); assert.equal(a.aberto, false); assert.equal(ditos.length, 1, 'diz uma vez só'); fs.writeFileSync(c.cert, guarda); assert.ok(await ate(() => a.aberto));
  const f = { ...c, ip: '100.64.1.2' }, d2 = [], b = atender(f, { tentar: 40, diz: (x) => d2.push(x) }); await espera(200); assert.equal(b.aberto, false); assert.match(d2.join(), /esperando o Tailscale/); b.parar(); await b.pronto;
});
test('ligar.sh: o acesso só sobe se o .env pedir, e para junto', { skip: process.platform !== 'linux' && process.platform !== 'android' ? 'só no Linux/Termux' : false }, async (t) => {
  for (const [env, quer] of [['ACESSO_IP=\n', false], ['ACESSO_IP=100.64.1.2\n', true]]) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-')), bin = path.join(d, 'bin'); for (const x of ['bin', 'termux']) fs.mkdirSync(path.join(d, x)); fs.copyFileSync(path.join(RAIZ, 'termux', 'ligar.sh'), path.join(d, 'termux', 'ligar.sh')); fs.writeFileSync(path.join(d, '.env'), env);
    fs.writeFileSync(path.join(bin, 'node'), `#!/bin/bash\ncase "$*" in *acesso.js*) n=acesso ;; *) n=central ;; esac\necho $$ > "${d}/$n"\nwhile :; do sleep 0.05; done\n`, { mode: 0o755 });
    const p = spawn('bash', [path.join(d, 'termux', 'ligar.sh'), '--vigiar'], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, stdio: 'ignore' }), saiu = new Promise((r) => p.on('exit', r)); t.after(() => { p.kill('SIGKILL'); fs.rmSync(d, { recursive: true, force: true }); });
    assert.ok(await ate(() => fs.existsSync(path.join(d, 'central')) && (!quer || fs.existsSync(path.join(d, 'acesso'))))); await espera(150); assert.equal(fs.existsSync(path.join(d, 'acesso')), quer);
    const pids = ['central', ...(quer ? ['acesso'] : [])].map((x) => Number(fs.readFileSync(path.join(d, x), 'utf8'))); p.kill('SIGTERM'); await saiu; assert.ok(await ate(() => pids.every((x) => { try { process.kill(x, 0); return false; } catch { return true; } })), 'não sobra processo');
  }
});
test('pedir o certificado: chama o lego só com o necessário', { skip: process.platform === 'win32' }, async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lego-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); fs.writeFileSync(path.join(d, 'lego'), `#!/bin/sh\necho "$@" > "${d}/args"; pwd > "${d}/onde"; env > "${d}/env"\n`, { mode: 0o755 });
  const { certificar } = await import('../termux/acesso.js'), env = { ...process.env, PATH: `${d}:${process.env.PATH}`, ANTHROPIC_API_KEY: 'segredo', DUCKDNS_TOKEN_FILE: '/x' }, velho = process.env.PATH; process.env.PATH = env.PATH; t.after(() => { process.env.PATH = velho; });
  const c = lerConfig({ ORIGEM: `https://${NOME}:8443`, ACESSO_IP: '100.64.1.2' }, path.join(d, 'acesso')); assert.equal(await certificar(c, env), true); assert.equal(fs.readFileSync(path.join(d, 'args'), 'utf8').trim(), `run --dns duckdns -d ${NOME}`); assert.match(fs.readFileSync(path.join(d, 'onde'), 'utf8'), /acesso\n$/); assert.equal(fs.statSync(path.join(d, 'acesso')).mode & 0o777, 0o700); const e = fs.readFileSync(path.join(d, 'env'), 'utf8'); assert.match(e, /DUCKDNS_TOKEN_FILE/); assert.doesNotMatch(e, /segredo/);
});
