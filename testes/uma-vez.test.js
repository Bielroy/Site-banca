// Ação certa, uma vez só: rotina, agendamento e comando não se repetem, e a central não afirma o que não viu.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { montar } from './ajuda.js';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/** Home Assistant falso: anota cada serviço chamado e quantos pedidos por aparelho andam ao mesmo tempo. */
async function haFalso(t, demora) {
  const h = { chamadas: [], juntos: {}, pico: {}, picoGeral: 0, demora, estados: {} }; let geral = 0;
  const s = http.createServer(async (q, r) => {
    const p = []; for await (const d of q) p.push(d); const c = p.length ? JSON.parse(Buffer.concat(p)) : {}, serv = q.url.split('/').pop();
    if (q.method === 'GET') return r.end(JSON.stringify({ state: h.estados[decodeURIComponent(serv)] || 'off', attributes: {} }));
    const e = c.entity_id; h.chamadas.push(`${e}.${serv}`); h.juntos[e] = (h.juntos[e] || 0) + 1; geral++; h.pico[e] = Math.max(h.pico[e] || 0, h.juntos[e]); h.picoGeral = Math.max(h.picoGeral, geral);
    await espera(h.demora[e] || 0); h.juntos[e]--; geral--; if (serv === 'turn_on') h.estados[e] = 'on'; if (serv === 'turn_off') h.estados[e] = 'off'; r.end('[]');
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); });
  h.usar = (m) => m.c.db.ajustar('home_assistant', m.c.cofre.fechar({ url: `http://127.0.0.1:${s.address().port}`, token: 'x' }, 'home_assistant'));
  h.conta = (x) => h.chamadas.filter((y) => y === x).length; return h;
}
async function tvFalsa(t, m, tv) {
  tv.teclas = []; tv.pedidos = 0;
  const h = http.createServer((q, r) => { tv.pedidos++; if (tv.muda?.()) return q.socket.destroy(); setTimeout(() => r.end(JSON.stringify({ device: { PowerState: tv.ligada ? 'on' : 'standby', wifiMac: 'aa:bb:cc:dd:ee:ff' } })), tv.demora || 0); }); await new Promise((r) => h.listen(0, '127.0.0.1', r));
  const w = new WebSocketServer({ port: 0, host: '127.0.0.1' }); await new Promise((r) => w.on('listening', r)); t.after(() => { h.closeAllConnections(); h.close(); w.close(); });
  w.on('connection', (s) => { tv.conexoes = (tv.conexoes || 0) + 1; s.send('{"event":"ms.channel.connect","data":{"token":"123"}}'); s.on('message', (d) => { const k = JSON.parse(d).params.DataOfCmd; tv.teclas.push(k); if (k === 'KEY_POWER') { tv.ligada = !tv.ligada; tv.depois?.(); } }); });
  const i = m.ap('TV', 'tv', 'Sala', { ip: '192.168.0.20' }, 'samsung-tv'); m.c.db.rodar('UPDATE aparelhos SET config=? WHERE id=?', m.c.cofre.fechar({ ip: '127.0.0.1', portaHttp: h.address().port, wsBase: `ws://127.0.0.1:${w.address().port}` }, `ap:${i}`), i); return i;
}
const comando = (m, i, acao, valor) => m.dono.post('/api/comando', { aparelhoId: i, acao, valor }).then((r) => ({ ...r.d.resultados[0], texto: r.d.texto }));

test('rotina e agendamento atrás de um aparelho lento executam uma vez só', async (t) => {
  const m = await montar(); t.after(m.fim); const h = await haFalso(t, { 'light.lenta': 300 }); h.usar(m); const { c } = m, pessoa = c.contas.listar()[0];
  const a = m.ap('Abajur', 'luz', '', { entidade: 'light.lenta' }, 'home-assistant'), b = m.ap('Som', 'som', '', { entidade: 'media_player.som' }, 'home-assistant'); h.estados['media_player.som'] = 'on';
  c.casa.salvarRotina({ nome: 'A primeira', hora: '18:00', acoes: [{ aparelhoId: a, acao: 'ligar' }] }, pessoa); c.casa.salvarRotina({ nome: 'B segunda', hora: '18:00', acoes: [{ aparelhoId: b, acao: 'volume_mais', valor: 1 }] }, pessoa);
  const seis = new Date(); seis.setHours(18, 0, 5, 0); const passadas = async (q) => { const p = c.casa.relogio(c.contas.pessoa, q); await espera(80); await Promise.all([p, c.casa.relogio(c.contas.pessoa, q)]); };
  await passadas(seis); assert.equal(h.conta('light.lenta.turn_on'), 1); assert.equal(h.conta('media_player.som.volume_up'), 1, 'rotina repetida');
  const em = +seis - 1000; c.db.rodar('INSERT INTO agenda VALUES (?,?,?,?)', '1', em, JSON.stringify([{ aparelhoId: a, acao: 'desligar' }]), pessoa.id); c.db.rodar('INSERT INTO agenda VALUES (?,?,?,?)', '2', em, JSON.stringify([{ aparelhoId: b, acao: 'volume_mais', valor: 1 }]), pessoa.id);
  await passadas(seis); assert.equal(h.conta('light.lenta.turn_off'), 1); assert.equal(h.conta('media_player.som.volume_up'), 2, 'agendamento repetido');
});
test('rotina desligada no meio da passada não roda', async (t) => {
  const m = await montar(); t.after(m.fim); const h = await haFalso(t, { 'light.lenta': 200 }); h.usar(m); const { c } = m, pessoa = c.contas.listar()[0];
  const a = m.ap('Abajur', 'luz', '', { entidade: 'light.lenta' }, 'home-assistant'), b = m.ap('Luz', 'luz', '', { entidade: 'light.b' }, 'home-assistant');
  c.casa.salvarRotina({ nome: 'A primeira', hora: '18:00', acoes: [{ aparelhoId: a, acao: 'ligar' }] }, pessoa); const r = c.casa.salvarRotina({ nome: 'B segunda', hora: '18:00', acoes: [{ aparelhoId: b, acao: 'ligar' }] }, pessoa);
  const seis = new Date(); seis.setHours(18, 0, 5, 0); const p = c.casa.relogio(c.contas.pessoa, seis); await espera(50); c.db.rodar('UPDATE rotinas SET ativa=0 WHERE id=?', r); await p; assert.equal(h.conta('light.b.turn_on'), 0);
});
test('agendamento perdido com a central fora aparece na atividade', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, luz = m.ap('Luz', 'luz'), p = c.contas.listar()[0];
  c.db.rodar('INSERT INTO agenda VALUES (?,?,?,?)', '1', Date.now() - 3600000, JSON.stringify([{ aparelhoId: luz, acao: 'ligar' }]), p.id); await c.casa.relogio(c.contas.pessoa);
  assert.equal((await c.casa.lerEstado(c.casa.aparelho(luz))).ligado, false); assert.equal(c.casa.agenda().length, 0);
  const l = (await dono.get('/api/auditoria')).d.filter((x) => x.resultado === 'perdido'); assert.equal(l.length, 1); assert.equal(l[0].nome, 'Alex'); assert.match(l[0].oque, /Luz: ligar/);
});
test('fila por aparelho: um de cada vez no mesmo, em paralelo nos outros', async (t) => {
  const m = await montar(); t.after(m.fim); const h = await haFalso(t, { 'light.a': 150, 'light.b': 150 }); h.usar(m); const a = m.ap('Luz a', 'luz', '', { entidade: 'light.a' }, 'home-assistant'), b = m.ap('Luz b', 'luz', '', { entidade: 'light.b' }, 'home-assistant');
  const r = await Promise.all([comando(m, a, 'ligar'), comando(m, a, 'ligar'), comando(m, b, 'ligar')]); assert.ok(r.every((x) => x.status === 'confirmado')); assert.equal(h.pico['light.a'], 1); assert.ok(h.picoGeral >= 2, 'aparelhos diferentes não esperam');
});
test('fila tem prazo: pedido velho desiste sem mexer em nada', async (t) => {
  const m = await montar({ prazoFila: 100 }); t.after(m.fim); const h = await haFalso(t, { 'light.a': 400 }); h.usar(m); const a = m.ap('Luz a', 'luz', '', { entidade: 'light.a' }, 'home-assistant');
  const p = comando(m, a, 'ligar'); await espera(50); const r = await comando(m, a, 'desligar'); assert.equal(r.status, 'falhou'); assert.match(r.texto, /pedido anterior/); assert.equal((await p).status, 'confirmado'); await espera(100); assert.equal(h.conta('light.a.turn_off'), 0);
  assert.equal((await comando(m, a, 'desligar')).status, 'confirmado', 'a fila anda depois');
});
test('TV: dois "desligar" juntos mandam uma tecla só', async (t) => {
  const m = await montar(); t.after(m.fim); const tv = { ligada: true, demora: 30 }, i = await tvFalsa(t, m, tv);
  const r = await Promise.all([comando(m, i, 'desligar'), comando(m, i, 'desligar')]); assert.deepEqual(tv.teclas, ['KEY_POWER']); assert.equal(tv.ligada, false); assert.ok(r.every((x) => x.status === 'confirmado'));
});
test('TV que demora a apagar: repetir "desligar" não liga de novo, e "ligar" em seguida vale', async (t) => {
  const m = await montar(); t.after(m.fim); const tv = { ligada: true }, i = await tvFalsa(t, m, tv); let voltas = 0;
  tv.depois = () => { voltas++; const vai = tv.ligada; tv.ligada = !vai; setTimeout(() => { tv.ligada = vai; }, 900); }; // recebe a tecla, mas só muda depois
  assert.equal((await comando(m, i, 'desligar')).status, 'enviado', 'ainda aparece ligada'); assert.equal((await comando(m, i, 'desligar')).status, 'confirmado'); assert.equal(voltas, 1); assert.equal(tv.ligada, false);
  await comando(m, i, 'ligar'); await comando(m, i, 'ligar'); await espera(300); assert.equal(voltas, 2); assert.equal(tv.ligada, true);
});
test('TV sem resposta: não diz que desligou o que não desligou', async (t) => {
  const m = await montar(); t.after(m.fim); const tv = { ligada: true, muda: () => true }, i = await tvFalsa(t, m, tv);
  let r = await comando(m, i, 'desligar'); assert.equal(r.status, 'enviado'); assert.match(r.texto, /TV: não respondeu.*Pode já estar desligada/); assert.ok(!/Mandei/.test(r.texto)); assert.deepEqual(tv.teclas, []);
  r = await comando(m, i, 'mudo'); assert.equal(r.status, 'falhou'); assert.match(r.texto, /não respondeu/);
  let n = 0; tv.muda = () => n++ === 0; r = await comando(m, i, 'desligar'); assert.equal(r.status, 'falhou', 'respondeu depois e segue ligada'); assert.match(r.texto, /continua ligada/); assert.deepEqual(tv.teclas, []);
  n = 0; tv.ligada = false; assert.equal((await comando(m, i, 'desligar')).status, 'confirmado', 'respondeu que está em espera');
  tv.ligada = true; tv.muda = null; tv.depois = () => { tv.muda = () => true; }; assert.equal((await comando(m, i, 'desligar')).status, 'confirmado', 'tecla enviada e a TV sumiu da rede');
});
test('costumes: uma leitura sem resposta não vira "desligou"; ausência de verdade vira', async (t) => {
  const m = await montar(); t.after(m.fim); const { c } = m, ap = c.casa.aparelho(m.ap('TV', 'tv')), T = Date.now(), on = { ligado: true }, sem = { ligado: false, semResposta: true };
  const evs = () => c.db.todos('SELECT acao,em FROM eventos ORDER BY em,id').map((e) => [e.acao, e.em - T]); let ant = on, em = T; const le = (e, s) => { const agora = T + s * 1000; c.habitos.notar(ap, ant, e, em, agora); ant = e; em = agora; };
  le(sem, 30); le(on, 60); assert.deepEqual(evs(), [], 'leitura lenta isolada');
  le(sem, 90); le(sem, 91); le(on, 120); assert.deepEqual(evs(), [], 'duas leituras coladas são o mesmo soluço');
  le(sem, 150); le(sem, 180); le(sem, 210); assert.deepEqual(evs(), [['desligar', 150000]], 'vale a hora em que sumiu'); le(on, 240); assert.deepEqual(evs().at(-1), ['ligar', 240000]);
  le(sem, 270); le({ ligado: false }, 300); assert.deepEqual(evs().at(-1), ['desligar', 300000], 'voltou respondendo que está desligada'); assert.equal(evs().length, 3);
});
