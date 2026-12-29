import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { FORMAS, SEI_DE_COR, validarCena, acharCena, comandoCena, formaDaFala } from '../comum/cenas.js';
import { montar } from './ajuda.js';

test('cena: receita de cor, navegação falada e limpeza', () => {
  const c = acharCena('Jarvis, me ensina a fazer um bolo de cenoura'); assert.equal(c.passos.length, 13); assert.ok(c.passos.every((p) => FORMAS.includes(p.forma)));
  assert.equal(acharCena('como faz bolo de cenoura fit'), null); assert.equal(acharCena('não quero receita de brigadeiro'), null); assert.equal(acharCena('comi brigadeiro'), null);
  assert.deepEqual(comandoCena('próximo', c, 0), { vai: 1 }); assert.deepEqual(comandoCena('volta', c, 2), { vai: -1 }); assert.deepEqual(comandoCena('passo 8', c, 0), { para: 7 }); assert.match(comandoCena('quanto de açúcar?', c, 8).resposta, /Duas xícaras/); assert.equal(comandoCena('desliga a tv', c, 0), null); assert.equal(comandoCena('quanto gastei de luz', c, 0), null);
  const s = validarCena({ titulo: '<b>x</b>', passos: [{ fala: 'a<script>', forma: '__proto__', icone: '<img>🍕', minutos: 1e9 }, { fala: '' }, null] }); assert.doesNotMatch(JSON.stringify(s), /[<>]|__proto__|minutos|img/); assert.equal(s.passos.length, 1); assert.equal(s.passos[0].icone, '🍕');
  for (const x of [null, {}, { passos: [] }, { passos: 'a' }]) assert.equal(validarCena(x), null);
});

test('a conversa continua de um pedido para o outro', async (t) => {
  const m = await montar(); t.after(m.fim); m.ap('Ar do quarto', 'ar', 'Quarto', { inicial: { ligado: true, temperatura: 23 } }); await m.c.casa.lerTudo();
  const diz = async (f) => (await m.dono.post('/api/conversa', { frase: f })).d;
  await diz('bota o ar do quarto em 21'); assert.equal((await diz('mais um pouco')).resultados[0].valor, 20); assert.equal((await diz('repete')).texto, 'Ar do quarto: em 20 graus.');
});
test('IA: cena, frase aprendida, correção e anotações', async (t) => {
  let tv, vezes = 0; const vistos = [], usa = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: `t${vezes}`, name, input }] });
  const ia = http.createServer((q, r) => { let b = ''; q.on('data', (x) => { b += x; }); q.on('end', () => { vezes++; const d = JSON.parse(b); vistos.push(d); const u = d.messages.at(-1).content, fim = Array.isArray(u); r.end(JSON.stringify(fim ? { content: [{ type: 'text', text: 'ok' }] } : /pudim/.test(u) ? usa('explicar_em_cena', { titulo: 'Pudim', passos: [{ fala: 'Uma lata.', texto: '1 lata', forma: 'lata', segue: true }] }) : usa('comandar_aparelho', { aparelho_id: tv, acao: 'ligar' }))); }); });
  await new Promise((r) => ia.listen(0, '127.0.0.1', r)); t.after(() => { ia.closeAllConnections(); ia.close(); });
  const m = await montar({ env: { ANTHROPIC_API_KEY: 'x' }, urlIA: `http://127.0.0.1:${ia.address().port}` }); t.after(m.fim); tv = m.ap('TV da sala', 'tv', 'Sala');
  const diz = async (f, q = m.dono) => (await q.post('/api/conversa', { frase: f })).d;
  const c = await diz('receita de pudim tradicional'); assert.equal(c.cena.passos[0].forma, 'lata'); assert.equal(vezes, 1);
  await diz('bota o telão pra rodar'); assert.equal(vezes, 3); const r = await diz('bota o telão pra rodar'); assert.equal(vezes, 3, 'segunda vez não gasta IA'); assert.equal(r.resultados[0].status, 'confirmado');
  const leitura = await m.gente('leitura'); await diz('bota o telão pra rodar', leitura); assert.ok(vezes > 3, 'o jeito de falar é de cada pessoa'); assert.ok(!m.c.db.ajuste(`apelidos:${m.c.contas.listar().find((p) => p.papel === 'leitura').id}`, {})['bota o telao pra rodar'], 'pedido negado não vira apelido');
  await diz('acorda o telão da galera'); await diz('não'); const n = vezes; await diz('acorda o telão da galera'); assert.ok(vezes > n, 'corrigido, esquece');
  assert.match((await diz('Lembra que meu volume de filme é 18')).texto, /Anotado/); assert.match((await diz('o que você lembra de mim?')).texto, /volume de filme é 18/); await diz('receita de pudim tradicional'); assert.match(vistos.at(-1).system, /volume de filme/);
  assert.match((await diz('lembra que minha senha é 123')).texto, /não guardo/); await diz('esquece tudo'); await diz('sim'); assert.match((await diz('o que você lembra de mim?')).texto, /ainda não/);
});
test('o que se fala vira objeto, menos em assunto triste ou de susto', () => {
  for (const [f, x] of [['quem ganhou o futebol ontem?', 'bola'], ['me fala da Lua', 'lua'], ['receita de bolo de cenoura', 'bolo'], ['toca uma música', 'nota'], ['Obrigada!', 'coracao'], ['curiosidade sobre gatos', 'gato'], ['wi-fi caiu', 'roteador'], ['vou viajar de avião', 'aviao']]) assert.equal(formaDaFala(f), x, f);
  for (const f of ['meu gato morreu', 'cheiro de gás em casa', 'levei o cachorro no hospital', 'acidente de carro', 'na segunda-feira', 'todo mundo chegou', 'oi, tudo bem?', '', null, '<b>']) assert.equal(formaDaFala(f), '', String(f));
  const de = (p) => validarCena({ passos: [{ fala: 'a', ...p }] }).passos[0].forma; assert.equal(de({ forma: 'maçã' }), 'maca'); assert.equal(de({ forma: 'Avião' }), 'aviao'); assert.equal(de({ icone: '🍕' }), 'pizza'); assert.equal(de({ icone: '✈️' }), 'aviao'); assert.equal(de({ icone: '🦑' }), undefined, 'sem forma, fica o emoji'); assert.equal(de({ texto: '3 tomates' }), 'tomate'); assert.equal(de({ forma: 'gato', icone: '🍕' }), 'gato');
});
test('receitas e explicações de cor: completas, com forma em cada passo e com os cuidados', () => {
  const tudo = (f) => { const c = acharCena(f); assert.ok(c, f); assert.ok(c.passos.length >= 5 && c.passos.every((p) => FORMAS.includes(p.forma) && p.fala.length < 320 && p.texto.length <= 60), f); return { c, t: c.passos.map((p) => p.fala).join(' ') }; };
  for (const n of SEI_DE_COR) tudo(`receita de ${n}`); assert.match(tudo('como fazer frango na airfryer').t, /Não lave o frango cru.*74 graus.*rosado/); assert.match(tudo('receita de hambúrguer').t, /71 graus/); assert.match(tudo('como faz pipoca').t, /tampa.*4 anos/); assert.match(tudo('como cozinhar arroz').t, /duas horas/);
  const l = tudo('Jarvis, como trocar uma lâmpada?'); assert.match(l.c.passos[1].fala, /disjuntor/); assert.match(l.t, /eletricista/); assert.match(tudo('como desentupir a pia').t, /Nunca misture/); assert.match(tudo('como lavar roupa').t, /gás tóxico/);
  for (const f of ['por que chove?', 'como se forma o arco-íris', 'por que a lua muda de forma', 'como reiniciar o roteador', 'como limpar o filtro do ar-condicionado', 'como pendurar um quadro']) tudo(f);
  for (const f of ['troca a lâmpada', 'vai chover amanhã?', 'reinicia o roteador', 'receita de arroz de forno', 'não quero receita de arroz', 'limpa a casa', 'liga a lâmpada']) assert.equal(acharCena(f), null, f);
});
test('com a casa ligada, a explicação chega pela conversa e não vira comando nem previsão', async (t) => {
  const m = await montar(); t.after(m.fim); m.ap('Luz da sala', 'luz', 'Sala'); for (const [f, x] of [['como trocar uma lâmpada', 'Trocar uma lâmpada'], ['por que chove?', 'Por que chove'], ['receita de café', 'Café coado']]) { const r = (await m.dono.post('/api/conversa', { frase: f })).d; assert.equal(r.cena?.titulo, x, `${f}: ${r.texto}`); assert.ok(!r.resultados); }
});
