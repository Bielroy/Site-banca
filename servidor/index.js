import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirCofre } from './cofre.js';
import { abrirBanco } from './banco.js';
import { criarContas } from './contas.js';
import { criarCasa } from './casa.js';
import { criarCameras } from './camera.js';
import { criarIA } from './ia.js';
import { criarConversas } from './conversas.js';
import { criarTarefas } from './tarefas.js';
import { criarClima } from './clima.js';
import { criarQuem } from './quem.js';
import { criarFrases } from './frases.js';
import { criarLembradas } from './lembradas.js';
import { criarPesquisa } from './pesquisa.js';
import { criarSaber } from './saber.js';
import { criarCerebro } from './cerebro.js';
import { criarEstudo } from './estudo.js';
import { indice } from '../comum/semelhanca.js';
import { criarAssistente, semTela, SEGUNDO_PLANO } from './assistente.js';
import { criarVoz, emPedacos } from './voz.js';
import { criarVozLocal } from './voz-local.js';
import { criarAoVivo } from './aovivo.js';
import { criarFormas } from './formas.js';
import { criarReceitas } from './receitas.js';
import { criarCotidiano } from './cotidiano.js';
import { validarObjeto } from '../comum/pecas.js';
import { limpar } from '../comum/entender.js';
import { criarGuardados } from './guardados.js';
import { criarLembretes } from './lembretes.js';
import { criarSentido } from './sentido.js';
import { criarDocumentos } from './documentos.js';
import { criarAfazeres } from './afazeres.js';
import { JANELAS, PADRAO_JANELA } from '../comum/janela.js';
import { criarR2 } from './r2.js';
import { criarProjecao } from './projecao.js';
import { criarCopias } from './copias.js';
import { criarHabitos } from './habitos.js';
import { criarRegistro } from './registro.js';
import { criarDiagnostico } from './diagnostico.js';
import { limitador, erro, hash, id, texto, discoLivre } from './util.js';
import { pode, PEDE_PASSKEY, PAPEIS } from '../comum/politica.js';

net.setDefaultAutoSelectFamilyAttemptTimeout?.(2500); // o padrão (0,25 s por endereço) é curto para rede de celular: a IA e a voz davam "sem internet" à toa
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const CABECALHOS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'microphone=(self), camera=(), geolocation=(), publickey-credentials-get=(self), publickey-credentials-create=(self)', 'cross-origin-opener-policy': 'same-origin',
};

/** Tem internet? Dois endereços de infraestrutura, sem dado nenhum da casa. */
async function pingar() { try { await Promise.any(['https://1.1.1.1/', 'https://pt.wikipedia.org/'].map((x) => fetch(x, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(4000) }))); return true; } catch { return false; } }

export function criarCentral({ pasta, env = process.env, demo = false, urlIA, urlGemini, agoraIA, urlVoz, opcClima, opcPesquisa, segmento, passo, prazoFila, opcTv, opcVozLocal, opcLembretes, testarRede = pingar, discoLivre: livre = () => discoLivre(pasta), registro = criarRegistro(), manutencaoEm = 60000 } = {}) {
  fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
  const origem = (env.ORIGEM || `http://localhost:${env.PORTA || 8787}`).replace(/\/$/, ''), https = origem.startsWith('https:');
  if (!https && !/^http:\/\/localhost(:\d+)?$/.test(origem)) throw new Error('ORIGEM precisa ser https (ou http://localhost para testar).');
  const cofre = abrirCofre(pasta, env), db = abrirBanco(path.join(pasta, 'casa.db'));
  const imp = db.ajuste('impressao'); if (imp && imp !== cofre.impressao) throw new Error('A chave-mestra não é a que cifrou esta casa. Devolva a chave certa.'); if (!imp) db.ajustar('impressao', cofre.impressao);
  const contas = criarContas({ db, cofre, origem });
  let casa; const cameras = criarCameras({ db, cofre, r2: criarR2(env), pasta, segmento, aparelhoDe: () => casa.todos(), livre, registro, aviso: (m, area = 'nuvem') => { avisos[area] = m; } });
  const avisos = { copia: null, nuvem: null, disco: null }; // o último problema de cada área; null quando passou
  const projecao = criarProjecao({ casa: () => casa, cameras, pessoaDe: contas.pessoa, porta: Number(env.PORTA_TV || 8788), registro, ...opcTv });
  const ia = criarIA({ db, env, url: urlIA, urlGemini, ...(agoraIA ? { agora: agoraIA } : {}), registro }), habitos = criarHabitos({ db, env, ia, registro });
  casa = criarCasa({ db, cofre, cameras, projecao, habitos, demo, passo, prazoFila, registro }); habitos.usar(casa);
  const conversas = criarConversas({ db, cofre, registro }), tarefas = criarTarefas({ db, cofre, registro }), clima = criarClima({ db, registro, ...opcClima }), frases = criarFrases({ db, cofre, registro }), sentido = criarSentido({ env, registro }), lembradas = criarLembradas({ db, cofre, registro, sentido }), pesquisa = criarPesquisa({ db, env, registro, ...opcPesquisa }), saber = criarSaber({ db, cofre, registro }), cerebro = criarCerebro({ env, registro });
  const aovivo = criarAoVivo(), guardados = criarGuardados({ db, cofre, registro }), documentos = criarDocumentos({ guardados, sentido, cerebro, registro }), lembretes = criarLembretes({ guardados, avisar: aovivo.avisar, env, registro, ...opcLembretes }), formas = criarFormas({ guardados, registro, sentido }), afazeres = criarAfazeres({ db, guardados, lembretes, sentido, documentos, casa, clima, ouvindo: aovivo.alguem });
  const estudo = criarEstudo({ db, cofre, saber, cerebro, pesquisa, lembradas, registro, daCasa: (f) => ia.daCasa(f), podeSair: (p) => pode(p, 'internet') && db.ajuste('internet', true) }), assistente = criarAssistente({ db, cotidiano: env.PERGUNTAS_PRONTAS === 'nao' ? null : criarCotidiano({ sentido }), receitas: criarReceitas({ registro }), formas, afazeres, sentido, testarRede, saber, cerebro, estudo, casa, conversas, tarefas, clima, ia, frases, lembradas, pesquisa, habitos, env, registro });
  const quem = criarQuem({ db, cofre, pessoaDe: contas.pessoa, registro }); // só as rotas /api/quem usam: nada que decide acesso recebe isto
  const vozLocal = criarVozLocal({ env, registro, ...opcVozLocal });
  const voz = criarVoz({ db, cofre, pasta, aparelhos: () => casa.todos().map((a) => a.nome), env, base: urlVoz, registro, local: vozLocal }), usaVoz = (p) => voz.ligada() && pode(p, 'voz_paga');
  // O que a central acabou de responder a cada acesso da escuta: só isso o app pode pedir em voz natural. Fica na memória, por 3 minutos.
  const falas = new Map(), FALA_VALE = 180000, falavel = (t) => t.replace(/°C?/g, ' graus').replace(/kWh/g, 'quilowatt-hora');
  function guardarFala(token, pessoa, texto) {
    for (const [k, x] of falas) if (Date.now() - x.em > FALA_VALE || falas.size > 100) falas.delete(k); const partes = emPedacos(falavel(texto).slice(0, 1500), voz.temLocal() ? 110 : 220), i = id(); falas.set(i, { acesso: hash(token), pessoa: pessoa.id, partes, em: Date.now() });
    voz.falar(partes[0], null, pessoa).catch(() => {}); return { fala: i, partes }; // já vai fazendo a primeira parte, enquanto a resposta viaja
  }
  /** Voz para o app em segundo plano. semCelular: se a natural falhar, o app não fala com a do celular (é o padrão). */
  function comVoz(token, pessoa, texto) { if (!usaVoz(pessoa)) return {}; const e = voz.escolha(pessoa.id); if (!e.natural) return {}; const so = e.reserva !== 'celular'; if (!so && !voz.pronta()) return {}; return { ...guardarFala(token, pessoa, texto), ...(so ? { semCelular: true, ...(voz.caiu() ? { semVoz: voz.caiu().porque } : {}) } : {}) }; }
  const esperas = new Map(); // sessão -> a pergunta que ainda espera a IA
  const copias = criarCopias({ db, cofre, pasta, r2: criarR2(env), registro }), diagnostico = criarDiagnostico({ db, cerebro, estudo, saber, ia, casa, cameras, copias, registro, livre });
  const limite = limitador(), COOKIE = https ? '__Host-casa' : 'casa';

  const lerCorpo = (req, max) => new Promise((ok, no) => { let n = 0; const p = []; req.on('data', (d) => { n += d.length; if (n > max) { no(erro(413, 'Arquivo grande demais.')); req.destroy(); } else p.push(d); }); req.on('end', () => ok(Buffer.concat(p))); req.on('error', no); });
  const cookie = (t, vence) => `${COOKIE}=${t}; Path=/; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}; Max-Age=${Math.max(0, Math.floor((vence - Date.now()) / 1000))}`;
  const exige = (s, direito) => { if (!pode(s.pessoa, direito)) { casa.auditar({ pessoa: s.pessoa, origem: 'tela', oque: direito, resultado: 'negado' }); throw erro(403, 'Seu acesso não permite isso.'); } if (PEDE_PASSKEY.has(direito) && !s.recente) throw erro(401, 'Confirme com Face ID ou digital.', { reautenticar: true }); };
  const cam = (s, id, direito) => { exige(s, direito); const a = casa.aparelho(id); if (a?.tipo !== 'camera') throw erro(404, 'Câmera não encontrada.'); return a; };
  const euDe = (s) => ({ id: s.pessoa.id, nome: s.pessoa.nome, papel: s.pessoa.papel, papelNome: PAPEIS[s.pessoa.papel], pode: Object.fromEntries(['ver_energia', 'ver_camera', 'ver_gravacoes', 'apagar_gravacao', 'convidar', 'cadastrar', 'ajustes', 'auditoria', 'diagnostico', 'rotinas', 'habitos', 'analisar', 'atalhos'].map((d) => [d, pode(s.pessoa, d)])) });
  const reg = (s, oque, resultado = 'feito') => casa.auditar({ pessoa: s.pessoa, origem: 'tela', oque, resultado });

  // método + caminho -> [precisa de sessão, função]. Rota nova sem "true" salta aos olhos na revisão.
  const R = {
    'GET /api/saude': [false, () => ({ ok: true })],
    'POST /api/convite/desafio': [false, ({ c }) => contas.desafioCadastro(c.codigo)],
    'POST /api/convite/aceitar': [false, ({ c, res }) => { const r = contas.cadastrar(c); res.setHeader('set-cookie', cookie(r.token, r.vence)); casa.auditar({ pessoa: r.pessoa, origem: 'tela', oque: 'aceitou convite', resultado: 'feito' }); return { ok: true }; }],
    'POST /api/entrar/desafio': [false, () => contas.desafioEntrada()],
    'POST /api/entrar': [false, ({ c, res, s }) => { const r = contas.entrar({ resposta: c.resposta, aparelho: c.aparelho, sessao: s }); if (r.token) res.setHeader('set-cookie', cookie(r.token, r.vence)); casa.auditar({ pessoa: r.pessoa, origem: 'tela', oque: s ? 'confirmou com passkey' : 'entrou', resultado: 'feito' }); return { ok: true }; }],
    'POST /api/sair': [true, ({ s, res }) => { contas.sair(s); res.setHeader('set-cookie', cookie('', 0)); return { ok: true }; }],
    'GET /api/inicio': [true, ({ s }) => (usaVoz(s.pessoa) && voz.aquecer(), { eu: euDe(s), nome: assistente.nome(), aparelhos: casa.listar(s.pessoa), transcricao: !!env.OPENAI_API_KEY && pode(s.pessoa, 'voz_paga'), vozNatural: usaVoz(s.pessoa), vozLocal: voz.temLocal(), escutaApp: aovivo.appVivo(s.pessoa.id), ...(usaVoz(s.pessoa) && voz.caiu() ? { vozCaiu: voz.caiu() } : {}), ia: !!env.ANTHROPIC_API_KEY, demo, quem: quem.meu(s.pessoa), ...(pode(s.pessoa, 'habitos') ? { habitos: (({ avisos, sugestoes, dicas }) => ({ avisos, sugestoes, dicas }))(habitos.ver(s.pessoa)) } : {}) })],
    'POST /api/comando': [true, ({ s, c }) => casa.pedir({ pessoa: s.pessoa, sessao: s, origem: 'botao', itens: [{ aparelhoId: c.aparelhoId, acao: c.acao, valor: c.valor }] })],
    'POST /api/confirmar': [true, ({ s, c }) => casa.confirmar({ sessao: s, pendenciaId: c.id })],
    'POST /api/conversa': [true, async ({ s, c, res }) => {
      const corte = new AbortController(); if (c.troca) esperas.get(s.hash)?.abort(); esperas.set(s.hash, corte); res.on('close', () => { if (!res.writableEnded) corte.abort(); }); // a tela já pediu outra coisa, ou fechou: a pergunta geral para de esperar a IA
      try { const r = await assistente.conversar({ pessoa: s.pessoa, sessao: s, frase: c.frase, origem: c.escuta ? 'escuta' : 'voz', sinal: corte.signal }); if (r.esqueceu) quem.apagar(s.pessoa.id); return r; } finally { if (esperas.get(s.hash) === corte) esperas.delete(s.hash); }
    }],
    // O que ela aprendeu a responder: cada pessoa só vê e mexe no seu.
    'GET /api/aprendi': [true, async ({ s, u }) => ({ ...lembradas.listar(s.pessoa.id, u.searchParams.get('busca') || ''), temIA: ia.rota({ pessoa: s.pessoa, frase: 'o que é fotossíntese' }).ordem.length > 0, estuda: estudo.ligado(s.pessoa.id), estudos: saber.listar(s.pessoa.id), fila: estudo.fila(s.pessoa.id).length, podeEstudar: pode(s.pessoa, 'internet') && db.ajuste('internet', true), cerebro: cerebro.ligado() && await cerebro.vivo() })],
    'POST /api/aprendi/estudar': [true, async ({ s, c }) => { limite(`estudar:${s.pessoa.id}`, 6, 60000); if (c.assunto) return { texto: (await assistente.estudar(s.pessoa, texto(c.assunto, 80, 'O assunto'))).texto }; const n = await estudo.rodada([s.pessoa]); return { texto: n ? `Aprendi ${n === 1 ? 'mais uma resposta' : `mais ${n} respostas`}.` : 'Li o que achei, mas ainda não encontrei essas respostas.' }; }],
    'POST /api/aprendi/estudo': [true, ({ s, c }) => { if (c.id) { if (!saber.tirar(s.pessoa.id, c.id)) throw erro(404, 'Isso já foi apagado.'); } else estudo.ligar(s.pessoa.id, c.ligado === true); return { ok: true }; }],
    'POST /api/aprendi/ensinar': [true, ({ s, c }) => { const t = texto(c.resposta, 600, 'A resposta'); if (/\b(senha|cart[aã]o|cpf|pin)\b/i.test(t)) throw erro(400, 'Senha e documento eu não guardo.'); if (!lembradas.ensinar(s.pessoa.id, c.id, t)) throw erro(404, 'Essa pergunta não está mais na lista.'); return { ok: true }; }],
    'POST /api/aprendi/perguntar': [true, ({ s, c }) => assistente.pesquisarFalta(s.pessoa, c.id)],
    'POST /api/aprendi/apagar': [true, ({ s, c }) => { if (c.tudo === true) { lembradas.esquecer(s.pessoa.id); estudo.esquecer(s.pessoa.id); } else if (!lembradas.tirar(s.pessoa.id, c.id)) throw erro(404, 'Isso já foi apagado.'); return { ok: true }; }],
    'POST /api/aprendi/ligar': [true, ({ s, c }) => { lembradas.ligar(s.pessoa.id, c.ligado === true); return { ok: true }; }],
    'POST /api/conversa/parar': [true, ({ s }) => { esperas.get(s.hash)?.abort(); return { ok: true }; }],
    'POST /api/voz/escolha': [true, async ({ s, c }) => { exige(s, 'voz_paga'); await voz.escolher(s.pessoa.id, c); return { ok: true }; }],
    'GET /api/memoria': [true, ({ s }) => ({ janela: db.ajuste(`janela:${s.pessoa.id}`) || PADRAO_JANELA, janelas: Object.entries(JANELAS).map(([id, x]) => ({ id, nome: x.nome, diz: x.diz })), falas: conversas.todas(s.pessoa.id).length, claude: !!env.ANTHROPIC_API_KEY && pode(s.pessoa, 'usar_ia') !== false, documentos: documentos.listar(s.pessoa.id), notas: db.ajuste(`notas:${s.pessoa.id}`, []), sentido: sentido.ligado(), lembretes: lembretes.ativos(s.pessoa.id).map((x) => ({ id: x.id, tipo: x.tipo, nome: x.nome, em: x.em, repete: x.repete, saida: !!x.saida, pausado: x.pausado || null })) })],
    'POST /api/memoria/janela': [true, ({ s, c }) => { if (!Object.hasOwn(JANELAS, String(c.janela))) throw erro(400, 'Escolha um tamanho.'); db.ajustar(`janela:${s.pessoa.id}`, c.janela); return { ok: true }; }],
    'GET /api/formas': [true, ({ s }) => ({ formas: formas.listar(s.pessoa.id) })],
    'POST /api/formas': [true, ({ s, c }) => { limite(`formas:${s.pessoa.id}`, 30, 600000); const o = validarObjeto(c.objeto); if (!o || limpar(o.nome).length < 2) throw erro(400, 'Dê um nome e faça um desenho.'); formas.guardar(s.pessoa.id, o.nome, o, 'mao'); return { ok: true, nome: o.nome }; }],
    'POST /api/formas/apagar': [true, ({ s, c }) => { if (!formas.tirar(s.pessoa.id, c.id)) throw erro(404, 'Isso já foi apagado.'); return { ok: true }; }],
    'POST /api/memoria/apagar': [true, ({ s, c }) => { const p = s.pessoa.id; if (c.documento && !documentos.tirar(p, c.documento)) throw erro(404, 'Isso já foi apagado.'); if (c.lembrete && !lembretes.tirar(p, c.lembrete)) throw erro(404, 'Isso já foi apagado.'); if (typeof c.nota === 'string') db.ajustar(`notas:${p}`, db.ajuste(`notas:${p}`, []).filter((x) => x !== c.nota)); return { ok: true }; }],
    'POST /api/memoria/texto': [true, async ({ s, c }) => { limite(`importar:${s.pessoa.id}`, 20, 600000); const t = String(c.texto || ''); if (t.trim().length < 20) throw erro(400, 'Cole um texto maior.'); return documentos.importar(s.pessoa.id, { nome: c.nome || 'Texto colado', texto: t }); }],
    'POST /api/memoria/arquivo': [true, async ({ s, u, bruto }) => { limite(`importar:${s.pessoa.id}`, 20, 600000); return documentos.importar(s.pessoa.id, { nome: u.searchParams.get('nome'), dados: bruto }); }],
    'POST /api/quem/comecar': [true, ({ s }) => { exige(s, 'cadastrar_voz'); return { ok: true }; }], // pede a digital antes de gravar, não depois
    'POST /api/quem/cadastrar': [true, ({ s, c }) => { exige(s, 'cadastrar_voz'); quem.cadastrar(s.pessoa, c); reg(s, 'cadastrou a própria voz'); return quem.meu(s.pessoa); }],
    'POST /api/quem/apagar': [true, ({ s }) => { if (quem.apagar(s.pessoa.id)) reg(s, 'apagou a própria voz'); return { ok: true }; }],
    'POST /api/quem/palpite': [true, ({ s, c }) => { exige(s, 'quem_fala'); limite(`quem:${s.pessoa.id}`, 20, 60000); return { quem: quem.palpite(s.pessoa, c.amostra) }; }],
    'POST /api/tarefa/passo': [true, ({ s, c }) => ({ ok: c.fim ? tarefas.fim(s.pessoa.id, c.id) : tarefas.passo(s.pessoa.id, c.id, c.passo) })],
    'POST /api/cena/mostrar': [true, async ({ s, c }) => { const naTv = projecao.cena.guardar(s.hash, s.pessoa, c); try { const r = await casa.pedir({ pessoa: s.pessoa, sessao: s, origem: 'botao', itens: [{ aparelhoId: c.aparelhoId, acao: 'mostrar', valor: 'cena' }] }); return { ...r, naTv: naTv() }; } finally { naTv(); } }],
    'POST /api/cena/passo': [true, ({ s, c }) => ({ naTv: projecao.cena.passo(s.hash, s.pessoa, c) })],
    'POST /api/cena/fechar': [true, async ({ s }) => { for (const aparelhoId of projecao.cena.fechar(s.hash, s.pessoa)) await casa.pedir({ pessoa: s.pessoa, sessao: s, origem: 'botao', itens: [{ aparelhoId, acao: 'tirar_da_tela' }] }); return { ok: true }; }],
    'POST /api/voz': [true, async ({ s, bruto, tipo }) => { exige(s, 'voz_paga'); return { frase: await assistente.transcrever(bruto, tipo, s.pessoa) }; }],
    'GET /api/vozes': [true, async ({ s }) => { exige(s, 'voz_paga'); return { vozes: await voz.listar() }; }],
    'POST /api/voz/testar': [true, ({ s }) => { exige(s, 'voz_paga'); limite(`testar:${s.pessoa.id}`, 6, 60000); return voz.testar(s.pessoa); }],
    'POST /api/aovivo': [true, ({ s, c, res }) => { const corte = new AbortController(); res.on('close', () => corte.abort()); return aovivo.tela(s.pessoa.id, s.hash, { desde: Number(c.desde) || 0, fundo: c.fundo === true, sinal: corte.signal }); }],
    'POST /api/aovivo/estado': [true, ({ s, c }) => { if (c.id) return { ok: aovivo.contou(s.pessoa.id, c.id, c.oque === 'pronto' ? 'pronto' : 'recebi') }; aovivo.estado(s.pessoa.id, s.hash, { saiu: c.saiu === true, microfone: typeof c.microfone === 'boolean' ? c.microfone : null }); return { ok: true }; }],
    'POST /api/falar': [true, ({ s, c }) => { exige(s, 'voz_paga'); return voz.falar(c.texto, c.voz, s.pessoa); }],
    'GET /api/energia': [true, ({ s, u }) => { exige(s, 'ver_energia'); const p = u.searchParams.get('periodo'); return casa.energia(['hoje', 'semana', 'mes'].includes(p) ? p : 'mes'); }],
    'GET /api/rotinas': [true, ({ s }) => { exige(s, 'rotinas'); return casa.rotinas(); }],
    'POST /api/rotinas': [true, ({ s, c }) => { exige(s, 'rotinas'); const aceitou = c.sugestao ? habitos.achar(s.pessoa, c.sugestao) : null, i = casa.salvarRotina(c, s.pessoa); aceitou?.('aceitar'); reg(s, `criou rotina ${c.nome}`); return { id: i }; }],
    'GET /api/habitos': [true, ({ s }) => { exige(s, 'habitos'); return { ...habitos.ver(s.pessoa), semanal: db.ajuste('analise_semanal', false) }; }],
    'POST /api/habitos/responder': [true, ({ s, c }) => { exige(s, 'habitos'); return habitos.responder(s.pessoa, c.id, c.resposta); }],
    'POST /api/habitos/pensar': [true, ({ s }) => { exige(s, 'analisar'); reg(s, 'mandou o resumo da casa para a IA'); return habitos.pensar(s.pessoa); }],
    'POST /api/habitos/esquecer': [true, ({ s }) => { exige(s, 'ajustes'); habitos.esquecer(); reg(s, 'apagou os costumes aprendidos'); return { ok: true }; }],
    'POST /api/rotinas/usar': [true, ({ s, c }) => { exige(s, 'rotinas'); const r = casa.rotinas().find((x) => x.id === c.id); if (!r) throw erro(404, 'Rotina não encontrada.'); return casa.pedir({ pessoa: s.pessoa, sessao: s, origem: 'rotina', itens: r.acoes }); }],
    'POST /api/rotinas/apagar': [true, ({ s, c }) => { exige(s, 'rotinas'); const r = casa.rotinas().find((x) => x.id === c.id); if (!r || (s.pessoa.papel !== 'dono' && r.pessoa !== s.pessoa.id)) throw erro(403, 'Só quem criou ou o dono apaga.'); db.rodar('DELETE FROM rotinas WHERE id=?', r.id); habitos.mudou(); reg(s, `apagou rotina ${r.nome}`); return { ok: true }; }],
    'POST /api/aparelhos': [true, async ({ s, c }) => { exige(s, 'cadastrar'); const a = casa.salvarAparelho(c, c.id || null); reg(s, `${c.id ? 'editou' : 'cadastrou'} ${a.nome}`); if (a.tipo === 'camera') { cameras.parar(a.id); const ligada = () => db.ajuste(`camera_ligada:${a.id}`, true); if (ligada()) setTimeout(() => tarefa('camera', () => { const x = casa.aparelho(a.id); if (x && ligada()) cameras.iniciar(x); /* pode ter sido pausada nesse meio-tempo */ }), 800); } await casa.lerEstado(a); return { id: a.id, erro: casa.estados.get(a.id)?.erro || null }; }],
    'POST /api/aparelhos/apagar': [true, ({ s, c }) => { exige(s, 'cadastrar'); reg(s, `removeu ${casa.removerAparelho(c.id).nome}`); return { ok: true }; }],
    'GET /api/pessoas': [true, ({ s }) => { if (!pode(s.pessoa, 'convidar')) exige(s, 'convidar'); return contas.listar(); }],
    'POST /api/pessoas/convidar': [true, ({ s, c }) => { exige(s, 'convidar'); const k = contas.convidar({ papel: c.papel, dias: c.dias, camera: !!c.camera, por: s.pessoa.id }); reg(s, `convidou ${PAPEIS[c.papel]}`); return { link: `${origem}/#convite=${k}` }; }],
    'GET /api/pessoas/convites': [true, ({ s }) => { if (!pode(s.pessoa, 'convidar')) exige(s, 'convidar'); return contas.convitesAbertos(); }],
    'POST /api/pessoas/cancelar': [true, ({ s }) => { exige(s, 'convidar'); contas.cancelarConvites(); reg(s, 'cancelou convites abertos'); return { ok: true }; }],
    'GET /api/agenda': [true, ({ s }) => { exige(s, 'rotinas'); return casa.agenda().filter((a) => s.pessoa.papel === 'dono' || a.pessoa === s.pessoa.id).map(({ id, em, acoes }) => ({ id, em, acoes })); }],
    'POST /api/agenda/apagar': [true, ({ s, c }) => { exige(s, 'rotinas'); const a = casa.agenda().find((x) => x.id === c.id); if (!a || (s.pessoa.papel !== 'dono' && a.pessoa !== s.pessoa.id)) throw erro(404, 'Agendamento não encontrado.'); db.rodar('DELETE FROM agenda WHERE id=?', a.id); reg(s, 'cancelou agendamento'); return { ok: true }; }],
    'POST /api/pessoas/remover': [true, ({ s, c }) => { exige(s, 'convidar'); reg(s, `removeu ${contas.remover(c.id).nome}`); for (const k of ['notas', 'apelidos', 'frases', 'aprender_respostas', 'voz', 'janela', 'limite_gasto']) db.ajustar(`${k}:${c.id}`, null); lembradas.esquecer(c.id); estudo.esquecer(c.id); afazeres.esquecer(c.id); return { ok: true }; }],
    'POST /api/atalhos': [true, ({ s, c }) => { exige(s, 'atalhos'); const a = contas.criarAtalho(s.pessoa.id, c.nome || 'Siri'); reg(s, 'criou atalho da Siri'); return { ...a, url: `${origem}/api/atalho` }; }],
    'POST /api/atalhos/apagar': [true, ({ s }) => { exige(s, 'atalhos'); db.transacao(() => { db.rodar("DELETE FROM atalhos WHERE pessoa=? AND tipo='siri'", s.pessoa.id); db.rodar('DELETE FROM conversas WHERE sessao=?', `atalho:${s.pessoa.id}`); }); reg(s, 'apagou atalhos da Siri'); return { ok: true }; }],
    'GET /api/escuta': [true, ({ s }) => { if (!pode(s.pessoa, 'atalhos')) exige(s, 'atalhos'); return contas.escutas(s.pessoa.id); }],
    'POST /api/escuta/autorizar': [true, ({ s, c }) => { exige(s, 'atalhos'); return { codigo: contas.autorizarEscuta(s.pessoa.id, c.desafio) }; }],
    'POST /api/escuta/apagar': [true, ({ s, c }) => { if (contas.apagarEscuta(s.pessoa.id, c.id ? { id: String(c.id) } : {})) reg(s, 'apagou acesso da escuta em segundo plano'); return { ok: true }; }], // sem digital: fechar uma porta tem que ser fácil
    'GET /api/auditoria': [true, ({ s }) => { exige(s, 'auditoria'); return db.todos("SELECT MAX(em) em,nome,origem,oque,resultado,COUNT(*) n FROM auditoria WHERE resultado<>'pedido' AND em>? GROUP BY pessoa,origem,oque,resultado,em/3600000 ORDER BY MAX(id) DESC LIMIT 1000", Date.now() - 30 * 86400000); /* repetidos na mesma hora viram uma linha */ }],
    'GET /api/diagnostico': [true, ({ s }) => { exige(s, 'diagnostico'); return diagnostico(); }],
    'GET /api/ajustes': [true, ({ s }) => { if (!pode(s.pessoa, 'ajustes')) exige(s, 'ajustes'); return { nome: assistente.nome(), tarifa: db.ajuste('tarifa', 0.95), dias: db.ajuste('guardar_dias', 15), tetoGb: db.ajuste('camera_teto_gb'), soMovimento: db.ajuste('gravar_so_movimento', true), vozPausada: db.ajuste('voz_pausada', false), aprender: db.ajuste('aprender', true), quemFala: quem.ligado(), semanal: db.ajuste('analise_semanal', false), internet: db.ajuste('internet', true), cidade: db.ajuste('cidade', ''), homeAssistant: !!db.ajuste('home_assistant'), nuvem: !!criarR2(env), aviso: Object.values(avisos).filter(Boolean).join(' ') || null, ia: !!env.ANTHROPIC_API_KEY, transcricao: !!env.OPENAI_API_KEY }; }],
    'POST /api/ajustes': [true, ({ s, c }) => {
      exige(s, 'ajustes');
      if (c.nome !== undefined) { const n = String(c.nome).replace(/[<>]/g, '').trim().slice(0, 20); if (!n) throw erro(400, 'Dê um nome.'); db.ajustar('nome', n); }
      if (c.tarifa !== undefined) { const t = Number(c.tarifa); if (!(t > 0 && t < 10)) throw erro(400, 'Tarifa em reais por kWh.'); db.ajustar('tarifa', t); }
      if (c.dias !== undefined) { const d = Number(c.dias); if (!(d >= 1 && d <= 90)) throw erro(400, 'De 1 a 90 dias.'); db.ajustar('guardar_dias', Math.round(d)); }
      if (c.tetoGb !== undefined) { const g = c.tetoGb === null || c.tetoGb === '' ? null : Number(c.tetoGb); if (g !== null && !(g >= 1 && g <= 4000)) throw erro(400, 'Limite de 1 a 4000 GB, ou vazio para não ter limite.'); db.ajustar('camera_teto_gb', g); }
      if (c.soMovimento !== undefined) db.ajustar('gravar_so_movimento', !!c.soMovimento);
      if (c.vozPausada !== undefined) db.ajustar('voz_pausada', !!c.vozPausada);
      if (c.aprender !== undefined) { db.ajustar('aprender', !!c.aprender); habitos.mudou(); }
      if (c.quemFala !== undefined) { const v = c.quemFala === true; if (!v && quem.ligado()) quem.apagarTodas(); db.ajustar('quem_fala', v); }
      if (c.semanal !== undefined) db.ajustar('analise_semanal', !!c.semanal);
      if (c.internet !== undefined) db.ajustar('internet', !!c.internet);
      if (c.cidade !== undefined) db.ajustar('cidade', String(c.cidade).replace(/[^\p{L} .'-]/gu, '').trim().slice(0, 40));
      if (c.homeAssistant) { let h; try { h = new URL(c.homeAssistant.url); } catch { throw erro(400, 'Endereço inválido.'); } if (!['http:', 'https:'].includes(h.protocol) || !(h.hostname === 'localhost' || h.hostname === 'homeassistant.local' || h.hostname === '127.0.0.1' || ((n) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+$/.test(n))(h.hostname))) throw erro(400, 'O Home Assistant precisa estar na rede de casa.'); db.ajustar('home_assistant', cofre.fechar({ url: h.origin, token: String(c.homeAssistant.token || '').trim() }, 'home_assistant')); }
      reg(s, `mudou ajustes: ${Object.keys(c).join(', ')}`); return { ok: true };
    }],
    'GET /api/camera/gravacoes': [true, ({ s, u }) => { const a = cam(s, u.searchParams.get('id'), 'ver_gravacoes'), d = new Date(`${u.searchParams.get('dia')}T00:00:00`); if (Number.isNaN(+d)) throw erro(400, 'Dia inválido.'); reg(s, `abriu gravações de ${a.nome}, ${u.searchParams.get('dia')}`); return cameras.listar(a.id, +d, +d + 86400000); }],
    'POST /api/camera/apagar': [true, async ({ s, c }) => { exige(s, 'apagar_gravacao'); const g = cameras.achar(c.id); if (!g) throw erro(404, 'Gravação não encontrada.'); reg(s, `apagou gravação de ${new Date(g.inicio).toLocaleString('pt-BR')}`); await cameras.apagar(g); return { ok: true }; }],
  };

  async function lerJson(req, max) {
    let c; try { c = JSON.parse((await lerCorpo(req, max)).toString()); } catch (e) { throw e.publico ? e : erro(400, 'Pedido estranho.'); }
    if (!c || typeof c !== 'object' || Array.isArray(c)) throw erro(400, 'Pedido estranho.'); return c;
  }
  async function atender(req, res) {
    for (const [k, v] of Object.entries(CABECALHOS)) res.setHeader(k, v);
    if (https) res.setHeader('strict-transport-security', 'max-age=31536000');
    let u; try { u = new URL(req.url, origem); } catch { throw erro(400, 'Endereço estranho.'); }
    if (!u.pathname.startsWith('/api/')) return arquivo(u.pathname, req, res);
    res.setHeader('cache-control', 'no-store');
    const token = (req.headers.cookie || '').split(/;\s*/).find((x) => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1), s = contas.sessao(token);

    // Atalho da Siri: token próprio, sem cookie, e nunca faz ação sensível.
    if (u.pathname === '/api/atalho' && req.method === 'POST') {
            const p = contas.porAtalho((req.headers.authorization || '').replace(/^Bearer /, '')); if (!p) throw erro(401, 'Atalho não reconhecido.'); limite(`atalho:${p.id}`, 30, 60000);
      const c = await lerJson(req, 4000), r = await assistente.conversar({ pessoa: p, frase: c.frase, origem: 'siri' }); if (r.esqueceu) quem.apagar(p.id);
      return json(res, 200, { texto: r.texto });
    }
    // Escuta em segundo plano, no app Android: acesso próprio, criado com a digital no navegador. Só conversa, e ação sensível continua na tela.
    if (u.pathname === '/api/escuta/trocar' && req.method === 'POST') { limite('trocar', 30, 60000); const r = contas.trocarEscuta(await lerJson(req, 1000)); casa.auditar({ pessoa: r.pessoa, origem: SEGUNDO_PLANO, oque: 'ligou a escuta em segundo plano', resultado: 'feito' }); return json(res, 200, { token: r.token, nome: assistente.nome() }); }
    if (/^\/api\/escuta\/(pedir|sair|falar|avisos)$/.test(u.pathname) && req.method === 'POST') {
      const t = (req.headers.authorization || '').replace(/^Bearer /, ''), p = contas.porAtalho(t, 'escuta'); if (!p) throw erro(401, 'Esse acesso foi apagado. Autorize de novo pelo app.'); limite(`escuta${u.pathname.endsWith('falar') ? '-fala' : ''}:${p.id}`, u.pathname.endsWith('falar') ? 90 : 30, 60000);
      if (u.pathname.endsWith('falar')) {
        if (!usaVoz(p)) throw erro(403, 'Seu acesso não permite isso.'); const { fala: qual, parte } = await lerJson(req, 1000), f = falas.get(String(qual || '')), n = Number(parte) || 0; if (!f || f.acesso !== hash(t) || f.pessoa !== p.id || Date.now() - f.em > FALA_VALE || !Number.isInteger(n) || !f.partes[n]) throw erro(404, 'Essa fala não está mais aqui.');
        const feito = await voz.falar(f.partes[n], null, p), som = Buffer.from(feito.audio, 'base64'); if (f.partes[n + 1]) voz.falar(f.partes[n + 1], null, p).catch(() => {}); res.writeHead(200, { 'content-type': feito.jeito === 'local' ? 'audio/wav' : 'audio/mpeg', 'content-length': som.length }); return res.end(som);
      }
      if (u.pathname.endsWith('sair')) { contas.apagarEscuta(p.id, { token: t }); casa.auditar({ pessoa: p, origem: SEGUNDO_PLANO, oque: 'desligou a escuta em segundo plano', resultado: 'feito' }); return json(res, 200, { ok: true }); }
      const c = await lerJson(req, 4000);
      if (u.pathname.endsWith('avisos')) { const corte = new AbortController(); res.on('close', () => corte.abort()); const x = await aovivo.app(p.id, { desde: Number(c.desde) || 0, micAntes: c.microfone === true, sinal: corte.signal }); return res.destroyed ? null : json(res, 200, { ...x, ...(x.avisos.length && c.voz === true ? comVoz(t, p, x.avisos.join(' ')) : {}) }); }
      if (typeof c.frase === 'string' && await aovivo.ouviu(p.id, c.frase.slice(0, 400))) return json(res, 200, { texto: '', nome: assistente.nome(), tela: true }); // a tela aberta neste celular já respondeu, com o rosto e a voz dela
      const r = await assistente.conversar({ pessoa: p, frase: c.frase, origem: SEGUNDO_PLANO }); if (r.esqueceu) quem.apagar(p.id);
      const texto = semTela(r); return json(res, 200, { texto, nome: assistente.nome(), ...(c.voz === true && texto ? comVoz(t, p, texto) : {}) }); // o app antigo não pede voz e segue igual
    }
    if (req.method === 'POST' && req.headers.origin !== origem) throw erro(403, 'Pedido de outro endereço.');
    if (req.method === 'GET' && u.pathname === '/api/camera/quadro') { if (!s) throw erro(401, 'Entre de novo.'); const a = cam(s, u.searchParams.get('id'), 'ver_camera'), q = cameras.quadro(a.id); if (!q) throw erro(404, cameras.estado(a.id).problema || 'Sem imagem agora.'); res.writeHead(200, { 'content-type': 'image/jpeg' }); return res.end(q); }
    if (req.method === 'GET' && u.pathname === '/api/camera/video') { if (!s) throw erro(401, 'Entre de novo.'); return video(s, u, req, res); }
    const rota = R[`${req.method} ${u.pathname}`]; if (!rota) throw erro(404, 'Não existe.');
    const [precisa, fn] = rota;
    if (precisa && !s) throw erro(401, 'Entre de novo.');
    if (!precisa && req.method === 'POST') limite(s ? `entrar:${s.hash}` : `porta:${String(req.headers['tailscale-user-login'] || '').slice(0, 80)}`, 120, 600000); else if (s) // o Tailscale preenche esse cabeçalho: cada conta tem a própria cota
      limite(`s:${s.hash}`, 240, 60000);
    if (/comando|conversa|confirmar|usar|cena\/mostrar/.test(u.pathname)) limite(`a:${s.pessoa.id}`, 60, 60000);
    let c = {}, bruto, tipo = req.headers['content-type'] || '';
    if (req.method === 'POST') {
      if (u.pathname === '/api/voz') { if (!tipo.startsWith('audio/')) throw erro(415, 'Áudio não reconhecido.'); bruto = await lerCorpo(req, 3e6); }
      else if (u.pathname === '/api/memoria/arquivo') { if (tipo !== 'application/octet-stream') throw erro(415, 'Formato não aceito.'); bruto = await lerCorpo(req, 25e6); }
      else { if (!tipo.startsWith('application/json')) throw erro(415, 'Formato não aceito.'); c = await lerJson(req, u.pathname === '/api/memoria/texto' ? 2e6 : 64000); }
    }
    json(res, 200, await fn({ s, c, u, res, bruto, tipo }));
  }
  const vistos = new Map(); // o iPhone pede o vídeo em pedaços: uma linha na atividade por pessoa e vídeo a cada 2 minutos
  async function video(s, u, req, res) {
    const g = cameras.achar(u.searchParams.get('id')); exige(s, 'ver_gravacoes'); if (!g) throw erro(404, 'Gravação não encontrada.');
    const k = hash(s.hash + g.id); let b;
    if (!vistos.has(k)) { reg(s, `viu gravação de ${new Date(g.inicio).toLocaleString('pt-BR')}`); vistos.set(k, 1); setTimeout(() => vistos.delete(k), 120000).unref(); }
    b = await cameras.abrir(g);
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let i = 0, f = b.length - 1;
    if (m && (m[1] || m[2])) { if (m[1]) { i = Number(m[1]); if (m[2]) f = Math.min(f, Number(m[2])); } else i = Math.max(0, b.length - Number(m[2])); if (i > f) { res.writeHead(416, { 'content-range': `bytes */${b.length}` }); return res.end(); } }
    res.writeHead(m ? 206 : 200, { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'content-length': f - i + 1, ...(m ? { 'content-range': `bytes ${i}-${f}/${b.length}` } : {}) }); res.end(b.subarray(i, f + 1));
  }
  const json = (res, st, o) => { res.writeHead(st, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  function arquivo(p, req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw erro(405, 'Não aceito.');
    const nome = p === '/' ? '/index.html' : p, base = nome.startsWith('/comum/') ? path.join(RAIZ, 'comum') : path.join(RAIZ, 'web');
    let rel; try { rel = decodeURIComponent(nome.replace(/^\/comum\//, '/')); } catch { throw erro(400, 'Não existe.'); }
    const arq = path.join(base, rel);
    if (!arq.startsWith(base + path.sep) || !MIME[path.extname(arq)] || !fs.existsSync(arq)) { res.writeHead(404); return res.end('Não existe'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(arq)], 'cache-control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(arq));
  }
  const servidor = http.createServer((req, res) => { atender(req, res).catch((e) => { if (!e.publico) registro.falha('pedido', e); if (res.headersSent) return res.destroy(); json(res, e.publico ? e.status : 500, { erro: e.publico ? e.message : 'Algo deu errado aqui dentro.', ...(e.extra || {}) }); }); });
  const relogios = [];
  /** Tarefa de fundo: a falha fica no registro e não derruba a central nem segura as outras. */
  const tarefa = async (nome, fn) => { try { return await fn(); } catch (e) { registro.falha(nome, e); } };
  let emManutencao = false;
  async function manutencao() {
    if (emManutencao) return; emManutencao = true;
    try {
      await Promise.all([
        tarefa('limpeza', () => contas.limpar()), tarefa('conversas', () => conversas.limpar()), tarefa('tarefas', () => tarefas.limpar()), tarefa('uso_ia', () => ia.limpar()), tarefa('aprendidos', () => lembradas.limpar()), tarefa('estudos', () => saber.limpar()), tarefa('estudo', () => estudo.rodada(contas.listar().filter((p) => !p.vencida).map((p) => contas.pessoa(p.id)).filter(Boolean))), tarefa('costumes', () => habitos.faxina()),
        tarefa('copia', async () => { try { await copias.fazer(); avisos.copia = null; } catch (e) { avisos.copia = 'A cópia de segurança falhou.'; throw e; } }),
        tarefa('faxina', () => cameras.faxina()),
        tarefa('analise', () => habitos.semanal(() => { const p = contas.listar().find((x) => x.papel === 'dono' && !x.vencida); return p && contas.pessoa(p.id); })),
      ]);
    } finally { emManutencao = false; }
  }
  return {
    registro, db, cofre, contas, casa, habitos, cameras, projecao, assistente, saber, estudo, cerebro, guardados, lembretes, documentos, sentido, aovivo, copias, manutencao, servidor, origem,
    async subir(porta = Number(env.PORTA || 8787)) {
      await new Promise((ok, no) => { servidor.once('error', no); servidor.listen(porta, '127.0.0.1', ok); }); // só esta máquina; o Tailscale leva até o celular
      await tarefa('camera', () => cameras.reiniciar()); await tarefa('leitura', () => casa.lerTudo());
      // A primeira manutenção vem logo: no celular, o Android pode reiniciar a central antes de meia hora.
      relogios.push(setInterval(() => tarefa('leitura', () => casa.lerTudo()), 30000), setInterval(() => tarefa('relogio', () => casa.relogio(contas.pessoa)), 10000), setTimeout(manutencao, manutencaoEm), setInterval(manutencao, 1800000), setTimeout(() => tarefa('semelhanca', async () => { indice(); if (sentido.ligado()) sentido.aquecer(); }), 5000)); lembretes.armar(); // monta o índice com a casa parada, para a primeira frase difícil não esperar
      return servidor.address().port;
    },
    async descer() { relogios.forEach(clearInterval); lembretes.parar(); aovivo.fechar(); vozLocal.fechar(); sentido.fechar(); projecao.fecharTudo(); const cam = cameras.pararTudo(); servidor.closeAllConnections?.(); await new Promise((r) => servidor.close(r)); await cam; await new Promise((r) => setTimeout(r, 300)); db.fechar(); },
    conviteDeDono(pessoaId = null) { return `${origem}/#convite=${contas.convidar({ papel: 'dono', pessoa: pessoaId })}`; },
  };
}

/** Casa sem dono: o link só aparece numa tela de verdade. Em segundo plano, a saída vai para um arquivo, e link de acesso não fica em arquivo. */
export function primeiroAcesso(c, naTela) {
  if (c.contas.listar().some((p) => p.papel === 'dono')) return null;
  return naTela ? `\nPrimeiro acesso (vale 24 horas, uma vez só):\n${c.conviteDeDono()}\n` : '\nAinda não há dono. Para criar o primeiro acesso, rode: npm run convite-dono\n';
}

export function carregarEnv(arq = path.join(RAIZ, '.env')) { if (fs.existsSync(arq)) process.loadEnvFile(arq); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  carregarEnv();
  process.on('unhandledRejection', (e) => c?.registro.falha('solto', e)); // um aparelho com defeito não derruba a casa
  const demo = process.argv.includes('--demo'), c = criarCentral({ pasta: path.join(RAIZ, demo ? 'dados-demo' : 'dados'), demo });
  if (demo && !c.casa.todos().length) (await import('./demo.js')).encher(c);
  const porta = await c.subir();
  console.log(`\nCentral da casa ligada em ${c.origem} (porta ${porta})`);
  if (c.cofre.nova) console.log(`\n*** Copie o arquivo ${c.cofre.arquivoDaChave} para um lugar seguro FORA deste computador.\n    Sem ele, gravações e senhas guardadas não abrem mais.`);
  const boas = primeiroAcesso(c, demo || process.stdout.isTTY); if (boas) console.log(boas);
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => c.descer().then(() => process.exit(0)));
}
