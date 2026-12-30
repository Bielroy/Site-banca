// Papo de gente sem IA: gíria, carinho, desabafo, ouvir e aprender falando. Nada disso pode passar na frente de uma ordem da casa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ASSUNTOS, EXEMPLOS, assuntoDe, licao, ouvir, falar } from '../comum/papo.js';
import { montar } from './ajuda.js';

const nova = async (t, env = {}) => { const m = await montar({ env }); t.after(() => m.fim()); m.ap('TV da sala', 'tv', 'Sala'); m.ap('Luz da sala', 'luz', 'Sala'); m.c.db.ajustar('internet', false); const pessoa = m.c.contas.pessoa(m.c.contas.listar()[0].id); return { m, diz: async (frase) => (await m.c.assistente.conversar({ pessoa, frase, origem: 'voz' })).texto }; };
const SEM = /ainda não sei|sem a IA|Você quis dizer|ainda não conheço/;

test('gíria e carinho têm assunto; ordem e consulta, não', () => {
  for (const [f, id] of [['trembão', 'trembao'], ['e aí, trem bão demais sô', 'trembao'], ['cê me ama, cara?', 'ama'], ['que paia', 'paia'], ['kkkkkk', 'riso'], ['tô feliz hoje', 'feliz'], ['tô triste', 'triste'], ['você é meu amigo?', 'amigo'], ['arrumei uma namorada', 'conquista'], ['levei um fora', 'briga'], ['tmj', 'bora'], ['ninguém gosta de mim', 'sozinho']]) assert.equal(assuntoDe(f), id, f);
  for (const f of ['liga a tv', 'relaxa e liga a tv', 'que horas são', 'sim', 'não', 'para', 'como está a casa?', 'tá calor', 'toca música', 'tô com frio', 'comprei leite', 'você liga a luz?', 'quanto gastei de luz']) assert.equal(assuntoDe(f), null, f);
});
test('todo assunto tem mais de uma resposta e nenhuma repete em seguida; um ponto por exemplo', () => {
  for (const [id, , l] of ASSUNTOS) { assert.ok(l.length > 1, id); const a = falar(id, { pessoa: 'Ana Lima', sorte: () => 0 }).texto; assert.notEqual(falar(id, { pessoa: 'Ana Lima', ultima: a, sorte: () => 0 }).texto, a, id); assert.ok(!/\{v\}|Lima/.test(a), id); }
  assert.equal(fs.statSync(new URL('../modelos/sentido-pt/papo.bin', import.meta.url)).size, EXEMPLOS.length * 384, 'rode: node modelos/gerar-perguntas.mjs');
});
test('lição: os jeitos de ensinar', () => {
  assert.deepEqual(licao('quando eu falar trembão, responde bão demais'), { quando: 'trembão', diz: 'bão demais' }); assert.deepEqual(licao('a resposta é 42'), { resposta: '42' }); assert.deepEqual(licao('trembão quer dizer coisa boa'), { termo: 'trembão', quer: 'coisa boa' });
  for (const f of ['o que quer dizer paia', 'quando eu chegar, liga a luz', 'liga a tv']) assert.equal(licao(f), null, f);
});
test('ouvir: perda e coisa ruim não recebem festa', () => { assert.equal(ouvir('meu cachorro morreu hoje').tom, 'perda'); assert.equal(ouvir('meu chefe me xingou').tom, 'ruim'); assert.equal(ouvir('consegui o emprego').tom, 'bom'); });
test('conversa inteira: pergunta, ouve e volta para a casa', async (t) => {
  const { diz } = await nova(t); for (const f of ['tô triste', 'meu chefe me xingou na frente de todo mundo', 'fiquei com vergonha']) assert.doesNotMatch(await diz(f), SEM, f); assert.match(await diz('liga a luz da sala'), /Luz da sala/); assert.match(await diz('quero sumir'), /188/);
});
test('palavra nova: pede para aprender, aprende, e desiste quando o assunto muda', async (t) => {
  const { diz } = await nova(t); assert.match(await diz('xablau'), /Me ensina/); assert.match(await diz('xablau pra você também'), /Posso guardar assim/); assert.match(await diz('sim'), /Aprendi/); assert.equal(await diz('e aí, xablau mano'), 'Xablau pra você também');
  await diz('blorg'); assert.match(await diz('que horas são?'), /\d\d:\d\d/); await diz('blorg'); assert.match(await diz('deixa'), /deixa pra lá/); await diz('blorg'); assert.match(await diz('liga a luz da sala'), /Luz da sala/); assert.match(await diz('blorg'), /Me ensina/);
});
test('pergunta sem resposta vira lição; ordem da casa e senha não', async (t) => {
  const { diz } = await nova(t); assert.match(await diz('qual o nome do meu primo?'), /a resposta é/); await diz('a resposta é Lucas'); assert.equal(await diz('qual o nome do meu primo?'), 'Lucas');
  assert.match(await diz('quando eu falar liga a tv, responde não'), /já é uma ordem/); assert.match(await diz('quando eu falar segredo, responde minha senha é 1234'), /não guardo/); assert.match(await diz('liga a luz da sala'), /Luz da sala/);
});
test('o que a pessoa ensina vale mais que o papo pronto', async (t) => { const { diz } = await nova(t); await diz('quando eu falar trembão, responde fala meu patrão'); assert.equal(await diz('e aí trembão'), 'Fala meu patrão'); });
