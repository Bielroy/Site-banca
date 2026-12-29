// Com o app aberto, quem responde é o app: a escuta de fora passa a frase adiante e fica quieta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarAoVivo } from '../servidor/aovivo.js';

test('tela aberta: ela recebe a frase, responde, e a escuta de fora não fala', async () => {
  const v = criarAoVivo(), t = v.tela('p', 's1', { fundo: true, prazo: 2000 }), o = v.ouviu('p', 'liga a tv'); const r = await t; assert.equal(r.itens[0].frase, 'liga a tv');
  assert.equal(v.contou('p', r.itens[0].id, 'recebi'), true); v.contou('p', r.itens[0].id, 'pronto'); assert.equal(await o, true); v.fechar();
});
test('sem tela, ou com a tela congelada pelo Android, a escuta de fora responde sozinha', async () => {
  const v = criarAoVivo(); assert.equal(await v.ouviu('p', 'oi'), false); await v.tela('p', 's1', { fundo: true, prazo: 5 }); const t0 = Date.now(); assert.equal(await v.ouviu('p', 'oi'), false); assert.ok(Date.now() - t0 < 2500); v.fechar();
});
test('tela de outra pessoa, ou que não é deste celular, não pega a frase', async () => {
  const v = criarAoVivo(); await v.tela('outra', 's9', { fundo: true, prazo: 5 }); await v.tela('p', 's2', { fundo: false, prazo: 5 }); assert.equal(await v.ouviu('p', 'oi'), false); v.fechar();
});
test('tela que fechou sai da linha na hora', async () => { const v = criarAoVivo(); await v.tela('p', 's1', { fundo: true, prazo: 5 }); v.estado('p', 's1', { saiu: true }); const t0 = Date.now(); assert.equal(await v.ouviu('p', 'oi'), false); assert.ok(Date.now() - t0 < 200); v.fechar(); });
test('aviso de timer vai para um só: a tela, se estiver na frente; senão, o app', async () => {
  const v = criarAoVivo(), a = v.app('p', { prazo: 1000 }); v.avisar('p', 'O timer acabou.'); assert.deepEqual((await a).avisos, ['O timer acabou.']);
  const t = v.tela('p', 's1', { fundo: true, prazo: 1000 }), b = v.app('p', { prazo: 60 }); v.avisar('p', 'De novo.'); assert.equal((await t).itens[0].texto, 'De novo.'); assert.deepEqual((await b).avisos, []); v.fechar();
});
