// Voz natural: rápida para começar, honesta quando cai, sem gastar cota à toa e sem ela se ouvir.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { montar } from './ajuda.js';
import { pagina, segura } from './pagina.js';
import { criarVoz, emPedacos } from '../servidor/voz.js';

const LISTA = '{"voices":[{"voice_id":"a","name":"Ana"},{"voice_id":"b","name":"Bia"}]}';
async function eleven(t, fala = (q, r) => r.end('mp3')) { const u = [], s = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); u.push(q.url.split('?')[0].replace('/v1/', '') + (p.length ? `|${JSON.parse(Buffer.concat(p)).text}` : '')); if (q.url === '/v1/voices') return r.end(LISTA); fala(q, r); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); }); return { u, urlVoz: `http://127.0.0.1:${s.address().port}`, env: { ELEVENLABS_API_KEY: 'segredo-da-voz' } }; }
const outra = (m, f) => criarVoz({ db: m.c.db, cofre: m.c.cofre, pasta: m.pasta, aparelhos: () => m.c.casa.todos().map((a) => a.nome), env: f.env, base: f.urlVoz });

test('divide texto comprido sem perder nem cortar palavra', () => { const t = `${'Uma frase de teste aqui. '.repeat(40)}${'palavra '.repeat(80)}fim.`, l = emPedacos(t); assert.ok(l.every((x) => x.length <= 400)); assert.equal(l.join(' ').replace(/\s+/g, ' '), t.replace(/\s+/g, ' ')); assert.equal(emPedacos('x'.repeat(900)).join('').length, 900); });
test('voz muda: desiste em 7 segundos, diz por quê e não faz a próxima esperar', async (t) => {
  const f = await eleven(t, () => {}), m = await montar(f); t.after(m.fim); const t0 = Date.now(), r = await m.dono.post('/api/falar', { texto: 'Olá para você.' }); assert.equal(r.st, 502); assert.ok(Date.now() - t0 < 8500, `${Date.now() - t0} ms`); assert.match(r.d.erro, /demorou/); assert.equal(r.d.motivo, 'demorou');
  const t1 = Date.now(); assert.equal((await m.dono.post('/api/falar', { texto: 'Outra coisa.' })).st, 502); assert.ok(Date.now() - t1 < 200); assert.match((await m.dono.get('/api/inicio')).d.vozCaiu.porque, /demorou/);
});
test('o motivo da queda: chave, cota da ElevenLabs e limite do dia; voltar limpa o aviso', async (t) => {
  for (const [st, corpo, motivo] of [[401, '{"detail":{"status":"invalid_api_key"}}', 'chave'], [401, '{"detail":{"status":"quota_exceeded"}}', 'cota'], [429, '{}', 'cota'], [500, 'x', 'fora']]) { const f = await eleven(t, (q, r) => { r.statusCode = st; r.end(corpo); }), m = await montar(f); t.after(m.fim); const r = await m.dono.post('/api/falar', { texto: 'Oi.' }); assert.equal(r.d.motivo, motivo); assert.ok(!JSON.stringify(r.d).includes('segredo')); await m.dono.post('/api/falar', { texto: 'Oi de novo.' }); assert.equal(f.u.filter((x) => /speech/.test(x)).length, st === 500 ? 2 : 1, 'só o tropeço ganha uma segunda chance'); }
  const f = await eleven(t), m = await montar({ ...f, env: { ...f.env, VOZ_LETRAS_POR_DIA: '20' } }); t.after(m.fim); assert.equal((await m.dono.get('/api/inicio')).d.vozCaiu, undefined); await m.dono.post('/api/falar', { texto: 'Quinze letras aí' }); assert.equal((await m.dono.post('/api/falar', { texto: 'Mais quinze letras' })).d.motivo, 'limite'); assert.match((await m.dono.get('/api/inicio')).d.vozCaiu.porque, /Limite/);
});
test('lista de vozes anotada e frases prontas guardadas no disco, cifradas; nome de pessoa nunca', async (t) => {
  const f = await eleven(t), m = await montar(f); t.after(m.fim); m.ap('TV da sala', 'tv', 'Sala'); const falas = () => f.u.filter((x) => /speech/.test(x)).length; for (const texto of ['TV da sala: ligado.', 'Boa noite, Alex!', 'TV da sala: o Alex viu ontem.', 'De nada!']) assert.equal((await m.dono.post('/api/falar', { texto })).st, 200); assert.equal(falas(), 4);
  const l = fs.readdirSync(path.join(m.pasta, 'voz')); assert.equal(l.length, 2); for (const x of l) { assert.match(x, /^[0-9a-f]{40}\.enc$/); assert.ok(!/TV da|sala|nada/ /* trechos curtos aparecem por acaso no texto cifrado */.test(fs.readFileSync(path.join(m.pasta, 'voz', x), 'utf8'))); }
  const v = outra(m, f), listas = f.u.filter((x) => x === 'voices').length; assert.equal(Buffer.from((await v.falar('TV da sala: ligado.')).audio, 'base64').toString(), 'mp3'); await v.falar('De nada!'); assert.equal(falas(), 4, 'depois de reiniciar, sem gastar cota'); await v.falar('Boa noite, Alex!'); assert.equal(falas(), 5); assert.equal(f.u.filter((x) => x === 'voices').length, listas, 'nem buscar a lista');
});
test('a voz escolhida fica na central, por pessoa', async (t) => {
  const f = await eleven(t), m = await montar(f), mor = await m.gente('morador'), lei = await m.gente('leitura'); t.after(m.fim); await m.dono.post('/api/voz/escolha', { id: 'b' }); await m.dono.post('/api/falar', { texto: 'Um.' }); await mor.post('/api/falar', { texto: 'Dois.' }); assert.deepEqual(f.u.filter((x) => /speech/.test(x)), ['text-to-speech/b|Um.', 'text-to-speech/a|Dois.']); assert.equal((await lei.post('/api/voz/escolha', { id: 'b' })).st, 403); assert.equal((await m.dono.post('/api/voz/escolha', { id: '../x' })).st, 400);
});

const som = (r) => (r === '/api/falar' ? { audio: '' } : null);
test('app: depois de 700 ms diz "Deixa eu ver" uma vez, sem segurar a resposta; resposta rápida não diz nada', async (t) => {
  const lenta = segura(), m = await pagina(t, (r, c) => (r !== '/api/conversa' ? som(r) : c.frase === 'devagar' ? lenta.p : { texto: 'Pronto.' })), ditas = () => m.pedidos.filter((p) => p.rota === '/api/falar').map((p) => p.c.texto);
  await m.toca('ouvidoliga'); await m.passa(500); m.abertas[0].diz('Jarvis, rapidinho'); await m.passa(1500); assert.deepEqual(ditas(), ['Pronto.']); m.toques[0].f.onended(); await m.passa(1000);
  m.abertas[0].diz('devagar'); await m.passa(500); assert.equal(ditas().length, 1); await m.passa(500); assert.deepEqual(ditas(), ['Pronto.', 'Deixa eu ver.']); await m.passa(3000); assert.equal(ditas().length, 2, 'uma vez só'); lenta.solta({ texto: 'Cheguei.' }); await m.assenta(); assert.deepEqual(ditas(), ['Pronto.', 'Deixa eu ver.', 'Cheguei.'], 'não esperou o "deixa eu ver" acabar'); assert.equal(m.toques.at(-1).microfoneAberto, false);
});
test('app: "para" cala, larga a espera e não vai à central como pergunta', async (t) => {
  const lenta = segura(), m = await pagina(t, (r) => (r === '/api/conversa' ? lenta.p : som(r))); await m.toca('dizer', 'devagar'); await m.toca('dizer', 'para'); assert.equal(m.fala.hidden, true); lenta.solta({ texto: 'VELHA' }); await m.assenta(); assert.equal(m.fala.hidden, true); assert.doesNotMatch(m.fala.innerHTML, /VELHA/); assert.deepEqual(m.pedidos.filter((p) => /conversa/.test(p.rota)).map((p) => p.rota), ['/api/conversa', '/api/conversa/parar']);
});
test('app: resposta comprida é falada em partes, na ordem, com o microfone fechado até o fim', async (t) => {
  const T = 'O Sol é uma estrela e fica no centro do sistema. Em volta dele giram oito planetas bem diferentes. A Terra é o terceiro deles, contando do Sol para fora, e leva um ano para dar a volta.', m = await pagina(t, (r) => (r === '/api/conversa' ? { texto: T } : som(r))); await m.toca('ouvidoliga'); await m.passa(500); m.abertas[0].diz('Jarvis, fala do sol'); await m.assenta();
  let n = 0; while (m.toques[n]) { assert.equal(m.toques[n].microfoneAberto, false); m.toques[n++].f.onended(); await m.assenta(); } assert.ok(n >= 2); assert.equal(m.pedidos.filter((p) => p.rota === '/api/falar').map((p) => p.c.texto).join(' '), T); await m.passa(600); assert.equal(m.abertas.length, 1, 'terminou: volta a ouvir');
});
test('app: a voz natural caiu: mostra o motivo e NÃO chama a voz do Google', async (t) => {
  const m = await pagina(t, (r) => (r === '/api/conversa' ? { texto: 'Oi.' } : r === '/api/falar' ? { st: 502, corpo: '{"erro":"A cota de voz acabou."}' } : null)); const falou = []; globalThis.speechSynthesis.speak = (s) => { if (s.text || s.lang) falou.push(s); }; await m.toca('ouvidoliga'); await m.passa(500); m.abertas[0].diz('Jarvis, oi'); await m.passa(1500); assert.equal(falou.length, 0); assert.ok(m.pedidos.some((p) => p.rota === '/api/falar')); assert.ok(m.abertas.length >= 1);
});
test('um tropeço da ElevenLabs não cala: tenta de novo na hora', async (t) => { let n = 0; const f = await eleven(t, (q, r) => { if (++n === 1) r.statusCode = 503; r.end('mp3'); }), m = await montar(f); t.after(m.fim); assert.equal((await m.dono.post('/api/falar', { texto: 'Oi, tudo certo.' })).st, 200); assert.equal(n, 2); });
test('papo e perguntas do dia a dia só gastam a cota uma vez', async (t) => { const f = await eleven(t), m = await montar(f); t.after(m.fim); const T = 'Bão demais, sô! O que manda?'.length && 'Mereci essa. Me fala de outro jeito, ou me ensina: "quando eu falar isso, responde aquilo".'; await m.dono.post('/api/falar', { texto: T }); await outra(m, f).falar(T); assert.equal(f.u.filter((x) => /speech/.test(x)).length, 1); });
test('app: quem pediu a voz do celular como reserva continua com ela', async (t) => {
  const m = await pagina(t, (r) => (r === '/api/conversa' ? { texto: 'Oi.' } : r === '/api/falar' ? { st: 502, corpo: '{"erro":"A cota de voz acabou."}' } : null)); localStorage.voz = JSON.stringify({ reserva: 'celular' }); const falou = []; globalThis.speechSynthesis.speak = (s) => falou.push(s); await m.toca('ouvidoliga'); await m.passa(500); m.abertas[0].diz('Jarvis, oi'); await m.passa(300); assert.ok(falou.length >= 1); assert.match(m.fala.innerHTML + JSON.stringify(m.pedidos), /falar/);
});
