// Agentes: fichas em ordem, escolha local, só as ferramentas de cada um, passar a vez sem laço e nunca ampliar o acesso.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { montar } from './ajuda.js';
import { AGENTES, PADRAO } from '../comum/agentes.js';
import { chamado, porAssunto, soTraduz, escolherAgente } from '../comum/escolha.js';
import { MIUDOS } from '../web/formas.js';
import { pode } from '../comum/politica.js';
import { criarProvedores, partirModelo, modeloDe } from '../servidor/provedores.js';

const texto = (x) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: x }] }), usa = (...l) => ({ stop_reason: 'tool_use', content: l.map(([name, input], i) => ({ type: 'tool_use', id: `u${i}`, name, input })) });
async function ia(t, fn, env = {}) { const pedidos = [], s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); const c = JSON.parse(Buffer.concat(p)); pedidos.push(c); const x = await fn(c, pedidos.length); r.setHeader('content-type', 'application/json'); if (!x) { r.statusCode = 529; return r.end('{"error":{"type":"overloaded_error"}}'); } r.end(JSON.stringify(x)); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); }); return { pedidos, opc: { urlIA: `http://127.0.0.1:${s.address().port}`, env: { ANTHROPIC_API_KEY: 'x', ...env } } }; }
const diz = async (x, frase) => (await x.post('/api/conversa', { frase })).d, nomes = (p) => (p.tools || []).map((x) => x.name).sort();
const papel = (p) => /Agora no papel de ([^.]+)\./.exec(p.system)?.[1] || 'Casa';

test('catálogo: só os seis, fichas completas e cor que se lê no claro e no escuro', () => {
  assert.deepEqual(AGENTES.map((a) => a.id), ['casa', 'cozinha', 'entretenimento', 'guia', 'meteorologista', 'tradutor']); assert.equal(new Set(AGENTES.flatMap((a) => a.apelidos)).size, AGENTES.flatMap((a) => a.apelidos).length, 'apelido não serve a dois');
  const luz = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const a of AGENTES) { for (const k of ['nome', 'faz', 'naoFaz', 'jeito', 'apresenta', 'ferramentas', 'permissao', 'exigeIA', 'modelo', 'cor', 'objeto', 'exemplos']) assert.ok(k in a, `${a.id}.${k}`); assert.ok(MIUDOS.includes(a.objeto), a.objeto); assert.match(a.cor, /^#[0-9a-f]{6}$/); assert.ok(1.05 / (luz(a.cor) + 0.05) >= 3 && (luz(a.cor) + 0.05) / 0.06 >= 3, `${a.id} contraste`); if (a.permissao) assert.ok(pode({ papel: 'dono' }, a.permissao)); }
});
test('escolha local: pelo nome, pelo assunto e pela continuação', () => {
  for (const [f, id, resto = ''] of [['chama o tradutor', 'tradutor'], ['quero falar com o guia turístico', 'guia'], ['me passa pro chef', 'cozinha'], ['Tradutor, como se diz oi em inglês?', 'tradutor', 'como se diz oi em ingles'], ['volta para a casa', 'casa'], ['chama a cozinha e me dá uma receita', 'cozinha', 'me da uma receita'], ...AGENTES.map((a) => [`Chama o agente ${a.nome}`, a.id])]) assert.deepEqual(chamado(f), { id, resto }, f);
  for (const f of ['liga a luz da cozinha', 'chama a mãe', 'guia', 'casa', 'fala mais alto', 'passa a novela']) assert.equal(chamado(f), null, f);
  for (const [f, id] of [['traduz bom dia para francês', 'tradutor'], ['vamos praticar inglês', 'tradutor'], ['o que eu faço para o jantar', 'cozinha'], ['me dá uma sugestão de série', 'entretenimento'], ['um jogo parecido com zelda', 'entretenimento'], ['o que fazer em Salvador', 'guia'], ['vai chover em Santos', 'meteorologista'], ['inventa um apelido engraçado', null], ['me ensina a trocar o chuveiro', null], ['deixa fresquinho pra dormir', null], ['bota a tv em inglês', null]]) assert.equal(porAssunto(f), id, f);
  assert.equal(soTraduz('como se diz liga a luz em inglês'), true); assert.equal(soTraduz('coloca música para estudar inglês'), false);
  const em = 1e12, at = (id, fixo) => ({ id, fixo, em }); assert.equal(escolherAgente('e em espanhol?', at('tradutor'), em + 1000), 'tradutor'); assert.equal(escolherAgente('e em espanhol?', at('tradutor'), em + 400000), PADRAO); assert.equal(escolherAgente('inventa um apelido engraçado', at('tradutor'), em + 1000), PADRAO);
  assert.equal(escolherAgente('I like movies', at('tradutor', true), em + 1000), 'tradutor'); assert.equal(escolherAgente('me indica um filme', at('cozinha', true), em + 1000), 'entretenimento'); assert.equal(escolherAgente('oi', at('cozinha', true), em + 1e6), PADRAO, 'esfriou');
});
test('só a ficha e as ferramentas do agente ativo vão para a IA', async (t) => {
  const f = await ia(t, () => texto('pronto')), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m; c.db.ajustar('cidade', 'Santos'); const vai = async (frase) => { const r = await diz(dono, frase); return [r, f.pedidos.at(-1)]; };
  let [r, p] = await vai('inventa um apelido engraçado'); const casa = JSON.stringify(p).length; assert.equal(r.agente.id, 'casa'); assert.ok(nomes(p).includes('comandar_aparelho') && nomes(p).includes('web_search') && nomes(p).includes('passar_para') && !nomes(p).includes('prever_tempo'));
  [r, p] = await vai('traduz "avó, liga a luz" para inglês'); assert.equal(r.agente.id, 'tradutor'); assert.deepEqual(nomes(p), ['passar_para']); assert.equal(papel(p), 'Tradutor'); assert.match(p.messages.at(-1).content, /avó/, 'com acento'); assert.ok(JSON.stringify(p).length < casa * 0.6, `${JSON.stringify(p).length} de ${casa}`); for (const a of AGENTES.filter((x) => x.id !== 'tradutor')) assert.ok(!p.system.includes(a.jeito), a.id);
  [r, p] = await vai('me indica um filme de comédia'); assert.deepEqual([r.agente.id, nomes(p)], ['entretenimento', ['comandar_aparelho', 'listar_aparelhos', 'passar_para', 'web_search']]); [r, p] = await vai('receita de lasanha tradicional'); assert.deepEqual([r.agente.id, nomes(p)], ['cozinha', ['explicar_em_cena', 'passar_para', 'web_search']]); [r, p] = await vai('monta um roteiro de 3 dias no Rio'); assert.deepEqual([r.agente.id, nomes(p)], ['guia', ['passar_para', 'web_search']]);
  assert.deepEqual({ cor: r.agente.cor, objeto: r.agente.objeto, nome: r.agente.nome }, { cor: '#0d8f55', objeto: 'bussola', nome: 'Guia turístico' });
});
test('chamado pelo nome fica até mandar embora; comando da casa continua local', async (t) => {
  const f = await ia(t, () => texto('Nice! What movie?')), m = await montar(f.opc); t.after(m.fim); m.ap('Luz', 'luz', 'Sala'); let r = await diz(m.dono, 'chama o tradutor'); assert.match(r.texto, /Tradutor/); assert.equal(r.agente.id, 'tradutor'); assert.equal(f.pedidos.length, 0);
  r = await diz(m.dono, 'I like movies'); assert.equal(papel(f.pedidos.at(-1)), 'Tradutor'); assert.equal(r.humor, 'duvida'); r = await diz(m.dono, 'liga a luz'); assert.equal(r.agente.id, 'casa'); assert.equal(f.pedidos.length, 1); await diz(m.dono, 'and series too'); assert.equal(papel(f.pedidos.at(-1)), 'Tradutor');
  assert.equal((await diz(m.dono, 'volta para a casa')).agente.id, 'casa'); await diz(m.dono, 'inventa um apelido engraçado'); assert.equal(papel(f.pedidos.at(-1)), 'Casa'); assert.match((await diz(m.dono, 'quais agentes você tem?')).texto, /Cozinha.*Tradutor/);
});
test('passar a vez: segue com o outro, tem limite e não volta para quem já passou', async (t) => {
  const f = await ia(t, (c) => { const l = nomes(c).includes('passar_para') ? c.tools.find((x) => x.name === 'passar_para').input_schema.properties.agente.enum : []; return l.length ? usa(['passar_para', { agente: l.includes('guia') ? 'guia' : l[0] }]) : texto('chega de passar'); }), m = await montar(f.opc); t.after(m.fim);
  const r = await diz(m.dono, 'traduz e monta meu roteiro'); assert.equal(r.texto, 'chega de passar'); assert.equal(f.pedidos.length, 3, 'no máximo duas trocas'); const p = f.pedidos.map(papel); assert.equal(p[0], 'Tradutor'); assert.equal(p[1], 'Guia turístico'); assert.equal(new Set(p).size, 3); assert.equal(f.pedidos[2].messages.length, 1, 'quem recebe começa limpo'); assert.equal((await m.dono.get('/api/diagnostico')).d.agentes.tradutor.passou, 1);
});
test('passar para agente inventado ou proibido não funciona', async (t) => {
  const f = await ia(t, (c, n) => (typeof c.messages.at(-1).content !== 'string' ? texto('fico eu') : usa(['passar_para', { agente: n % 2 ? 'hacker' : 'meteorologista' }]))), m = await montar(f.opc); t.after(m.fim); m.c.db.ajustar('cidade', 'Santos'); const v = await m.gente('visitante');
  for (let i = 0; i < 2; i++) { const r = await diz(v, `inventa o apelido ${i} engraçado`); assert.equal(r.agente.id, 'casa'); assert.equal(r.texto, 'fico eu'); } assert.ok(!f.pedidos[0].tools.find((x) => x.name === 'passar_para').input_schema.properties.agente.enum.includes('meteorologista')); assert.match((await diz(v, 'chama o meteorologista')).texto, /não inclui/);
});
test('o agente nunca amplia o acesso, nem usa ferramenta de outro', async (t) => {
  let luz, tv; const alvo = { valor: null }, f = await ia(t, (c) => (typeof c.messages.at(-1).content !== 'string' ? texto('ok') : usa(['comandar_aparelho', { aparelho_id: alvo.valor, acao: 'ligar' }], ['consultar_energia', { periodo: 'mes' }]))), m = await montar(f.opc); t.after(m.fim); const { c } = m; luz = m.ap('Luz', 'luz', 'Sala'); tv = m.ap('TV', 'tv', 'Sala'); await c.casa.lerTudo(); const on = (i) => c.casa.estados.get(i).estado.ligado, volta = () => JSON.stringify(f.pedidos.at(-1).messages.at(-1).content);
  alvo.valor = luz; await diz(m.dono, 'traduz bonito para inglês'); assert.equal(on(luz), false); assert.match(volta(), /não mexe em aparelhos/); assert.match(volta(), /não é deste agente/);
  await diz(m.dono, 'me indica um filme aí'); assert.equal(on(luz), false, 'Entretenimento só mexe em TV e som'); alvo.valor = tv; const lei = await m.gente('leitura'); await diz(lei, 'me indica um filme aí'); assert.equal(on(tv), false, 'quem só vê continua só vendo'); await diz(m.dono, 'me indica outro filme aí'); assert.equal(on(tv), true);
});
test('quem recebe a vez não repete o que já foi feito na casa', async (t) => {
  let tv; const sobe = () => ['comandar_aparelho', { aparelho_id: tv, acao: 'volume_mais', valor: 2 }], f = await ia(t, (c, n) => (n === 1 ? usa(sobe(), ['passar_para', { agente: 'entretenimento' }]) : n === 2 ? usa(sobe()) : texto('ok'))), m = await montar(f.opc); t.after(m.fim); tv = m.ap('TV', 'tv', 'Sala', { inicial: { ligado: true, volume: 10 } }); await m.c.casa.lerTudo();
  await diz(m.dono, 'dá um grau no telão e me surpreende'); assert.equal(m.c.casa.estados.get(tv).estado.volume, 12); assert.match(f.pedidos[1].system, /Já foi feito.*volume/);
});
test('página lida por um agente continua sem mandar na casa depois de passar a vez', async (t) => {
  let tv; const f = await ia(t, (c, n) => (n === 1 ? { stop_reason: 'tool_use', usage: { server_tool_use: { web_search_requests: 1 } }, content: [{ type: 'server_tool_use', id: 's', name: 'web_search', input: { query: 'x' } }, { type: 'web_search_tool_result', tool_use_id: 's', content: [] }, { type: 'tool_use', id: 'p', name: 'passar_para', input: { agente: 'casa' } }] } : n === 2 ? usa(['comandar_aparelho', { aparelho_id: tv, acao: 'ligar' }]) : texto('ok'))), m = await montar(f.opc); t.after(m.fim); tv = m.ap('TV', 'tv', 'Sala'); await m.c.casa.lerTudo();
  const r = await diz(m.dono, 'sugere um passeio legal'); assert.ok(r.pendencia); assert.equal(r.humor, 'atento'); assert.equal(m.c.casa.estados.get(tv).estado.ligado, false);
});
test('modelo por agente, mesma cota, uso anotado por agente e provedor desconhecido avisado', async (t) => {
  const f = await ia(t, () => texto('ok'), { MODELO_IA: 'comum', MODELO_IA_TRADUTOR: 'fino', MODELO_IA_GUIA: 'outra:modelo-z', IA_PEDIDOS_POR_DIA: '3', TETO_HAIKU_USD: '50' /* modelo inventado conta como o mais caro */ }), m = await montar(f.opc); t.after(m.fim); const { c, dono } = m; await diz(dono, 'traduz casa para inglês'); assert.equal(f.pedidos[0].model, 'fino'); await diz(dono, 'inventa um apelido engraçado'); assert.equal(f.pedidos[1].model, 'comum');
  const g = await diz(dono, 'monta um roteiro de viagem'); assert.match(g.texto, /provedor/); assert.equal(f.pedidos.length, 2); await diz(dono, 'traduz mesa para inglês'); assert.match((await diz(dono, 'traduz copo para inglês')).texto, /limite/); assert.equal(f.pedidos.length, 3); assert.deepEqual(c.db.todos('SELECT agente,chamadas n FROM uso_ia_dia ORDER BY agente').map((x) => [x.agente, x.n]), [['jarvis', 1], ['jarvis:tradutor', 2]]);
  assert.deepEqual(partirModelo('claude-x'), { provedor: 'anthropic', modelo: 'claude-x' }); assert.deepEqual(partirModelo('outra:z'), { provedor: 'outra', modelo: 'z' }); assert.equal(modeloDe(AGENTES[0], {}), 'claude-haiku-5-5'); assert.deepEqual(Object.keys(criarProvedores({ env: {} })), ['anthropic', 'gemini']);
});
test('sem a chave: cada agente diz o que falta e o que ainda dá, e ninguém fica preso', async (t) => {
  const m = await montar(); t.after(m.fim); const { dono } = m; m.ap('Luz', 'luz', 'Sala'); for (const [frase, id] of [['traduz bom dia para inglês', 'tradutor'], ['chama o tradutor', 'tradutor'], ['quero viajar em julho', 'guia'], ['me indica uma série', 'entretenimento']]) { const r = await diz(dono, frase); assert.equal(r.agente.id, id, frase); assert.match(r.texto, /IA.*ainda não está ligada.*\.env/, frase); assert.equal(r.humor, 'atento'); }
  assert.match((await diz(await m.gente('morador'), 'traduz bom dia para inglês')).texto, /O dono da casa pode ligar/); assert.equal((await diz(dono, 'inventa um apelido engraçado')).agente.id, 'casa'); const c = await diz(dono, 'chama a cozinha'); assert.equal(c.agente.id, 'cozinha'); assert.ok((await diz(dono, c.sugestoes[0])).cena); assert.equal((await diz(dono, 'como se diz liga a luz em inglês')).resultados, undefined, 'tradução não acende a luz');
});
test('diagnóstico por agente sem nada pessoal', async (t) => {
  const f = await ia(t, (c, n) => (n === 1 ? texto('segredinho') : null)), m = await montar(f.opc); t.after(m.fim); await diz(m.dono, 'traduz abacaxi para inglês'); await diz(m.dono, 'traduz pitanga para inglês'); const d = (await m.dono.get('/api/diagnostico')).d; assert.deepEqual({ ...d.agentes.tradutor, em: 0 }, { pedidos: 2, acoes: 0, passou: 0, falhas: 1, em: 0, codigo: 'http_529_overloaded_error' }); assert.ok(!/abacaxi|pitanga|segredinho|Alex/.test(JSON.stringify(d)));
});
