// Divide um texto em pedaços que fazem sentido sozinhos: respeita título, parágrafo, página e frase. Cada pedaço leva um pouco do anterior, para não cortar a ideia.
const ALVO = 700, MAXIMO = 1000, SOBRA = 120;
export function emPedacos(texto, { alvo = ALVO, maximo = MAXIMO, sobra = SOBRA } = {}) {
  const l = []; let titulo = '', pagina = null, atual = '', tituloDe = '', paginaDe = null;
  const fecha = (segue = false) => { const t = atual.trim(); if (t.length > 20) l.push({ t, ...(tituloDe ? { s: tituloDe } : {}), ...(paginaDe ? { p: paginaDe } : {}) }); atual = segue && t.length > sobra ? `${t.slice(-sobra).replace(/^\S*\s/, '')} ` : ''; tituloDe = titulo; paginaDe = pagina; };
  const entra = (x, junta) => { if (!atual.trim()) { tituloDe = titulo; paginaDe = pagina; } if (atual.length + x.length > maximo) fecha(true); atual += (atual.trim() ? junta : '') + x; if (atual.length >= alvo) fecha(true); };
  for (const cru of String(texto || '').replace(/\u0002(\d+)\n/g, '\n\n\u0002$1\n\n').split(/\n\s*\n/)) {
    const pg = /^\s*\u0002(\d+)\s*$/.exec(cru); if (pg) { fecha(); atual = ''; pagina = paginaDe = Number(pg[1]); continue; }
    const linhas = cru.split('\n').map((x) => x.replace(/[ \t]+/g, ' ').trim()).filter(Boolean); if (!linhas.length) continue;
    while (linhas.length) { const h = /^(#{1,6}) +(.+)$/.exec(linhas[0]) || ((linhas.length === 1 || (linhas[0].split(' ').length <= 4 && linhas[1].length > 40)) && linhas[0].length < 70 && /^(\d+(\.\d+)*[.)]? )?[\p{Lu}\d][^.!?;:]*$/u.test(linhas[0]) && linhas[0].split(' ').length <= 10 ? [0, '', linhas[0]] : null); if (!h) break; fecha(); atual = ''; titulo = h[2].replace(/[*_`#]/g, '').trim().slice(0, 120); linhas.shift(); }
    if (!linhas.length) continue; const lista = linhas.some((x) => /^([-*•|]|\d+[.)]) ?/.test(x)), par = lista ? linhas.join('\n') : linhas.join(' ');
    if (par.length <= maximo) { entra(par, '\n'); continue; } for (const f of par.split(lista ? /\n/ : /(?<=[.!?;:])\s+(?=[\p{Lu}\d"“(])/u)) { let x = f; while (x.length > maximo) { const c = x.lastIndexOf(' ', maximo) + 1 || maximo; entra(x.slice(0, c).trim(), ' '); x = x.slice(c); } if (x) entra(x, lista ? '\n' : ' '); }
  }
  fecha(); return l;
}
/** Conversa: cada pergunta vai com a resposta dela. No WhatsApp, um punhado de falas seguidas. */
export function pedacosDeConversa({ titulo, falas, zap }) {
  const l = []; if (zap) { let a = '', q = ''; for (const f of falas) { const x = `${f.de}: ${f.texto}`.slice(0, 900); if (a.length + x.length > ALVO) { if (a) l.push({ t: a, s: q }); a = ''; } if (!a) q = f.quando; a += `${a ? '\n' : ''}${x}`; } if (a) l.push({ t: a, s: q }); return l; }
  for (let i = 0; i < falas.length; i++) {
    if (falas[i].de !== 'eu') continue; const q = falas[i].texto; let r = ''; while (falas[i + 1] && falas[i + 1].de !== 'eu') r += `${r ? '\n\n' : ''}${falas[++i].texto}`;
    if (q.length > 400 || !r) for (const p of emPedacos(q)) l.push({ t: p.t, s: titulo, eu: true }); // o que a pessoa contou também vale
    const ps = r ? emPedacos(r) : []; if (r && !ps.length && r.trim()) ps.push({ t: r.trim() }); for (const p of ps) l.push({ t: p.t, s: p.s ? `${titulo}: ${p.s}` : titulo, q: q.replace(/\s+/g, ' ').slice(0, 300) });
  }
  return l;
}
