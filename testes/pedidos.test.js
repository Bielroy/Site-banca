import test from 'node:test';
import assert from 'node:assert/strict';
import { criarSentido } from '../servidor/sentido.js';
import { criarPedidos } from '../servidor/pedidos.js';

const sentido = criarSentido({ env: {} });
test('frases do MASSIVE: reconhece o tipo quando tem certeza e fica quieto quando não tem', { skip: !sentido.ligado() && 'sem o modelo de sentido' }, async (t) => {
  t.after(sentido.fechar); const a = criarPedidos({ sentido }); await sentido.ponto('oi', 60000);
  assert.equal((await a('desliga as luzes do quarto'))?.tipo, 'iot_hue_lightoff');
  assert.equal((await a('qual é a previsão do tempo para hoje'))?.tipo, 'weather_query');
  assert.equal(await a('xablau trembão zureta'), null);
});
