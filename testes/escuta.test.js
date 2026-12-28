// Escuta com reconhecimento de mentira e relógio de mentira: conversa contínua, silêncio, despedida, e nunca surda.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { encerra } from '../comum/encerrar.js';
import { montar as srv } from './ajuda.js';

const url = (p) => new URL(p, import.meta.url), ler = (p) => fs.readFileSync(url(p), 'utf8');
const { criarEscuta } = await import(`data:text/javascript,${encodeURIComponent(ler('../web/escuta.js').replace("'/comum/entender.js'", `'${url('../comum/entender.js')}'`))}`);

function montar(t, opc = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const abertas = [], log = [], ouve = {}, amb = { erroAoAbrir: 0, mudo: false };
  class SR {
    start() { if (amb.erroAoAbrir > 0) { amb.erroAoAbrir--; throw new Error('InvalidStateError'); } assert.equal(abertas.length, 0, 'dois reconhecimentos ao mesmo tempo'); abertas.push(this); if (!amb.mudo) this.onstart?.(); }
    abort() { this.fim(); }
    fim() { const i = abertas.indexOf(this); if (i < 0) return; abertas.splice(i, 1); this.onend?.(); }
    erro(e) { this.onerror?.({ error: e }); this.fim(); }
    diz(texto, final = true, confidence = 0.9) { const r = Object.assign([{ transcript: texto, confidence }], { isFinal: final }); this.onresult?.({ resultIndex: 0, results: [r] }); }
  }
  const doc = { hidden: false, addEventListener: (n, f) => { ouve[n] = f; } }; globalThis.window = { SpeechRecognition: SR, addEventListener: (n, f) => { ouve[n] = f; } }; globalThis.document = doc; t.after(() => { delete globalThis.window; delete globalThis.document; });
  const e = criarEscuta({ nome: () => 'Jarvis', janela: () => 8000, acabou: (f) => encerra(f, 'Jarvis'), aoChamar: () => log.push('chamou'), aoPedir: (x) => log.push(`pedido:${x}`), aoEncerrar: (p) => log.push(`fim:${p}`), aoMudar: (s) => { m.s = s; if (s.erro) log.push('erro'); }, tocar: () => {}, ...opc });
  const m = { e, log, amb, abertas, doc, ouve, passa: (ms) => { for (; ms > 0; ms -= 100) t.mock.timers.tick(Math.min(ms, 100)); }, get mic() { return abertas[0]; }, diz: (...a) => { assert.ok(abertas[0], 'microfone fechado'); abertas[0].diz(...a); },
    async ligar(o) { await e.ligar(o); m.passa(1); }, /** Ela responde em voz alta por um tempo. */ responde(seguir = true) { e.calar('fala'); m.passa(1500); assert.equal(abertas.length, 0, 'não se escuta'); e.voltar('fala', seguir); m.passa(400); }, tira() { return log.splice(0); } };
  return m;
}

test('despedida: só quando a frase inteira é isso', () => {
  for (const f of ['obrigado', 'Muito obrigada!', 'só isso', 'é só isso, obrigado', 'pode parar', 'pode parar de ouvir', 'Jarvis, obrigado', 'valeu, Jarvis', 'não quero mais nada', 'tchau']) assert.ok(encerra(f, 'Jarvis'), f);
  for (const f of ['', 'só', 'para a música', 'pode parar a tv', 'obrigado, agora apaga a luz', 'desliga só isso aí da sala', 'manda um obrigado para a Ana', 'não']) assert.ok(!encerra(f, 'Jarvis'), f);
});
test('sem o nome, conversa alheia não vira nada', async (t) => { const m = montar(t); await m.ligar(); m.diz('desliga a tv da sala'); m.diz('obrigado'); m.passa(60000); m.diz('que horas são'); assert.deepEqual(m.log, []); });
test('depois do nome, segue a conversa sem repetir; o silêncio encerra e volta a esperar só o nome', async (t) => {
  const m = montar(t); await m.ligar(); m.diz('Jarvis, liga a luz'); assert.deepEqual(m.tira(), ['chamou', 'pedido:liga a luz']); m.passa(400); m.diz('conversa de outra pessoa'); assert.deepEqual(m.tira(), [], 'enquanto pensa, a janela está fechada');
  m.responde(); assert.equal(m.s.atento, true); m.diz('e a da cozinha'); assert.deepEqual(m.tira(), ['pedido:e a da cozinha']);
  m.responde(); m.passa(7500); assert.deepEqual(m.log, []); m.passa(600); assert.deepEqual(m.tira(), ['fim:silencio']); assert.equal(m.s.atento, false); assert.equal(m.s.ligada, true); m.diz('liga a tv'); assert.deepEqual(m.log, []); m.diz('Jarvis'); m.diz('liga a tv'); assert.deepEqual(m.tira(), ['chamou', 'pedido:liga a tv']);
});
test('quem está falando não é cortado no meio; barulho sem fala não segura a janela', async (t) => {
  const m = montar(t); await m.ligar(); m.diz('Jarvis'); m.passa(7000); m.diz('eu queria', false); m.passa(2000); m.diz('eu queria saber', false); m.passa(2000); m.diz('eu queria saber as horas'); assert.deepEqual(m.tira(), ['chamou', 'pedido:eu queria saber as horas']);
  m.responde(); m.passa(2000); m.mic.erro('no-speech'); m.passa(300); m.passa(2000); m.mic.erro('no-speech'); m.passa(4500); assert.deepEqual(m.tira(), ['fim:silencio']);
});
test('"obrigado" encerra na hora, sem mandar nada para a central', async (t) => { const m = montar(t); await m.ligar(); m.diz('Jarvis, liga a luz'); m.responde(); m.tira(); m.diz('só isso, obrigado'); assert.deepEqual(m.tira(), ['fim:frase']); m.passa(400); m.diz('liga a tv'); assert.deepEqual(m.log, []); m.diz('Jarvis, liga a tv'); assert.equal(m.log.at(-1), 'pedido:liga a tv'); });
test('um toque abre só aquela conversa: acabou, o microfone fecha', async (t) => {
  const m = montar(t); m.responde(); assert.equal(m.abertas.length, 1); assert.equal(m.s.ligada, false); m.diz('e amanhã'); assert.deepEqual(m.tira(), ['pedido:e amanhã']); m.passa(5000); assert.equal(m.abertas.length, 0, 'enquanto pensa, sem a escuta ligada, não ouve');
  m.responde(); m.passa(8100); assert.deepEqual(m.tira(), ['fim:silencio']); m.passa(60000); assert.equal(m.abertas.length, 0);
  m.responde(); m.mic.erro('not-allowed'); m.passa(60000); assert.equal(m.abertas.length, 0); assert.deepEqual(m.log, [], 'sem reclamar');
});
test('ação pendente ou opção desligada: não segue, mas continua ouvindo o nome', async (t) => { const m = montar(t); await m.ligar(); m.diz('Jarvis, geladeira em 5'); m.responde(false); m.tira(); m.diz('confirma'); assert.deepEqual(m.log, []); m.diz('Jarvis, liga a luz'); assert.equal(m.log.length, 2); });
test('fechar o balão acaba a conversa e não ensurdece', async (t) => { const m = montar(t); await m.ligar(); m.diz('Jarvis'); m.e.encerrar(); assert.deepEqual(m.tira(), ['chamou', 'fim:toque']); m.diz('liga a tv'); m.e.calar('fala'); m.e.voltar('fala'); m.e.encerrar(); m.passa(400); assert.deepEqual(m.log, []); m.diz('Jarvis, liga a tv'); assert.equal(m.log.length, 2); });
test('cada um devolve o seu silêncio: ela falando durante uma gravação não abre o microfone', async (t) => { const m = montar(t); await m.ligar(); m.e.calar('gravar'); m.e.calar('fala'); m.e.voltar('fala', true); m.passa(3000); assert.equal(m.abertas.length, 0); m.e.voltar('gravar'); m.passa(400); assert.equal(m.abertas.length, 1); assert.equal(m.s.atento, true); });
test('falhas não se acumulam: rede fora por muito tempo, e volta logo depois', async (t) => {
  const m = montar(t); await m.ligar(); for (let i = 0; i < 40; i++) { m.mic?.erro('network'); m.passa(15001); } assert.ok(m.mic); m.passa(3000); m.mic.fim(); m.passa(251); assert.ok(m.mic, 'uma sessão boa zera a espera');
  for (let i = 0; i < 200; i++) { m.passa(20000); m.mic.erro('no-speech'); m.passa(251); } assert.ok(m.mic); m.mic.fim(); m.amb.erroAoAbrir = 5; m.passa(60000); assert.ok(m.mic, 'navegador que recusa abrir não deixa surda');
});
test('tela apagada solta o microfone e volta ao acender; sessão morta é trocada', async (t) => {
  const m = montar(t); await m.ligar(); m.diz('Jarvis'); m.tira(); m.doc.hidden = true; m.ouve.visibilitychange(); assert.equal(m.abertas.length, 0); m.passa(600000); assert.equal(m.abertas.length, 0); assert.equal(m.s.atento, false); m.doc.hidden = false; m.ouve.visibilitychange(); m.passa(300); m.diz('liga a tv'); assert.deepEqual(m.tira(), ['fim:toque']);
  const velha = m.mic; m.passa(96000); assert.notEqual(m.mic, velha); assert.ok(m.mic); m.amb.mudo = true; m.e.calar('fala'); m.e.voltar('fala', true); m.passa(20000); assert.deepEqual(m.tira(), ['fim:silencio'], 'microfone que nunca abre também acaba a janela');
});
test('resultado repetido do Chrome no Android: espera a frase crescer e pede uma vez', async (t) => { const m = montar(t); await m.ligar(); const x = m.mic; m.diz('Jarvis', true, 0); m.passa(200); m.diz('Jarvis liga', true, 0); m.passa(200); m.diz('Jarvis liga a luz', true, 0); m.passa(800); x.diz('Jarvis liga a luz', true, 0); m.passa(1000); assert.deepEqual(m.tira(), ['chamou', 'pedido:liga a luz']); });
test('sem permissão para, avisa uma vez e não insiste; desligar vale na hora', async (t) => { const m = montar(t); await m.ligar(); m.mic.erro('not-allowed'); m.passa(60000); assert.deepEqual(m.tira(), ['erro']); assert.equal(m.abertas.length, 0); await m.ligar(); assert.ok(m.mic); m.e.parar(); m.passa(60000); assert.equal(m.abertas.length, 0); });
test('o app guarda a escuta no aparelho e o cache leva o arquivo novo', () => { const sw = ler('../web/sw.js'); for (const f of ['/escuta.js', '/comum/encerrar.js', '/comum/entender.js']) assert.ok(sw.includes(`'${f}'`), f); });

// ---- segundo plano: o acesso do app Android
const sha = (x) => crypto.createHash('sha256').update(x).digest('base64url'), SEGREDO = 'segredo-que-so-o-app-tem-0123456789abcdef';
async function parear(m, quem = m.dono, aparelho = 'Pixel') { const a = await quem.post('/api/escuta/autorizar', { desafio: sha(SEGREDO) }); assert.equal(a.st, 200, JSON.stringify(a.d)); const app = m.cliente(), r = await app.post('/api/escuta/trocar', { codigo: a.d.codigo, verificador: SEGREDO, aparelho }, { origin: '' }); assert.equal(r.st, 200); const h = { authorization: `Bearer ${r.d.token}`, origin: '' }; return { app, h, token: r.d.token, codigo: a.d.codigo, pede: (frase) => app.post('/api/escuta/pedir', { frase }, h) }; }
test('segundo plano: só nasce com a digital de agora, e o código sozinho não serve', async (t) => {
  const m = await srv(); t.after(m.fim); const { dono, c } = m, x = m.cliente(), troca = (b) => x.post('/api/escuta/trocar', b).then((r) => r.st);
  c.db.rodar('UPDATE sessoes SET passkey_em=1'); const r = await dono.post('/api/escuta/autorizar', { desafio: sha(SEGREDO) }); assert.equal(r.st, 401); assert.equal(r.d.reautenticar, true); await dono.digital();
  for (const d of [undefined, '', 'x', `${sha('a')}=`, { a: 1 }]) assert.equal((await dono.post('/api/escuta/autorizar', { desafio: d })).st, 400);
  for (const p of ['visitante', 'crianca', 'leitura']) assert.equal((await (await m.gente(p)).post('/api/escuta/autorizar', { desafio: sha(SEGREDO) })).st, 403, p);
  const novo = async () => (await dono.post('/api/escuta/autorizar', { desafio: sha(SEGREDO) })).d.codigo; let k = await novo(); assert.equal(await troca({ codigo: k, verificador: 'outro' }), 401); assert.equal(await troca({ codigo: k, verificador: SEGREDO }), 401, 'errou uma vez, o código morre');
  const velho = await novo(); k = await novo(); assert.equal(await troca({ codigo: velho, verificador: SEGREDO }), 401); assert.equal(await troca({ codigo: k, verificador: SEGREDO }), 200); assert.equal(await troca({ codigo: k, verificador: SEGREDO }), 401, 'vale uma vez'); assert.equal(await troca({}), 401);
  k = await novo(); const real = Date.now; Date.now = () => real() + 6 * 60000; try { assert.equal(await troca({ codigo: k, verificador: SEGREDO }), 401, 'vence em 5 minutos'); } finally { Date.now = real; }
});
test('segundo plano: só conversa; ação sensível pede a tela; não abre outra porta nem serve de Siri', async (t) => {
  const m = await srv(); t.after(m.fim); const { dono, c } = m; m.ap('TV da sala', 'tv', 'Sala'); const gel = m.ap('Geladeira', 'geladeira'); for (const n of ['A', 'B', 'C', 'D']) m.ap(`Luz ${n}`, 'luz'); const e = await parear(m);
  assert.match((await e.pede('liga a tv')).d.texto, /ligad/); assert.match((await e.pede('bota a geladeira em 5 graus')).d.texto, /pelo app/); assert.match((await e.pede('apaga todas as luzes')).d.texto, /pelo app/); assert.equal((await c.casa.lerEstado(c.casa.aparelho(gel))).temperatura, 3); assert.equal(c.db.um('SELECT COUNT(*) n FROM pendencias').n, 0);
  for (const [a, r] of [['get', '/api/inicio'], ['get', '/api/escuta'], ['post', '/api/comando'], ['post', '/api/conversa'], ['post', '/api/confirmar'], ['post', '/api/atalho'], ['post', '/api/escuta/autorizar']]) assert.equal((await (a === 'get' ? e.app.get(r, e.h) : e.app.post(r, { frase: 'liga a tv' }, { ...e.h, origin: c.origem }))).st, 401, r);
  const siri = (await dono.post('/api/atalhos', { nome: 'Siri' })).d.token; assert.equal((await e.app.post('/api/escuta/pedir', { frase: 'liga a tv' }, { authorization: `Bearer ${siri}` })).st, 401);
  await dono.post('/api/atalhos/apagar'); assert.equal((await e.pede('que horas são')).st, 200, 'apagar a Siri não derruba a escuta'); const l = (await dono.get('/api/auditoria')).d; assert.ok(l.some((x) => x.origem === 'segundo plano' && /ligar/.test(x.oque)));
  assert.ok(!JSON.stringify([c.db.todos('SELECT * FROM atalhos'), l, (await dono.get('/api/escuta')).d]).includes(e.token), 'o acesso não fica guardado aberto');
  assert.match((await e.pede('como faz bolo de cenoura')).d.texto, /abra a central/); assert.match((await e.pede('liga a luz')).d.texto, /Luz A.*Luz B/, 'as opções são ditas em voz alta');
});
test('segundo plano: cai na hora ao apagar, sair do app, remover a pessoa ou ficar esquecido', async (t) => {
  const m = await srv(); t.after(m.fim); const { dono, c } = m, st = async (e) => (await e.pede('que horas são')).st; let e = await parear(m), outro = await parear(m, dono, 'Outro'); const mor = await m.gente('morador'), dela = await parear(m, mor);
  const l = (await dono.get('/api/escuta')).d; assert.deepEqual(l.map((x) => x.nome), ['Pixel', 'Outro']); assert.deepEqual(Object.keys(l[0]).sort(), ['criado', 'id', 'nome', 'usado']); c.db.rodar('UPDATE sessoes SET passkey_em=1'); await mor.post('/api/escuta/apagar', { id: l[0].id }); assert.equal(await st(e), 200, 'ninguém apaga o de outra pessoa'); assert.equal((await dono.post('/api/escuta/apagar', { id: l[0].id })).st, 200, 'apagar não pede digital'); assert.equal(await st(e), 401); assert.equal(await st(outro), 200);
  assert.equal((await outro.app.post('/api/escuta/sair', {}, outro.h)).st, 200); assert.equal(await st(outro), 401); assert.equal(await st(dela), 200); await dono.digital(); await dono.post('/api/pessoas/remover', { id: (await mor.get('/api/inicio')).d.eu.id }); assert.equal(await st(dela), 401);
  e = await parear(m); c.db.rodar('UPDATE atalhos SET usado=?', Date.now() - 31 * 86400000); assert.equal(await st(e), 401); c.contas.limpar(); assert.equal((await dono.get('/api/escuta')).d.length, 0);
});
test('segundo plano, voz natural: só o que a central acabou de responder àquele acesso; texto do app não vira fala', async (t) => {
  const ditos = [], f = http.createServer(async (q, r) => { const p = []; for await (const d of q) p.push(d); if (q.url === '/v1/voices') return r.end('{"voices":[{"voice_id":"a","name":"Ana"},{"voice_id":"b","name":"Bia"}]}'); ditos.push([q.url.split('?')[0].split('/').at(-1), JSON.parse(Buffer.concat(p)).text]); r.end(`mp3-${ditos.length}`); }); await new Promise((r) => f.listen(0, '127.0.0.1', r)); t.after(() => { f.closeAllConnections(); f.close(); });
  const m = await srv({ urlVoz: `http://127.0.0.1:${f.address().port}`, env: { ELEVENLABS_API_KEY: 'segredo-da-voz' } }); t.after(m.fim); m.ap('TV da sala', 'tv', 'Sala'); await m.dono.post('/api/voz/escolha', { id: 'b' }); const e = await parear(m), pede = (frase, x = {}) => e.app.post('/api/escuta/pedir', { frase, ...x }, e.h), som = (x, h = e.h) => e.app.post('/api/escuta/falar', x, h);
  assert.deepEqual(Object.keys((await pede('que horas são')).d).sort(), ['nome', 'texto'], 'app antigo: resposta de sempre'); assert.equal(ditos.length, 0);
  const r = (await pede('liga a tv', { voz: true })).d; assert.deepEqual(r.partes, ['TV da sala: ligado.']); const a = await som({ fala: r.fala, parte: 0, texto: 'fala outra coisa' }); assert.equal(a.st, 200); assert.equal(a.h.get('content-type'), 'audio/mpeg'); assert.match(a.d.toString(), /^mp3-1$/); assert.deepEqual(ditos, [['b', 'TV da sala: ligado.']], 'a voz escolhida nos Ajustes, uma vez só'); assert.ok(!JSON.stringify([r, [...a.h]]).includes('segredo'));
  assert.equal((await som({ texto: 'qualquer coisa' })).st, 404); assert.equal((await som({ fala: r.fala, parte: 9 })).st, 404); const o = await parear(m); assert.equal((await som({ fala: r.fala, parte: 0 }, o.h)).st, 404, 'outro acesso não pega'); assert.equal((await e.app.post('/api/falar', { texto: 'livre' }, { ...e.h, origin: m.c.origem })).st, 401); assert.equal(ditos.length, 1);
  await m.dono.post('/api/voz/escolha', { id: 'b', natural: false }); assert.equal((await pede('desliga a tv', { voz: true })).d.fala, undefined, 'preferiu a voz do celular'); assert.equal((await pede('silêncio', { voz: true })).d.texto, '');
});
