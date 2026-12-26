// Aprende os costumes da casa. Conta pura, sem IA e sem internet: roda na central e na demonstração.
// Só sabe QUAL aparelho mudou e QUANDO. Não recebe quem mexeu, e nunca age: só devolve sugestões.
//
// Como "se treina": cada dia novo entra na conta, o que é antigo pesa menos (metade a cada 14 dias)
// e o "não quero" da família deixa a régua mais exigente para aquele tipo de sugestão.
const DIA = 86400000, MEIA_VIDA = 14, JANELA = 60;
export const DIAS_MINIMOS = 5;

const chaveDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const minuto = (em) => { const d = new Date(em); return d.getHours() * 60 + d.getMinutes(); };
export const relogioDe = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const distancia = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };
const mediana = (l) => { const s = [...l].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };
const ELE = new Set(['ar']), nomeCom = (a) => `${ELE.has(a.tipo) ? 'o' : 'a'} ${a.nome}`, maiusc = (t) => t[0].toUpperCase() + t.slice(1), aceso = (a) => (ELE.has(a.tipo) ? 'ligado' : 'ligada');
const FIM = (dow) => dow === 0 || dow === 6;
const GRUPOS = { semana: { dias: [1, 2, 3, 4, 5], min: DIAS_MINIMOS, nome: 'de segunda a sexta' }, fim: { dias: [0, 6], min: 3, nome: 'no fim de semana' }, todo: { dias: [], nome: 'todo dia' } };

/** Quanto exigir de certeza, de 0,5 a 0,9. Recusar sobe, aceitar desce. */
export function regua(respostas = [], tipo) {
  const l = respostas.filter((r) => r.tipo === tipo), n = (x) => l.filter((r) => r.resposta === x).length;
  return Math.min(0.9, Math.max(0.5, 0.65 + 0.05 * n('recusar') - 0.05 * n('aceitar')));
}

/** A janela de uma hora que pega mais dias diferentes. */
function melhorJanela(evs) {
  let melhor = null;
  for (const e of evs) {
    const l = evs.filter((x) => (x.min - e.min + 1440) % 1440 <= JANELA), dias = new Set(l.map((x) => x.dia)).size;
    if (!melhor || dias > melhor.dias) melhor = { ini: e.min, l, dias };
  }
  if (!melhor) return null;
  const rel = mediana(melhor.l.map((x) => (x.min - melhor.ini + 1440) % 1440));
  return { ...melhor, centro: (melhor.ini + rel) % 1440 };
}

/**
 * eventos: [{em, aparelho, acao: 'ligar'|'desligar'|'porta_abriu'|'porta_fechou', valor, auto}] em ordem
 * observado: Set de "AAAA-MM-DD hh" em que a central estava ligada (hora sem central não conta como "não fez")
 */
export function aprender({ eventos, observado, aparelhos, rotinas = [], respostas = [], agora = Date.now() }) {
  const ap = new Map(aparelhos.map((a) => [a.id, a])), evs = eventos.filter((e) => ap.has(e.aparelho) && e.em <= agora).map((e) => { const d = new Date(e.em); return { ...e, dia: chaveDia(d), dow: d.getDay(), min: minuto(e.em) }; });
  const peso = (dia) => 0.5 ** (Math.max(0, agora - new Date(`${dia}T12:00:00`)) / DIA / MEIA_VIDA);
  const diasVistos = [...new Set([...observado].map((x) => x.slice(0, 10)))];
  const hoje = chaveDia(new Date(agora));
  const certeza = (deu, houve) => (deu.reduce((s, d) => s + peso(d), 0) + 0.5) / (houve.reduce((s, d) => s + peso(d), 0) + 1);
  const passo = (a, acao, grupo) => {
    if (acao === 'desligar') return { aparelhoId: a.id, acao };
    const t = a.tipo === 'ar' ? grupo.map((e) => e.valor).filter((v) => typeof v === 'number' && v >= 16 && v <= 30) : [];
    return t.length >= 3 ? { aparelhoId: a.id, acao: 'temperatura', valor: Math.round(mediana(t)) } : { aparelhoId: a.id, acao: 'ligar' };
  };
  const sabe = [];

  // 1. Costumes de horário
  for (const a of aparelhos) for (const acao of ['ligar', 'desligar']) {
    const meus = evs.filter((e) => e.aparelho === a.id && e.acao === acao && !e.auto), achou = {};
    for (const g of ['semana', 'fim']) {
      const j = melhorJanela(meus.filter((e) => FIM(e.dow) === (g === 'fim'))); if (!j || j.dias < GRUPOS[g].min) continue;
      const hora = String(Math.floor(j.centro / 60)).padStart(2, '0');
      const deu = [...new Set(j.l.map((e) => e.dia))], houve = diasVistos.filter((d) => FIM(new Date(`${d}T12:00:00`).getDay()) === (g === 'fim') && (deu.includes(d) || (d !== hoje && observado.has(`${d} ${hora}`))));
      achou[g] = { ...j, deu, houve };
    }
    const { semana: s, fim: f } = achou, junto = s && f && distancia(s.centro, f.centro) <= 45;
    const l = junto ? [['todo', { l: [...s.l, ...f.l], deu: [...s.deu, ...f.deu], houve: [...s.houve, ...f.houve], centro: s.centro }]] : Object.entries(achou);
    for (const [g, j] of l) {
      const m = Math.round(j.centro / 5) * 5 % 1440, c = certeza(j.deu, j.houve);
      sabe.push({ tipo: 'horario', base: `horario:${a.id}:${acao}:${g}`, min: m, certeza: c, vezes: j.deu.length, de: j.houve.length, aparelhos: [a.id],
        texto: `Vocês costumam ${acao} ${nomeCom(a)} perto das ${relogioDe(m)}, ${GRUPOS[g].nome}.`,
        rascunho: { nome: `${a.comodo || 'Casa'} ${relogioDe(m).replace(':', 'h')}`, hora: relogioDe(m), dias: GRUPOS[g].dias, acoes: [passo(a, acao, j.l)] } });
    }
  }

  // 2. Um puxa o outro: ligou A e logo depois ligou B
  const liga = evs.filter((e) => e.acao === 'ligar' && !e.auto), pares = [];
  for (const a of aparelhos) for (const b of aparelhos) {
    if (a.id === b.id) continue;
    const as = liga.filter((e) => e.aparelho === a.id), bs = liga.filter((e) => e.aparelho === b.id); if (as.length < DIAS_MINIMOS || bs.length < DIAS_MINIMOS) continue;
    const segue = (e) => bs.find((x) => x.em >= e.em && x.em - e.em <= 12 * 60000), com = as.filter(segue), deu = [...new Set(com.map((e) => e.dia))]; if (deu.length < DIAS_MINIMOS) continue;
    pares.push({ tipo: 'junto', base: `junto:${[a.id, b.id].sort().join(':')}`, min: 0, certeza: certeza(deu, [...new Set(as.map((e) => e.dia))]), vezes: deu.length, de: new Set(as.map((e) => e.dia)).size, aparelhos: [a.id, b.id],
      texto: `Depois de ligar ${nomeCom(a)}, vocês costumam ligar ${nomeCom(b)}.`, rascunho: { nome: `Kit ${a.comodo || 'casa'}`, hora: null, dias: [], acoes: [passo(a, 'ligar', com), passo(b, 'ligar', com.map(segue))] } });
  }
  for (const p of pares.sort((x, y) => y.certeza - x.certeza)) if (!sabe.some((x) => x.base === p.base)) sabe.push(p);

  // 3. Rotina que a família vive desfazendo
  for (const r of rotinas.filter((x) => x.hora && x.ativa !== false)) {
    const [h, m] = r.hora.split(':').map(Number), alvo = h * 60 + m; let rodou = 0, desfez = 0;
    for (const e of evs) if (e.auto && e.em > agora - 21 * DIA && r.acoes.some((x) => x.aparelhoId === e.aparelho) && distancia(e.min, alvo) <= 3) { rodou++; if (evs.some((x) => !x.auto && x.aparelho === e.aparelho && x.acao !== e.acao && x.em > e.em && x.em - e.em <= 20 * 60000)) desfez++; }
    if (desfez >= 3 && desfez / rodou >= 0.6) sabe.push({ tipo: 'desfaz', base: `desfaz:${r.id}`, min: alvo, certeza: 1, vezes: desfez, de: rodou, aparelhos: r.acoes.map((x) => x.aparelhoId), rotina: r.id, texto: `A rotina "${r.nome}" foi desfeita logo depois em ${desfez} das últimas ${rodou} vezes. Ainda faz sentido?` });
  }

  const jaTem = (x) => x.rascunho && (x.tipo === 'horario'
    ? rotinas.some((r) => r.hora && distancia(Number(r.hora.slice(0, 2)) * 60 + Number(r.hora.slice(3)), x.min) <= 60 && r.acoes.some((p) => p.aparelhoId === x.aparelhos[0] && (p.acao === 'desligar') === (x.rascunho.acoes[0].acao === 'desligar')))
    : rotinas.some((r) => x.aparelhos.every((i) => r.acoes.some((p) => p.aparelhoId === i && p.acao !== 'desligar'))));
  const disseNao = (x) => respostas.some((r) => r.base === x.base && r.em > agora - 60 * DIA && (x.tipo !== 'horario' || distancia(r.min, x.min) <= 90));
  for (const x of sabe) { x.id = `${x.base}:${x.min}`; x.coberto = !!jaTem(x); }
  const boas = sabe.filter((x) => !x.coberto && !disseNao(x) && x.certeza >= regua(respostas, x.tipo)).sort((x, y) => y.certeza - x.certeza || y.vezes - x.vezes);
  // Se o horário já explica os dois aparelhos, o par seria repetição.
  const porHora = new Set(boas.filter((x) => x.tipo === 'horario' && x.rascunho.acoes[0].acao !== 'desligar').flatMap((x) => x.aparelhos));
  return { dias: diasVistos.length, sabe: sabe.filter((x) => x.certeza >= 0.5), sugestoes: boas.filter((x) => x.tipo !== 'junto' || !x.aparelhos.every((i) => porHora.has(i))) };
}

const horas = (min) => (min < 90 ? `${Math.round(min)} minutos` : `${Math.round(min / 60)} horas`);
/** O que merece um aviso agora: esquecido ligado, porta aberta e gasto fora do normal. consumo: [{aparelho, dia, kwh}] */
export function avisos({ eventos, aparelhos, estados, consumo = [], respostas = [], agora = Date.now() }) {
  const r = [], hoje = chaveDia(new Date(agora)), ontem = chaveDia(new Date(agora - DIA));
  for (const a of aparelhos) {
    const meus = eventos.filter((e) => e.aparelho === a.id), est = estados[a.id];
    if (a.tipo === 'geladeira') { const u = meus.filter((e) => e.acao.startsWith('porta_')).at(-1); if (est?.porta === 'aberta' && u?.acao === 'porta_abriu' && agora - u.em >= 4 * 60000) r.push({ tipo: 'porta', id: `porta:${a.id}:${u.em}`, texto: `${maiusc(nomeCom(a))} está com a porta aberta há ${horas((agora - u.em) / 60000)}.`, aparelhos: [a.id] }); }
    else if (est?.ligado) {
      const tempos = []; let ini = null; for (const e of meus) if (e.acao === 'ligar') ini = e.em; else if (e.acao === 'desligar' && ini) { tempos.push((e.em - ini) / 60000); ini = null; }
      if (ini && tempos.length >= 8) { const s = tempos.sort((x, y) => x - y), normal = s[Math.floor((s.length - 1) * 0.9)], faz = (agora - ini) / 60000; if (faz > Math.max(120, normal * 1.5)) r.push({ tipo: 'esquecido', id: `esquecido:${a.id}:${ini}`, texto: `${maiusc(nomeCom(a))} está ${aceso(a)} há ${horas(faz)}. O normal é até ${horas(normal)}.`, aparelhos: [a.id], acao: { aparelhoId: a.id, acao: 'desligar' } }); }
    }
    const c = consumo.filter((x) => x.aparelho === a.id && x.dia < hoje), on = c.find((x) => x.dia === ontem), antes = c.filter((x) => x.dia < ontem).map((x) => x.kwh);
    if (on && antes.length >= 7) { const n = mediana(antes); if (on.kwh > n * 1.6 && on.kwh - n > 0.5) r.push({ tipo: 'gasto', id: `gasto:${a.id}:${ontem}`, texto: `${maiusc(nomeCom(a))} gastou ${on.kwh.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kWh ontem. O normal é ${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}.`, aparelhos: [a.id] }); }
  }
  return r.filter((x) => !respostas.some((y) => y.base === x.id));
}
