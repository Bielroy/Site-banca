// O único lugar que mexe em aparelho. Botão, voz, IA, rotina e Siri chamam pedir(); não existe outro caminho.
import { decidir, podeVerAparelho, ACOES, TIPOS } from '../comum/politica.js';
import { CONEXOES, POTENCIA_PADRAO } from '../comum/catalogo.js';
import { falar, entender, limpar, pareceOrdem } from '../comum/entender.js';
import { id, erro, texto, ipDeCasa, diaLocal } from './util.js';
import { criarRegistro } from './registro.js';
import simulado from './conexoes/simulado.js';
import samsungTv from './conexoes/samsung-tv.js';
import homeAssistant from './conexoes/home-assistant.js';

const DRIVERS = { simulado, 'samsung-tv': samsungTv, 'home-assistant': homeAssistant };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export function criarCasa({ db, cofre, cameras = null, projecao = null, habitos = null, demo = false, passo = 600, prazoFila = 30000, prazoConfirma = 3000, registro = criarRegistro() }) {
  const estados = new Map(); // id -> { estado, lido, erro }
  const casa = { get homeAssistant() { const v = db.ajuste('home_assistant'); return v ? cofre.abrir(v, 'home_assistant') : null; } };
  const abrirAp = (l) => l && { ...l, config: cofre.abrir(l.config, `ap:${l.id}`), casa };
  const aparelho = (i) => abrirAp(db.um('SELECT * FROM aparelhos WHERE id=?', String(i || '')));
  const existe = (i) => !!db.um('SELECT 1 FROM aparelhos WHERE id=?', i);
  const todos = () => db.todos('SELECT * FROM aparelhos ORDER BY comodo,nome').map(abrirAp);
  const salvarConfig = (ap) => (mudou) => { const c = { ...aparelho(ap.id)?.config, ...mudou }; db.rodar('UPDATE aparelhos SET config=? WHERE id=?', cofre.fechar(c, `ap:${ap.id}`), ap.id); };

  function auditar({ pessoa, origem, oque, resultado }) {
    db.rodar('INSERT INTO auditoria (em,pessoa,nome,origem,oque,resultado) VALUES (?,?,?,?,?,?)', Date.now(), pessoa?.id ?? null, pessoa?.nome ?? 'Central', origem, String(oque).slice(0, 200), String(resultado).slice(0, 200));
  }
  /** Um comando por vez em cada aparelho (tecla que alterna não pode sair em dobro); aparelhos diferentes seguem em paralelo. Quem espera demais desiste sem mexer em nada. */
  const filas = new Map();
  function naFila(aid, fn) {
    let venceu = false, relogioFila; const vez = (filas.get(aid) || Promise.resolve()).then(() => { clearTimeout(relogioFila); return venceu ? null : fn(); });
    const fim = vez.catch(() => {}).then(() => { if (filas.get(aid) === fim) filas.delete(aid); }); filas.set(aid, fim);
    return Promise.race([vez, new Promise((_, no) => { relogioFila = setTimeout(() => { venceu = true; no(new Error('Ainda estou terminando o pedido anterior. Tente de novo daqui a pouco.')); }, prazoFila); })]);
  }
  async function lerEstado(ap) {
    const t0 = Date.now(); try {
      const e = ap.tipo === 'camera' ? cameras?.estado(ap.id) || { gravando: false } : await DRIVERS[ap.conexao].estado(ap);
      if (ap.tipo === 'tv') { const t = projecao?.naTela(ap.id); if (t) e.tela = t; }
      if (!e.semResposta) registro.ok('aparelhos', Date.now() - t0);
      if (!existe(ap.id)) return e; // removido enquanto a leitura andava
      const a = estados.get(ap.id); estados.set(ap.id, { estado: e, lido: Date.now() }); try { habitos?.notar(ap, a?.estado, e, a?.lido); } catch (x) { registro.falha('costumes', x); } return e;
    } catch (x) { registro.falha('aparelhos', x); if (existe(ap.id)) estados.set(ap.id, { estado: estados.get(ap.id)?.estado || null, lido: estados.get(ap.id)?.lido || null, erro: x.message }); return null; }
  }
  // null = não dá para conferir lendo o estado (ex.: tecla de volume)
  const confere = (acao, valor, e) => ({ ligar: e.ligado === true, desligar: e.ligado === false, temperatura: e.temperatura === valor, modo: e.modo === valor, vento: e.vento === valor, sem_vento: e.vento === 'sem vento', gravar: e.gravando === true, pausar_gravacao: e.gravando === false }[acao] ?? null);

  async function naTv(ap, valor, pessoa, base) {
    if (ap.conexao === 'home-assistant') throw new Error('Para mostrar coisas nela, cadastre a TV pela conexão direta (TV Samsung pela rede de casa).');
    const d = DRIVERS[ap.conexao]; if (!projecao.naTela(ap.id)) { let e = await d.estado(ap); if (!e.ligado) { await d.comandar(ap, 'ligar', null, salvarConfig(ap)); for (let i = 0; i < 20 && !e.ligado; i++) { await espera(passo); e = await d.estado(ap); } if (!e.ligado) throw new Error('Não consegui ligar a TV.'); } }
    const r = await projecao.mostrar(ap, valor, pessoa, (url) => d.abrirPagina(ap, url, salvarConfig(ap))), e = await lerEstado(ap);
    return r.visto ? { ...base, status: 'confirmado', estado: e } : { ...base, status: 'enviado', estado: e, aviso: `A TV não abriu sozinha. No navegador da TV, abra ${r.url.replace('http://', '')} e deixe aberto: depois eu troco a imagem daqui.` };
  }
  function executar(ap, acao, valor, pessoa) {
    // Relê o cadastro na vez dele: o pedido da frente pode ter guardado o token da TV, ou o aparelho pode ter sido removido.
    return naFila(ap.id, () => { const atual = aparelho(ap.id); if (!atual) throw new Error('Esse aparelho foi removido.'); return mexer(atual, acao, valor, pessoa); }).catch((x) => ({ aparelhoId: ap.id, acao, valor, status: 'falhou', motivo: x.message }));
  }
  async function mexer(ap, acao, valor, pessoa) {
    const base = { aparelhoId: ap.id, acao, valor }; let r = null;
    try {
      if (acao === 'mostrar') return await naTv(ap, valor, pessoa, base);
      if (ap.tipo === 'tv' && (acao === 'tirar_da_tela' || acao === 'desligar' || acao === 'app')) projecao?.tirar(ap.id);
      if (acao === 'tirar_da_tela') { if (ap.conexao === 'samsung-tv') await DRIVERS[ap.conexao].comandar(ap, acao, null, salvarConfig(ap)).catch(() => {}); return { ...base, status: 'confirmado', estado: await lerEstado(ap) }; }
      if (ap.tipo === 'camera') await cameras.comandar(ap, acao);
      else r = await DRIVERS[ap.conexao].comandar(ap, acao, valor, salvarConfig(ap));
    } catch (x) { registro.falha('comando', x); return { ...base, status: 'falhou', motivo: /fetch|abort|timeout|ECONN|EHOST/i.test(x.message) ? '' : x.message }; }
    let e = null;
    if (r?.naoEnviado) { // nenhum comando saiu: só vale o que o aparelho responder agora
      e = await lerEstado(ap); const c = e && !e.semResposta ? confere(acao, valor, e) : null;
      if (c === null) return { ...base, status: 'enviado', estado: e, aviso: `${ap.nome}: não respondeu, então não mandei nada. Pode já estar desligada ou fora do Wi-Fi.` };
      return c ? { ...base, status: 'confirmado', estado: e } : { ...base, status: 'falhou', estado: e, motivo: 'demorou a responder e continua ligada. Tente de novo.' };
    }
    // Confere depressa no começo e desiste de esperar em 3 segundos: uma TV apagada leva 20 para acordar, e a pessoa não pode ficar no vácuo. O resto confirma ao fundo.
    const ate = Date.now() + prazoConfirma, TARDE = Symbol('tarde');
    for (let i = 0; i < (acao === 'ligar' ? 10 : 7); i++) {
      let r2; const lido = await Promise.race([lerEstado(ap), new Promise((ok) => { r2 = setTimeout(ok, Math.max(0, ate - Date.now()), TARDE); })]); clearTimeout(r2);
      if (lido === TARDE) { for (const ms of [2000, 6000, 12000]) setTimeout(() => { try { const x = aparelho(ap.id); if (x) lerEstado(x).catch(() => {}); } catch { /* a central já fechou */ } }, ms).unref(); return { ...base, status: 'enviado', estado: estados.get(ap.id)?.estado || null, aviso: acao === 'ligar' ? `Mandei ligar ${ap.nome}. Pode levar alguns segundos.` : `Mandei o comando para ${ap.nome}. Ainda estou esperando a confirmação.` }; }
      e = lido;
      if (ap.conexao === 'simulado' && e) return { ...base, status: 'confirmado', estado: e };
      if (e && !e.semResposta) { const c = confere(acao, valor, e); if (c) return { ...base, status: 'confirmado', estado: e }; if (c === null) break; }
      if (e?.semResposta && acao === 'desligar') return { ...base, status: 'confirmado', estado: e };
      await espera(Math.min(passo * [0.25, 0.5][i] || passo, Math.max(0, ate - Date.now())));
    }
    return { ...base, status: 'enviado', estado: e };
  }

  /** itens: [{aparelhoId, acao, valor}]. confirmado = veio do botão de confirmar (que a IA não alcança). */
  async function pedir({ pessoa, sessao = null, origem, itens, emGrupo = false, confirmado = false }) {
    if (!Array.isArray(itens) || !itens.length || itens.length > 20) throw erro(400, 'Pedido vazio.');
    const avaliados = itens.map((i) => { const ap = aparelho(i.aparelhoId); return { ap, acao: String(i.acao), ...decidir({ pessoa, aparelho: ap, acao: i.acao, valor: i.valor }) }; });
    const reaut = avaliados.some((a) => a.decisao === 'reautenticar');
    const precisa = !confirmado && avaliados.some((a) => a.decisao !== 'nao') && (emGrupo || reaut || avaliados.some((a) => a.decisao === 'confirmar') || (origem !== 'botao' && origem !== 'rotina' && itens.length > 3));
    if (precisa) {
      const resultados = avaliados.map((a) => ({ aparelhoId: a.ap?.id, acao: a.acao, valor: a.valor, status: a.decisao === 'nao' ? 'negado' : 'precisa_confirmar', motivo: a.motivo }));
      if (!sessao) { const r = resultados.map((x) => ({ ...x, status: 'negado', motivo: 'Isso só dá para fazer pelo app, confirmando na tela.' })); auditar({ pessoa, origem, oque: 'ação sensível sem tela', resultado: 'negado' }); return { resultados: r, texto: r[0].motivo }; }
      const vao = avaliados.filter((a) => a.decisao !== 'nao'), pid = id();
      db.rodar('INSERT INTO pendencias VALUES (?,?,?,?,?)', pid, sessao.hash, JSON.stringify({ origem, itens: vao.map((a) => ({ aparelhoId: a.ap.id, acao: a.acao, valor: a.valor })) }), reaut ? 1 : 0, Date.now() + 60000);
      const oque = vao.map((a) => falar(a.ap, { status: 'confirmado', acao: a.acao, valor: a.valor }).replace(/\.$/, ''));
      return { resultados, texto: vao.length > 1 ? `Vou mexer em ${vao.length} aparelhos. Confirma na tela?` : falar(vao[0].ap, { ...resultados.find((r) => r.status === 'precisa_confirmar') }), pendencia: { id: pid, oque, reautenticar: reaut, vence: 60 } };
    }
    const resultados = await Promise.all(avaliados.map(async (a) => {
      const oque = `${a.ap?.nome || 'aparelho desconhecido'}: ${Object.hasOwn(ACOES[a.ap?.tipo] || {}, a.acao) ? a.acao : 'ação que não existe'}${a.valor != null ? ` ${a.valor}` : ''}`;
      if (a.decisao === 'nao') { auditar({ pessoa, origem, oque, resultado: 'negado' }); return { aparelhoId: podeVerAparelho(pessoa, a.ap || {}) ? a.ap?.id : null, acao: a.acao, valor: a.valor, status: 'negado', motivo: a.motivo }; }
      auditar({ pessoa, origem, oque, resultado: 'pedido' }); // se não der para registrar, não executa
      if (origem === 'rotina') habitos?.rotinaMexeu(a.ap.id, a.acao);
      const r = await executar(a.ap, a.acao, a.valor, pessoa);
      auditar({ pessoa, origem, oque, resultado: r.status });
      return r;
    }));
    return { resultados, texto: resultados.map((r, i) => falar(podeVerAparelho(pessoa, avaliados[i].ap || {}) ? avaliados[i].ap : null, r)).join(' ') };
  }

  async function confirmar({ sessao, pendenciaId }) {
    const p = db.um('SELECT * FROM pendencias WHERE id=?', String(pendenciaId || ''));
    if (!p || p.sessao !== sessao.hash || p.vence < Date.now()) throw erro(410, 'Esse pedido venceu. Peça de novo.');
    if (p.reautenticar && !sessao.recente) throw erro(401, 'Confirme com Face ID ou digital.', { reautenticar: true });
    if (!db.rodar('DELETE FROM pendencias WHERE id=?', p.id).changes) throw erro(410, 'Esse pedido já foi usado.');
    const d = JSON.parse(p.dados);
    if (d.minutos) { const g = agendar(sessao.pessoa, d.minutos, d.itens); return { resultados: [], texto: `Combinado: daqui a ${d.minutos} minutos.`, agenda: g.id }; }
    return pedir({ pessoa: sessao.pessoa, sessao, origem: d.origem, itens: d.itens, confirmado: true });
  }

  function validarConfig(conexao, tipo, c = {}, antiga = {}) {
    if (!Object.hasOwn(CONEXOES, conexao || '') || (conexao === 'camera') !== (tipo === 'camera')) throw erro(400, 'Escolha como conectar.');
    if (conexao === 'simulado') return { inicial: c.inicial && typeof c.inicial === 'object' ? c.inicial : {} };
    if (conexao === 'samsung-tv') { if (tipo !== 'tv' || !ipDeCasa(c.ip)) throw erro(400, 'Preciso do IP da TV na rede de casa (ex.: 192.168.0.20).'); return { ...antiga, ip: c.ip.trim() }; }
    if (conexao === 'home-assistant') {
      const e = (v, obrig) => { if (!v && !obrig) return undefined; if (!/^[a-z_]+\.[a-z0-9_]+$/.test(v || '')) throw erro(400, 'O nome no Home Assistant é assim: climate.ar_do_quarto'); return v; };
      const op = (k) => e(k in c ? c[k] : antiga[k]); // campo que não veio fica como estava; vazio apaga
      return { entidade: e(c.entidade, true), entidadePotencia: op('entidadePotencia'), entidadePorta: op('entidadePorta') };
    }
    if (!ipDeCasa(c.ip)) throw erro(400, 'Preciso do IP da câmera na rede de casa (ex.: 192.168.0.30).');
    return { ip: c.ip.trim(), usuario: String(c.usuario || antiga.usuario || 'admin').slice(0, 64), senha: c.senha ? String(c.senha).slice(0, 128) : antiga.senha || '', jeito: [c.jeito, antiga.jeito].find((j) => ['icsee', 'icsee2', 'intelbras', 'go2rtc'].includes(j)) || 'icsee', audio: !!(c.audio ?? antiga.audio) };
  }

  function salvarAparelho(d, pid = null) {
    const antigo = pid && aparelho(pid); if (pid && !antigo) throw erro(404, 'Aparelho não encontrado.');
    const tipo = antigo?.tipo || d.tipo; if (!Object.hasOwn(TIPOS, tipo || '')) throw erro(400, 'Escolha o tipo de aparelho.');
    const aid = pid || id(), cfg = validarConfig(d.conexao || antigo?.conexao, tipo, d.config || antigo?.config, antigo?.conexao === (d.conexao || antigo?.conexao) ? antigo?.config : {});
    const w = Number(d.watts ?? antigo?.watts ?? POTENCIA_PADRAO[tipo]); if (!(w >= 0 && w <= 15000)) throw erro(400, 'Potência em watts, de 0 a 15000.');
    const l = [texto(d.nome ?? antigo?.nome, 40, 'O nome'), String(d.comodo ?? antigo?.comodo ?? '').replace(/[<>]/g, '').slice(0, 30), String(d.modelo ?? antigo?.modelo ?? '').replace(/[<>]/g, '').slice(0, 40), d.conexao || antigo.conexao, cofre.fechar(cfg, `ap:${aid}`), w];
    if (pid) db.rodar('UPDATE aparelhos SET nome=?,comodo=?,modelo=?,conexao=?,config=?,watts=? WHERE id=?', ...l, aid);
    else db.rodar('INSERT INTO aparelhos (nome,comodo,modelo,conexao,config,watts,id,tipo,criado) VALUES (?,?,?,?,?,?,?,?,?)', ...l, aid, tipo, Date.now());
    return aparelho(aid);
  }

  // ------------------------------------------------------------ energia
  let ultimaLeitura = null;
  async function lerTudo(agora = Date.now()) {
    const lista = todos(); await Promise.all(lista.map(lerEstado)); try { habitos?.presente(new Date(agora)); } catch (e) { registro.falha('costumes', e); }
    const h = ultimaLeitura ? Math.min((agora - ultimaLeitura) / 3600000, 0.1) : 0; ultimaLeitura = agora; // buraco (central desligada) não vira consumo
    if (!h) return;
    for (const ap of lista) {
      const s = estados.get(ap.id); if (!s || s.erro || !s.estado) continue;
      const medido = Number.isFinite(s.estado.watts), ligado = ap.tipo === 'camera' ? s.estado.gravando : s.estado.ligado;
      const w = medido ? s.estado.watts : ligado ? ap.watts : 0;
      if (w > 0 && existe(ap.id)) db.rodar('INSERT INTO consumo VALUES (?,?,?,?) ON CONFLICT(aparelho,dia,medido) DO UPDATE SET wh=wh+excluded.wh', ap.id, diaLocal(new Date(agora)), w * h, medido ? 1 : 0);
    }
  }
  function energia(periodo = 'mes', filtro = null) {
    const d = new Date(); if (periodo === 'mes') d.setDate(1); else if (periodo === 'semana') d.setDate(d.getDate() - 6);
    const tarifa = db.ajuste('tarifa', 0.95), desde = diaLocal(d);
    const l = db.todos('SELECT a.id,a.nome,a.tipo,SUM(c.wh) wh,SUM(CASE WHEN c.medido=1 THEN c.wh ELSE 0 END) med FROM consumo c JOIN aparelhos a ON a.id=c.aparelho WHERE c.dia>=? GROUP BY a.id ORDER BY wh DESC', desde)
      .filter((x) => !filtro || x.tipo === filtro).map((x) => ({ id: x.id, nome: x.nome, tipo: x.tipo, kwh: x.wh / 1000, reais: x.wh / 1000 * tarifa, estimado: x.med < x.wh * 0.95 }));
    const dias = db.todos('SELECT dia,SUM(wh)/1000 kwh FROM consumo WHERE dia>=? GROUP BY dia ORDER BY dia', desde);
    const kwh = l.reduce((s, x) => s + x.kwh, 0);
    return { periodo, desde, tarifa, kwh, reais: kwh * tarifa, aparelhos: l, dias, estimado: l.some((x) => x.estimado) };
  }

  // ------------------------------------------------------------ rotinas
  function salvarRotina({ nome, frase, hora, dias, acoes }, pessoa) {
    if (!Array.isArray(acoes) || !acoes.length || acoes.length > 10) throw erro(400, 'A rotina precisa de 1 a 10 passos.');
    const limpas = acoes.map((a) => { const ap = aparelho(a.aparelhoId), d = decidir({ pessoa, aparelho: ap, acao: a.acao, valor: a.valor, hora: 12 }); if (d.decisao === 'nao') throw erro(400, d.motivo); if (d.decisao !== 'sim') throw erro(400, `${ap.nome}: ação sensível não entra em rotina.`); return { aparelhoId: ap.id, acao: a.acao, valor: d.valor }; });
    if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw erro(400, 'Hora assim: 18:30');
    const rid = id(), n = texto(nome, 40, 'O nome'), fr = frase ? texto(frase, 40, 'A frase') : n;
    // Uma rotina não pode tomar o lugar de um comando ("para de gravar a câmera") nem de outra rotina.
    if (limpar(fr).length < 4 || pareceOrdem(fr) || entender(fr, todos(), {}).tipo !== 'nao_entendi' || rotinas().some((r) => limpar(r.frase || r.nome) === limpar(fr))) throw erro(400, 'Escolha outra frase: essa já quer dizer outra coisa.');
    db.rodar('INSERT INTO rotinas (id,nome,frase,hora,dias,acoes,pessoa) VALUES (?,?,?,?,?,?,?)', rid, n, fr, hora || null, JSON.stringify((dias || []).filter((x) => x >= 0 && x <= 6)), JSON.stringify(limpas), pessoa.id); habitos?.mudou();
    return rid;
  }
  const rotinas = () => db.todos('SELECT * FROM rotinas ORDER BY nome').map((r) => ({ ...r, acoes: JSON.parse(r.acoes), dias: JSON.parse(r.dias || '[]'), ativa: !!r.ativa }));
  async function relogio(pessoaDe, agora = new Date()) {
    const hm = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`, marca = `${diaLocal(agora)} ${hm}`;
    for (const r of rotinas().filter((x) => x.ativa && x.hora === hm && x.ultima !== marca && (!x.dias.length || x.dias.includes(agora.getDay())))) {
      // Reserva antes de executar: outra passada, ou esta com a lista velha, não repete. Desligada no meio do caminho também não roda.
      if (!db.rodar('UPDATE rotinas SET ultima=? WHERE id=? AND ativa=1 AND ultima IS NOT ?', marca, r.id, marca).changes) continue;
      await pedir({ pessoa: pessoaDe(r.pessoa), origem: 'rotina', itens: r.acoes }).catch((e) => registro.falha('rotina', e));
    }
    for (const a of db.todos('SELECT * FROM agenda WHERE em<=?', +agora)) {
      if (!db.rodar('DELETE FROM agenda WHERE id=?', a.id).changes) continue; // outra passada já pegou, ou foi cancelado
      try {
        const pessoa = pessoaDe(a.pessoa), itens = JSON.parse(a.acoes);
        if (a.em > +agora - 600000) await pedir({ pessoa, origem: 'rotina', itens });
        else auditar({ pessoa, origem: 'rotina', oque: `agendamento das ${new Date(a.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}: ${itens.map((i) => `${aparelho(i.aparelhoId)?.nome || 'aparelho removido'}: ${i.acao}`).join(', ')}`, resultado: 'perdido' });
      } catch (e) { registro.falha('agenda', e); }
    }
  }

  const visivel = (ap, pessoa) => {
    const s = estados.get(ap.id) || {};
    return { id: ap.id, nome: ap.nome, tipo: ap.tipo, comodo: ap.comodo, estado: s.estado || null, lido: s.lido || null, fora: !!s.erro, acoes: Object.keys(ACOES[ap.tipo] || {}).filter((a) => decidir({ pessoa, aparelho: ap, acao: a, valor: undefined }).motivo !== 'Seu acesso não permite mexer nesse aparelho.'), ...(pessoa.papel === 'dono' ? { modelo: ap.modelo, conexao: ap.conexao, watts: ap.watts, ip: ap.config.ip, entidade: ap.config.entidade, entidadePotencia: ap.config.entidadePotencia, entidadePorta: ap.config.entidadePorta, ...(ap.tipo === 'camera' ? { usuario: ap.config.usuario, jeito: ap.config.jeito } : {}), erro: s.erro } : {}) };
  };
  return {
    demo, pedir, confirmar, auditar, aparelho, todos, lerEstado, lerTudo, energia, salvarAparelho, salvarRotina, rotinas, relogio, estados,
    listar: (pessoa) => todos().filter((a) => podeVerAparelho(pessoa, a)).map((a) => visivel(a, pessoa)),
    removerAparelho(aid) {
      const ap = aparelho(aid); if (!ap) throw erro(404, 'Aparelho não encontrado.');
      db.transacao(() => {
        db.rodar('UPDATE gravacoes SET chave=NULL WHERE aparelho=?', aid); db.rodar('DELETE FROM consumo WHERE aparelho=?', aid); db.rodar('DELETE FROM aparelhos WHERE id=?', aid);
        for (const r of rotinas()) { const f = r.acoes.filter((x) => x.aparelhoId !== aid); if (f.length !== r.acoes.length) f.length ? db.rodar('UPDATE rotinas SET acoes=? WHERE id=?', JSON.stringify(f), r.id) : db.rodar('DELETE FROM rotinas WHERE id=?', r.id); }
      });
      projecao?.tirar(aid); cameras?.parar(aid); estados.delete(aid); return ap;
    },
    agendar, pedirAgenda({ pessoa, sessao, minutos, itens, emGrupo }) {
      if (!emGrupo && itens.length <= 3) { agendar(pessoa, minutos, itens); return { texto: `Combinado: daqui a ${minutos} minutos.` }; }
      if (!sessao) return { texto: 'Isso só dá para fazer pelo app, confirmando na tela.' };
      const pid = id(); db.rodar('INSERT INTO pendencias VALUES (?,?,?,?,?)', pid, sessao.hash, JSON.stringify({ minutos, itens }), 0, Date.now() + 60000);
      return { texto: `Daqui a ${minutos} minutos vou mexer em ${itens.length} aparelhos. Confirma na tela?`, pendencia: { id: pid, vence: 60, oque: itens.map((i) => falar(aparelho(i.aparelhoId), { status: 'confirmado', acao: i.acao, valor: i.valor }).replace(/\.$/, '')) } };
    },
    agenda: () => db.todos('SELECT * FROM agenda ORDER BY em').map((a) => ({ ...a, acoes: JSON.parse(a.acoes) })),
  };
  function agendar(pessoa, minutos, itens) {
      for (const i of itens) { const d = decidir({ pessoa, aparelho: aparelho(i.aparelhoId), acao: i.acao, valor: i.valor, hora: new Date(Date.now() + minutos * 60000).getHours() }); if (d.decisao !== 'sim') throw erro(400, d.motivo || 'Isso não dá para agendar.'); }
      if (db.um('SELECT COUNT(*) n FROM agenda WHERE pessoa=?', pessoa.id).n >= 10) throw erro(400, 'Você já tem 10 agendamentos esperando.');
      const aid = id(), em = Date.now() + minutos * 60000; db.rodar('INSERT INTO agenda VALUES (?,?,?,?)', aid, em, JSON.stringify(itens), pessoa.id); return { id: aid, em };
  }
}
