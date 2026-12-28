// Bugs caçados em 28/12/2026 sobre a versão 534d8ca. Cada teste descreve o certo e FALHA enquanto o bug existir.
// Rodar: node --disable-warning=ExperimentalWarning --test testes/cacados.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { montar } from './ajuda.js';
import { pagina, segura } from './pagina.js';
import { dadoDaCasa } from '../comum/roteador.js';


// ------------------------------------------------------------------ servidor: Gemini ligado, sem chave da Anthropic
async function servidorFalso(t, fn) {
  const s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); await fn(q, r, Buffer.concat(p)); });
  await new Promise((r) => { s.listen(0, '127.0.0.1', r); }); t.after(() => { s.closeAllConnections(); s.close(); }); return `http://127.0.0.1:${s.address().port}`;
}
async function central(t, responde = () => 'resposta do gemini', opc = {}) {
  const G = [], urlGemini = await servidorFalso(t, (q, r, b) => {
    const c = JSON.parse(b), x = responde(c); G.push(c); r.setHeader('content-type', 'application/json');
    r.end(JSON.stringify(typeof x === 'string' ? { status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: x }] }], usage: {} } : x));
  });
  const m = await montar({ urlGemini, urlIA: 'http://127.0.0.1:1/x', opcPesquisa: { url: 'http://127.0.0.1:1/w' }, ...opc, env: { GEMINI_API_KEY: 'k', GEMINI_LIGADO: 'sim', ...opc.env } }); t.after(m.fim);
  m.ap('TV da sala', 'tv', 'Sala'); m.ap('Ar do quarto', 'ar', 'Quarto'); m.ap('TV do quarto', 'tv', 'Quarto'); m.ap('Luz da sala', 'luz', 'Sala'); await m.c.casa.lerTudo();
  return { ...m, G, diz: async (frase) => (await m.dono.post('/api/conversa', { frase })).d };
}

test('para: "para", "chega" e "silêncio" sozinhos calam aqui mesmo, sem ir ao Gemini', async (t) => {
  const m = await central(t); for (const f of ['para', 'Jarvis, para', 'pare', 'chega', 'silêncio', 'para de falar']) await m.diz(f);
  assert.deepEqual(m.G.map((c) => c.input.at(-1).content[0].text), []);
});
test('repete: depois de um "não", repete a última resposta de verdade', async (t) => {
  const m = await central(t); const a = await m.diz('o que é fotossíntese'); await m.diz('não'); assert.equal((await m.diz('repete')).texto, a.texto);
});
test('repete: "fala de novo" e "pode repetir?" repetem na hora, sem gastar IA', async (t) => {
  const m = await central(t); await m.diz('o que é fotossíntese'); const n = m.G.length; for (const f of ['fala de novo', 'pode repetir?']) await m.diz(f); assert.equal(m.G.length, n);
});
test('fome: com o Gemini ligado, não diz que está sem a IA', async (t) => { const m = await central(t); assert.doesNotMatch((await m.diz('tô com fome')).texto, /sem a ia/i); });
test('contexto: "ele" depois de uma pergunta geral não é a TV', async (t) => {
  const m = await central(t); await m.diz('liga a tv da sala'); await m.diz('quem foi Santos Dumont'); assert.doesNotMatch((await m.diz('ele está enterrado onde')).texto, /TV da sala/);
});
test('contexto: "sim" responde à pergunta que o Gemini acabou de fazer', async (t) => {
  const m = await central(t, () => 'É como a planta faz comida com luz. Quer que eu explique melhor?'); await m.diz('o que é fotossíntese'); assert.doesNotMatch((await m.diz('sim')).texto, /Sim para quê/); assert.equal(m.G.length, 2);
});
test('contexto: "a primeira" escolhe a primeira opção de "Qual deles?"', async (t) => {
  const m = await central(t), a = await m.diz('liga a tv'); assert.equal(a.opcoes.length, 2); const b = await m.diz('a primeira'); assert.equal(b.resultados?.[0]?.status, 'confirmado', b.texto);
});
test('contexto: "sim" com confirmação aberta na tela não diz que não havia nada esperando', async (t) => {
  const m = await central(t), a = await m.diz('desliga tudo'); assert.ok(a.pendencia); assert.doesNotMatch((await m.diz('sim')).texto, /Não tinha nada esperando/);
});
test('contexto: "conta outra" depois da piada local não vai ao Gemini sem dizer outra o quê', async (t) => {
  const m = await central(t); await m.diz('me conta uma piada'); assert.equal(m.G.length, 0, 'a piada é local'); await m.diz('conta outra'); assert.ok(!m.G.length || m.G[0].input.length > 1, 'o Gemini recebeu só "conta outra"');
});
test('privacidade: "tô" é igual a "estou", e saúde, senha de alarme e chave da casa não saem', () => {
  const ctx = { pessoas: ['Alex'], aparelhos: ['TV', 'Sala'] }; assert.ok(dadoDaCasa('estou gripado', ctx));
  assert.deepEqual(['tô gripado', 'tô desempregado', 'tô devendo no banco', 'peguei covid', 'o código do alarme é 4821', 'a chave fica debaixo do tapete'].filter((f) => !dadoDaCasa(f, ctx)), []);
});
test('fala cortada: resposta do Gemini que bateu no limite não sai pela metade como se fosse inteira', async (t) => {
  const m = await central(t, () => ({ status: 'incomplete', steps: [{ type: 'model_output', content: [{ type: 'text', text: 'A planta usa a luz do sol para' }] }], usage: {} }));
  assert.notEqual((await m.diz('o que é fotossíntese')).texto, 'A planta usa a luz do sol para');
});
test('fala cortada: resposta com mais de 400 letras é falada até o fim', async (t) => {
  const falou = [], urlVoz = await servidorFalso(t, (q, r, b) => { if (q.url === '/v1/voices') return r.end('{"voices":[{"voice_id":"a","name":"Ana"}]}'); falou.push(JSON.parse(b).text); r.end('mp3'); });
  const m = await central(t, undefined, { urlVoz, env: { ELEVENLABS_API_KEY: 'k' } }), texto = `${'Esta é uma frase comprida de teste. '.repeat(14)}Aqui termina.`, r = await m.dono.post('/api/falar', { texto });
  assert.ok(r.st !== 200 || r.d.cortado || /Aqui termina\.$/.test(falou.join('')), `respondeu 200, sem avisar, e falou só ${falou.join('').length} de ${texto.length} letras: "...${falou.join('').slice(-20)}"`);
});
test('segundo plano: receita pedida com a tela apagada está lá quando a pessoa abre a central', async (t) => {
  const m = await central(t), S = 'segredo-que-so-o-app-tem-0123456789abcdef', a = await m.dono.post('/api/escuta/autorizar', { desafio: crypto.createHash('sha256').update(S).digest('base64url') }), app = m.cliente();
  const { token } = (await app.post('/api/escuta/trocar', { codigo: a.d.codigo, verificador: S, aparelho: 'Pixel' }, { origin: '' })).d, r = await app.post('/api/escuta/pedir', { frase: 'como faz bolo de cenoura' }, { authorization: `Bearer ${token}`, origin: '' });
  assert.match(r.d.texto, /abra a central/); assert.ok((await m.diz('continua de onde paramos')).cena, 'abriu a central e não havia nada');
});

// ------------------------------------------------------------------ web/app.js, em testes/pagina.js
test('app: resposta velha que chega depois não cobre a nova', async (t) => {
  const lenta = segura(), m = await pagina(t, (r, c) => (r !== '/api/conversa' ? null : c.frase === 'devagar' ? lenta.p : { texto: 'RESPOSTA NOVA' }));
  await m.toca('dizer', 'devagar'); await m.toca('dizer', 'liga a luz'); assert.match(m.fala.innerHTML, /RESPOSTA NOVA/); lenta.solta({ texto: 'RESPOSTA VELHA' }); await m.assenta();
  assert.doesNotMatch(m.fala.innerHTML.replace(/<div class="ant">.*?<\/div>/s, ''), /RESPOSTA VELHA/);
});
test('app: voz natural demorando não abre o microfone antes de ela falar (ela se escuta)', async (t) => {
  const audio = segura(), m = await pagina(t, (r) => (r === '/api/conversa' ? { texto: 'TV: ligado.' } : r === '/api/falar' ? audio.p : null));
  await m.toca('ouvidoliga'); await m.passa(500); assert.equal(m.abertas.length, 1); m.abertas[0].diz('Jarvis, liga a tv'); await m.assenta(); assert.equal(m.abertas.length, 0, 'fechado enquanto espera a voz');
  await m.passa(7000); audio.solta({ audio: '' }); await m.assenta(); assert.equal(m.toques.length, 1, 'a voz tocou'); assert.equal(m.toques[0].microfoneAberto, false, 'a voz tocou com o microfone aberto');
});
test('escuta: frase com nota zero não se perde quando o Chrome fecha o microfone logo em seguida', async (t) => {
  const m = await pagina(t, (r) => (r === '/api/conversa' ? { texto: 'ok' } : null)); await m.toca('ouvidoliga'); await m.passa(500); const x = m.abertas[0];
  x.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'Jarvis, liga a tv', confidence: 0 }], { isFinal: true })] }); await m.passa(250); x.abort(); await m.passa(3000);
  assert.deepEqual(m.pedidos.filter((p) => p.rota === '/api/conversa').map((p) => p.c.frase), ['liga a tv']);
});
