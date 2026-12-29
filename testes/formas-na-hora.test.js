// Formas moldadas na hora: moldes, peças vindas da IA, desenho com o dedo, ajuste falado e o que fica guardado.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { montar as central } from './ajuda.js';
import { NOMES_MOLDE, moldeDaFala, ajustar } from '../comum/moldes.js';
import { validarObjeto, MAX_PECAS } from '../comum/pecas.js';
import { validarCena, acharCena, objetoDaFala } from '../comum/cenas.js';
import { montar } from '../web/montar.js';
import { desenho } from '../web/formas.js';

const bom = (o) => { const f = montar(o); assert.ok(f.l.length >= 200 && f.l.length < 3600, `${o.nome}: ${f.l.length}`); for (const p of f.l) assert.ok(p.every(Number.isFinite), o.nome); assert.ok(f.l.every((p) => Math.abs(p[0]) < 1.3 && Math.abs(p[1]) < 1.3), `${o.nome} não cabe`); return f; };
test('todo molde monta, cabe na tela e não passa do número de bolinhas', () => { assert.ok(NOMES_MOLDE.length > 140); for (const n of NOMES_MOLDE) bom(moldeDaFala(n)); });
test('a fala muda as medidas', () => {
  assert.equal(moldeDaFala('cachorro de seis patas').base.m.patas, 6); assert.equal(moldeDaFala('dragão de três cabeças').base.m.cabecas, 3); assert.ok(moldeDaFala('gato com asas').base.m.asas > 0); assert.equal(moldeDaFala('gato de botas'), null); assert.equal(moldeDaFala('mostra a tv'), null);
  const g = moldeDaFala('girafa'); assert.ok(ajustar(g, 'pescoço maior').base.m.pescoco > g.base.m.pescoco); assert.ok(ajustar(g, 'mais alta').escala[1] > 1); assert.equal(ajustar(moldeDaFala('dragão'), 'sem asas').base.m.asas, 0); assert.equal(ajustar(g, 'que horas são'), null);
  let o = g; for (let i = 0; i < 40; i++) o = ajustar(o, 'mais alta') || o; bom(o); // pedir sem parar não quebra
});
test('peça de fora: só passa número e nome conhecido, com limite', () => {
  assert.equal(validarObjeto(null), null); assert.equal(validarObjeto({ pecas: [{ f: 'script' }] }), null); assert.equal(validarObjeto({ pecas: 'x' }), null);
  const o = validarObjeto({ nome: '<img src=x onerror=alert(1)>', extra: 1, pecas: [...Array(200)].map(() => ({ f: 'bola', x: 1e99, l: 'NaN', a: Infinity, cor: 'url(x)', mexe: 'eval', onclick: 'x', __proto__: { z: 3 } })) }); assert.equal(o.pecas.length, MAX_PECAS); assert.doesNotMatch(JSON.stringify(o), /[<>]|eval|url|onclick|extra/); assert.equal(o.pecas[0].x, 20); bom({ ...o, pecas: [{ f: 'bola' }] });
  bom(validarObjeto({ nome: 'cheio', pecas: Array.from({ length: 48 }, (_, i) => ({ f: ['bola', 'caixa', 'aro', 'cone'][i % 4], x: i / 9, y: i % 5, repete: 24, espelha: 'xz', mexe: 'gira' })) }));
  for (const p of [{ f: 'tubo', pts: [[0, 0, 0], [0, 0, 0]] }, { f: 'recorte', pts: [[0, 0], [0, 0], [0, 0]] }, { f: 'caixa', l: 0, a: 0, p: 0 }, { f: 'torno', pts: [[0, 0], [0, 0]] }]) for (const x of montar(validarObjeto({ nome: 'nada', pecas: [p] })).l) assert.ok(x.every(Number.isFinite), p.f);
});
test('explicação: nome de molde, objeto da IA e fases do vulcão', () => {
  const c = validarCena({ titulo: 'X', objetos: [{ nome: 'coração por dentro', pecas: [{ f: 'bola' }, { f: 'tubo', pts: [[0, 0, 0], [0, 1, 0]] }] }], passos: [{ fala: 'a', forma: 'girafa com asas' }, { fala: 'b', forma: 'coração por dentro' }, { fala: 'c', forma: 'panela' }] });
  assert.ok(c.passos[0].forma.base.m.asas); assert.equal(c.passos[1].forma.pecas.length, 2); assert.equal(c.passos[2].forma, 'panela'); assert.deepEqual(validarCena(JSON.parse(JSON.stringify(c))).passos[1].forma, c.passos[1].forma, 'passa duas vezes sem mudar');
  for (const f of ['como funciona um vulcão', 'o que é um átomo', 'como acontece um eclipse', 'o que é DNA', 'como funciona um ímã']) { const x = acharCena(f); assert.ok(x, f); for (const p of x.passos) { assert.ok(p.forma, `${f}: ${p.texto}`); assert.match(desenho(p.forma), /^<svg [^>]+>(<path [^>]+>)+<\/svg>$/); } }
  assert.equal(objetoDaFala('me fala da girafa').nome, 'girafa'); assert.equal(objetoDaFala('como funciona o banco'), null); assert.equal(objetoDaFala('quem morreu no castelo'), null);
});
async function comIA(t, responde) { const vistos = [], s = http.createServer((q, r) => { let b = ''; q.on('data', (x) => { b += x; }); q.on('end', () => { const d = JSON.parse(b); vistos.push(d); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'montar_forma', input: responde(vistos.length) }], usage: { input_tokens: 10, output_tokens: 10 } })); }); }); await new Promise((r) => { s.listen(0, '127.0.0.1', r); }); t.after(() => { s.closeAllConnections(); s.close(); }); const m = await central({ urlIA: `http://127.0.0.1:${s.address().port}`, env: { ANTHROPIC_API_KEY: 'x' } }); t.after(m.fim); return { ...m, vistos, diz: async (f, q = m.dono) => (await q.post('/api/conversa', { frase: f })).d }; }
test('sem molde: a IA monta uma vez, fica guardado e o conserto leva só o objeto', async (t) => {
  const m = await comIA(t, (n) => ({ nome: 'xilofone', pecas: [{ f: 'caixa', l: 2, a: 0.1, p: 1 }, { f: 'caixa', y: n, l: 0.1, a: 0.1, p: 1 }] })); m.ap('Ar da Penélope', 'ar', 'Quarto');
  const r = await m.diz('desenha um xilofone'); assert.equal(r.forma.pecas.length, 2); assert.equal(m.vistos.length, 1); assert.doesNotMatch(JSON.stringify(m.vistos[0]), /Alex|Pen[eé]lope/); assert.equal((await m.diz('desenha um xilofone')).forma.pecas.length, 2); assert.equal(m.vistos.length, 1, 'a segunda vez não chama a IA');
  await m.diz('ficou errado'); assert.equal(m.vistos.length, 2); assert.equal((await m.dono.get('/api/formas')).d.formas.length, 1); const outra = await m.gente('morador'); assert.equal((await outra.get('/api/formas')).d.formas.length, 0);
  assert.ok((await m.diz('mostra uma girafa')).forma.base); assert.equal(m.vistos.length, 2, 'molde não gasta IA');
});
test('IA devolveu lixo ou não existe: diz isso e oferece o desenho', async (t) => {
  const m = await comIA(t, () => ({ nome: 'x', pecas: [{ f: 'nada' }] })), r = await m.diz('desenha um xilofone'); assert.equal(r.esboco, 'xilofone'); assert.equal(r.forma, undefined); const s = await central(); t.after(s.fim); assert.equal((await s.dono.post('/api/conversa', { frase: 'desenha um xilofone' })).d.esboco, 'xilofone');
});
test('desenho com o dedo: guarda, mostra quando pede e apaga', async (t) => {
  const m = await central(); t.after(m.fim); const objeto = { nome: 'Foguinho', pecas: [{ f: 'recorte', pts: [[0, 0], [1, 0], [0.5, 1]] }] }; assert.equal((await m.dono.post('/api/formas', { objeto })).st, 200); assert.equal((await m.dono.post('/api/formas', { objeto: { nome: '', pecas: [] } })).st, 400);
  assert.equal((await m.dono.post('/api/conversa', { frase: 'mostra o foguinho' })).d.forma.nome, 'Foguinho'); const i = (await m.dono.get('/api/formas')).d.formas[0].id, outra = await m.gente('morador'); assert.equal((await outra.post('/api/formas/apagar', { id: i })).st, 404); assert.equal((await m.dono.post('/api/formas/apagar', { id: i })).st, 200);
});
test('formas não atropelam a casa', async (t) => {
  const m = await central(); t.after(m.fim); m.ap('TV da sala', 'tv', 'Sala'); const diz = async (f) => (await m.dono.post('/api/conversa', { frase: f })).d; await diz('liga a tv da sala'); const v = await diz('aumenta o volume'); assert.ok(!v.forma?.pecas); for (const f of ['mostra a tv', 'faz um café', 'faz uma lista', 'mostra a câmera', 'faz um bolo de cenoura']) assert.ok(!(await diz(f)).fica, f);
  await diz('mostra uma girafa'); const r = await diz('desliga a tv da sala'); assert.ok(r.resultados?.length); assert.ok(!r.fica);
});
test('contexto: a mesma ideia cai na mesma forma, e a medida não engana', async () => {
  const { formaDoPreparo, formaDoPrato, formaDosIngredientes, formaDoTexto } = await import('../comum/combina.js'), { pelaChave } = await import('../comum/moldes.js'), { FORMAS, formaDaFala, formaDoMomento } = await import('../comum/cenas.js'), so = (x) => (x.juntos ? x.juntos[0] : x);
  for (const f of ['Refogue a cebola', 'Doure o alho no óleo', 'Saltear os legumes']) assert.equal(so(formaDoPreparo(f)), 'm:refogar', f); for (const f of ['Assar em forno por 30 minutos', 'Misture tudo e asse']) assert.equal(formaDoPreparo(f), 'forno', f);
  assert.deepEqual(formaDosIngredientes(['2 colheres de café de sal', '1 xícara de chá de mangaba', '3 ovos']).juntos, ['sal', 'm:mangaba', 'ovos']); assert.equal(formaDaFala('duas colheres de chá de sal'), ''); assert.equal(formaDoPrato('Queijo coalho com geleia de umbu'), 'queijo'); assert.equal(formaDoPrato('Mousse de pitanga'), 'm:mousse');
  assert.equal(formaDoTexto('o ralo da pia entupiu'), 'm:desentupidor'); assert.equal(formaDoMomento('estou sentindo cheiro de gás'), ''); assert.equal(formaDoTexto('qual a capital da França'), '');
  const fonte = (await import('node:fs')).readFileSync(new URL('../comum/combina.js', import.meta.url), 'utf8'); for (const [, k] of fonte.matchAll(/^((?:m:)?[a-z0-9 ]+): /gm)) assert.ok(k.startsWith('m:') ? pelaChave(k.slice(2)) : FORMAS.includes(k), `não existe: ${k}`);
  assert.match(desenho({ juntos: ['m:refogar', 'm:cebola'] }), /^<svg/); assert.match(desenho('m:pudim'), /^<svg/); assert.equal(desenho('m:naoexiste'), '');
});
test('receitas: quase nenhum passo fica com forma genérica e o último mostra o prato', async () => {
  const { criarReceitas } = await import('../servidor/receitas.js'), fs = await import('node:fs'), R = criarReceitas(); let n = 0, g = 0; for (const a of ['brasil', 'japao']) for (const r of JSON.parse(fs.readFileSync(new URL(`../livros/${a}.json`, import.meta.url), 'utf8')).receitas) for (const p of R.falar(`receita de ${r.n}`).cena.passos) { n++; assert.ok(p.forma, `${r.n}: ${p.fala}`); if (['panela', 'tigela', 'prato'].includes(p.forma)) g++; } assert.ok(g / n < 0.06, `${g} de ${n}`);
});
test('nome que não tem: usa o parecido, do jeito certo, e diz que é parecido; sem nada perto, não inventa', async (t) => {
  const m = await central(); t.after(m.fim); const diz = async (f) => (await m.dono.post('/api/conversa', { frase: f })).d; const r = await diz('desenha um relógio de parede'); assert.equal(r.forma, 'relogio'); assert.match(r.texto, /parecido/); assert.equal((await diz('desenha um xilofone')).esboco, 'xilofone'); assert.ok(!(await diz('faz um pudim')).fica); assert.ok((await diz('mostra um pudim')).fica);
});
test('os pontos das formas estão em dia com os nomes', async () => {
  const fs = await import('node:fs'), { CATALOGO } = await import('../servidor/formas.js'), p = new URL('../modelos/sentido-pt/', import.meta.url); assert.deepEqual(JSON.parse(fs.readFileSync(new URL('formas.json', p), 'utf8')), CATALOGO.map(([d]) => d), 'rode: node modelos/gerar-formas.mjs'); assert.equal(fs.statSync(new URL('formas.bin', p)).size, CATALOGO.length * 384);
});
