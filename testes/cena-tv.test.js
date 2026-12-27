// A receita do celular aparecendo na TV: acompanha o passo e o tempo, só para quem pode, e nada além dela.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import vm from 'node:vm';
import { WebSocketServer } from 'ws';
import { montar } from './ajuda.js';
import { FORMAS, acharCena, comandoCena, validarCena } from '../comum/cenas.js';
import { decidir, MOSTRAR } from '../comum/politica.js';
import { pintarTv } from '../comum/tv.js';
import { desenho, NOMES } from '../web/formas.js';

const bolo = acharCena('receita de bolo de cenoura');
const pega = (url, o = {}) => new Promise((ok) => { const u = new URL(url); http.get({ host: u.hostname, port: u.port, path: u.pathname + u.search, agent: false, ...o }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => ok({ st: r.statusCode, h: r.headers, b })); }).on('error', () => ok({ st: 0, b: '' })); });
/** Casa com uma TV de mentira que abre a página que a central mandar. */
async function comTv(t, opcTv = {}) {
  const tv = { url: null, teclas: [], abre: true };
  const h = http.createServer((q, r) => r.end(JSON.stringify({ device: { PowerState: 'on' } }))); await new Promise((r) => h.listen(0, '127.0.0.1', r)); const w = new WebSocketServer({ port: 0, host: '127.0.0.1' }); await new Promise((r) => w.on('listening', r)); t.after(() => { h.closeAllConnections(); h.close(); w.close(); });
  w.on('connection', (s) => { s.send('{"event":"ms.channel.connect","data":{"token":"1"}}'); s.on('message', (m) => { const d = JSON.parse(m); if (d.params.event === 'ed.apps.launch') { tv.url = d.params.data.metaTag; if (tv.abre) pega(`${tv.url}pedaco`); } else tv.teclas.push(d.params.DataOfCmd); }); });
  const m = await montar({ opcTv: { espera: 400, ...opcTv } }); t.after(m.fim); const { c } = m, i = m.ap('TV da sala', 'tv', 'Sala', { ip: '192.168.0.2' }, 'samsung-tv');
  c.db.rodar('UPDATE aparelhos SET config=? WHERE id=?', c.cofre.fechar({ ip: '127.0.0.1', meuIpTeste: '127.0.0.1', portaHttp: h.address().port, wsBase: `ws://127.0.0.1:${w.address().port}` }, `ap:${i}`), i);
  return { ...m, tv, i, ver: async () => pega(`${tv.url}pedaco`), mostrar: (x, extra = {}) => x.post('/api/cena/mostrar', { aparelhoId: i, cena: bolo, passo: 0, ...extra }), passo: async (x, vez, passo, tempo = null) => (await x.post('/api/cena/passo', { vez, passo, tempo })) };
}

test('fala: pôr e tirar a receita da TV', () => {
  for (const f of ['mostra na TV', 'Jarvis, passa pra tv', 'bota a receita na televisão', 'joga isso na tv por favor']) assert.deepEqual(comandoCena(f, bolo, 0), { tv: true }, f);
  assert.deepEqual(comandoCena('tira da tv', bolo, 0), { tv: false }); for (const f of ['mostra a câmera na tv', 'não mostra na tv', 'desliga a tv', 'mostra o gasto na tv']) assert.equal(comandoCena(f, bolo, 0), null, f);
});
test('toda forma tem desenho para a TV, leve e sem nada além de SVG', () => {
  assert.deepEqual([...FORMAS].sort(), [...NOMES].sort()); for (const f of FORMAS) { const s = desenho(f); assert.match(s, /^<svg [^>]*>(<path stroke="#\w{6}" stroke-opacity="[\d.]+" d="[M\d h-]+"\/>)+<\/svg>$/, f); assert.ok(s.length < 60000, `${f}: ${s.length}`); assert.equal(desenho(f), s, 'igual a cada volta, senão a TV redesenha à toa'); }
  for (const x of ['__proto__', 'constructor', 'nada', undefined]) assert.equal(desenho(x), '');
});
test('texto da receita sai escapado na TV', () => {
  const cena = { titulo: '<b>&"', passos: [{ texto: '<img src=x>', fala: '<script>1</script>', icone: '"><i' }] }, h = pintarTv({ oque: 'cena', cena, i: 0, figura: '', tempo: { nome: '<u>', total: 60000, fim: '"><s' } });
  assert.doesNotMatch(h, /<img|<script|<u>|<b>|<s\b/); assert.match(h, /data-fim="NaN"/);
});
test('quem pode: a mesma regra da TV, e a IA e as rotinas não ganham opção nova', () => {
  const tv = { tipo: 'tv' }, d = (papel, hora = 12) => decidir({ pessoa: { papel }, aparelho: tv, acao: 'mostrar', valor: 'cena', hora }).decisao;
  assert.deepEqual(['dono', 'morador', 'visitante', 'crianca', 'leitura', 'intruso'].map((p) => d(p)), ['sim', 'sim', 'sim', 'sim', 'nao', 'nao']); assert.equal(d('crianca', 22), 'nao'); assert.equal(MOSTRAR.includes('cena'), false);
  assert.equal(decidir({ pessoa: { papel: 'visitante' }, aparelho: tv, acao: 'mostrar', valor: 'camera' }).decisao, 'nao'); assert.equal(decidir({ pessoa: { papel: 'dono' }, aparelho: tv, acao: 'mostrar', valor: 'cena2' }).decisao, 'nao');
});

test('receita na TV acompanha o celular', async (t) => {
  const m = await comTv(t), { dono, tv, ver, i } = m;
  let r = (await m.mostrar(dono, { passo: 2 })).d; assert.equal(r.naTv, true); assert.equal(r.resultados[0].status, 'confirmado', r.texto); let v = await ver(); assert.match(v.b, /passo 3 de 13/); assert.match(v.b, /3 ovos/); assert.match(v.b, /<svg/);
  assert.equal((await dono.get('/api/inicio')).d.aparelhos.find((a) => a.id === i).estado.tela, 'cena');
  await t.test('próximo, volta e pedido atrasado', async () => {
    assert.equal((await m.passo(dono, 1, 3)).d.naTv, true); assert.match((await ver()).b, /passo 4 de 13/); await m.passo(dono, 3, 2); await m.passo(dono, 2, 9); assert.match((await ver()).b, /passo 3 de 13/, 'o atrasado não vale');
    assert.equal((await m.passo(dono, 4, 99)).st, 400); assert.equal((await m.passo(dono, 5, 'constructor')).st, 400); assert.equal((await m.passo(dono, 6, -1)).st, 400); assert.match((await ver()).b, /passo 3 de 13/);
  });
  await t.test('cronômetro: começa, segue em outro passo, não redesenha à toa e some ao cancelar', async () => {
    await m.passo(dono, 10, 7, { passo: 7, falta: 180000 }); v = await ver(); const fim = Number(/data-fim="(\d+)"/.exec(v.b)[1]); assert.ok(Math.abs(fim - Date.now() - 180000) < 3000); assert.ok(Math.abs(Number(v.h['x-agora']) - Date.now()) < 3000); assert.equal((await ver()).b, v.b);
    await m.passo(dono, 11, 8, { passo: 7, falta: 179500 }); v = await ver(); assert.match(v.b, /passo 9 de 13/); assert.match(v.b, /Bata por 3 minutos/); assert.equal(Number(/data-fim="(\d+)"/.exec(v.b)[1]), fim, 'o fim não escorrega');
    await m.passo(dono, 12, 8, { passo: 7, falta: 1e12 }); assert.ok(Number(/data-fim="(\d+)"/.exec((await ver()).b)[1]) <= Date.now() + 180000, 'nunca passa do tempo da receita');
    await m.passo(dono, 13, 8, { passo: 0, falta: 5000 }); assert.doesNotMatch((await ver()).b, /data-fim/, 'passo sem tempo não tem cronômetro'); await m.passo(dono, 14, 8); assert.doesNotMatch((await ver()).b, /data-fim/);
  });
  await t.test('a porta continua fechada para o resto', async () => {
    assert.equal((await pega(`${tv.url}pedaco`, { localAddress: '127.0.0.9' })).st, 403); assert.equal((await pega(`${tv.url}pedaco`, { headers: { host: 'mal.example' } })).st, 403); for (const x of ['api/inicio', 'quadro?id=x', 'api/cena/passo', 'comum/politica.js']) assert.equal((await pega(tv.url + x)).st, 404, x);
    assert.equal((await pega(`${tv.url}pedaco`, { method: 'POST' })).st, 403);
  });
  await t.test('outra pessoa e outro celular não mexem no passo', async () => {
    const x = await m.gente('morador'); assert.equal((await m.passo(x, 99, 0)).d.naTv, false); await x.post('/api/cena/fechar'); assert.match((await ver()).b, /passo 9 de 13/); assert.equal((await m.cliente().post('/api/cena/passo', { vez: 100, passo: 0 })).st, 401);
  });
  await t.test('fechar no celular tira da TV e fecha a porta', async () => { await dono.post('/api/cena/fechar'); assert.ok(tv.teclas.includes('KEY_EXIT')); assert.equal((await ver()).st, 0); assert.equal((await m.passo(dono, 200, 1)).d.naTv, false); });
  await t.test('sem receita aberta, "mostrar cena" explica', async () => { r = (await dono.post('/api/comando', { aparelhoId: i, acao: 'mostrar', valor: 'cena' })).d; assert.equal(r.resultados[0].status, 'falhou'); assert.match(r.texto, /Abra uma receita/); });
});
test('receita na TV: permissão, troca de tela e fim do acesso', async (t) => {
  const m = await comTv(t), { dono, ver, i } = m;
  const l = await m.gente('leitura'); let r = (await m.mostrar(l)).d; assert.equal(r.resultados[0].status, 'negado'); assert.equal(r.naTv, false); assert.equal((await m.passo(l, 1, 1)).d.naTv, false, 'negado não guarda nada');
  assert.equal((await m.mostrar(dono, { cena: { passos: [] } })).st, 400); assert.equal((await m.mostrar(dono, { passo: 50 })).st, 400);
  await m.mostrar(dono); const x = await m.gente('morador'); await x.post('/api/conversa', { frase: 'mostra o painel na tv' }); assert.equal((await m.passo(dono, 1, 1)).d.naTv, false, 'outra coisa entrou no lugar'); assert.doesNotMatch((await ver()).b, /passo 2/);
  assert.equal((await m.mostrar(x)).d.naTv, true); assert.equal((await ver()).st, 200); await dono.post('/api/pessoas/remover', { id: (await x.get('/api/inicio')).d.eu.id }); assert.equal((await ver()).st, 403); assert.equal((await ver()).st, 0);
  assert.ok(i);
});
test('receita na TV: sai sozinha no prazo, e só passo novo renova', async (t) => {
  const m = await comTv(t, { minutos: 3 / 60 }), espera = (ms) => new Promise((r) => setTimeout(r, ms)); await m.mostrar(m.dono);
  await espera(1500); await m.passo(m.dono, 1, 1); await espera(1900); assert.equal((await m.ver()).st, 200, 'renovou'); await m.passo(m.dono, 2, 1); await espera(1500); assert.equal((await m.ver()).st, 0, 'repetir o mesmo passo não segura a porta aberta'); assert.equal((await m.passo(m.dono, 3, 2)).d.naTv, false);
});
test('fechar a receita enquanto a TV ainda abre não deixa nada para trás', async (t) => {
  const m = await comTv(t, { espera: 700 }); m.tv.abre = false; const p = m.mostrar(m.dono); await new Promise((r) => setTimeout(r, 250)); const f = m.dono.post('/api/cena/fechar'), r = (await p).d; await f; assert.equal(r.naTv, false); assert.equal(r.resultados[0].status, 'falhou'); assert.equal(m.tv.url, null, 'nem mandou abrir');
});
test('página da TV: conta o tempo pela hora da central e sem JavaScript novo', async (t) => {
  const m = await comTv(t); await m.mostrar(m.dono, { passo: 7, tempo: { passo: 7, falta: 125000 } }); const js = (await pega(`${m.tv.url}tv.js`)).b; assert.doesNotMatch(js, /=>|`|\b(let|const|fetch|async)\b/);
  const v = await m.ver(), b = { innerHTML: '', getAttribute: () => /data-fim="(\d+)"/.exec(v.b)[1] }, p = { innerHTML: '', querySelector: (s) => (s === '[data-fim]' ? b : null) }; let tique; const torto = 86400000; // TV com o relógio um dia adiantado
  class X { open() {} getResponseHeader() { return v.h['x-agora']; } send() { this.status = 200; this.responseText = v.b; this.onload(); } } class D extends Date { static now() { return Date.now() + torto; } }
  vm.runInNewContext(js, { document: { getElementById: () => p }, XMLHttpRequest: X, Date: D, Number, Math, Image: class {}, setTimeout: () => {}, setInterval: (f) => { tique = f; } }); assert.match(b.innerHTML, /^2:0[3-5]$/); b.getAttribute = () => Date.now() - 5000; tique(); assert.equal(b.innerHTML, 'Deu o tempo');
});
test('emoji aparece quando não há forma, e sem nada vira lâmpada', () => { const c = validarCena({ titulo: 'x', passos: [{ fala: 'a', icone: '🍕' }] }); assert.match(pintarTv({ oque: 'cena', cena: c, i: 0, figura: '' }), /🍕/); });
