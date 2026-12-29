// Os livros de receitas: achar pelo nome, pelo ingrediente e pela região, com a fonte, sem IA e sem internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { criarReceitas } from '../servidor/receitas.js';
import { montar } from './ajuda.js';

const todas = ['caseiras', 'brasil', 'japao'].flatMap((f) => JSON.parse(fs.readFileSync(new URL(`../livros/${f}.json`, import.meta.url), 'utf8')).receitas), R = criarReceitas();
test('toda receita abre pelo próprio nome, com ingredientes, preparo e fonte', () => {
  assert.ok(todas.length > 350); for (const r of todas) { assert.ok(r.i.length > 1 && r.m.length > 0, r.n); assert.doesNotMatch(JSON.stringify(r), /kcal|Utensílios utilizados|Informação nutricional|data:image|\*\*/, r.n); const h = R.falar(`receita de ${r.n}`); assert.ok(h?.cena, `${r.n} -> ${h?.texto}`); assert.ok(r.n.startsWith(h.cena.titulo.slice(0, 50)), `${r.n} -> ${h.cena.titulo}`); assert.match(h.cena.fonte, /Ministério do Meio Ambiente|Sabor do Japão|Bolos caseiros/); assert.ok(h.cena.passos.length <= 40); const nua = (t) => t.replace(/^(\d+ (?:ovo|gema|clara|banana|maçã|cenoura|batata|tomate|cebola))(?=$|[ ,])/, '$1').replace(/(ovo|gema|clara|banana|maçã|cenoura|batata|tomate|cebola)s\b/g, '$1').replace(/limões/g, 'limão').replace(/[^\p{L}\p{N}]+/gu, ''), dito = nua(h.cena.passos.map((p) => p.fala).join(' ')); for (const x of [...r.m, ...r.i.filter((y) => !y.startsWith('## '))]) assert.ok(dito.includes(nua(x)), `${r.n}: faltou ${x}`); }
});
test('por ingrediente e por região; o que não é comida não entra', () => {
  assert.match(R.falar('receita com mangaba').texto, /mangaba/); assert.match(R.falar('receita japonesa').texto, /japonesa/); assert.equal(R.falar('receita do nordeste').opcoes.length, 4); assert.ok(R.falar('como faz missoshiru').cena); assert.deepEqual(R.falar('receita de feijoada'), { nao: 'feijoada' });
  for (const f of ['ganhei receita médica', 'liga a tv', 'como faz o desmame', 'receita federal', 'que horas são', 'bom dia']) assert.equal(R.falar(f), null, f);
});
test('na conversa: escolher uma opção abre a receita; as de cor continuam na frente', async (t) => {
  const m = await montar(); t.after(m.fim); const diz = async (f) => (await m.dono.post('/api/conversa', { frase: f })).d, l = await diz('receita com mangaba'); const x = await diz(l.opcoes[1]); assert.equal(x.cena.titulo, l.opcoes[1].replace('Receita de ', '').slice(0, 60).trim()); assert.equal((await diz('receita de bolo de cenoura')).cena.passos.length, 13); assert.match((await diz('receita de feijoada')).texto, /não tenho/);
});
test('com IA ligada, prato comum mostra os do livro e oferece o tradicional', async (t) => {
  const m = await montar({ urlIA: 'http://127.0.0.1:1', env: { ANTHROPIC_API_KEY: 'x' } }); t.after(m.fim); const r = (await m.dono.post('/api/conversa', { frase: 'receita de pudim' })).d; assert.ok(!r.cena); assert.equal(r.opcoes.length, 4); assert.match(r.opcoes[3], /pudim tradicional$/);
});
test('bolo comum, com ou sem a palavra receita', () => {
  for (const s of ['limão', 'laranja', 'chocolate', 'fubá']) for (const f of [`bolo de ${s}`, `faz um bolo de ${s}`, `quero um bolo de ${s}`, `como faz bolo de ${s}`, `receita de bolo de ${s}`]) assert.equal(R.falar(f)?.cena?.titulo, `Bolo de ${s}`, f);
  for (const f of ['bolo de aniversário', 'comprei um bolo de laranja']) assert.equal(R.falar(f), null, f);
});
