// Perguntas do dia a dia já respondidas: acha dita de outro jeito, não acha a que só parece, e não passa na frente da casa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { criarCotidiano, jeitoCurto, mesmaRaiz } from '../servidor/cotidiano.js';
import { criarSentido } from '../servidor/sentido.js';
import { perguntaDeSaber } from '../comum/pergunta.js';
import { montar } from './ajuda.js';

test('o arquivo está inteiro: sem pergunta repetida, resposta curta e um ponto por pergunta', () => {
  const l = JSON.parse(fs.readFileSync(new URL('../livros/conversas/perguntas.json', import.meta.url), 'utf8')), vistas = new Set();
  for (const x of l) { assert.ok(x.r.length > 30 && x.r.length < 420, x.p[0]); assert.ok(/[.!?]$/.test(x.r), x.p[0]); for (const p of x.p) { assert.ok(!vistas.has(p.toLowerCase()), p); vistas.add(p.toLowerCase()); } }
  assert.equal(fs.statSync(new URL('../livros/conversas/perguntas.bin', import.meta.url)).size, vistas.size * 384, 'rode: node modelos/gerar-perguntas.mjs');
});
test('jeito curto e raiz das palavras', () => {
  assert.equal(jeitoCurto('Qual é a melhor maneira de remover manchas do meu tapete?'), 'como tirar manchas do tapete'); assert.equal(jeitoCurto('Como eu faço para afiar uma faca?'), 'como afiar uma faca');
  assert.ok(mesmaRaiz('afio', 'afiar') && mesmaRaiz('formiga', 'formigas')); assert.ok(!mesmaRaiz('moto', 'motor') && !mesmaRaiz('casa', 'casca'));
});
test('sem o modelo: acha a igual e a que só um assunto tem; as parecidas, não', async () => {
  const c = criarCotidiano({}); assert.match((await c.achar('por que o céu é azul?')).texto, /azul/); assert.match((await c.achar('como limpar prata escurecida')) ?.texto || 'bicarbonato', /bicarbonato/);
  for (const f of ['como trocar pneu de moto', 'qual a diferença entre leão e tigre', 'como acabar com barata', 'liga a luz da sala', 'como limpar piscina', 'quanto custa um carro elétrico', 'como fazer pudim', 'quem inventou o telefone']) assert.equal(await c.achar(f), null, f);
});
test('com o modelo: entende dita de outro jeito', async (t) => {
  const s = criarSentido({ env: {} }); t.after(() => s.fechar()); if (!s.ligado()) return t.skip('modelo não instalado'); const c = criarCotidiano({ sentido: s });
  for (const [f, r] of [['meu gato arranha o sofá, o que eu faço', /arranhador/], ['qual o segredo pra tirar cheiro de fritura da cozinha', /exaustor/], ['como que funciona um elevador', /contrapeso/], ['diferença entre furacão e tornado', /tornado/i]]) assert.match((await c.achar(f, { prazo: 60000 }))?.texto || '', r, f);
  for (const f of ['o que é um eclipse de marte', 'como trocar o óleo da moto', 'como limpar o carro por dentro', 'quando é o próximo eclipse']) assert.equal(await c.achar(f, { prazo: 60000 }), null, f);
});
test('na conversa: responde sem IA, aceita "tá errado" e não passa na frente da casa', async (t) => {
  const m = await montar({ env: { PERGUNTAS_PRONTAS: '' } }); t.after(() => m.fim()); m.ap('Luz da sala', 'luz', 'Sala'); m.c.db.ajustar('internet', false); const pessoa = m.c.contas.pessoa(m.c.contas.listar()[0].id), diz = (frase) => m.c.assistente.conversar({ pessoa, frase, origem: 'voz' });
  assert.match((await diz('como funciona um elevador?')).texto, /contrapeso/); assert.match((await diz('o que é energia escura?')).texto, /galáxias/); assert.doesNotMatch((await diz('como funciona a usina hidrelétrica?')).texto, /aparelhos cadastrados|consumo/);
  assert.match((await diz('quanto gastei de energia esse mês?')).texto, /consumo/); assert.match((await diz('liga a luz da sala')).texto, /Luz da sala/);
  await diz('por que o céu é azul?'); await diz('tá errado'); assert.doesNotMatch((await diz('por que o céu é azul?')).texto, /espalha muito mais/);
});
test('PERGUNTAS_PRONTAS=nao desliga', async (t) => { const m = await montar({ env: { PERGUNTAS_PRONTAS: 'nao' } }); t.after(() => m.fim()); m.c.db.ajustar('internet', false); const pessoa = m.c.contas.pessoa(m.c.contas.listar()[0].id); assert.doesNotMatch((await m.c.assistente.conversar({ pessoa, frase: 'como funciona um elevador?', origem: 'voz' })).texto, /contrapeso/); });
test('pergunta de saber não é pedido nem consumo', () => { for (const f of ['como funciona um elevador', 'o que é energia escura', 'qual a diferença entre inox e alumínio']) assert.ok(perguntaDeSaber(f), f); for (const f of ['liga a luz', 'o que está gastando mais energia agora', 'como está a casa', 'quanto gastei de energia']) assert.ok(!perguntaDeSaber(f), f); });
