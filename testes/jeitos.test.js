// Jeitos diferentes de pedir a mesma coisa, hora em outros lugares, ensinar com confirmação e resposta que não trava esperando o aparelho.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { natural } from '../comum/jeitos.js';
import { horaDoMundo } from '../comum/hora-do-mundo.js';
import { conta } from '../comum/conta.js';
import { montar } from './ajuda.js';
test('vira o mesmo pedido, e não mexe no que é pergunta, negação ou outra lista', () => {
  for (const [a, b] of [['poderia acrescentar bananas à minha lista de compras', 'coloca bananas na lista de compras'], ['marcar consulta com o dentista amanhã às 10', 'me lembra de consulta com o dentista amanhã às 10'], ['você pode desligar a tv', 'desliga a tv'], ['quero ouvir Djavan', 'toca Djavan'], ['ativar a tomada', 'liga a tomada'], ['fala mais alto', 'aumenta o volume']]) assert.equal(natural(a), b);
  for (const f of ['por que o céu é azul', 'não quero ouvir música', 'adiciona estudar na lista de tarefas', 'agenda cheia hoje', 'como desligar a tv', 'por favor']) assert.equal(natural(f), f);
});
test('hora em outro lugar e dia da semana', () => {
  const x = new Date('2026-12-30T20:00:00Z'); assert.match(horaDoMundo('que horas são em Tóquio', x).texto, /05:00/); assert.match(horaDoMundo('que horas são em Lisboa agora', x).texto, /20:00/); assert.match(horaDoMundo('que horas são na Austrália', x).texto, /mais de um fuso/); assert.match(horaDoMundo('que horas são em Xapuri', x).texto, /Não sei o fuso/); assert.match(horaDoMundo('15 de março cai em que dia', x).texto, /segunda-feira, em 2027/); assert.match(horaDoMundo('31 de fevereiro cai em que dia', x).texto, /não existe/);
  for (const f of ['que horas são', 'que horas são aqui em casa', 'que dia é hoje']) assert.equal(horaDoMundo(f, x), null, f);
  assert.equal(conta('divide duzentos por quatro').valor, 50); assert.equal(conta('quanto é a soma de quatro e seis').valor, 10); assert.equal(conta('divide a conta por 3'), null);
});
test('um pedido novo nunca vira a resposta do anterior', async (t) => {
  const m = await montar(); t.after(m.fim); const diz = async (f) => (await m.dono.post('/api/conversa', { frase: f })).d.texto;
  assert.match(await diz('xablau'), /Me ensina/); assert.match(await diz('zuretas do norte'), /Posso guardar assim/); assert.match(await diz('não'), /não guardei/); assert.doesNotMatch(await diz('xablau'), /zuretas/i); assert.match(await diz('acrescentar leite à minha lista'), /Coloquei leite/); assert.doesNotMatch(await diz('xablau'), /leite/i);
});
test('aparelho que não confirma: responde em poucos segundos, sem dizer que ligou', async (t) => {
  const s = http.createServer((q, r) => { const vai = () => { r.setHeader('content-type', 'application/json'); r.end(q.method === 'POST' ? '[]' : JSON.stringify({ entity_id: 'light.a', state: 'off', attributes: {} })); }; if (q.method === 'POST') vai(); else setTimeout(vai, 1500).unref(); }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); t.after(() => { s.closeAllConnections(); s.close(); });
  const m = await montar(); t.after(m.fim); m.c.db.ajustar('home_assistant', m.c.cofre.fechar({ url: `http://127.0.0.1:${s.address().port}`, token: 'x' }, 'home_assistant')); m.ap('Abajur', 'luz', 'Sala', { entidade: 'light.a' }, 'home-assistant');
  const t0 = Date.now(), r = (await m.dono.post('/api/conversa', { frase: 'liga o abajur' })).d; assert.ok(Date.now() - t0 < 4500, `${Date.now() - t0} ms`); assert.equal(r.resultados[0].status, 'enviado'); assert.match(r.texto, /Mandei ligar Abajur/);
});
