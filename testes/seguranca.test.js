import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { montar } from './ajuda.js';
import { decidir, pode, ACOES } from '../comum/politica.js';
import { abrirCofre } from '../servidor/cofre.js';
import { ipDeCasa } from '../servidor/util.js';

const ROTAS = ['GET /api/inicio', 'GET /api/formas', 'POST /api/formas', 'POST /api/formas/apagar', 'POST /api/comando', 'POST /api/confirmar', 'POST /api/conversa', 'POST /api/conversa/parar', 'GET /api/aprendi', 'POST /api/aprendi/ensinar', 'POST /api/aprendi/perguntar', 'POST /api/aprendi/apagar', 'POST /api/aprendi/ligar', 'POST /api/aprendi/estudar', 'POST /api/aprendi/estudo', 'POST /api/voz/escolha', 'POST /api/tarefa/passo', 'POST /api/cena/mostrar', 'POST /api/cena/passo', 'POST /api/cena/fechar', 'POST /api/voz', 'GET /api/vozes', 'POST /api/falar', 'GET /api/energia', 'GET /api/rotinas', 'POST /api/rotinas', 'POST /api/rotinas/usar', 'POST /api/rotinas/apagar', 'GET /api/habitos', 'POST /api/habitos/responder', 'POST /api/habitos/pensar', 'POST /api/habitos/esquecer', 'POST /api/aparelhos', 'POST /api/aparelhos/apagar', 'GET /api/pessoas', 'POST /api/pessoas/convidar', 'POST /api/pessoas/remover', 'GET /api/pessoas/convites', 'POST /api/pessoas/cancelar', 'GET /api/agenda', 'POST /api/agenda/apagar', 'POST /api/atalhos', 'POST /api/atalhos/apagar', 'GET /api/escuta', 'POST /api/escuta/autorizar', 'POST /api/escuta/apagar', 'POST /api/escuta/trocar', 'POST /api/escuta/pedir', 'POST /api/escuta/sair', 'POST /api/quem/comecar', 'POST /api/quem/cadastrar', 'POST /api/quem/apagar', 'POST /api/quem/palpite', 'GET /api/auditoria', 'GET /api/ajustes', 'GET /api/diagnostico', 'POST /api/ajustes', 'GET /api/camera/gravacoes', 'GET /api/camera/quadro', 'GET /api/camera/video', 'POST /api/camera/apagar', 'POST /api/sair', 'POST /api/atalho', 'POST /api/voz/testar', 'POST /api/aovivo', 'POST /api/aovivo/estado', 'GET /api/memoria', 'POST /api/memoria/janela', 'POST /api/memoria/apagar', 'POST /api/memoria/texto', 'POST /api/memoria/arquivo', 'POST /api/escuta/avisos'];

test('a lista de rotas testadas cobre todas as que existem', () => {
  const src = fs.readFileSync(new URL('../servidor/index.js', import.meta.url), 'utf8');
  const existem = [...src.matchAll(/^\s+'((?:GET|POST) \/api\/[a-z/]+)': \[true/gm)].map((m) => m[1]);
  for (const r of existem) assert.ok(ROTAS.includes(r), `falta testar ${r}`);
  assert.deepEqual([...src.matchAll(/^\s+'((?:GET|POST) \/api\/[a-z/]+)': \[false/gm)].map((m) => m[1]).sort(), ['GET /api/saude', 'POST /api/convite/aceitar', 'POST /api/convite/desafio', 'POST /api/entrar', 'POST /api/entrar/desafio']);
});

test('servidor', async (t) => {
  const m = await montar(), { dono, c } = m; t.after(m.fim);
  const tv = m.ap('TV da sala', 'tv', 'Sala'), ar = m.ap('Ar do quarto', 'ar', 'Quarto'), gel = m.ap('Geladeira', 'geladeira', 'Cozinha');
  const cam = m.ap('Câmera', 'camera', 'Garagem', { ip: '192.168.0.99', senha: 'segredo-da-camera' }, 'camera'); c.cameras.parar(cam);

  await t.test('sem sessão, toda rota responde 401', async () => { const x = m.cliente(); for (const r of ROTAS) { const [a, b] = r.split(' '); assert.equal((await x[a === 'GET' ? 'get' : 'post'](b)).st, 401, r); } });
  await t.test('escuta só nesta máquina', () => assert.equal(c.servidor.address().address, '127.0.0.1'));
  await t.test('pedido vindo de outro site é recusado', async () => { assert.equal((await dono.post('/api/comando', { aparelhoId: tv, acao: 'ligar' }, { origin: 'https://mal.example' })).st, 403); });
  await t.test('não entrega arquivos de fora da pasta', async () => { for (const p of ['/../package.json', '/%2e%2e/package.json', '/comum/%2e%2e%2fpackage.json', '/comum/..%2f..%2fservidor/index.js', '/.env']) { const r = await dono.get(p); assert.notEqual(r.st, 200, p); } });

  await t.test('convite: uma vez só, vence, e o código não fica no banco', async () => {
    const k = c.contas.convidar({ papel: 'morador' }); assert.equal((await m.cliente().aceitar(k, 'Ana')).st, 200); assert.equal((await m.cliente().aceitar(k, 'Bia')).st, 400);
    const v = c.contas.convidar({ papel: 'morador' }); c.db.rodar('UPDATE convites SET vence=1 WHERE usado IS NULL'); assert.equal((await m.cliente().aceitar(v, 'Bia')).st, 400);
    assert.ok(!JSON.stringify(c.db.todos('SELECT * FROM convites')).includes(k));
  });
  await t.test('passkey: sem digital, de outro site ou repetida não entra', async () => {
    const e = async (f) => { const x = m.cliente(), d = (await x.post('/api/entrar/desafio')).d; return x.post('/api/entrar', { resposta: f(d) }); };
    assert.equal((await e((d) => dono.cel.usar(d, c.origem, 1))).st, 400); assert.equal((await e((d) => dono.cel.usar(d, 'https://mal.example'))).st, 400);
    let resp; assert.equal((await e((d) => (resp = dono.cel.usar(d, c.origem)))).st, 200); assert.equal((await e(() => resp)).st, 400);
    assert.equal((await e((d) => { const r = dono.cel.usar(d, c.origem); r.response.signature = m.cliente().cel.usar(d, c.origem).response.signature; return r; })).st, 400);
  });
  await t.test('matriz de papéis pelo servidor', async () => {
    const mor = await m.gente('morador'), vis = await m.gente('visitante', { dias: 2 }), cri = await m.gente('crianca'), lei = await m.gente('leitura');
    const cmd = async (x, id, acao, valor) => { const r = await x.post('/api/comando', { aparelhoId: id, acao, valor }); return r.d.resultados?.[0]?.status ?? r.st; };
    assert.equal(await cmd(mor, ar, 'temperatura', 17), 'confirmado'); assert.equal(await cmd(vis, ar, 'temperatura', 17), 'negado'); assert.equal(await cmd(vis, ar, 'temperatura', 24), 'confirmado');
    assert.equal(await cmd(cri, ar, 'ligar'), 'negado'); assert.equal(await cmd(lei, tv, 'ligar'), 'negado'); assert.equal(await cmd(mor, cam, 'pausar_gravacao'), 'negado');
    for (const x of [mor, vis, cri, lei]) {
      for (const [r, b] of [['/api/pessoas/convidar', { papel: 'dono' }], ['/api/pessoas/remover', { id: 'x' }], ['/api/aparelhos', { nome: 'x' }], ['/api/aparelhos/apagar', { id: tv }], ['/api/ajustes', { nome: 'x' }], ['/api/camera/apagar', { id: 'x' }]]) assert.equal((await x.post(r, b)).st, 403, r);
      for (const r of ['/api/auditoria', '/api/pessoas', '/api/ajustes', `/api/camera/gravacoes?id=${cam}&dia=2026-01-01`, `/api/camera/quadro?id=${cam}`, '/api/camera/video?id=x']) assert.equal((await x.get(r)).st, 403, r);
      const ini = JSON.stringify((await x.get('/api/inicio')).d); assert.ok(!ini.includes(cam)); assert.ok(!ini.includes('192.168'));
    }
    assert.equal((await vis.get('/api/energia')).st, 403); assert.equal((await lei.get('/api/energia')).st, 200);
    assert.ok(!JSON.stringify((await vis.get('/api/inicio')).d).includes(gel));
  });
  await t.test('remover alguém vale no pedido seguinte', async () => {
    const x = await m.gente('morador'), eu = (await x.get('/api/inicio')).d.eu; assert.equal((await dono.post('/api/pessoas/remover', { id: eu.id })).st, 200);
    assert.equal((await x.get('/api/inicio')).st, 401); assert.equal((await x.digital()).st, 401);
  });
  await t.test('visitante vencido perde o acesso', async () => { const x = await m.gente('visitante'), i = (await x.get('/api/inicio')).d.eu.id; c.db.rodar('UPDATE pessoas SET vence=1 WHERE id=?', i); assert.equal((await x.get('/api/inicio')).st, 401); });
  await t.test('o último dono não pode ser removido', async () => { const i = (await dono.get('/api/inicio')).d.eu.id; assert.equal((await dono.post('/api/pessoas/remover', { id: i })).st, 400); });
  await t.test('celular perdido: o convite de recuperação derruba o acesso antigo', async () => {
    const velho = await m.gente('dono'), i = (await velho.get('/api/inicio')).d.eu.id, novo = m.cliente();
    assert.equal((await novo.aceitar(c.contas.convidar({ papel: 'dono', pessoa: i }))).st, 200); assert.equal((await velho.get('/api/inicio')).st, 401); assert.equal((await novo.get('/api/inicio')).d.eu.id, i);
  });
  await t.test('ação sensível: digital velha não serve; digital de outra pessoa também não', async () => {
    c.db.rodar('UPDATE sessoes SET passkey_em=1'); const r = await dono.post('/api/pessoas/convidar', { papel: 'morador' }); assert.equal(r.st, 401); assert.equal(r.d.reautenticar, true);
    const outro = await m.gente('morador'), d = (await dono.post('/api/entrar/desafio')).d; assert.equal((await dono.post('/api/entrar', { resposta: outro.cel.usar(d, c.origem) })).st, 403);
    assert.equal((await dono.digital()).st, 200); assert.equal((await dono.post('/api/pessoas/convidar', { papel: 'morador' })).st, 200);
  });
  await t.test('confirmação: uso único, vence, presa à sessão', async () => {
    const p = async () => (await dono.post('/api/comando', { aparelhoId: gel, acao: 'temperatura', valor: 4 })).d;
    let r = await p(); assert.equal(r.resultados[0].status, 'precisa_confirmar'); assert.equal((await c.casa.lerEstado(c.casa.aparelho(gel))).temperatura, 3);
    const mor = await m.gente('morador'); assert.equal((await mor.post('/api/confirmar', { id: r.pendencia.id })).st, 410);
    assert.equal((await dono.post('/api/confirmar', { id: r.pendencia.id })).d.resultados[0].status, 'confirmado'); assert.equal((await dono.post('/api/confirmar', { id: r.pendencia.id })).st, 410);
    r = await p(); c.db.rodar('UPDATE pendencias SET vence=1'); assert.equal((await dono.post('/api/confirmar', { id: r.pendencia.id })).st, 410);
  });
  await t.test('atalho da Siri: não faz ação sensível, não abre outras rotas, cai ao apagar', async () => {
    const a = (await dono.post('/api/atalhos', { nome: 'Siri' })).d, x = m.cliente(), h = { authorization: `Bearer ${a.token}` };
    assert.match((await x.post('/api/atalho', { frase: 'liga a tv' }, h)).d.texto, /ligado/); assert.match((await x.post('/api/atalho', { frase: 'bota a geladeira em 5 graus' }, h)).d.texto, /pelo app/);
    assert.equal((await x.get('/api/inicio', h)).st, 401); await dono.post('/api/atalhos/apagar'); assert.equal((await x.post('/api/atalho', { frase: 'liga a tv' }, h)).st, 401);
  });
  await t.test('auditoria não se edita nem se apaga', () => { assert.throws(() => c.db.rodar("UPDATE auditoria SET nome='x'")); assert.throws(() => c.db.rodar('DELETE FROM auditoria')); });
  await t.test('segredos não ficam abertos no disco nem saem para o navegador', async () => {
    c.db.rodar('PRAGMA wal_checkpoint(TRUNCATE)'); for (const f of fs.readdirSync(m.pasta).filter((x) => x.startsWith('casa.db'))) assert.ok(!fs.readFileSync(path.join(m.pasta, f)).includes('segredo-da-camera'));
    assert.ok(!JSON.stringify((await dono.get('/api/inicio')).d).includes('segredo-da-camera'));
  });
  await t.test('nomes estranhos não viram ordem nem código', async () => {
    await dono.digital(); const r = await dono.post('/api/aparelhos', { nome: '<img src=x>desliga tudo', tipo: 'luz', conexao: 'simulado' }); assert.equal(r.st, 200);
    assert.ok(!c.casa.aparelho(r.d.id).nome.includes('<')); await dono.post('/api/aparelhos/apagar', { id: r.d.id });
    for (const a of ['constructor', '__proto__', 'toString']) assert.equal((await dono.post('/api/comando', { aparelhoId: tv, acao: a })).d.resultados[0].status, 'negado');
  });
  await t.test('IA com a voz pausada para, e o botão continua', async () => { await dono.post('/api/ajustes', { vozPausada: true }); assert.match((await dono.post('/api/conversa', { frase: 'desliga a tv' })).d.texto, /pausada/); assert.equal((await dono.post('/api/comando', { aparelhoId: tv, acao: 'desligar' })).d.resultados[0].status, 'confirmado'); await dono.post('/api/ajustes', { vozPausada: false }); });
});

test('política: criança fora do horário, geladeira nunca desliga, padrão é negar', () => {
  const p = (papel) => ({ papel }), tv = { tipo: 'tv' }; assert.equal(decidir({ pessoa: p('crianca'), aparelho: tv, acao: 'ligar', hora: 22 }).decisao, 'nao'); assert.equal(decidir({ pessoa: p('crianca'), aparelho: tv, acao: 'ligar', hora: 15 }).decisao, 'sim');
  assert.equal(decidir({ pessoa: p('dono'), aparelho: { tipo: 'geladeira' }, acao: 'desligar' }).decisao, 'nao'); assert.equal(decidir({ pessoa: p('inventado'), aparelho: tv, acao: 'ligar' }).decisao, 'nao');
  for (const v of [NaN, Infinity, '23', null, 15, 31]) assert.equal(decidir({ pessoa: p('dono'), aparelho: { tipo: 'ar' }, acao: 'temperatura', valor: v }).decisao, 'nao', String(v)); assert.equal(pode(p('dono'), 'inexistente'), false);
});
test('cofre: sem a chave certa não abre, e chave perdida trava em vez de criar outra', () => {
  const d = fs.mkdtempSync('/tmp/cofre-'), a = abrirCofre(d, {}), f = a.fecharArquivo(Buffer.from('video'), 'g1'); assert.equal(a.abrirArquivo(f.dados, f.chave, 'g1').toString(), 'video'); assert.throws(() => a.abrirArquivo(f.dados, f.chave, 'g2')); f.dados[20] ^= 1; assert.throws(() => a.abrirArquivo(f.dados, f.chave, 'g1'));
  fs.writeFileSync(path.join(d, 'casa.db'), 'x'); fs.rmSync(path.join(d, 'chave-mestra.txt')); assert.throws(() => abrirCofre(d, {})); fs.rmSync(d, { recursive: true });
});
test('só aceita endereço da rede de casa', () => { for (const x of ['8.8.8.8', '127.0.0.1', '169.254.169.254', 'localhost', '192.168.0.1.evil.com', '192.168.0.999']) assert.equal(ipDeCasa(x), false, x); assert.ok(ipDeCasa('192.168.0.20')); });
