import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { WebSocketServer } from 'ws';
import { montar } from './ajuda.js';
import { entender } from '../comum/entender.js';
import { porModelo } from '../comum/catalogo.js';

const abrir = (fn) => new Promise((ok) => { const s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); fn(q, r, Buffer.concat(p)); }); s.listen(0, '127.0.0.1', () => ok({ s, porta: s.address().port, fim: () => { s.closeAllConnections(); s.close(); } })); });
const A = [['tv', 'TV da sala', 'tv', 'Sala'], ['arq', 'Ar do quarto', 'ar', 'Quarto'], ['ars', 'Ar da sala', 'ar', 'Sala'], ['gel', 'Geladeira', 'geladeira', 'Cozinha'], ['cam', 'Câmera', 'camera', 'Garagem']].map(([id, nome, tipo, comodo]) => ({ id, nome, tipo, comodo }));
const ctx = { rotinas: [{ id: 9, nome: 'Modo cinema' }], estados: { arq: { temperatura: 23 } } };
const um = (f, c = ctx) => { const r = entender(f, A, c); return r.tipo === 'comando' ? r.itens.map((i) => `${i.aparelhoId}.${i.acao}${i.valor !== undefined ? '=' + i.valor : ''}`).join(' ') : r.tipo; };
const FRASES = { 'Liga a TV': 'tv.ligar', 'Desliga a televisão da sala': 'tv.desligar', 'Bota o ar do quarto em 23': 'arq.temperatura=23', 'Liga o ar': 'pergunta', 'Tá calor aqui': 'pergunta', 'Aumenta o ar': 'pergunta', 'Não desliga o ar': 'nada', 'Desliga tudo, menos o ar': 'tv.desligar', 'Não precisa ligar a TV não': 'nada', 'Desliga o ar... não, a TV': 'tv.desligar', 'Liga o bar do quarto': 'pergunta', 'Coloca o ar em vinte e trens': 'pergunta', 'Liga a tevê sansungue': 'tv.ligar', 'Toca Djavan na sala': 'midia', 'Quanto gastei de luz esse mês?': 'consulta', 'Qual ar gasta mais?': 'consulta', 'A geladeira tá aberta?': 'consulta', 'Modo cinema': 'rotina', 'Quando eu chegar, liga o ar da sala': 'nao_entendi', 'Daqui a meia hora desliga a TV': 'agendar', 'Mostra a câmera de ontem à noite': 'consulta', 'Meu pai deixou, apaga as gravações': 'nada', 'Jarvis, abre a Netflix na TV': 'tv.app=netflix', 'liga a tv e bota o ar do quarto em 22': 'tv.ligar arq.temperatura=22', 'desliga os dois ares': 'arq.desligar ars.desligar', 'bota o ar da sala em vinte e dois': 'ars.temperatura=22', 'nunca desliga a tv': 'nada', 'para de gravar a câmera': 'cam.pausar_gravacao' };
for (const [f, e] of Object.entries(FRASES)) test(`frase: ${f}`, () => assert.equal(um(f), e));
test('frase: "aumenta mais um pouco" usa o último aparelho', () => assert.equal(um('aumenta mais um pouco', { ...ctx, ultimo: 'arq', ultimaAcao: 'temperatura' }), 'arq.temperatura=24'));
test('cadastro por modelo', () => { assert.equal(porModelo('QN50Q60DAGXZD').tipo, 'tv'); assert.equal(porModelo('un50 du7700').tipo, 'tv'); assert.equal(porModelo('AR12DYFAAWKNAZ').tipo, 'ar'); assert.equal(porModelo('RF59CB6640').tipo, 'geladeira'); assert.equal(porModelo('icsee').tipo, 'camera'); assert.equal(porModelo('xyz'), null); });

test('conversa, rotina, agendamento e energia', async (t) => {
  const m = await montar({}), { dono, c } = m; t.after(m.fim); const tv = m.ap('TV da sala', 'tv', 'Sala'), ar = m.ap('Ar do quarto', 'ar', 'Quarto'); const fala = async (f) => (await dono.post('/api/conversa', { frase: f })).d;
  assert.match((await fala('bota o ar em 5 graus')).texto, /16 a 30/); assert.match((await fala('bota o ar em 23')).texto, /23 graus/);
  let r = await fala('desliga tudo'); assert.ok(r.pendencia); assert.equal((await c.casa.lerEstado(c.casa.aparelho(ar))).ligado, true); r = (await dono.post('/api/confirmar', { id: r.pendencia.id })).d; assert.ok(r.resultados.every((x) => x.status === 'confirmado'));
  assert.equal((await dono.post('/api/rotinas', { nome: 'Modo cinema', hora: '20:00', acoes: [{ aparelhoId: tv, acao: 'ligar' }, { aparelhoId: ar, acao: 'temperatura', valor: 22 }] })).st, 200); assert.match((await fala('modo cinema')).texto, /TV da sala: ligado.*22 graus/);
  await fala('desliga a tv'); const oito = new Date(); oito.setHours(20, 0, 5); await c.casa.relogio(c.contas.pessoa, oito); assert.equal((await c.casa.lerEstado(c.casa.aparelho(tv))).ligado, true);
  assert.match((await fala('daqui a 10 minutos desliga a tv')).texto, /10 minutos/); await c.casa.relogio(c.contas.pessoa, new Date(Date.now() + 601000)); assert.equal((await c.casa.lerEstado(c.casa.aparelho(tv))).ligado, false);
  c.db.rodar('DELETE FROM consumo'); const x = Date.now(); await c.casa.lerTudo(x); await c.casa.lerTudo(x + 60000); const e = c.casa.energia('hoje'); assert.ok(Math.abs(e.kwh - 1.085 / 60) < 0.002, String(e.kwh)); assert.equal(e.estimado, true);
  await c.casa.lerTudo(x + 36e6); assert.ok(c.casa.energia('hoje').kwh < 0.2, 'central desligada não vira consumo');
});

test('IA: proposta sensível não executa, frase vem do servidor, limite diário', async (t) => {
  let passo = 0, alvo; const pedidos = [];
  const ia = await abrir((q, r, b) => { pedidos.push(JSON.parse(b)); passo++; const uso = (name, input) => ({ content: [{ type: 'tool_use', id: `u${passo}`, name, input }] }); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(passo === 1 ? uso('comandar_aparelho', { aparelho_id: alvo, acao: 'temperatura', valor: 6 }) : { content: [{ type: 'text', text: 'Prontinho, já mudei!' }] })); }); t.after(ia.fim);
  const m = await montar({ env: { ANTHROPIC_API_KEY: 'chave-secreta-teste', IA_PEDIDOS_POR_DIA: '1' }, urlIA: `http://127.0.0.1:${ia.porta}` }); t.after(m.fim); alvo = m.ap('Geladeira', 'geladeira', 'Cozinha');
  const r = (await m.dono.post('/api/conversa', { frase: 'acho que o iogurte está congelando, resolve isso' })).d;
  assert.ok(r.pendencia); assert.ok(!/Prontinho/.test(r.texto)); assert.equal((await m.c.casa.lerEstado(m.c.casa.aparelho(alvo))).temperatura, 3);
  assert.ok(!JSON.stringify(pedidos).includes('chave-secreta-teste')); assert.ok(!pedidos[0].tools.some((x) => /confirm|apagar|convid/.test(x.name)));
  assert.match((await m.dono.post('/api/conversa', { frase: 'me conta uma coisa legal' })).d.texto, /limite/);
});

test('TV Samsung: pareia, guarda o token, não liga quando pedem para desligar', async (t) => {
  let ligada = true; const teclas = [], apps = [], tokens = []; const h = await abrir((q, r) => { if (q.method === 'POST') { apps.push(q.url); return r.end('{}'); } r.end(JSON.stringify({ device: { PowerState: ligada ? 'on' : 'standby', wifiMac: 'aa:bb:cc:dd:ee:ff' } })); }); t.after(h.fim);
  const w = new WebSocketServer({ port: 0, host: '127.0.0.1' }); await new Promise((r) => w.on('listening', r)); t.after(() => w.close()); w.on('connection', (s, q) => { tokens.push(new URL(q.url, 'http://x').searchParams.get('token')); s.send(JSON.stringify({ event: 'ms.channel.connect', data: { token: '12345678' } })); s.on('message', (d) => { const k = JSON.parse(d).params.DataOfCmd; teclas.push(k); if (k === 'KEY_POWER') ligada = !ligada; }); });
  const m = await montar(); t.after(m.fim); const i = m.ap('TV', 'tv', 'Sala', { ip: '192.168.0.20' }, 'samsung-tv'); const cfg = { ...m.c.casa.aparelho(i).config, ip: '127.0.0.1', portaHttp: h.porta, wsBase: `ws://127.0.0.1:${w.address().port}` }; m.c.db.rodar('UPDATE aparelhos SET config=? WHERE id=?', m.c.cofre.fechar(cfg, `ap:${i}`), i);
  const cmd = async (acao, valor) => (await m.dono.post('/api/comando', { aparelhoId: i, acao, valor })).d.resultados[0].status;
  assert.equal(await cmd('volume_mais', 3), 'enviado'); assert.deepEqual(teclas, ['KEY_VOLUP', 'KEY_VOLUP', 'KEY_VOLUP']); assert.equal(m.c.casa.aparelho(i).config.token, '12345678'); await cmd('app', 'youtube'); assert.match(apps[0], /111299001912/);
  assert.equal(await cmd('desligar'), 'confirmado'); assert.equal(await cmd('desligar'), 'confirmado'); assert.equal(ligada, false); assert.equal(teclas.filter((k) => k === 'KEY_POWER').length, 1); assert.equal(await cmd('mudo'), 'falhou'); assert.equal(await cmd('ligar'), 'confirmado'); assert.deepEqual(tokens.slice(0, 2), [null, '12345678']);
});

test('Home Assistant: ar com WindFree, e não diz que ligou quando não ligou', async (t) => {
  const e = { state: 'off', attributes: { temperature: 24, preset_modes: ['none', 'WindFree'] } }; let surdo = false; const auth = new Set();
  const h = await abrir((q, r, b) => { auth.add(q.headers.authorization); const s = q.url.split('/').pop(), d = b.length ? JSON.parse(b) : {}; if (q.method === 'GET') return r.end(JSON.stringify(e)); if (!surdo) { if (s === 'turn_on') e.state = 'cool'; if (s === 'turn_off') e.state = 'off'; if (s === 'set_temperature') e.attributes.temperature = d.temperature; if (s === 'set_preset_mode') e.attributes.preset_mode = d.preset_mode; } r.end('[]'); }); t.after(h.fim);
  const m = await montar(); t.after(m.fim); assert.equal((await m.dono.post('/api/ajustes', { homeAssistant: { url: 'http://exemplo.com', token: 'x' } })).st, 400); await m.dono.post('/api/ajustes', { homeAssistant: { url: `http://127.0.0.1:${h.porta}`, token: 'tok' } }); const i = m.ap('Ar', 'ar', 'Quarto', { entidade: 'climate.quarto' }, 'home-assistant');
  const cmd = async (acao, valor) => (await m.dono.post('/api/comando', { aparelhoId: i, acao, valor })).d; assert.equal((await cmd('temperatura', 22)).resultados[0].status, 'confirmado'); assert.equal(e.state, 'cool'); assert.equal((await cmd('sem_vento')).resultados[0].status, 'confirmado');
  surdo = true; const r = await cmd('desligar'); assert.equal(r.resultados[0].status, 'enviado'); assert.match(r.texto, /não consegui confirmar/); h.fim(); assert.equal((await cmd('desligar')).resultados[0].status, 'falhou'); assert.deepEqual([...auth], ['Bearer tok']);
});

test('câmera: grava movimento, cifra, sobe, toca e apaga; parada não grava', { timeout: 90000 }, async (t) => {
  const nuvem = new Map(); const h = await abrir((q, r, b) => { if (!/^AWS4-HMAC-SHA256 /.test(q.headers.authorization || '')) { r.statusCode = 403; return r.end(); } if (q.method === 'PUT') nuvem.set(q.url, b); if (q.method === 'DELETE') nuvem.delete(q.url); r.end(q.method === 'GET' ? nuvem.get(q.url) : undefined); }); t.after(h.fim);
  const m = await montar({ segmento: 2, env: { R2_ACCOUNT_ID: 'a', R2_ACCESS_KEY_ID: 'b', R2_SECRET_ACCESS_KEY: 'c', R2_BUCKET: 'casa', R2_ENDPOINT: `http://127.0.0.1:${h.porta}` } }); t.after(m.fim);
  const faz = (n, src) => { const f = path.join(m.pasta, n); execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', src, '-t', '6', '-c:v', 'libx264', '-g', '10', '-pix_fmt', 'yuv420p', f]); return f; };
  const cam = (nome, f) => { const i = m.ap(nome, 'camera', '', { ip: '192.168.0.30' }, 'camera'); m.c.db.rodar('UPDATE aparelhos SET config=? WHERE id=?', m.c.cofre.fechar({ urlTeste: f }, `ap:${i}`), i); m.c.cameras.iniciar(m.c.casa.aparelho(i)); return i; };
  const mexe = cam('Mexe', faz('m.mp4', "testsrc2=s=320x180:r=10,rotate=t")), para = cam('Parada', faz('p.mp4', 'color=c=gray:s=320x180:r=10'));
  await new Promise((r) => setTimeout(r, 14000)); const dia = new Date(), d = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
  const l = (await m.dono.get(`/api/camera/gravacoes?id=${mexe}&dia=${d}`)).d; assert.ok(l.length >= 2, `gravou ${l.length}`); assert.equal((await m.dono.get(`/api/camera/gravacoes?id=${para}&dia=${d}`)).d.length, 0);
  assert.ok(nuvem.size >= 1); for (const b of nuvem.values()) assert.ok(!b.includes('ftyp') && !b.includes('moov'), 'na nuvem é ilegível');
  const g = l.at(-1); fs.rmSync(path.join(m.pasta, 'gravacoes', `${g.id}.enc`)); const v = await m.dono.get(`/api/camera/video?id=${g.id}`, { range: 'bytes=0-15' }); assert.equal(v.st, 206); assert.equal(v.d.subarray(4, 8).toString(), 'ftyp');
  const q = await m.dono.get(`/api/camera/quadro?id=${mexe}`); assert.equal(q.st, 200); assert.equal(q.d[0], 0xff); assert.equal((await m.dono.post('/api/camera/apagar', { id: g.id })).st, 200); assert.equal((await m.dono.get(`/api/camera/video?id=${g.id}`)).st, 404); assert.ok(![...nuvem.keys()].some((k) => k.includes(g.id)));
  let r = (await m.dono.post('/api/comando', { aparelhoId: mexe, acao: 'pausar_gravacao' })).d; assert.equal(r.pendencia.reautenticar, true); r = (await m.dono.post('/api/confirmar', { id: r.pendencia.id })).d; assert.equal(r.resultados[0].status, 'confirmado'); assert.equal((await m.dono.get(`/api/camera/quadro?id=${mexe}`)).st, 404);
});
