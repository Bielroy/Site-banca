// Pesquisa sem chave na Wikipédia em português. Para fora vai SÓ o termo ("fotossíntese"): nada de pessoa, casa ou da frase inteira.
// Regras deles que valem aqui: um pedido por vez, identificar o programa no User-Agent, parar quando respondem 429. O texto é CC BY-SA 4.0: a resposta leva o link do artigo e da licença e avisa que é resumo.
import { limpar } from '../comum/entender.js';
import { cargo } from '../comum/pergunta.js';
import { diaLocal, erro } from './util.js';
import { criarRegistro } from './registro.js';

const VALE = 24 * 3600000, CASTIGO = 60000, POR_DIA = 200, NOMES = { url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br', nome: 'CC BY-SA 4.0' };
const VAZIA = /^(o|a|os|as|um|uma|de|do|da|dos|das|e|em|no|na|the|of)$/, plano = (s) => limpar(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(), pal = (s) => plano(s).split(' ').filter((w) => w && !VAZIA.test(w)), raiz = (w) => (w.length > 4 ? w.replace(/(oes|ao|aes|is|es|s)$/, '') : w);
export const linkDeBusca = (termo) => ({ nome: 'Pesquisar na internet', url: `https://duckduckgo.com/?q=${encodeURIComponent(String(termo).slice(0, 120))}` });
const limpo = (s) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069<>]/g, ' ').replace(/\[[^\]]{0,12}\]/g, '').replace(/\s+/g, ' ').trim();
/** Corta em frases sem se enganar com "Dr.", "a.C.", "J. K." e "1.234". */
export function emFrases(t) { const l = []; let i = 0; for (const m of t.matchAll(/[.!?](?=\s+["“(]?[A-ZÀ-Ý0-9])/g)) { const f = t.slice(i, m.index + 1); if (/(?:^|[\s(])(?:[A-ZÀ-Ý]|[a-z]\.[a-zA-Z]|[Dd]rª?|[Ss]ra?|[Pp]rof|[Ss]t[ao]?|n|c|ca|aprox|séc|etc|vs|ex|Jr|Exm[oa]|[Aa]v|p|pp|vol)\.$/.test(f)) continue; l.push(f.trim()); i = m.index + 1; } const r = t.slice(i).trim(); if (r) l.push(r); return l; }
const semParenteses = (s) => { let a, b = s; do { a = b; b = a.replace(/\s*\([^()]*\)/g, ''); } while (a !== b); return b.replace(/\s+([,.;])/g, '$1').trim(); };

export function criarPesquisa({ db, url = 'https://pt.wikipedia.org/w/api.php', prazo = 4000, env = process.env, registro = criarRegistro() } = {}) {
  const guardado = new Map(); let fila = Promise.resolve(), esperando = 0, castigo = 0;
  // A política da Wikimedia pede nome, versão e um contato. O contato é de quem instala: vai no .env, nunca o nome da pessoa por conta própria.
  const contato = String(env.CONTATO_WIKIPEDIA || '').replace(/[^\x20-\x7e]|[()]/g, '').trim().slice(0, 100), agente = `CentralDaCasa/0.1 (${contato || 'automacao residencial de codigo aberto'}) node/${process.versions.node.split('.')[0]}`;
  const usadas = () => { const u = db.ajuste('uso_wiki', {}); return u.dia === diaLocal() ? u.n : 0; };
  async function pedir(termo, inteiro = false) {
    if (Date.now() < castigo) throw Object.assign(new Error('Espera.'), { repetida: true }); if (usadas() >= POR_DIA) throw erro(429, 'Já pesquisei bastante por hoje.'); db.ajustar('uso_wiki', { dia: diaLocal(), n: usadas() + 1 });
    const u = new URL(url); for (const [k, v] of Object.entries(inteiro ? { action: 'query', format: 'json', formatversion: '2', titles: termo, prop: 'extracts|info', explaintext: '1', inprop: 'url', redirects: '1' } : { action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrsearch: termo, gsrlimit: '5', gsrnamespace: '0', prop: 'extracts|info|pageprops', exintro: '1', explaintext: '1', exlimit: '5', inprop: 'url', ppprop: 'disambiguation', redirects: '1' })) u.searchParams.set(k, v);
    const t0 = Date.now(); try {
      const r = await fetch(u, { headers: { accept: 'application/json', 'user-agent': agente }, redirect: 'error', signal: AbortSignal.timeout(prazo) });
      if (!r.ok) { if (r.status === 429 || r.status === 503) castigo = Date.now() + Math.min(3600000, Math.max(CASTIGO, (Number(r.headers.get('retry-after')) || 0) * 1000)); throw Object.assign(new Error('A Wikipédia recusou.'), { status: r.status }); }
      const corpo = await r.text(); if (corpo.length > (inteiro ? 2000000 : 500000)) throw Object.assign(new Error('Resposta grande demais.'), { code: 'grande' }); const d = JSON.parse(corpo); if (d.error) throw Object.assign(new Error('A Wikipédia recusou.'), { code: 'wiki_erro' }); registro.ok('pesquisa', Date.now() - t0);
      return (Array.isArray(d.query?.pages) ? d.query.pages : []).filter((p) => p && typeof p.title === 'string').sort((a, b) => (a.index ?? 99) - (b.index ?? 99)).slice(0, 5).map((p) => ({ titulo: limpo(p.title).slice(0, 120), texto: inteiro ? String(p.extract || '').split('\n').map(limpo).join('\n').slice(0, 400000) : limpo(p.extract).slice(0, 4000), url: /^https:\/\/pt\.wikipedia\.org\/wiki\//.test(p.fullurl || '') ? p.fullurl : `https://pt.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`, varios: !!p.pageprops && 'disambiguation' in p.pageprops }));
    } catch (e) { if (!castigo || Date.now() >= castigo) castigo = Date.now() + 5000; registro.falha('pesquisa', e); throw e; }
  }
  async function paginas(termo, denovo = false) {
    const k = plano(termo), g = guardado.get(k); if (!denovo && g && Date.now() - g.em < VALE) return g.l; if (esperando >= 3) throw erro(429, 'Estou com várias pesquisas na fila.');
    esperando++; const vez = fila.then(() => pedir(termo)); fila = vez.catch(() => {}); try { const l = await vez; guardado.delete(k); guardado.set(k, { em: Date.now(), l }); if (guardado.size > 40) guardado.delete(guardado.keys().next().value); return l; } finally { esperando--; }
  }
  /** O artigo é mesmo sobre o termo? O título tem de conter tudo o que foi pedido, ou a primeira frase tem de trazer. */
  function escolher(l, termo) {
    const w = pal(termo).map(raiz), base = (p) => plano(p.titulo.replace(/\s*\([^)]*\)\s*$/, '')), contem = (s) => { const x = new Set(pal(s).map(raiz)); return w.length > 0 && w.every((y) => x.has(y)); };
    const igual = l.filter((p) => base(p) === plano(termo)), vago = igual.find((p) => p.varios); if (vago && !igual.some((p) => !p.varios && plano(p.titulo) === plano(termo))) return { varios: l.filter((p) => !p.varios && contem(p.titulo)).slice(0, 3) };
    const uteis = l.filter((p) => !p.varios && p.texto.length > 30), certa = uteis.find((p) => plano(p.titulo) === plano(termo)) || uteis.find((p) => base(p) === plano(termo)) || uteis.slice(0, 2).find((p) => contem(p.titulo) && pal(p.titulo).length <= w.length + 2) || uteis.slice(0, 1).find((p) => contem(emFrases(p.texto)[0] || '')); return { certa };
  }
  return {
    /** Para o estudo: até cinco artigos sobre o termo, só com o começo; e um artigo inteiro pelo título. */
    artigos: (termo) => paginas(termo),
    async inteiro(titulo) { if (esperando >= 3) throw erro(429, 'Estou com várias pesquisas na fila.'); esperando++; const vez = fila.then(() => pedir(titulo, true)); fila = vez.catch(() => {}); try { return (await vez)[0] || null; } finally { esperando--; } },
    /** q: { tipo, termo, verbo }. Devolve { texto, fontes?, links?, achou }. Nunca inventa: sem artigo que case, diz e oferece a busca. */
    async procurar(q, { denovo = false } = {}) {
      const { termo, tipo, verbo } = q, busca = [linkDeBusca(tipo === 'quem' ? `quem é ${termo}` : tipo === 'fez' ? `quem ${verbo} ${termo}` : tipo === 'quando' ? `quando ${verbo} ${termo}` : termo)]; let l;
      try { l = await paginas(termo, denovo); } catch (e) { return { texto: `${e.publico ? e.message : 'Não consegui falar com a Wikipédia agora.'} Se quiser, abra a busca.`, links: busca, achou: false, falhou: true }; }
      const { certa: p, varios } = escolher(l, termo); if (varios) return { texto: varios.length ? `"${termo}" pode ser mais de uma coisa: ${varios.map((x) => x.titulo).join('; ')}. Diga qual, com mais detalhe.` : `"${termo}" pode ser mais de uma coisa. Diga com mais detalhe.`, links: busca, achou: false };
      if (!p) return { texto: `Não achei nada confiável sobre "${termo}". Se quiser, abra a busca.`, links: busca, achou: false };
      const fontes = [{ url: p.url, nome: `Wikipédia: ${p.titulo}` }, NOMES]; if (tipo === 'quem' && cargo(termo)) return { texto: `Quem ocupa esse lugar muda, e eu não consigo garantir quem é hoje. O artigo "${p.titulo}" da Wikipédia pode ajudar.`, fontes: fontes.slice(0, 1), links: busca, achou: false };
      const cruas = emFrases(p.texto); let f;
      if (tipo === 'fez') { const r = { inventou: /invent/, descobriu: /descob/, criou: /cri(ou|ad)|fund/, escreveu: /escrit|autor|escreve/, pintou: /pint/, fundou: /fund/, compos: /compo/, construiu: /constru|projet/ }[limpar(verbo)] || /$^/; const porQuem = new RegExp(`\\b\\w*(?:${r.source})\\w*(?: \\w+){0,2} (?:pel[oa]s?|por) `); f = cruas.slice(0, 6).filter((x) => porQuem.test(limpar(x))).slice(0, 1); /* "construída de 1887 a 1889 e criticada por" não diz quem construiu */ if (!f.length) return { texto: `Achei o artigo "${p.titulo}", mas ele não responde isso logo de cara.`, fontes: fontes.slice(0, 1), links: busca, achou: false }; }
      else if (tipo === 'quando') { f = cruas.slice(0, 1); if (!/\d{3,4}|\bséc/.test(f[0] || '')) return { texto: `Achei o artigo "${p.titulo}", mas a data não está no começo dele.`, fontes: fontes.slice(0, 1), links: busca, achou: false }; }
      else { const s = cruas.map(semParenteses); f = [s[0]]; if (s[1] && s[0].length + s[1].length < 260) f.push(s[1]); }
      let t = f.join(' '); if (t.length > 330) t = `${t.slice(0, 320).replace(/\s+\S*$/, '').replace(/[,;:]$/, '')}...`; return { texto: `Resumo da Wikipédia: ${t}`, fontes, achou: true };
    },
  };
}
