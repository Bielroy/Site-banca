import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { montar } from './ajuda.js';
import { entender, depoisDoNome, escolher } from '../comum/entender.js';
import { meuIp } from '../servidor/projecao.js';

const A = [['tv', 'TV da sala', 'tv', 'Sala'], ['ar', 'Ar do quarto', 'ar', 'Quarto'], ['cam', 'Câmera', 'camera', 'Garagem']].map(([id, nome, tipo, comodo]) => ({ id, nome, tipo, comodo }));
const um = (f) => { const r = entender(f, A, {}); return r.tipo === 'comando' ? r.itens.map((i) => `${i.aparelhoId}.${i.acao}${i.valor !== undefined ? '=' + i.valor : ''}`).join(' ') : r.tipo + (r.sobre ? `.${r.sobre}` : ''); };
const F = { 'aumentar volume': 'tv.volume_mais', 'mostrar a câmera na televisão': 'tv.mostrar=camera', 'mostra a câmera': 'consulta.camera', 'informar uso de energia': 'consulta.energia', 'mostra o gasto de energia na TV': 'tv.mostrar=energia', 'tira da tela': 'tv.tirar_da_tela', 'não mostra a câmera na tv': 'nada', 'daqui a 5 minutos mostra a câmera na tv': 'agendar', 'quando eu chegar mostra a câmera na tv': 'nao_entendi', 'desliga a câmera': 'cam.pausar_gravacao', 'abre o youtube na tv': 'tv.app=youtube' };
for (const [f, e] of Object.entries(F)) test(`frase: ${f}`, () => assert.equal(um(f), e));
test('nome: reconhece o chamado e ignora conversa', () => { for (const [f, e] of [['Jarvis, aumentar volume', 'aumentar volume'], ['ô Jarves liga a TV', 'liga a tv'], ['Jarvis', ''], ['aumenta o volume, Jarvis', 'aumenta o volume'], ['eu vi o Charles ontem', null], ['já vi esse filme', null]]) assert.equal(depoisDoNome(f, 'Jarvis'), e, f); assert.equal(depoisDoNome('sexta-feira liga a luz', 'Sexta Feira'), 'liga a luz'); assert.equal(depoisDoNome('mostra o painel da casa na tv', 'Casa', true), null); });
test('resposta curta escolhe a opção', () => { const o = ['Liga Ar do quarto', 'Liga Ar da sala']; assert.equal(escolher('o da sala', o), o[1]); assert.equal(escolher('ar do quarto', o), o[0]); assert.equal(escolher('ar', o), null); assert.equal(escolher('não', o), null); });
test('acha o IP deste computador na mesma rede da TV', () => assert.equal(meuIp('192.168.0.20', { a: [{ address: '100.90.1.2' }, { address: '10.0.0.4' }], b: [{ address: '192.168.0.7' }] }), '192.168.0.7'));

test('projeção na TV', async (t) => {
  let abre = true, ligada = false; const lancou = [], teclas = []; let ultima = null;
  const pega = (url, o = {}) => new Promise((ok) => { const u = new URL(url); const q = http.get({ host: u.hostname, port: u.port, path: u.pathname + u.search, agent: false, ...o }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => ok({ st: r.statusCode, b })); }); q.on('error', () => ok({ st: 0 })); });
  const h = http.createServer((q, r) => r.end(JSON.stringify({ device: { PowerState: ligada ? 'on' : 'standby', wifiMac: 'aa:bb:cc:dd:ee:ff' } }))); await new Promise((r) => h.listen(0, '127.0.0.1', r)); const w = new WebSocketServer({ port: 0, host: '127.0.0.1' }); await new Promise((r) => w.on('listening', r)); t.after(() => { h.closeAllConnections(); h.close(); w.close(); });
  w.on('connection', (s) => { s.send('{"event":"ms.channel.connect","data":{"token":"1"}}'); s.on('message', (m) => { const d = JSON.parse(m); if (d.params.event === 'ed.apps.launch') { ultima = d.params.data.metaTag; lancou.push(ultima); if (abre) pega(ultima).then(() => pega(`${ultima}pedaco`)); } else { teclas.push(d.params.DataOfCmd); if (d.params.DataOfCmd === 'KEY_POWER') ligada = !ligada; } }); });
  const m = await montar({ opcTv: { espera: 400 } }); t.after(m.fim); const { c, dono } = m, i = m.ap('TV da sala', 'tv', 'Sala', { ip: '192.168.0.2' }, 'samsung-tv'), luz = m.ap('Luz', 'luz', 'Sala', { inicial: { ligado: true } });
  c.db.rodar('UPDATE aparelhos SET config=? WHERE id=?', c.cofre.fechar({ ip: '127.0.0.1', meuIpTeste: '127.0.0.1', portaHttp: h.address().port, wsBase: `ws://127.0.0.1:${w.address().port}` }, `ap:${i}`), i);
  const fala = async (x, f) => (await x.post('/api/conversa', { frase: f })).d;

  let r = await fala(dono, 'Jarvis, mostra o gasto de energia na TV'); assert.equal(r.resultados[0].status, 'confirmado', r.texto); assert.equal(ligada, true, 'liga a TV antes'); assert.match((await pega(`${ultima}pedaco`)).b, /neste mês/); assert.equal((await dono.get('/api/inicio')).d.aparelhos.find((a) => a.id === i).estado.tela, 'energia');
  await t.test('só o IP da TV entra, e só com o endereço certo', async () => { assert.equal((await pega(`${ultima}pedaco`, { localAddress: '127.0.0.9' })).st, 403); assert.equal((await pega(`${ultima}pedaco`, { headers: { host: 'mal.example' } })).st, 403); assert.equal((await pega(`${ultima}api/inicio`)).st, 404); assert.equal((await pega(`${ultima}quadro?id=x`)).st, 404); });
  await t.test('sem câmera cadastrada, explica', async () => assert.match((await fala(dono, 'mostra a câmera na tv')).texto, /não tem câmera/));
  await t.test('quem não vê a câmera no celular não a põe na TV', async () => { const cam = m.ap('Câmera', 'camera', '', { ip: '192.168.0.9' }, 'camera'); c.cameras.parar(cam); for (const p of ['morador', 'visitante', 'crianca']) { const x = await m.gente(p); assert.equal((await x.post('/api/comando', { aparelhoId: i, acao: 'mostrar', valor: 'camera' })).d.resultados[0].status, 'negado', p); } const v = await m.gente('visitante'); assert.equal((await v.post('/api/comando', { aparelhoId: i, acao: 'mostrar', valor: 'energia' })).d.resultados[0].status, 'negado'); });
  await t.test('perdeu o acesso: a tela fecha', async () => { const x = await m.gente('morador'); abre = true; assert.equal((await fala(x, 'mostra o painel na tv')).resultados[0].status, 'confirmado'); assert.equal((await pega(`${ultima}pedaco`)).st, 200); assert.match((await pega(`${ultima}pedaco`)).b, /Luz/); await dono.post('/api/pessoas/remover', { id: (await x.get('/api/inicio')).d.eu.id }); assert.equal((await pega(`${ultima}pedaco`)).st, 403); assert.equal((await pega(`${ultima}pedaco`)).st, 0, 'porta fechada'); });
  await t.test('TV que ignora o pedido: diz como abrir, sem fingir', async () => { abre = false; r = await fala(dono, 'mostra a energia na tv'); assert.equal(r.resultados[0].status, 'enviado'); assert.match(r.texto, /navegador da TV, abra 127\.0\.0\.1:\d+/); });
  await t.test('tirar da tela fecha a porta', async () => { r = await fala(dono, 'tira da tela'); assert.equal(r.resultados[0].status, 'confirmado'); assert.ok(teclas.includes('KEY_EXIT')); assert.equal((await pega(ultima)).st, 0); });
  assert.ok(luz);
});
