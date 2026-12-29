// O modelo que compara o sentido das frases, de verdade. Sem ele instalado, tudo cai para a busca por palavras.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarSentido, perto } from '../servidor/sentido.js';

test('frases que dizem a mesma coisa ficam perto; as que não dizem, longe', async (t) => {
  const s = criarSentido({ env: {} }); t.after(() => s.fechar()); if (!s.ligado()) return t.skip('modelo não instalado');
  const q = await s.pontos(['quanto tempo leva para cozinhar um ovo', 'em quantos minutos o ovo fica cozido', 'qual a capital da Austrália'], 60000); assert.ok(perto(q[0], q[1]) > 0.6); assert.ok(perto(q[0], q[2]) < 0.35);
});
test('desligado no .env: não abre nada e devolve vazio', async () => { const s = criarSentido({ env: { SENTIDO: 'nao' } }); assert.equal(s.ligado(), false); assert.equal(await s.ponto('oi', 100), null); });
