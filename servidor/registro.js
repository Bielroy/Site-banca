// Registro da central: uma linha JSON por falha, só com data, área, código e lugar no programa.
// De propósito, nunca o texto do erro: ele pode trazer frase da pessoa, endereço, senha ou resposta de fora.
const limpo = (v) => (typeof v === 'string' && /^[\w.:-]{1,80}$/.test(v) ? v : null), JANELA = 600000;
export function codigoDe(e) {
  if (e?.errcode) return `sqlite_${Number(e.errcode) || 0}`; if (Number.isInteger(e?.status)) return `http_${e.status}`;
  return limpo(e?.code) || limpo(e?.cause?.code) || (typeof e?.code !== 'string' && limpo(e?.name)) || 'desconhecido';
}
const ondeDe = (e) => /\/((?:servidor|comum)\/(?:conexoes\/)?[\w-]+\.js:\d+)/.exec(String(e?.stack || '').split('\n').filter((l) => /^\s+at /.test(l)).join('\n'))?.[1];

export function criarRegistro({ escrever = (l) => console.error(l), agora = Date.now } = {}) {
  const erros = new Map(), areas = {}, agentes = {}, falas = {}, vistos = new WeakSet(), area = (a) => (areas[a] ||= { ok: null, falha: null, codigo: null, media: 0, n: 0 });
  return {
    /** Falhas iguais são contadas juntas e saem no máximo uma vez a cada 10 minutos. O mesmo erro passando por dois lugares conta uma vez. */
    falha(a, e) {
      if (e && typeof e === 'object') { if (vistos.has(e)) return; vistos.add(e); }
      const em = agora(), codigo = codigoDe(e), onde = ondeDe(e), k = `${a}|${codigo}|${onde}`, x = erros.get(k) || { area: a, codigo, onde, vezes: 0, soltas: 0, escrito: -Infinity }; erros.delete(k); erros.set(k, x); if (erros.size > 50) erros.delete(erros.keys().next().value);
      x.em = em; x.vezes++; x.soltas++; Object.assign(area(a), { falha: em, codigo });
      if (em - x.escrito >= JANELA) { escrever(JSON.stringify({ em: new Date(em).toISOString(), nivel: 'erro', area: a, codigo, onde, vezes: x.soltas })); x.escrito = em; x.soltas = 0; }
    },
    ok(a, ms = null) { const x = area(a); x.ok = agora(); if (ms !== null) { x.n = Math.min(x.n + 1, 100); x.media += (ms - x.media) / x.n; } },
    /** Conta por agente: pedidos, ações na casa, vezes que passou a vez e falhas. Só números e códigos. */
    agente(id, oque, e = null) { const x = agentes[id] ||= { pedidos: 0, acoes: 0, passou: 0, falhas: 0, em: null, codigo: null }; if (Object.hasOwn(x, oque)) x[oque] += 1; x.em = agora(); if (oque === 'falhas') x.codigo = codigoDe(e); },
    /** Quem respondeu a fala (base, memoria, wikipedia, ia ou nada) e em quanto tempo. Guarda só os últimos 200 tempos. */
    fala(quem, ms) { const x = falas[quem] ||= { n: 0, tempos: [] }; x.n++; x.tempos.push(ms); if (x.tempos.length > 200) x.tempos.shift(); },
    ver: () => ({ falas: Object.fromEntries(Object.entries(falas).map(([k, x]) => [k, { n: x.n, mediana: Math.round(x.tempos.toSorted((a, b) => a - b)[Math.floor((x.tempos.length - 1) / 2)]) }])), agentes: structuredClone(agentes), areas: Object.fromEntries(Object.entries(areas).map(([k, { n, media, ...x }]) => [k, { ...x, media: n ? Math.round(media) : null }])), erros: [...erros.values()].reverse().map(({ area: a, codigo, onde, vezes, em }) => ({ area: a, codigo, onde, vezes, em })) }),
  };
}
