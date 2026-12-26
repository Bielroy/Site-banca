// Memória curta da conversa: completa frases pela metade ("mais um pouco", "e no quarto?", "desfaz").
// Só monta o pedido. Permissão, limites e confirmação continuam valendo na hora de executar.
import { entender, limpar } from './entender.js';

const CURTA = 3 * 60000, COMODO_VALE = 30 * 60000;
const nada = (texto) => ({ tipo: 'nada', texto });
const cmd = (itens) => ({ tipo: 'comando', itens, emGrupo: itens.length > 3 });
const item = (a, acao, valor) => ({ aparelhoId: a.id, acao, ...(valor !== undefined && valor !== null ? { valor } : {}) });
const INVERSA = { ligar: 'desligar', desligar: 'ligar', volume_mais: 'volume_menos', volume_menos: 'volume_mais' };
const PALAVRA = { tv: 'tv|televisao|teve', ar: 'ar|ar condicionado', luz: 'luz|luzes|lampada', tomada: 'tomada', som: 'som|caixa de som' };
const comodos = (aps) => [...new Set(aps.map((a) => limpar(a.comodo)).filter(Boolean))].sort((a, b) => b.length - a.length);
const achaComodo = (t, aps) => comodos(aps).find((c) => new RegExp(`(^|\\s)${c.replace(/[^a-z0-9 ]/g, '')}($|\\s|,)`).test(t));

/** Um aparelho de um tipo: o da conversa, o do cômodo onde a pessoa está, o único ligado. */
function alvo(tipo, aps, mem, agora) {
  const l = aps.filter((a) => a.tipo === tipo); if (l.length < 2) return l;
  const u = l.filter((a) => mem.alvo?.includes(a.id) && agora - mem.em < CURTA); if (u.length === 1) return u;
  const aqui = l.filter((a) => mem.aqui && agora - mem.aquiEm < COMODO_VALE && limpar(a.comodo) === mem.aqui); if (aqui.length === 1) return aqui;
  const on = l.filter((a) => a.estado?.ligado); return on.length === 1 ? on : l;
}

function temperatura(sentido, aps, mem, agora) {
  const l = alvo('ar', aps, mem, agora);
  if (!l.length) return nada('Não tem ar que você possa usar por aqui.');
  if (l.length > 1) return { tipo: 'pergunta', texto: 'Em qual ar?', opcoes: l.map((a) => `Bota ${a.nome} em ${(a.estado?.temperatura || 23) + sentido} graus`) };
  const at = l[0].estado?.temperatura;
  return at ? cmd([item(l[0], 'temperatura', at + sentido)]) : nada('Não sei em quantos graus ele está. Diga o número.');
}
function volume(acao, aps, mem, agora) {
  const tv = alvo('tv', aps, mem, agora), l = tv.length ? tv : alvo('som', aps, mem, agora);
  if (!l.length) return null;
  return l.length === 1 ? cmd([item(l[0], acao)]) : { tipo: 'pergunta', texto: 'Em qual TV?', opcoes: l.map((a) => `${acao === 'volume_mais' ? 'Aumenta' : 'Abaixa'} ${a.nome}`) };
}

/** mem: { alvo: [ids], acao, valor, antes: {id: estado}, itens, em, aqui, aquiEm, ultimaFala }. Devolve um pedido pronto ou null. */
export function completar(frase, aps, mem = {}, agora = Date.now()) {
  const t = limpar(frase).replace(/\b(por favor|pra mim|para mim|jarvis)\b/g, '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const recente = mem.acao && agora - mem.em < CURTA, usado = () => aps.filter((a) => mem.alvo?.includes(a.id));

  if (/^(repete|repetir|o que (voce )?(disse|falou)|como e)$/.test(t)) return nada(mem.ultimaFala || 'Ainda não falei nada.');
  if (/^(obrigad[oa]|valeu|brigad[oa])$/.test(t)) return nada('Por nada.');
  if (/^(que horas sao|que horas|hora)$/.test(t)) return nada(`São ${new Date(agora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`);
  if (/^(que dia e hoje|qual a data( de hoje)?)$/.test(t)) return nada(`Hoje é ${new Date(agora).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}.`);
  if (/^(o que|quais (aparelhos )?|tem (alguma coisa|algo)) ?(ta|esta|estao|tao)? ?(ligad[oa]s?)( agora| em casa)?$/.test(t)) {
    const on = aps.filter((a) => a.tipo !== 'camera' && a.tipo !== 'geladeira' && a.estado?.ligado);
    return nada(on.length ? `Ligados agora: ${on.map((a) => a.nome).join(', ')}.` : 'Está tudo desligado.');
  }
  if (/^(ajuda|o que (voce )?(sabe|consegue|pode) fazer)$/.test(t)) return nada('Posso ligar e desligar, mudar volume e temperatura, mostrar coisas na TV e falar do consumo. Depois de um pedido, diga "mais um pouco", "e no quarto?" ou "desfaz".');

  // Jeitos de reclamar (vêm antes da regra de negação: "não tô ouvindo" é um pedido)
  if (/^(ta |esta )?(muito |mo )?(quente|calor|abafado)( aqui)?$|^(esfria|gela)( mais)?( um pouco)?$|^mais (frio|gelado)$/.test(t)) return temperatura(-1, aps, mem, agora);
  if (/^(ta |esta )?(muito |mo )?(frio|gelado)( aqui)?$|^esquenta( mais)?( um pouco)?$|^mais quente$/.test(t)) return temperatura(1, aps, mem, agora);
  if (/^(ta |esta )?(muito |mo )(alto|barulho)$|^(ta|esta) alto( demais)?$|^mais baixo$/.test(t)) return volume('volume_menos', aps, mem, agora);
  if (/^nao (to|estou|da pra) (ouvindo|ouvir|escutando|escutar)( nada)?$|^(ta|esta) (muito )?baixo$|^mais alto$/.test(t)) return volume('volume_mais', aps, mem, agora);

  if (!recente) return null;
  const mais = /^(mais( um pouco| um pouquinho)?|um pouco mais|de novo|outra vez)$/.test(t), menos = /^(menos( um pouco)?|um pouco menos)$/.test(t);
  if (mais || menos) {
    const [a] = usado(); if (!a) return null;
    if (/^volume_/.test(mem.acao)) return cmd([item(a, mais ? mem.acao : INVERSA[mem.acao], mem.valor)]);
    const antes = mem.antes?.[a.id]?.temperatura;
    if (mem.acao === 'temperatura' && antes && antes !== mem.valor) return temperatura(Math.sign(mem.valor - antes) * (mais ? 1 : -1), aps, mem, agora);
    return null;
  }
  if (/^(desfaz|desfazer|volta como (estava|tava)|como (estava|tava) antes)$/.test(t)) {
    const volta = (mem.itens || []).map((i) => {
      const antes = mem.antes?.[i.aparelhoId] || {};
      if (/^volume_/.test(i.acao)) return { ...i, acao: INVERSA[i.acao] };
      if (INVERSA[i.acao]) return antes.ligado === (i.acao === 'ligar') ? null : { aparelhoId: i.aparelhoId, acao: INVERSA[i.acao] };
      return ['temperatura', 'modo', 'vento'].includes(i.acao) && antes[i.acao] != null ? { aparelhoId: i.aparelhoId, acao: i.acao, valor: antes[i.acao] } : null;
    }).filter(Boolean);
    return volta.length ? cmd(volta) : nada('Não tenho o que desfazer no último pedido.');
  }
  // "e no quarto?", "o do quarto também", "não, o do quarto"
  const eco = /^(?:(e|agora|nao) )?(?:(?:o|a) )?(?:(?:do|da|no|na|de) )([a-z0-9 ]+?)(?: tambem)?$/.exec(t);
  if (eco && achaComodo(eco[2], aps) === eco[2]) {
    const tipo = usado()[0]?.tipo, l = aps.filter((a) => a.tipo === tipo && limpar(a.comodo) === eco[2]);
    return l.length ? cmd(l.map((a) => item(a, mem.acao, mem.valor))) : nada('Não achei esse tipo de aparelho nesse cômodo.');
  }
  // "e a tv?", "a luz também"
  const outro = /^(?:e )?(?:o|a) ([a-z ]+?)( tambem)?$/.exec(t);
  if (outro && (/^e /.test(t) || outro[2]) && INVERSA[mem.acao] && !/^volume_/.test(mem.acao)) {
    const tipo = Object.keys(PALAVRA).find((k) => new RegExp(`^(${PALAVRA[k]})$`).test(outro[1]));
    if (tipo) { const l = alvo(tipo, aps, mem, agora); if (l.length === 1) return cmd([item(l[0], mem.acao)]); if (l.length > 1) return { tipo: 'pergunta', texto: 'Qual deles?', opcoes: l.map((a) => `${mem.acao === 'ligar' ? 'Liga' : 'Desliga'} ${a.nome}`) }; }
  }
  return null;
}

/** entender() com a memória: completa o que falta e, na dúvida entre cômodos, prefere onde a conversa está. */
export function interpretar(frase, aps, ctx, mem, agora = Date.now()) {
  let t = limpar(frase);
  const onde = /^(?:eu )?(?:to|estou|tou) (?:no|na|aqui no|aqui na) ([a-z0-9 ]+?)(?:(?:,| e )\s*(.+))?$/.exec(t);
  if (onde && achaComodo(onde[1], aps) === onde[1]) {
    mem.aqui = onde[1]; mem.aquiEm = agora;
    if (!onde[2]) return nada(`Certo. Enquanto a gente conversa, uso primeiro o que está em: ${aps.find((a) => limpar(a.comodo) === onde[1]).comodo}.`);
    frase = t = onde[2];
  }
  const pronto = completar(frase, aps, mem, agora); if (pronto) return pronto;
  const e = entender(frase, aps, ctx);
  if (e.tipo !== 'pergunta' || achaComodo(t, aps)) return e;
  const sala = mem.aqui && agora - mem.aquiEm < COMODO_VALE ? mem.aqui : mem.comodo && agora - mem.em < CURTA ? mem.comodo : null;
  if (!sala) return e;
  const f = entender(`${frase} no ${sala}`, aps, ctx);
  return f.tipo === 'comando' ? f : e;
}

/** Guarda o que acabou de acontecer. aps = como estavam ANTES do pedido. */
export function lembrar(mem, itens, aps, agora = Date.now()) {
  const l = itens.map((i) => aps.find((a) => a.id === i.aparelhoId)).filter(Boolean); if (!l.length) return mem;
  mem.itens = itens; mem.alvo = l.map((a) => a.id); mem.acao = itens[0].acao; mem.valor = itens[0].valor; mem.em = agora;
  mem.antes = Object.fromEntries(l.map((a) => [a.id, { ...(a.estado || {}) }]));
  const salas = [...new Set(l.map((a) => limpar(a.comodo)))]; mem.comodo = salas.length === 1 ? salas[0] : null;
  return mem;
}

/** Botões curtos para continuar a conversa. */
export function sugerir(mem, aps) {
  const [a, b] = (mem.alvo || []).map((i) => aps.find((x) => x.id === i)).filter(Boolean); if (!a) return [];
  if (b) return ['Desfaz'];
  const s = mem.acao === 'desligar' ? [] : a.tipo === 'ar' ? ['Mais frio', 'Mais quente', 'Desliga'] : a.tipo === 'tv' ? ['Mais alto', 'Mais baixo', 'Desliga'] : ['Desliga'];
  const outro = aps.find((x) => x.tipo === a.tipo && x.id !== a.id && x.comodo && x.comodo !== a.comodo);
  return [...s, ...(outro ? [`E ${/a$/i.test(outro.comodo.split(' ')[0]) ? 'na' : 'no'} ${outro.comodo.toLowerCase()}?`] : []), 'Desfaz'];
}
