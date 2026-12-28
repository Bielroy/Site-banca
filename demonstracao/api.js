// Faz de conta do servidor, dentro do navegador: mesmas regras de permissão e de linguagem, aparelhos simulados.
import { decidir, pode, podeVerAparelho, PAPEIS, ACOES } from './comum/politica.js';
import { adivinhar } from './comum/semelhanca.js';
import { INTENCOES } from './comum/exemplos.js';
import { serve, frasesDe } from './comum/palpite.js';
import { conta } from './comum/conta.js';
import { falar, depoisDoNome, escolher, rotinaDaFrase } from './comum/entender.js';
import { interpretar, lembrar, sugerir } from './comum/contexto.js';
import { acharCena, pedeCena, SEI_DE_COR, SEI_EXPLICAR } from './comum/cenas.js';
import { social, semSaudacao, exemplos } from './comum/social.js';
import { agente, cara, chamado, porAssunto, soTraduz, faltaIA } from './comum/escolha.js';
import { perguntaTempo } from './comum/clima.js';
import { aprender, avisos } from './comum/aprender.js';
import { pintarTv, CSS_TV } from './comum/tv.js';
import { desenho } from './formas.js';
const nid = () => Math.random().toString(36).slice(2, 9), copia = (x) => JSON.parse(JSON.stringify(x));
const S = {
  eu: { id: 'g', nome: 'Alex', papel: 'dono' }, ctx: {}, mem: {}, pend: null, nome: 'Jarvis', aj: { tarifa: 0.95, dias: 15, soMovimento: true, vozPausada: false, aprender: true, semanal: false, internet: true, cidade: '' },
  pessoas: [{ id: 'g', nome: 'Alex', papel: 'dono' }, { id: 'm', nome: 'Mãe', papel: 'morador', camera: true }, { id: 'v', nome: 'Visita', papel: 'visitante', vence: Date.now() + 2 * 864e5 }],
  rotinas: [{ id: 'r1', nome: 'Modo cinema', frase: 'Modo cinema', hora: null, dias: [], acoes: [{ aparelhoId: 'tv', acao: 'app', valor: 'netflix' }, { aparelhoId: 'ars', acao: 'temperatura', valor: 22 }] }, { id: 'r2', nome: 'Hora de dormir', frase: 'Boa noite', hora: '23:30', dias: [], acoes: [{ aparelhoId: 'tv', acao: 'desligar' }, { aparelhoId: 'arq', acao: 'sem_vento' }] }],
  aud: [{ em: Date.now() - 36e5, nome: 'Mãe', origem: 'voz', oque: 'Ar do quarto: ligar', resultado: 'confirmado' }, { em: Date.now() - 72e5, nome: 'Visita', origem: 'botao', oque: 'Câmera da frente: gravar', resultado: 'negado' }],
  ap: [['tv', 'TV da sala', 'tv', 'Sala', 110, { ligado: true, volume: 14 }], ['ars', 'Ar da sala', 'ar', 'Sala', 1085, { ligado: false, temperatura: 23, modo: 'frio', vento: 'auto' }], ['arq', 'Ar do quarto', 'ar', 'Quarto', 1085, { ligado: true, temperatura: 23, modo: 'frio', vento: 'sem vento' }], ['gel', 'Geladeira', 'geladeira', 'Cozinha', 60, { ligado: true, temperatura: 3, porta: 'fechada' }], ['cam', 'Câmera da frente', 'camera', 'Garagem', 5, { gravando: true }]].map(([id, nome, tipo, comodo, watts, estado]) => ({ id, nome, tipo, comodo, watts, estado, conexao: 'simulado' })),
};
// Quatro semanas inventadas; a conta que acha os costumes é a mesma da central de verdade.
const EV = [], OBS = new Set(), RESP = [];
{ const p2 = (n) => String(n).padStart(2, '0'), h0 = new Date(), poe = (d, h, m, aparelho, acao, valor = null) => { const x = new Date(h0); x.setDate(x.getDate() - d); x.setHours(h, m, 0, 0); if (x < h0) EV.push({ em: +x, aparelho, acao, valor }); };
  for (let d = 28; d >= 1; d--) { const x = new Date(h0); x.setDate(x.getDate() - d); for (let h = 0; h < 24; h++) OBS.add(`${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())} ${p2(h)}`); const v = (d * 7) % 17, util = ![0, 6].includes(x.getDay());
    if (util && d % 9) { poe(d, 18, 40 + v, 'tv', 'ligar'); if (d % 7) poe(d, 18, 46 + v, 'ars', 'ligar', 23); poe(d, 21, 50, 'ars', 'desligar', 23); poe(d, 22, 30 + v, 'tv', 'desligar'); } if (d % 11) { poe(d, 22, v + 5, 'arq', 'ligar', 22); poe(d - 1, 6, 20 + v, 'arq', 'desligar', 22); } }
  EV.push({ em: h0 - 13 * 36e5, aparelho: 'arq', acao: 'ligar', valor: 22 }); EV.sort((a, b) => a.em - b.em); for (let i = EV.length - 2; i >= 0; i--) if (EV[i].aparelho === 'arq' && EV[i].em > h0 - 13 * 36e5) EV.splice(i, 1); }
function habitos() {
  const l = S.ap.filter((a) => a.tipo !== 'camera'), r = aprender({ eventos: EV, observado: OBS, aparelhos: l, rotinas: S.rotinas, respostas: RESP }), ok = (x) => x.aparelhos.every((i) => podeVerAparelho(S.eu, ap(i)));
  return { ligado: S.aj.aprender, dias: r.dias, ia: false, dicas: [], sugestoes: r.sugestoes.filter(ok).slice(0, 3), sabe: r.sabe.filter(ok), avisos: avisos({ eventos: EV, aparelhos: l, estados: Object.fromEntries(l.map((a) => [a.id, a.estado])), respostas: RESP }) };
}
const vazio = { ligado: false, avisos: [], sugestoes: [], sabe: [], dicas: [] }, hab = () => (S.aj.aprender ? habitos() : vazio);
const erro = (m) => { throw new Error(m); }, ap = (i) => S.ap.find((a) => a.id === i);
const listar = () => S.ap.filter((a) => podeVerAparelho(S.eu, a)).map((a) => ({ ...copia(a), acoes: Object.keys(ACOES[a.tipo]).filter((x) => decidir({ pessoa: S.eu, aparelho: a, acao: x }).motivo !== 'Seu acesso não permite mexer nesse aparelho.') }));
function mexer(a, ac, v) { const e = a.estado; if (ac === 'ligar') e.ligado = true; else if (ac === 'desligar') e.ligado = false; else if (ac === 'gravar') { e.gravando = true; e.privado = false; } else if (ac === 'pausar_gravacao') { e.gravando = false; e.privado = true; } else if (ac === 'sem_vento') { e.vento = 'sem vento'; e.ligado = true; } else if (ac === 'volume_mais') e.volume += v; else if (ac === 'volume_menos') e.volume = Math.max(0, e.volume - v); else if (['temperatura', 'modo', 'vento'].includes(ac)) { e[ac] = v; e.ligado = true; } else if (ac === 'app') { e.ligado = true; e.tela = null; } else if (ac === 'mostrar') { e.ligado = true; e.tela = v; } else if (ac === 'tirar_da_tela') e.tela = null; if (ac === 'desligar') e.tela = null; }
function pedir(itens, origem, grupo, ok) {
  const l = itens.map((i) => ({ a: ap(i.aparelhoId), acao: i.acao, ...decidir({ pessoa: S.eu, aparelho: ap(i.aparelhoId), acao: i.acao, valor: i.valor }) })), vao = l.filter((x) => x.decisao !== 'nao');
  if (!ok && vao.length && (grupo || vao.some((x) => x.decisao !== 'sim'))) { S.pend = { id: nid(), itens: vao.map((x) => ({ aparelhoId: x.a.id, acao: x.acao, valor: x.valor })) }; const oque = vao.map((x) => falar(x.a, { status: 'confirmado', acao: x.acao, valor: x.valor }).replace(/\.$/, '')); return { resultados: l.map((x) => ({ aparelhoId: x.a?.id, acao: x.acao, status: x.decisao === 'nao' ? 'negado' : 'precisa_confirmar' })), texto: vao.length > 1 ? `Vou mexer em ${vao.length} aparelhos. Confirma na tela?` : falar(vao[0].a, { status: 'precisa_confirmar', acao: vao[0].acao, valor: vao[0].valor }), pendencia: { id: S.pend.id, oque, vence: 60 } }; }
  const rs = l.map((x) => { const st = x.decisao === 'nao' ? 'negado' : 'confirmado'; if (st === 'confirmado') mexer(x.a, x.acao, x.valor); S.aud.unshift({ em: Date.now(), nome: S.eu.nome, origem, oque: `${x.a?.nome || '?'}: ${x.acao}${x.valor != null ? ' ' + x.valor : ''}`, resultado: st }); return { aparelhoId: x.a?.id, acao: x.acao, valor: x.valor, status: st, motivo: x.motivo, estado: st === 'confirmado' ? copia(x.a.estado) : undefined }; });
  return { resultados: rs, texto: rs.map((r) => falar(ap(r.aparelhoId), r)).join(' ') };
}
function energia(p, tipo) {
  const n = p === 'hoje' ? 1 : p === 'semana' ? 7 : 25, base = { tv: 0.5, ars: 3.1, arq: 5.4, gel: 1.4 }, f = (d, i) => 0.7 + ((d * 7 + i * 3) % 10) / 16, d0 = new Date(), dia = (d) => { const x = new Date(d0); x.setDate(x.getDate() - d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const l = S.ap.filter((a) => base[a.id] && (!tipo || a.tipo === tipo)).map((a, i) => { let k = 0; for (let d = 0; d < n; d++) k += base[a.id] * f(d, i); return { id: a.id, nome: a.nome, tipo: a.tipo, kwh: k, reais: k * S.aj.tarifa, estimado: true }; }).sort((a, b) => b.kwh - a.kwh), dias = []; for (let d = n - 1; d >= 0; d--) dias.push({ dia: dia(d), kwh: Object.values(base).reduce((s, b, i) => s + b * f(d, i), 0) });
  const kwh = l.reduce((s, x) => s + x.kwh, 0); return { tarifa: S.aj.tarifa, kwh, reais: kwh * S.aj.tarifa, aparelhos: l, dias, estimado: true };
}
/** Como no servidor: toda resposta leva o agente e o humor. Aqui a IA e a previsão ficam desligadas. */
function conversa(f) { const { ag = 'casa', humor, ...r } = responderA(f); return { ...r, agente: cara(agente(ag)), humor: humor || (r.pendencia ? 'atento' : r.opcoes?.length ? 'duvida' : r.resultados ? (r.resultados.every((x) => x.status === 'confirmado') ? 'feliz' : 'atento') : r.cena ? 'feliz' : 'neutro') }; }
function responderA(frase) {
  frase = depoisDoNome(frase, S.nome, true) || frase; frase = escolher(frase, S.ctx.opcoes) || frase;
  if (!rotinaDaFrase(frase, pode(S.eu, 'rotinas') ? S.rotinas : [])) {
    const ch = chamado(frase); if (ch && !ch.resto && ch.id !== 'casa') { const a = agente(ch.id); return { texto: a.exigeIA ? faltaIA(a) : a.apresenta, ag: a.id, humor: a.exigeIA ? 'atento' : 'feliz', sugestoes: a.exemplos }; }
    const oi = social(frase, { nome: S.nome, pessoa: S.eu.nome, ultima: S.mem.ultimaFala }); if (oi) { S.mem.ultimaFala = oi.texto; return { texto: oi.texto, humor: oi.humor, ...(oi.sobre === 'ajuda' ? { sugestoes: exemplos(listar(), {}) } : {}) }; }
    frase = semSaudacao(frase, S.nome); if (perguntaTempo(frase)) return { texto: 'Na versão instalada eu respondo com a previsão da sua cidade. Na demonstração não consulto nada fora daqui.', ag: 'meteorologista', forma: 'nuvem' };
    const n = conta(frase); if (n) return { texto: n.texto };
    if (soTraduz(frase)) return { texto: faltaIA(agente('tradutor')), ag: 'tradutor', humor: 'atento' };
  }
  const cena = acharCena(frase); if (cena) return { texto: `${cena.titulo}. Vamos lá.`, cena, ag: SEI_EXPLICAR.includes(cena.titulo.toLowerCase()) ? 'casa' : 'cozinha' }; const aps = listar(), e = interpretar(frase, aps, { ...S.ctx, rotinas: pode(S.eu, 'rotinas') ? S.rotinas : [], estados: Object.fromEntries(aps.map((a) => [a.id, a.estado])) }, S.mem), d1 = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); S.ctx.opcoes = e.opcoes; S.ctx.pendente = e.tipo === 'pergunta' && e.opcoes.length === 1 ? e.opcoes[0] : null;
  if (e.tipo === 'comando') { if (e.itens.length === 1) { S.ctx.ultimo = e.itens[0].aparelhoId; S.ctx.ultimaAcao = e.itens[0].acao; } const r = pedir(e.itens, 'voz', e.emGrupo), feitos = e.itens.filter((i) => r.resultados.some((x) => x.aparelhoId === i.aparelhoId && x.status === 'confirmado')); if (feitos.length) { lembrar(S.mem, feitos, aps); r.sugestoes = sugerir(S.mem, listar()); } S.mem.ultimaFala = r.texto; return r; }
  if (e.tipo === 'rotina') return pedir(S.rotinas.find((r) => r.id === e.id).acoes, 'rotina');
  if (e.tipo === 'agendar') return e.emGrupo ? { texto: `Agendar ${e.itens.length} aparelhos de uma vez pede confirmação na versão instalada.` } : { texto: `Combinado: daqui a ${e.minutos} minutos. (Na demonstração isso não acontece de verdade.)` };
  if (e.tipo === 'pergunta') return { texto: e.texto, opcoes: e.opcoes }; if (e.tipo === 'nada') return { texto: e.texto };
  if (e.tipo === 'midia') return e.busca ? { texto: `Achei o caminho para ${e.busca}. Toque para abrir.`, links: [{ nome: 'Spotify', url: `https://open.spotify.com/search/${encodeURIComponent(e.busca)}` }, { nome: 'YouTube Music', url: `https://music.youtube.com/search?q=${encodeURIComponent(e.busca)}` }] } : { texto: 'O que você quer ouvir?' };
  if (e.sobre === 'energia') { if (!pode(S.eu, 'ver_energia')) return { texto: 'Seu acesso não mostra o consumo.' }; const x = energia(e.periodo, e.filtro); return { texto: `${d1(x.kwh)} kWh, cerca de ${x.reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. Quem mais gastou foi ${x.aparelhos[0].nome}. É um exemplo, com números inventados.` }; }
  if (e.sobre === 'habitos') { if (!pode(S.eu, 'habitos')) return { texto: 'Seu acesso não mostra os costumes da casa.' }; const h = hab(), x = [...h.avisos, ...h.sugestoes].slice(0, 2); return { texto: x.map((y) => y.texto).join(' ') || 'Nada novo para sugerir agora.', abrir: 'rotinas' }; }
  if (e.sobre === 'camera') return pode(S.eu, 'ver_camera') ? { texto: 'Abrindo a câmera.', abrir: 'camera' } : { texto: 'Seu acesso não inclui a câmera.' };
  if (e.sobre === 'estado') return { texto: e.ids.map((i) => { const a = ap(i), s = a.estado; return `${a.nome}: ${a.tipo === 'geladeira' ? `porta ${s.porta}, ${s.temperatura} graus` : a.tipo === 'camera' ? (s.gravando ? 'gravando' : 'pausada') : s.ligado ? 'ligado' : 'desligado'}.`; }).join(' ') };
  if (pedeCena(frase)) return { texto: `Na demonstração eu sei estas receitas: ${SEI_DE_COR.join(', ')}. E explico: ${SEI_EXPLICAR.join(', ')}. O resto pede a IA ligada.` };
  const a = agente(porAssunto(frase) || 'casa'); if (a.exigeIA) return { texto: faltaIA(a), ag: a.id, humor: 'atento', sugestoes: a.exemplos };
  const p = adivinhar(frase, { serve: (id) => serve(id, aps, S.eu) }), x = p.nivel !== 'nada' && INTENCOES[p.id]; if (x?.respostas && p.nota >= 0.6) return { texto: x.respostas[Math.floor(Math.random() * x.respostas.length)], humor: x.humor }; if (x?.naoFaz && p.nota >= 0.55) return { texto: x.naoFaz, humor: 'atento' };
  const op = x?.diz ? frasesDe(p.id, frase, aps) : []; if (op.length) { S.ctx.opcoes = op; S.ctx.pendente = op.length === 1 ? op[0] : null; return { texto: op.length > 1 ? 'Você quis dizer alguma destas?' : `Você quis dizer "${op[0]}"?`, opcoes: op }; }
  return { texto: 'Esse vai para a IA, que fica desligada na demonstração. Tente "liga a TV" ou "bota o ar do quarto em 21".', humor: 'duvida', sugestoes: exemplos(listar(), {}) };
}
const passoTv = ({ passo, tempo }) => { const p = tempo && S.cena.cena.passos[tempo.passo]; Object.assign(S.cena, { i: passo, tempo: p ? { nome: p.texto, fim: Date.now() + tempo.falta } : null }); };
globalThis.CASA_API = async (metodo, rota, c = {}) => {
  await new Promise((r) => setTimeout(r, 120)); const u = new URL(rota, 'http://x'), k = `${metodo} ${u.pathname}`;
  const D = ['ver_energia', 'ver_camera', 'ver_gravacoes', 'apagar_gravacao', 'convidar', 'cadastrar', 'ajustes', 'auditoria', 'diagnostico', 'rotinas', 'habitos', 'analisar', 'atalhos'];
  switch (k) {
    case 'GET /api/inicio': return { eu: { ...S.eu, papelNome: PAPEIS[S.eu.papel], pode: Object.fromEntries(D.map((d) => [d, pode(S.eu, d)])) }, nome: S.nome, aparelhos: listar(), demo: true, ...(pode(S.eu, 'habitos') ? { habitos: hab() } : {}) };
    case 'GET /api/habitos': return hab(); case 'POST /api/habitos/esquecer': EV.length = RESP.length = 0; OBS.clear(); return {};
    case 'POST /api/habitos/responder': { const h = hab(), s = h.sugestoes.find((x) => x.id === c.id), a = h.avisos.find((x) => x.id === c.id); RESP.push({ base: s?.base || a?.id, min: s?.min || 0, tipo: (s || a)?.tipo, resposta: c.resposta, em: Date.now() }); return {}; }
    case 'POST /api/cena/mostrar': { S.cena = { cena: c.cena, ...c }; const r = pedir([{ aparelhoId: c.aparelhoId, acao: 'mostrar', valor: 'cena' }], 'botao'), naTv = ap('tv')?.estado.tela === 'cena'; if (!naTv) S.cena = null; else passoTv(c); return { ...r, naTv }; }
    case 'POST /api/cena/passo': { const naTv = !!S.cena && ap('tv')?.estado.tela === 'cena'; if (naTv) passoTv(c); return { naTv }; }
    case 'POST /api/tarefa/passo': return {};
    case 'POST /api/cena/fechar': { S.cena = null; if (ap('tv')?.estado.tela === 'cena') ap('tv').estado.tela = null; return {}; }
    case 'POST /api/comando': return pedir([c], 'botao'); case 'POST /api/confirmar': { const p = S.pend; S.pend = null; return p?.id === c.id ? pedir(p.itens, 'botao', false, true) : erro('Esse pedido venceu. Peça de novo.'); }
    case 'GET /api/aprendi': return { ligado: true, total: 1, temIA: false, faltou: [{ id: 'f1', pergunta: 'quantas cordas tem um violino', em: Date.now(), vezes: 1 }], itens: [{ id: 's1', pergunta: 'quantos planetas existem', jeitos: [], resposta: 'São oito planetas no Sistema Solar.', de: 'gemini', em: Date.now() - 9e7, vezes: 3 }] };
    case 'POST /api/conversa': return conversa(c.frase); case 'GET /api/energia': return energia(u.searchParams.get('periodo'));
    case 'GET /api/rotinas': return copia(S.rotinas); case 'POST /api/rotinas': S.rotinas.push({ id: nid(), dias: [], ...c, frase: c.frase || c.nome }); return {}; case 'POST /api/rotinas/usar': return pedir(S.rotinas.find((r) => r.id === c.id).acoes, 'rotina'); case 'POST /api/rotinas/apagar': S.rotinas = S.rotinas.filter((r) => r.id !== c.id); return {};
    case 'POST /api/aparelhos': { const a = c.id && ap(c.id); if (a) Object.assign(a, { nome: c.nome, comodo: c.comodo, modelo: c.modelo, watts: c.watts }); else S.ap.push({ id: nid(), nome: c.nome, tipo: c.tipo, comodo: c.comodo, modelo: c.modelo, watts: c.watts, conexao: 'simulado', estado: c.tipo === 'camera' ? { gravando: true } : { ligado: false, volume: 10, temperatura: c.tipo === 'geladeira' ? 3 : 23 } }); return {}; }
    case 'POST /api/aparelhos/apagar': S.ap = S.ap.filter((a) => a.id !== c.id); S.rotinas.forEach((r) => { r.acoes = r.acoes.filter((x) => x.aparelhoId !== c.id); }); S.rotinas = S.rotinas.filter((r) => r.acoes.length); return {};
    case 'GET /api/agenda': case 'GET /api/pessoas/convites': return []; case 'GET /api/pessoas': return copia(S.pessoas); case 'POST /api/pessoas/convidar': return { link: 'https://sua-casa.exemplo/#convite=so-na-versao-de-verdade' }; case 'POST /api/pessoas/remover': S.pessoas = S.pessoas.filter((p) => p.id !== c.id); return {};
    case 'GET /api/ajustes': return { nome: S.nome, ...S.aj }; case 'POST /api/ajustes': if (c.nome) S.nome = c.nome; Object.assign(S.aj, c); return {}; case 'GET /api/auditoria': return copia(S.aud);
    case 'GET /api/diagnostico': return { falas: { base: { n: 41, mediana: 3 }, memoria: { n: 6, mediana: 2 }, wikipedia: { n: 4, mediana: 420 }, ia: { n: 9, mediana: 1300 } }, ligadaHa: 93e6, memoria: 71e6, cpu: 1, discoLivre: 38e9, gravacoes: 2.4e9, banco: { versao: 3, inteiro: true }, copia: Date.now() - 4e6, sessoes: 3, conversas: 2, aparelhos: { total: S.ap.length, semResposta: 0 }, ia: { chamadas: 0, falhas: 0, estimada: 0, entrada: 0, saida: 0 }, areas: { aparelhos: { ok: Date.now(), media: 40 } }, erros: [] };
    case 'GET /api/camera/gravacoes': return []; default: return erro('Isso só funciona na versão instalada em casa.');
  }
};
// Quadro desenhado na hora: não é filmagem de lugar nenhum.
globalThis.CASA_QUADRO = () => { if (!ap('cam')?.estado.gravando) return 'data:,'; const h = new Date().toLocaleTimeString('pt-BR'), x = 60 + (Date.now() / 60) % 500; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#22303c"/><path d="M0 230h640v130H0z" fill="#3a4a55"/><path d="M380 90h220v150H380z" fill="#56697a"/><path d="M400 120h180v120H400z" fill="#2b3945"/><path d="M400 150h180M400 180h180M400 210h180" stroke="#56697a" stroke-width="3"/><path d="M${x} 268q14-26 34-18l8-14 8 15q14 2 12 18l-6 20h-44z" fill="#ffc857"/><text x="16" y="34" fill="#fff" font-family="sans-serif" font-size="20">Exemplo ${h}</text></svg>`); };
// Uma TV de mentira no topo, para ver o que apareceria na sala.
const est = document.createElement('style'); est.textContent = `${CSS_TV}#tvdemo{max-width:640px;margin:12px auto 0;padding:0 16px}#tvdemo>div{aspect-ratio:16/9;border:8px solid #0a0f16;border-radius:12px;overflow:hidden}#tvdemo p.leg{font-size:14px;color:var(--fraca);margin:6px 2px 0}`; document.head.append(est);
const tvd = document.createElement('div'); tvd.id = 'tvdemo'; tvd.hidden = true; document.querySelector('#demo').after(tvd); let antes = null;
globalThis.CASA_NATV = () => {
  const oque = ap('tv')?.estado.tela, novo = oque && oque !== antes; antes = oque; tvd.hidden = !oque; if (!oque) return;
  const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), c = ap('cam');
  tvd.innerHTML = `<div>${pintarTv({ oque, hora, ...(S.cena && oque === 'cena' ? { cena: S.cena.cena, i: S.cena.i, tempo: S.cena.tempo && { ...S.cena.tempo, agora: Date.now() }, figura: desenho(S.cena.cena.passos[S.cena.i].forma) || (S.cena.cena.passos[S.cena.i].icone ? '' : desenho('lampada')) } : {}), mes: energia('mes'), hoje: energia('hoje'), aparelhos: S.ap.filter((a) => a.tipo !== 'camera'), cameras: [{ nome: c?.nome, ok: c?.estado.gravando, src: CASA_QUADRO(), motivo: 'Câmera pausada' }] })}</div><p class="leg">Assim ficaria na TV da sala. Diga "tira da tela" para fechar.</p>`;
  tvd.firstChild.style.fontSize = `${tvd.firstChild.clientWidth / 60}px`; if (novo) scrollTo({ top: 0 });
};
setInterval(globalThis.CASA_NATV, 1000);
// Trocar de pessoa, para ver o que cada acesso enxerga.
const f = document.querySelector('#verComo'); f.onchange = () => { const n = { dono: 'Alex', morador: 'Mãe', visitante: 'Visita', crianca: 'Criança', leitura: 'Avó' }[f.value]; S.eu = { id: { dono: 'g', morador: 'm', visitante: 'v' }[f.value] || 'x', nome: n, papel: f.value }; S.pend = null; globalThis.recomecar(); };
await import('./app.js');
