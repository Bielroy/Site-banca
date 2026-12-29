// Quem está falando: só um palpite. Desligado de fábrica, cada um cadastra a própria voz, e nada disso abre porta nenhuma.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { montar } from './ajuda.js';
import { criarRegistro } from '../servidor/registro.js';
import { resumir, juntar, comparar, distancia, valido, AMOSTRAS, TAMANHO, LIMIAR, TAXA } from '../comum/timbre.js';
// O navegador importa de "/comum/..."; aqui o mesmo arquivo é lido trocando só o endereço.
const { jeito, atrapalhou, comNome, ehCelular } = await import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(new URL('../web/quem.js', import.meta.url), 'utf8').replace("'/comum/timbre.js'", `'${new URL('../comum/timbre.js', import.meta.url)}'`))}`);

/** Voz de laboratório: pulsos no tom pedido passando por três ressonâncias (a "boca"), com sílabas. */
function falar({ tom, boca }, semente = 1, seg = 3) {
  const n = TAXA * seg, x = new Float32Array(n); let s = semente, fase = 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32, e = boca.map(() => [0, 0]);
  for (let i = 0; i < n; i++) {
    const t = i / TAXA, sil = Math.floor(t * 4), v = [1, 1.12, 0.9][(sil + semente) % 3]; fase += tom * (1 + 0.06 * Math.sin(t * 5 + semente)) / TAXA; let y = (rnd() - 0.5) * 0.02; if (fase >= 1) { fase -= 1; y += 1; }
    boca.forEach((f, k) => { const r = Math.exp(-Math.PI * (70 + 40 * k) / TAXA), z = y + 2 * r * Math.cos(2 * Math.PI * f * v / TAXA) * e[k][0] - r * r * e[k][1]; e[k][1] = e[k][0]; e[k][0] = z; y = z * (1 - r); }); x[i] = y * Math.max(0.02, Math.sin(Math.PI * (t * 4 % 1)));
  } const topo = x.reduce((a, y) => Math.max(a, Math.abs(y)), 0); return x.map((y) => y / topo * 0.5 + (rnd() - 0.5) * 0.002);
}
const ANA = { tom: 215, boca: [620, 1900, 2950] }, BETO = { tom: 108, boca: [480, 1350, 2350] }, CAIO = { tom: 150, boca: [760, 1150, 3300] };
const v = (p, s) => { const r = resumir(falar(p, s)); assert.ok(r.v, r.falta); return r.v; }, seis = (p) => Array.from({ length: AMOSTRAS }, (_, i) => v(p, i + 1));
const ligar = (m) => m.dono.post('/api/ajustes', { quemFala: true }), cadastro = (p, extra = {}) => ({ aceite: true, amostras: seis(p), ...extra });
const total = (c) => c.db.um('SELECT COUNT(*) n FROM vozes').n, eu = async (x) => (await x.get('/api/inicio')).d;

test('o resumo separa vozes, repete na mesma pessoa e diz o que faltou', () => {
  const a = juntar(seis(ANA)), b = juntar(seis(BETO)), l = [{ n: 'a', m: a }, { n: 'b', m: b }]; assert.equal(a.length, TAMANHO); assert.ok(valido(a));
  for (let s = 20; s < 26; s++) { assert.equal(comparar(v(ANA, s), l)?.n, 'a'); assert.equal(comparar(v(BETO, s), l)?.n, 'b'); assert.equal(comparar(v(CAIO, s), l), null, 'quem não se cadastrou'); }
  assert.ok(Math.abs(2 ** a[TAMANHO - 2] - 215) < 12, 'tom certo, sem cair uma oitava');
  assert.equal(resumir(new Float32Array(TAXA * 3)).falta, 'baixa'); assert.equal(resumir(new Float32Array(500)).falta, 'curta'); assert.ok(resumir(falar(ANA, 1, 0.5)).falta); assert.ok(resumir(Float32Array.from({ length: TAXA * 3 }, () => Math.random() * 0.2 - 0.1)).falta, 'barulho não é voz');
  assert.equal(juntar([...seis(ANA).slice(1), v(BETO, 1)]), null, 'duas pessoas no mesmo cadastro');
});
test('na dúvida, não sabe: longe de todos, ou dois parecidos demais', () => {
  const a = juntar(seis(ANA)), quase = a.map((x) => x + 0.01), longe = a.map((x, i) => (i < 14 ? x + 4 : x)); assert.equal(comparar(a, []), null); assert.equal(comparar(a, [{ m: a }, { m: quase }]), null); assert.ok(distancia(a, longe) > LIMIAR); assert.equal(comparar(a, [{ m: longe }]), null);
  for (const ruim of [null, {}, [], a.slice(1), [...a, 1], a.map(() => NaN), a.map(() => '1'), a.map(() => 1e9)]) assert.equal(valido(ruim), false);
});
test('vem desligado; ligado, só adulto da casa cadastra, na própria sessão, com aceite e digital', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, mor = await m.gente('morador'); assert.deepEqual((await eu(dono)).quem, { ligado: false, cadastrada: false, apelido: null, ritmo: 'normal' });
  assert.equal((await dono.post('/api/quem/cadastrar', cadastro(ANA))).st, 403); assert.equal((await dono.post('/api/quem/palpite', { amostra: v(ANA, 1) })).d.quem, null); assert.equal((await mor.post('/api/ajustes', { quemFala: true })).st, 403); assert.equal((await ligar(m)).st, 200);
  for (const extra of [{ aceite: false }, { aceite: 'sim' }, { amostras: seis(ANA).slice(1) }, { amostras: [...seis(ANA).slice(1), [1]] }, { amostras: [...seis(ANA).slice(1), v(BETO, 1)] }, { ritmo: 'x' }]) assert.equal((await dono.post('/api/quem/cadastrar', cadastro(ANA, extra))).st, 400);
  for (const p of ['crianca', 'visitante', 'leitura']) { const x = await m.gente(p); assert.equal((await eu(x)).quem, null, p); for (const r of ['comecar', 'cadastrar', 'palpite']) assert.equal((await x.post(`/api/quem/${r}`, { ...cadastro(CAIO), amostra: v(ANA, 1) })).st, 403, `${p} ${r}`); }
  assert.equal((await m.cliente().post('/api/quem/palpite', { amostra: v(ANA, 1) })).st, 401); c.db.rodar('UPDATE sessoes SET passkey_em=0'); const r = await mor.post('/api/quem/cadastrar', cadastro(BETO)); assert.equal(r.st, 401); assert.equal(r.d.reautenticar, true); assert.equal(total(c), 0);
  await mor.digital(); const dela = (await eu(dono)).eu.id; assert.equal((await mor.post('/api/quem/cadastrar', { ...cadastro(BETO), pessoa: dela, id: dela })).st, 200); assert.deepEqual(c.db.todos('SELECT pessoa FROM vozes').map((x) => x.pessoa), [(await eu(mor)).eu.id], 'não dá para cadastrar por outra pessoa');
});
test('chama pelo nome escolhido; os números não aparecem em resposta, registro, diagnóstico nem disco', async (t) => {
  const linhas = [], m = await montar({ registro: criarRegistro({ escrever: (l) => linhas.push(l) }) }); t.after(m.fim); const { c, dono } = m, mor = await m.gente('morador'); await ligar(m); const respostas = [];
  respostas.push((await dono.post('/api/quem/cadastrar', cadastro(ANA, { apelido: 'Aninha', ritmo: 'devagar' }))).d, (await mor.post('/api/quem/cadastrar', cadastro(BETO))).d);
  const p = (x, voz, s = 30) => x.post('/api/quem/palpite', { amostra: v(voz, s) }).then((r) => { respostas.push(r.d); return r.d.quem; });
  assert.deepEqual(await p(mor, ANA), { nome: 'Aninha', ritmo: 'devagar', eu: false }); assert.deepEqual(await p(dono, ANA), { nome: 'Aninha', ritmo: 'devagar', eu: true }); assert.equal((await p(dono, BETO)).nome, 'morador');
  const antes = c.db.um('SELECT total_changes() n').n; assert.equal(await p(dono, CAIO), null); assert.equal(c.db.um('SELECT total_changes() n').n, antes, 'voz desconhecida não grava nada'); assert.equal(total(c), 2);
  c.db.rodar("UPDATE vozes SET dados='estragado' WHERE pessoa=?", (await eu(mor)).eu.id); assert.equal(await p(dono, BETO), null);
  respostas.push(await eu(dono), (await dono.get('/api/pessoas')).d, (await dono.get('/api/ajustes')).d, (await dono.get('/api/diagnostico')).d, (await dono.get('/api/auditoria')).d, linhas); assert.ok(linhas.length); const tudo = JSON.stringify(respostas), modelo = juntar(seis(ANA));
  for (const n of modelo.filter((x) => String(x).length > 5)) assert.ok(!tudo.includes(String(n)), `vazou ${n}`); assert.match(tudo, /cadastrou a própria voz/); assert.ok(!linhas.join().includes('Aninha'));
  c.db.um('PRAGMA wal_checkpoint(TRUNCATE)'); const disco = fs.readFileSync(path.join(m.pasta, 'casa.db')); assert.ok(!disco.includes('Aninha')); assert.ok(!disco.includes(String(modelo[3])));
  // Trocar a linha de pessoa no banco não faz uma voz virar outra: a cifra é presa a quem cadastrou.
  c.db.rodar('UPDATE vozes SET dados=(SELECT dados FROM vozes WHERE pessoa=?) WHERE pessoa=?', (await eu(dono)).eu.id, (await eu(mor)).eu.id); assert.equal((await p(mor, ANA)).nome, 'Aninha');
});
test('o palpite não muda sessão, permissão, digital nem confirmação', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, mor = await m.gente('morador'), cri = await m.gente('crianca'); await ligar(m); await dono.post('/api/quem/cadastrar', cadastro(ANA)); const cam = m.ap('Câmera', 'camera', '', { ip: '192.168.0.30' }, 'camera'), gel = m.ap('Geladeira', 'geladeira');
  c.db.rodar('UPDATE sessoes SET passkey_em=1'); const foto = () => JSON.stringify([c.db.todos('SELECT hash,pessoa,vence,passkey_em FROM sessoes ORDER BY hash'), c.db.todos('SELECT id,papel,camera,removida FROM pessoas ORDER BY id'), c.db.todos('SELECT * FROM pendencias')]), antes = foto(), q = (await mor.post('/api/quem/palpite', { amostra: v(ANA, 31) })).d.quem; assert.equal(q.nome, 'Alex'); assert.equal(foto(), antes);
  const { eu: e } = await eu(mor); assert.equal(e.papel, 'morador'); assert.equal(e.pode.ver_camera, false); assert.equal((await mor.get(`/api/camera/quadro?id=${cam}`)).st, 403); assert.equal((await mor.get('/api/pessoas')).st, 403);
  const forja = { quem: { nome: 'Alex', eu: true }, pessoa: c.db.um("SELECT id FROM pessoas WHERE papel='dono'").id, amostra: v(ANA, 31) }; assert.equal((await mor.post('/api/pessoas/convidar', { papel: 'dono', ...forja })).st, 403); assert.equal((await dono.post('/api/pessoas/convidar', { papel: 'morador', ...forja })).st, 401, 'nem a voz do dono vale como digital');
  const r = (await mor.post('/api/comando', { aparelhoId: gel, acao: 'temperatura', valor: 4, ...forja })).d; assert.ok(r.pendencia, 'geladeira continua pedindo toque'); assert.equal((await cri.post('/api/comando', { aparelhoId: gel, acao: 'temperatura', valor: 4, ...forja })).d.resultados[0].status, 'negado');
  await mor.post('/api/conversa', { frase: 'liga a geladeira', ...forja }); assert.ok(c.db.todos('SELECT DISTINCT nome FROM auditoria WHERE oque LIKE ?', '%eladeira%').every((x) => x.nome !== 'Alex'), 'na atividade fica quem entrou, não quem pareceu falar');
  for (const a of ['assistente', 'casa', 'contas', 'passkey', 'camera']) assert.ok(!/quem\.js|timbre\.js/.test(fs.readFileSync(new URL(`../servidor/${a}.js`, import.meta.url), 'utf8')), a);
});
test('some quando a pessoa apaga, é removida, diz "esquece tudo" ou o dono desliga; e não vai na cópia', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, mor = await m.gente('morador'), grava = (x, voz) => x.post('/api/quem/cadastrar', cadastro(voz)); await ligar(m); await grava(dono, ANA); await grava(mor, BETO);
  const arq = await c.copias.fazer('2026-12-02'), p = path.join(m.pasta, 'x.db'); fs.writeFileSync(p, c.cofre.abrirCopia(fs.readFileSync(arq))); const b = new DatabaseSync(p); assert.equal(b.prepare('SELECT COUNT(*) n FROM vozes').get().n, 0); b.close(); assert.ok(!fs.readFileSync(p).includes(c.db.um('SELECT dados FROM vozes').dados.slice(0, 40)));
  c.db.rodar('UPDATE sessoes SET passkey_em=1'); const cifra = c.db.um('SELECT dados FROM vozes WHERE pessoa=?', (await eu(dono)).eu.id).dados.slice(0, 40); assert.equal((await dono.post('/api/quem/apagar')).st, 200, 'apagar não pede digital'); assert.equal(total(c), 1); assert.equal((await mor.post('/api/quem/palpite', { amostra: v(ANA, 32) })).d.quem, null);
  for (const a of fs.readdirSync(m.pasta).filter((x) => x.startsWith('casa.db'))) assert.ok(!fs.readFileSync(path.join(m.pasta, a)).includes(cifra), `resto em ${a}`);
  await dono.digital(); await dono.post('/api/pessoas/remover', { id: (await eu(mor)).eu.id }); assert.equal(total(c), 0); await grava(dono, ANA); await dono.post('/api/conversa', { frase: 'esquece tudo' }); assert.ok(total(c) > 0, 'pergunta antes'); await dono.post('/api/conversa', { frase: 'sim' }); assert.equal(total(c), 0);
  await grava(dono, ANA); await dono.post('/api/ajustes', { nome: 'Jarvis' }); assert.equal(total(c), 1, 'mudar outro ajuste não apaga'); await dono.post('/api/ajustes', { quemFala: false }); assert.equal(total(c), 0); await ligar(m); assert.equal((await eu(dono)).quem.cadastrada, false);
});
test('acesso vencido ou rebaixado sai do palpite, e há limite de tentativas', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, mor = await m.gente('morador'); await ligar(m); await mor.post('/api/quem/cadastrar', cadastro(BETO)); const p = () => dono.post('/api/quem/palpite', { amostra: v(BETO, 33) }); assert.ok((await p()).d.quem);
  c.db.rodar("UPDATE pessoas SET papel='crianca' WHERE papel='morador'"); assert.equal((await p()).d.quem, null); for (const amostra of [undefined, 'x', [1, 2]]) assert.equal((await dono.post('/api/quem/palpite', { amostra })).st, 400); let st; for (let i = 0; i < 20; i++) st = (await p()).st; assert.equal(st, 429);
});
test('microfone: no celular nunca disputa com o reconhecimento, e no computador desiste sozinho', () => {
  const n = (userAgent, maxTouchPoints = 0) => ({ userAgent, maxTouchPoints }); assert.ok(ehCelular(n('Linux; Android 9')) && ehCelular(n('iPhone')) && ehCelular(n('Macintosh; Intel Mac', 5))); assert.ok(!ehCelular(n('Macintosh; Intel Mac')) && !ehCelular(n('Windows NT')));
  assert.equal(jeito({ transcricao: true, celular: true }), 'gravacao'); assert.equal(jeito({ celular: true }), 'nao'); assert.equal(jeito({ celular: false }), 'junto'); assert.equal(jeito({ falhou: true }), 'nao');
  assert.ok(atrapalhou({ entendeu: false, erro: 'audio-capture' })); assert.ok(atrapalhou({ entendeu: true, resumo: { falta: 'baixa' } }), 'gravou silêncio'); assert.ok(atrapalhou({ entendeu: false, erro: 'no-speech', resumo: { v: [1] } }), 'o reconhecimento ficou surdo'); assert.ok(!atrapalhou({ entendeu: true, resumo: { v: [1] } })); assert.ok(!atrapalhou({ entendeu: true, resumo: { falta: 'curta' } })); assert.ok(!atrapalhou({ entendeu: false, erro: 'network', resumo: { v: [1] } })); assert.ok(!atrapalhou({ entendeu: false, erro: 'no-speech', resumo: { falta: 'baixa' } }), 'ninguém falou');
});
test('o nome entra só no chamamento, sem trocar o resto da resposta', () => {
  const bia = { nome: 'Bia', eu: false }; assert.equal(comNome('Oi, Alex! Tudo bem?', 'Alex', bia, true), 'Oi, Bia! Tudo bem?'); assert.equal(comNome('Luz: ligado.', 'Alex', bia, true), 'Bia, luz: ligado.'); assert.equal(comNome('TV: ligado.', 'Alex', bia, true), 'Bia, TV: ligado.'); assert.equal(comNome('Luz: ligado.', 'Alex', bia, false), 'Luz: ligado.');
  assert.equal(comNome('A agenda de Alex está vazia.', 'Alex', bia, false), 'A agenda de Alex está vazia.'); assert.equal(comNome('Oi, Alexandre!', 'Alex', bia, false), 'Oi, Alexandre!'); assert.equal(comNome('Oi, Alex!', 'Alex', { nome: 'Lelê', eu: true }, true), 'Oi, Lelê!'); assert.equal(comNome('Oi, Alex!', 'Alex', null, true), 'Oi, Alex!'); assert.equal(comNome('Oi, A.B!', 'A.B', { nome: '$&', eu: false }, false), 'Oi, $&!');
});
