import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { interpretar, lembrar, sugerir, apelido } from '../comum/contexto.js';
import { criarVoz } from '../servidor/voz.js';

const ap = (id, nome, tipo, comodo, estado) => ({ id, nome, tipo, comodo, estado });
const casa = () => [ap('tv', 'TV da sala', 'tv', 'Sala', { ligado: true }), ap('as', 'Ar da sala', 'ar', 'Sala', { ligado: false, temperatura: 23 }), ap('aq', 'Ar do quarto', 'ar', 'Quarto', { ligado: true, temperatura: 22 }), ap('ls', 'Luz da sala', 'luz', 'Sala', { ligado: false }), ap('lq', 'Luz do quarto', 'luz', 'Quarto', { ligado: false })];
const conversa = () => {
  const aps = casa(), mem = {};
  return { mem, aps, diz(f, agora) { const e = interpretar(f, aps, {}, mem, agora); if (e.tipo === 'comando') { lembrar(mem, e.itens, structuredClone(aps), agora); for (const i of e.itens) { const a = aps.find((x) => x.id === i.aparelhoId); if (i.acao === 'ligar') a.estado.ligado = true; if (i.acao === 'desligar') a.estado.ligado = false; if (i.acao === 'temperatura') a.estado.temperatura = i.valor; } } return e; } };
};
const um = (e) => [e.itens?.[0].aparelhoId, e.itens?.[0].acao, e.itens?.[0].valor];

test('continua a conversa sem repetir o aparelho', () => {
  const c = conversa();
  c.diz('bota o ar do quarto em 21');
  assert.deepEqual(um(c.diz('mais um pouco')), ['aq', 'temperatura', 20]);
  assert.deepEqual(um(c.diz('e na sala?')), ['as', 'temperatura', 20]);
  c.diz('aumenta o volume da tv');
  assert.deepEqual(um(c.diz('mais')), ['tv', 'volume_mais', undefined]);
  assert.deepEqual(um(c.diz('menos um pouco')), ['tv', 'volume_menos', undefined]);
});
test('cômodo: e no quarto, estou no quarto, desfazer', () => {
  const c = conversa();
  c.diz('liga a luz da sala');
  assert.deepEqual(um(c.diz('e no quarto?')), ['lq', 'ligar', undefined]);
  assert.deepEqual(um(c.diz('desfaz')), ['lq', 'desligar', undefined]);
  const d = conversa();
  assert.equal(d.diz('estou no quarto').tipo, 'nada');
  assert.deepEqual(um(d.diz('liga o ar')), ['aq', 'ligar', undefined]);
});
test('reclamações viram ajuste', () => {
  const c = conversa();
  assert.deepEqual(um(c.diz('tá quente')), ['aq', 'temperatura', 21]);
  assert.deepEqual(um(c.diz('não estou ouvindo')), ['tv', 'volume_mais', undefined]);
});
test('perguntas soltas', () => {
  const c = conversa();
  assert.match(c.diz('o que está ligado?').texto, /Ligados agora: TV da sala, Ar do quarto/);
});
test('fala solta: entende sem o nome do aparelho e não inventa pedido', () => {
  for (const [f, id, acao] of [['tira o som', 'tv', 'mudo'], ['abre o youtube', 'tv', 'app'], ['deixa a tv mais alta', 'tv', 'volume_mais'], ['abaixa um pouquinho', 'tv', 'volume_menos'], ['tá um forno aqui', 'aq', 'temperatura'], ['silencia a tv', 'tv', 'mudo'], ['quero ver um pouco de tv', 'tv', 'ligar']]) assert.deepEqual(um(conversa().diz(f)).slice(0, 2), [id, acao], f);
  for (const f of ['ontem tava muito quente', 'a comida tá quente', 'minha mãe tá com frio', 'tá frio lá fora', 'o som da festa tá alto', 'o filme do youtube é bom', 'não abre a netflix', 'quando ficar frio desliga o ar', 'toca djavan no youtube']) assert.notEqual(conversa().diz(f).tipo, 'comando', f);
});
test('apelido só guarda frase que vale em qualquer dia', () => {
  const tv = [{ aparelhoId: 'tv', acao: 'ligar' }]; assert.equal(apelido('Bota o telão pra rodar!', tv), 'bota o telao pra rodar');
  for (const f of ['liga ele', 'mais um pouco disso', 'hoje eu quero tela', 'não quero silêncio']) assert.equal(apelido(f, tv), null, f);
  assert.equal(apelido('deixa fresquinho', [{ aparelhoId: 'a', acao: 'temperatura', valor: 21 }]), null); assert.equal(apelido('ligar tudo ja', [...tv, ...tv]), null);
});
test('não age na negação nem depois que o assunto esfria', () => {
  const c = conversa();
  c.diz('liga a luz da sala', 1000);
  for (const f of ['não liga o ar', 'não desliga', 'agora não']) assert.notEqual(c.diz(f, 2000).tipo, 'comando', f);
  for (const f of ['e no quarto?', 'mais um pouco', 'desfaz']) assert.notEqual(c.diz(f, 1000 + 10 * 60000).tipo, 'comando', f);
  assert.ok(sugerir(c.mem, c.aps).includes('Desfaz'));
});

test('voz natural: só com chave, voz permitida, cota e repetição', async (t) => {
  const pedidos = [];
  const s = http.createServer((req, res) => { pedidos.push(req.url); assert.equal(req.headers['xi-api-key'], 'k'); if (req.url === '/v1/voices') return res.end(JSON.stringify({ voices: [{ voice_id: 'a', name: 'Ana', category: 'premade' }] })); res.end(Buffer.from('mp3')); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => s.close());
  const dados = {}, db = { ajuste: (k, p) => dados[k] ?? p, ajustar: (k, v) => { dados[k] = v; } }, base = `http://127.0.0.1:${s.address().port}`;
  await assert.rejects(criarVoz({ db, env: {}, base }).falar('oi'), /não está ligada/);
  const v = criarVoz({ db, env: { ELEVENLABS_API_KEY: 'k', VOZ_LETRAS_POR_DIA: '10' }, base });
  assert.equal((await v.falar('oi', '../x')).audio, Buffer.from('mp3').toString('base64'));
  await v.falar('oi', 'a'); assert.equal(pedidos.filter((u) => u.includes('text-to-speech/a')).length, 1);
  await assert.rejects(v.falar('uma frase comprida demais'), /Limite/);
});
