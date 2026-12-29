// O que a central aprendeu a responder: perguntas gerais que ela não sabia e vieram da IA, da Wikipédia ou da própria pessoa. E a lista do que ficou sem resposta.
// Por pessoa, cifrado com o cofre, só neste aparelho. O que pode entrar está em comum/mesma.js; quem chama confere antes que nada da casa entra.
// Cada pergunta é um ponto num espaço de vetores só delas (comum/semelhanca.js): ele acha a mais perto, e comum/mesma.js confere se é mesmo a mesma. Daqui só sai texto: nada aqui liga, desliga ou vira comando.
import { limpar } from '../comum/entender.js';
import { chaveDe, mesma, mesmaResposta } from '../comum/mesma.js';
import { criarIndiceVivo } from '../comum/semelhanca.js';
import { perto as proximidade, mesmoSentido } from './sentido.js';
import { id as novoId } from './util.js';
import { criarRegistro } from './registro.js';

const MAX = 1000, FALTAS = 100, JEITOS = 8, VALE = 180 * 86400000, PERTO = 0.5;
export function criarLembradas({ db, cofre, registro = criarRegistro(), max = MAX, sentido = null }) {
  const rotulo = (l) => `aprendido:${l.id}:${l.pessoa}`, abertas = new Map(); // pessoa -> { itens: Map(id -> item), ix }: só as duas últimas pessoas ficam decifradas na memória
  function abrir(p) {
    let a = abertas.get(p); if (a) { abertas.delete(p); abertas.set(p, a); return a; } a = { itens: new Map(), ix: criarIndiceVivo() };
    for (const l of db.todos('SELECT * FROM aprendidos WHERE pessoa=?', p)) { let d; try { d = cofre.abrir(l.dados, rotulo(l)); } catch (e) { registro.falha('aprendidos', e); continue; } const x = { id: l.id, tipo: l.tipo, em: l.em, usado: l.usado, vezes: l.vezes, ...d }; a.itens.set(x.id, x); x.jeitos.forEach((f, i) => a.ix.por(`${x.id}|${i}`, chaveDe(f)?.k || f)); }
    abertas.set(p, a); if (abertas.size > 2) abertas.delete(abertas.keys().next().value); return a;
  }
  const pontosDe = new Map(); // id -> { f, v }: o ponto de cada pergunta, feito quando precisa
  const vivo = (x, agora) => x.tipo === 'falta' || x.r.de === 'pessoa' || agora - x.em < VALE;
  function gravar(p, x) { const l = { id: x.id, pessoa: p }; db.rodar('INSERT INTO aprendidos (id,pessoa,tipo,em,usado,vezes,dados) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET tipo=excluded.tipo,em=excluded.em,usado=excluded.usado,vezes=excluded.vezes,dados=excluded.dados', x.id, p, x.tipo, x.em, x.usado, x.vezes, cofre.fechar({ jeitos: x.jeitos, r: x.r }, rotulo(l))); }
  function tirar(p, id) { const a = abrir(p), x = a.itens.get(String(id || '')); if (!x) return null; x.jeitos.forEach((_, i) => a.ix.tirar(`${x.id}|${i}`)); a.itens.delete(x.id); pontosDe.delete(x.id); db.rodar('DELETE FROM aprendidos WHERE id=? AND pessoa=?', x.id, p); return x; }
  /** Os itens perto desta pergunta, do mais perto ao mais longe. */
  const vizinhos = (a, c, n = 8) => { const v = new Set(); for (const { id, nota } of a.ix.buscar(c.k, n)) if (nota >= PERTO) v.add(a.itens.get(id.split('|')[0])); return [...v].filter(Boolean); };
  /** As palavras que só uma das perguntas tem podem ser enfeite ("altura total")? Não, se aparecem na resposta ("altura" e "peso") ou se são muitas. */
  const soEnfeite = (a, b, respostas) => { const pal = (f) => new Set(chaveDe(f)?.k.split(/[ |:]/)), x = pal(a), y = pal(b), so = [...x, ...y].filter((w) => !(x.has(w) && y.has(w))), t = ` ${limpar(respostas).replace(/[^a-z0-9]+/g, ' ')} `; return so.length > 0 && so.length <= 2 && !so.some((w) => /^\d|^(nao|sem|nunca|mais|menos|maior|menor|melhor|pior|primeir\w|segund\w|quem|quando|onde|porque|quanto|quantos|como|qual)$/.test(w) || t.includes(` ${w} `)); };
  const igual = (x, c) => x.jeitos.some((f) => mesma(chaveDe(f), c));
  function entrar(p, x) {
    const a = abrir(p); a.itens.set(x.id, x); x.jeitos.forEach((f, i) => a.ix.por(`${x.id}|${i}`, chaveDe(f)?.k || f)); gravar(p, x); const l = [...a.itens.values()].filter((y) => y.tipo === x.tipo), sobra = l.length - (x.tipo === 'sabe' ? max : FALTAS);
    if (sobra > 0) for (const y of l.filter((z) => z !== x).sort((m, n) => (m.r?.de === 'pessoa') - (n.r?.de === 'pessoa') || m.vezes - n.vezes || m.usado - n.usado).slice(0, sobra)) tirar(p, y.id); // sai o menos usado; o que a pessoa ensinou à mão fica por último
    return x.id;
  }
  const seguro = (fn, padrao = null) => { try { return fn(); } catch (e) { registro.falha('aprendidos', e); return padrao; } };
  return {
    ligado: (p) => db.ajuste(`aprender_respostas:${p}`, true), ligar: (p, v) => db.ajustar(`aprender_respostas:${p}`, !!v),
    /** r: { texto, de: 'gemini'|'claude'|'wikipedia'|'pessoa', fontes?, ag? }. A mesma resposta para uma pergunta vizinha vira só mais um jeito de perguntar. Devolve o id. */
    guardar(p, frase, r, agora = Date.now()) {
      const c = chaveDe(frase); if (!c) return null;
      return seguro(() => {
        const a = abrir(p), perto = vizinhos(a, c), mesmas = perto.filter((x) => igual(x, c)), velha = mesmas.find((x) => x.tipo === 'sabe'), irma = !velha && r.de !== 'pessoa' && perto.find((x) => x.tipo === 'sabe' && x.r.de !== 'pessoa' && x.jeitos.length < JEITOS && mesmaResposta(x.r.texto, r.texto) && soEnfeite(x.jeitos[0], frase, `${x.r.texto} ${r.texto}`)); for (const x of mesmas) if (x !== velha) tirar(p, x.id);
        if (irma) { irma.jeitos.push(frase); a.ix.por(`${irma.id}|${irma.jeitos.length - 1}`, c.k); gravar(p, irma); return irma.id; }
        if (velha) { Object.assign(velha, { r, em: agora, usado: agora }); gravar(p, velha); return velha.id; } return entrar(p, { id: novoId(), tipo: 'sabe', em: agora, usado: agora, vezes: 0, jeitos: [frase], r });
      });
    },
    /** A resposta aprendida para esta pergunta, ou null. Conta o uso. */
    achar(p, frase, agora = Date.now()) {
      const c = chaveDe(frase); if (!c) return null; return seguro(() => { const x = vizinhos(abrir(p), c).find((y) => y.tipo === 'sabe' && vivo(y, agora) && y.em <= agora + 86400000 && igual(y, c)); if (!x) return null; x.vezes++; x.usado = agora; db.rodar('UPDATE aprendidos SET vezes=?,usado=? WHERE id=?', x.vezes, agora, x.id); return { ...x.r, id: x.id }; });
    },
    /** Dita com outras palavras: compara o sentido. Achou, guarda este jeito também, e da próxima vez nem precisa do modelo. */
    async acharSentido(p, frase, agora = Date.now()) {
      if (!sentido?.ligado() || !chaveDe(frase)) return null; const l = [...abrir(p).itens.values()].filter((x) => x.tipo === 'sabe' && vivo(x, agora)); if (!l.length) return null;
      const v = await sentido.ponto(frase, 2500); if (!v) return null; const faltam = l.filter((x) => !pontosDe.has(x.id)).slice(0, 60); if (faltam.length) { const q = await sentido.pontos(faltam.map((x) => x.jeitos[0]), 2500); if (q) faltam.forEach((x, i) => pontosDe.set(x.id, { f: x.jeitos[0], v: q[i] })); }
      let m = null; for (const x of l) { const y = pontosDe.get(x.id); if (!y) continue; const n = proximidade(v, y.v); if (n >= 0.84 && (!m || n > m.n) && mesmoSentido(frase, y.f, n)) m = { x, n }; } const vivoAinda = m && abrir(p).itens.get(m.x.id); if (!vivoAinda) return null;
      return seguro(() => { const x = vivoAinda; x.vezes++; x.usado = agora; if (x.jeitos.length < JEITOS && !x.jeitos.includes(frase)) { x.jeitos.push(frase); abrir(p).ix.por(`${x.id}|${x.jeitos.length - 1}`, chaveDe(frase).k); } gravar(p, x); return { ...x.r, id: x.id }; });
    },
    /** Ficou sem resposta: anota a pergunta, para ensinar depois. */
    faltou(p, frase, agora = Date.now()) { const c = chaveDe(frase); if (!c) return; seguro(() => { const x = vizinhos(abrir(p), c).find((y) => igual(y, c)); if (x?.tipo === 'falta') { x.vezes++; x.usado = agora; gravar(p, x); } else if (!x || !vivo(x, agora)) { if (x) tirar(p, x.id); entrar(p, { id: novoId(), tipo: 'falta', em: agora, usado: agora, vezes: 1, jeitos: [frase], r: null }); } }); },
    /** Para a tela: no máximo 100 de cada, os mais recentes; busca por pedaço da pergunta ou da resposta. */
    listar(p, busca = '', agora = Date.now()) {
      const l = [...abrir(p).itens.values()].filter((x) => vivo(x, agora)).sort((a, b) => b.usado - a.usado), t = String(busca).toLowerCase().trim(), casa = (x) => !t || [...x.jeitos, x.r?.texto || ''].some((s) => s.toLowerCase().includes(t)), de = (tipo) => l.filter((x) => x.tipo === tipo);
      return { ligado: this.ligado(p), total: de('sabe').length, itens: de('sabe').filter(casa).slice(0, 100).map((x) => ({ id: x.id, pergunta: x.jeitos[0], jeitos: x.jeitos.slice(1), resposta: x.r.texto, de: x.r.de, em: x.em, vezes: x.vezes, ...(x.r.fontes ? { fontes: x.r.fontes } : {}) })), faltou: de('falta').filter(casa).map((x) => ({ id: x.id, pergunta: x.jeitos[0], em: x.usado, vezes: x.vezes })) };
    },
    ver: (p, id) => abrir(p).itens.get(String(id || '')) || null,
    /** A pessoa corrigiu ou ensinou: passa a valer a dela, e não vence. */
    ensinar(p, id, texto, agora = Date.now()) { const a = abrir(p), x = a.itens.get(String(id || '')); if (!x) return false; Object.assign(x, { tipo: 'sabe', em: agora, usado: agora, vezes: x.tipo === 'falta' ? 0 : x.vezes, r: { texto, de: 'pessoa' } }); entrar(p, x); return true; },
    tirar: (p, id) => tirar(p, id), quantos: () => db.um('SELECT COUNT(*) n FROM aprendidos').n,
    esquecer(p) { abertas.delete(p); db.rodar('DELETE FROM aprendidos WHERE pessoa=?', p); },
    /** Vencidas somem mesmo que ninguém pergunte de novo. As ensinadas à mão ficam. */
    limpar(agora = Date.now()) { for (const { pessoa: p } of db.todos('SELECT DISTINCT pessoa FROM aprendidos WHERE em<?', agora - VALE)) for (const x of [...abrir(p).itens.values()]) if (!vivo(x, agora) || (x.tipo === 'falta' && agora - x.usado > VALE)) tirar(p, x.id); },
  };
}
