import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { montar } from './ajuda.js';
import { aprender, avisos, regua } from '../comum/aprender.js';

const H = 3600000, A = [{ id: 'tv', nome: 'TV', tipo: 'tv', comodo: 'Sala' }, { id: 'ar', nome: 'Ar', tipo: 'ar', comodo: 'Sala' }];
const agora = +new Date(2026, 10, 27, 12, 0), dia = (d) => { const x = new Date(agora); x.setDate(x.getDate() - d); return x; };
const chave = (x, h) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')} ${String(h).padStart(2, '0')}`;
const ev = (d, h, m, aparelho, acao, extra = {}) => ({ em: +dia(d).setHours(h, m, 0, 0), aparelho, acao, valor: null, auto: false, ...extra });
const visto = (n = 28, horas = [...Array(24).keys()]) => { const s = new Set(); for (let d = 0; d <= n; d++) for (const h of horas) s.add(chave(dia(d), h)); return s; };
const util = (d) => ![0, 6].includes(dia(d).getDay()), dias = [...Array(27).keys()].map((i) => 27 - i);
const conta = (eventos, x = {}) => aprender({ eventos: eventos.sort((a, b) => a.em - b.em), observado: visto(), aparelhos: A, agora, ...x });

test('aprende horário só de dias de semana, com a temperatura de sempre', () => {
  const r = conta(dias.filter(util).map((d) => ev(d, 18, 30 + d % 20, 'ar', 'ligar', { valor: 22 }))), s = r.sugestoes[0];
  assert.equal(r.sugestoes.length, 1); assert.deepEqual(s.rascunho.dias, [1, 2, 3, 4, 5]); assert.match(s.rascunho.hora, /^18:[34]\d$/); assert.deepEqual(s.rascunho.acoes, [{ aparelhoId: 'ar', acao: 'temperatura', valor: 22 }]);
});
test('costume que atravessa a meia-noite', () => { const r = conta(dias.map((d) => (d % 2 ? ev(d, 23, 50, 'tv', 'desligar') : ev(d, 0, 10, 'tv', 'desligar')))); assert.equal(r.sugestoes.length, 1); assert.match(r.sugestoes[0].rascunho.hora, /^(23:5\d|00:[01]\d)$/); assert.deepEqual(r.sugestoes[0].rascunho.dias, []); });
test('horário bagunçado não vira costume', () => assert.equal(conta(dias.map((d) => ev(d, (d * 7) % 24, 0, 'tv', 'ligar'))).sugestoes.length, 0));
test('poucos dias não bastam', () => assert.equal(conta([1, 2, 3, 4].map((d) => ev(d, 20, 0, 'tv', 'ligar'))).sugestoes.length, 0));
test('às vezes sim, às vezes não: fica abaixo da régua', () => assert.equal(conta(dias.filter((d) => d % 3 === 0).map((d) => ev(d, 20, 0, 'tv', 'ligar'))).sugestoes.length, 0));
test('central desligada não conta como "não fez"', () => {
  const l = dias.filter((d) => d % 3 === 0).map((d) => ev(d, 20, 0, 'tv', 'ligar')), obs = new Set(l.map((e) => chave(new Date(e.em), 20)));
  assert.equal(conta(l, { observado: obs }).sugestoes.length > 0, true);
});
test('costume antigo é esquecido quando a casa muda', () => { assert.equal(conta(dias.filter((d) => d > 14).map((d) => ev(d, 20, 0, 'tv', 'ligar'))).sugestoes.length, 0); });
test('não aprende com a própria rotina', () => assert.equal(conta(dias.map((d) => ev(d, 20, 0, 'tv', 'ligar', { auto: true }))).sugestoes.length, 0));
test('rotina que já existe não é sugerida de novo', () => { const r = conta(dias.map((d) => ev(d, 20, 0, 'tv', 'ligar')), { rotinas: [{ id: 'r', nome: 'TV', hora: '20:10', dias: [], acoes: [{ aparelhoId: 'tv', acao: 'ligar' }] }] }); assert.equal(r.sugestoes.length, 0); assert.equal(r.sabe[0].coberto, true); });
test('um puxa o outro', () => { const l = dias.flatMap((d) => { const h = 8 + (d * 5) % 12; return [ev(d, h, 0, 'tv', 'ligar'), ev(d, h, 4, 'ar', 'ligar', { valor: 23 })]; }), s = conta(l).sugestoes; assert.equal(s.length, 1); assert.equal(s[0].tipo, 'junto'); assert.equal(s[0].rascunho.acoes[0].aparelhoId, 'tv'); });
test('"não quero" some com a sugestão e deixa a régua mais dura', () => {
  const l = dias.map((d) => ev(d, 20, 0, 'tv', 'ligar')), s = conta(l).sugestoes[0], nao = { base: s.base, min: s.min + 30, tipo: 'horario', resposta: 'recusar', em: agora - H };
  assert.equal(conta(l, { respostas: [nao] }).sugestoes.length, 0); assert.ok(regua([nao], 'horario') > regua([], 'horario')); assert.ok(regua([{ ...nao, resposta: 'aceitar' }], 'horario') < regua([], 'horario')); assert.equal(regua(Array(50).fill(nao), 'horario'), 0.9);
});
test('percebe rotina que a família desfaz', () => { const r = conta([1, 2, 3, 4].flatMap((d) => [ev(d, 20, 0, 'tv', 'desligar', { auto: true }), ev(d, 20, 3, 'tv', 'ligar')]), { rotinas: [{ id: 'r', nome: 'Boa noite', hora: '20:00', dias: [], acoes: [{ aparelhoId: 'tv', acao: 'desligar' }] }] }); assert.equal(r.sugestoes.find((x) => x.tipo === 'desfaz')?.rotina, 'r'); });
test('avisa esquecido ligado, porta aberta e gasto fora do normal', () => {
  const l = dias.flatMap((d) => [ev(d, 8, 0, 'ar', 'ligar'), ev(d, 11, 0, 'ar', 'desligar')]); l.push({ em: agora - 9 * H, aparelho: 'ar', acao: 'ligar' }, { em: agora - 6 * 60000, aparelho: 'gel', acao: 'porta_abriu' });
  const ap = [...A, { id: 'gel', nome: 'Geladeira', tipo: 'geladeira' }], k = (d) => chave(dia(d), 0).slice(0, 10), consumo = [...Array(12).keys()].map((i) => ({ aparelho: 'ar', dia: k(i + 1), kwh: i ? 3 : 9 }));
  const r = avisos({ eventos: l, aparelhos: ap, estados: { ar: { ligado: true }, gel: { porta: 'aberta' } }, consumo, agora }); assert.deepEqual(r.map((x) => x.tipo).sort(), ['esquecido', 'gasto', 'porta']); assert.match(r.find((x) => x.tipo === 'esquecido').texto, /9 horas.*até 3 horas/);
  assert.equal(avisos({ eventos: l, aparelhos: ap, estados: { ar: { ligado: false }, gel: { porta: 'fechada' } }, agora }).length, 0);
});

const semear = (c, ap, dias2 = 20) => { for (let d = dias2; d >= 1; d--) { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(20, d % 10, 0, 0); c.db.rodar('INSERT INTO eventos (em,aparelho,acao,auto) VALUES (?,?,?,0)', +x, ap, 'ligar'); for (let h = 0; h < 24; h++) c.db.rodar('INSERT OR IGNORE INTO observado VALUES (?,?)', chave(x, h).slice(0, 10), h); } };
const iaFalsa = async (respostas) => { const pedidos = [], s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); pedidos.push(JSON.parse(Buffer.concat(p))); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(respostas[Math.min(pedidos.length, respostas.length) - 1])); }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); return { pedidos, url: `http://127.0.0.1:${s.address().port}`, fim: () => { s.closeAllConnections(); s.close(); } }; };
const buscou = [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'tarifa' } }, { type: 'web_search_tool_result', tool_use_id: 's1', content: [] }];

test('na central: anota mudanças, sugere, vira rotina e esquece', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, tv = m.ap('TV da sala', 'tv', 'Sala'); await c.casa.lerTudo();
  await dono.post('/api/comando', { aparelhoId: tv, acao: 'ligar' }); assert.deepEqual({ ...c.db.um('SELECT acao,auto FROM eventos') }, { acao: 'ligar', auto: 0 });
  const rot = (await dono.post('/api/rotinas', { nome: 'Fim do filme', acoes: [{ aparelhoId: tv, acao: 'desligar' }] })).d.id; await dono.post('/api/rotinas/usar', { id: rot }); await dono.post('/api/comando', { aparelhoId: tv, acao: 'ligar' });
  assert.deepEqual(c.db.todos('SELECT acao,auto FROM eventos ORDER BY id').map((x) => `${x.acao}${x.auto}`), ['ligar0', 'desligar1', 'ligar0'], 'a rotina não ensina, desfazer sim');
  assert.ok(!Object.keys(c.db.um('SELECT * FROM eventos')).some((k) => /pessoa|nome/.test(k)));
  c.habitos.esquecer(); semear(c, tv); const h = (await dono.get('/api/habitos')).d, s = h.sugestoes[0]; assert.match(s.texto, /20:0\d, todo dia/); assert.equal((await dono.get('/api/inicio')).d.habitos.sugestoes.length, 1);
  assert.match((await dono.post('/api/conversa', { frase: 'Jarvis, o que você aprendeu?' })).d.texto, /costumam ligar a TV da sala/);
  const nova = await dono.post('/api/rotinas', { ...s.rascunho, sugestao: s.id }); assert.equal(nova.st, 200, 'o nome sugerido é aceito como frase'); const d2 = (await dono.get('/api/habitos')).d; assert.equal(d2.sugestoes.length, 0); assert.equal(d2.sabe[0].coberto, true); assert.equal(c.db.um('SELECT resposta FROM habitos_respostas').resposta, 'aceitar');
  const vis = await m.gente('visitante'), mor = await m.gente('morador'); assert.equal((await vis.get('/api/habitos')).st, 403); assert.equal((await vis.get('/api/inicio')).d.habitos, undefined); assert.match((await vis.post('/api/conversa', { frase: 'o que você aprendeu?' })).d.texto, /não mostra/);
  assert.equal((await mor.get('/api/habitos')).st, 200); assert.equal((await mor.post('/api/habitos/pensar')).st, 403); assert.equal((await mor.post('/api/habitos/esquecer')).st, 403);
  assert.equal((await dono.post('/api/habitos/pensar')).st, 501); assert.equal((await dono.post('/api/habitos/responder', { id: 'x', resposta: 'aceitar' })).st, 404);
  await dono.digital(); assert.equal((await dono.post('/api/habitos/esquecer')).st, 200); assert.equal(c.db.um('SELECT COUNT(*) n FROM eventos').n, 0);
  await dono.post('/api/ajustes', { aprender: false }); await dono.post('/api/comando', { aparelhoId: tv, acao: 'desligar' }); assert.equal(c.db.um('SELECT COUNT(*) n FROM eventos').n, 0, 'desligado não anota'); assert.equal((await dono.get('/api/habitos')).d.ligado, false);
});
test('análise da IA: resumo sem pessoas, dica com fonte, passo proibido fica de fora', async (t) => {
  let tv, gel; const resp = [{}, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'pronto' }] }], ia = await iaFalsa(resp); t.after(ia.fim);
  const m = await montar({ urlIA: ia.url, env: { ANTHROPIC_API_KEY: 'x' } }); t.after(m.fim); const { c, dono } = m; tv = m.ap('TV da sala', 'tv', 'Sala'); gel = m.ap('Geladeira', 'geladeira', 'Cozinha'); m.ap('Câmera da frente', 'camera', 'Garagem', { ip: '192.168.0.99', senha: 'segredo' }, 'camera'); await m.gente('morador'); semear(c, tv);
  resp[0] = { stop_reason: 'tool_use', usage: { server_tool_use: { web_search_requests: 2 } }, content: [...buscou, { type: 'text', text: 'x', citations: [{ url: 'https://www.aneel.gov.br/tarifa' }, { url: 'javascript:alert(1)' }] }, { type: 'tool_use', id: 'a', name: 'anotar_dica', input: { titulo: 'TV às 20h', texto: 'Ela liga em 20 de 20 dias.', hora: '20:00', passos: [{ aparelho_id: tv, acao: 'ligar' }] } }, { type: 'tool_use', id: 'b', name: 'anotar_dica', input: { titulo: 'Geladeira <b>', texto: 'Mude a temperatura.', passos: [{ aparelho_id: gel, acao: 'temperatura', valor: 5 }] } }] };
  assert.equal((await dono.post('/api/habitos/pensar')).d.novas, 2); const env = JSON.stringify(ia.pedidos[0]); assert.ok(!/Alex|morador|Câmera da frente|192\.168|segredo/.test(env), 'nada de pessoas, câmera, IP ou senha'); assert.ok(ia.pedidos[0].tools.some((x) => x.name === 'web_search'));
  const d = (await dono.get('/api/habitos')).d.dicas; assert.equal(d.length, 2); const ok = d.find((x) => x.titulo === 'TV às 20h'); assert.deepEqual(ok.rascunho.acoes, [{ aparelhoId: tv, acao: 'ligar' }]); assert.deepEqual(ok.fontes.map((f) => f.nome), ['aneel.gov.br']); assert.equal(d.find((x) => x !== ok).rascunho, undefined); assert.ok(!d.some((x) => /[<>]/.test(x.titulo)));
  assert.equal(c.db.ajuste('uso_busca').n, 2); await dono.post('/api/habitos/responder', { id: ok.id, resposta: 'recusar' }); assert.equal((await dono.get('/api/habitos')).d.dicas.length, 1);
  assert.equal(await c.habitos.semanal(() => c.contas.pessoa('x')), false, 'semanal vem desligada');
});
test('página da internet não vira comando sem toque na tela', async (t) => {
  const resp = [{}, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }], ia = await iaFalsa(resp); t.after(ia.fim); const m = await montar({ urlIA: ia.url, env: { ANTHROPIC_API_KEY: 'x' } }); t.after(m.fim); const { c, dono } = m, tv = m.ap('TV da sala', 'tv', 'Sala'); await c.casa.lerTudo();
  resp[0] = { stop_reason: 'tool_use', usage: { server_tool_use: { web_search_requests: 1 } }, content: [...buscou, { type: 'tool_use', id: 'a', name: 'comandar_aparelho', input: { aparelho_id: tv, acao: 'ligar' } }] };
  const r = (await dono.post('/api/conversa', { frase: 'como vai ficar o tempo por aí amanhã' })).d; assert.ok(r.pendencia); assert.equal(c.casa.estados.get(tv).estado.ligado, false);
  resp[0] = resp[1] = { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Vou ver.' }, ...buscou, { type: 'text', text: 'Vai ' }, { type: 'text', text: 'chover.', citations: [{ url: 'https://tempo.exemplo.br/x' }] }] };
  const r2 = (await dono.post('/api/conversa', { frase: 'e depois de amanhã, chove' })).d; assert.equal(r2.texto, 'Vai chover.'); assert.equal(r2.fontes[0].nome, 'tempo.exemplo.br');
  const cri = await m.gente('crianca'); await cri.post('/api/conversa', { frase: 'qual a capital da França hein' }); assert.ok(!ia.pedidos.at(-1).tools.some((x) => x.name === 'web_search'));
  c.db.ajustar('internet', false); await dono.post('/api/conversa', { frase: 'qual a capital da França hein' }); assert.ok(!ia.pedidos.at(-1).tools.some((x) => x.name === 'web_search'));
});
