// Conversa básica sem IA: responde na hora, não rouba comando, e a rotina da casa vence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montar } from './ajuda.js';
import { social, semSaudacao, exemplos } from '../comum/social.js';

const so = (f, x = {}) => social(f, { pessoa: 'Ana Maria', ...x });
test('cumprimentos e perguntas simples, com variações', () => {
  for (const [sobre, l] of Object.entries({
    oi: ['oi', 'Oi, Jarvis!', 'oiii', 'jarvis', 'ei jarvis', 'Bom dia', 'boa tarde pra você também', 'Boa noite, Jarvis.', 'oi 😊'],
    tudobem: ['tudo bem?', 'oi, tudo bem?', 'como você está?', 'e aí, beleza?', 'como vai'], obrigado: ['obrigado', 'Muito obrigada, Jarvis!', 'valeu'], tchau: ['tchau', 'até amanhã', 'vou dormir'],
    quem: ['quem é você?', 'qual o seu nome', 'oi, quem é você'], ajuda: ['o que você sabe fazer?', 'me ajuda', 'ajuda', 'o que eu posso falar'], hora: ['que horas são?', 'me diz as horas', 'que horas são agora'], dia: ['que dia é hoje?', 'qual a data de hoje', 'que dia da semana é hoje'], presente: ['você está aí?'],
  })) for (const f of l) assert.equal(so(f)?.sobre, sobre, f);
});
test('só responde quando a frase inteira é conversa', () => {
  for (const f of ['oi, desliga a TV', 'boa noite, desliga tudo', 'obrigado por ligar a tv', 'que horas é o jogo', 'quem é o presidente', 'me ajuda a fazer um bolo', 'beleza', 'sim', 'tudo ligado?', 'bom dia, vai chover hoje?', 'desliga tudo e tchau']) assert.equal(so(f), null, f);
  assert.equal(semSaudacao('Oi Jarvis, desliga a TV', 'Jarvis'), 'desliga a tv'); assert.equal(semSaudacao('Liga a Luz', 'Jarvis'), 'Liga a Luz', 'sem cumprimento fica como veio'); assert.equal(semSaudacao('oi', 'Jarvis'), 'oi');
});
test('fala curto, com o nome, sem repetir a última resposta', () => {
  assert.match(so('bom dia').texto, /^Bom dia, Ana[.!]/); assert.doesNotMatch(social('bom dia', {}).texto, /,/); const vistas = new Set(); let ultima = ''; for (let i = 0; i < 40; i++) { const r = so('oi', { ultima }); assert.notEqual(r.texto, ultima); assert.ok(r.texto.length < 80); ultima = r.texto; vistas.add(ultima); } assert.ok(vistas.size >= 3);
  const agora = new Date(2026, 11, 27, 1, 5).getTime(); assert.equal(so('que horas são', { agora }).texto, 'É 01:05.'); assert.equal(so('que dia é hoje', { agora }).texto, 'Hoje é domingo, 27 de dezembro.'); assert.equal(so('que horas são', { sorte: () => 1 }).sobre, 'hora'); assert.ok(so('oi', { sorte: () => 0.999999 }).texto);
});
test('na central: conversa, comando com cumprimento, rotina que vence e dica no que não entende', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, tv = m.ap('TV da sala', 'tv', 'Sala', { inicial: { ligado: true } }); await c.casa.lerTudo(); const diz = async (frase, x = dono) => (await x.post('/api/conversa', { frase })).d;
  for (const f of ['oi', 'oi jarvis', 'jarvis', 'bom dia', 'tudo bem?', 'obrigado', 'tchau', 'quem é você', 'que horas são', 'que dia é hoje']) { const r = await diz(f); assert.doesNotMatch(r.texto, /IA|entend/, f); assert.deepEqual(Object.keys(r.agente).sort(), ['cor', 'id', 'nome', 'objeto'], f); assert.equal(r.agente.id, 'casa'); assert.ok(['feliz', 'atento', 'neutro', 'duvida'].includes(r.humor), f); }
  const r = await diz('oi, desliga a TV'); assert.equal(r.resultados[0].status, 'confirmado'); assert.equal(r.humor, 'feliz'); assert.equal(c.casa.estados.get(tv).estado.ligado, false);
  assert.match((await diz('boa noite')).texto, /Boa noite, Alex/); await dono.post('/api/rotinas', { nome: 'Hora de dormir', frase: 'Boa noite', acoes: [{ aparelhoId: tv, acao: 'ligar' }] }); for (const f of ['boa noite', 'Boa noite, Jarvis']) { assert.equal((await diz(f)).resultados[0].acao, 'ligar', f); await diz('desliga a tv'); }
  assert.match((await diz('boa noite', await m.gente('visitante'))).texto, /^Boa noite, visitante/, 'quem não usa rotinas só recebe o cumprimento');
  const sabe = await diz('o que você sabe fazer?'); assert.match(sabe.texto, /Com a IA ligada, também/); assert.ok(sabe.sugestoes.length); const n = await diz('inventa um slogan para a padaria'); assert.match(n.texto, /sem a IA ligada.*"Liga TV da sala"/); assert.equal(n.humor, 'duvida'); assert.ok(n.sugestoes.length >= 2);
  for (const s of [...n.sugestoes, ...sabe.sugestoes]) assert.doesNotMatch((await diz(s)).texto, /ainda não sei/, `a sugestão "${s}" funciona`);
  await dono.digital(); await dono.post('/api/ajustes', { vozPausada: true }); const p = await diz('oi'); assert.match(p.texto, /pausada/); assert.equal(p.agente.id, 'casa'); assert.equal(p.humor, 'atento');
});
test('dica só com o que a pessoa pode', () => { const ap = (nome, tipo, acoes) => ({ nome, tipo, acoes, estado: {} }); assert.ok(!exemplos([ap('TV', 'tv', [])]).some((x) => /TV/.test(x))); assert.deepEqual(exemplos([ap('TV', 'tv', ['ligar']), ap('Ar', 'ar', ['temperatura'])], { clima: true }), ['Liga TV', 'Bota Ar em 23', 'Vai chover hoje?']); });
