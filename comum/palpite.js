// Do palpite à frase pronta: "tá um breu aqui" + a casa da pessoa -> ["Liga Luz da sala"]. Só devolve frase que as regras entendem e que a pessoa pode pedir.
import { entender, limpar } from './entender.js';
import { INTENCOES } from './exemplos.js';
import { pode } from './politica.js';

const doTipo = (x, aps) => aps.filter((a) => a.tipo === x.tipo && a.acoes?.includes(x.acao));
/** Esta intenção existe nesta casa, para esta pessoa? */
export function serve(id, aps, pessoa) {
  const x = INTENCOES[id]; if (!x) return false; if (id === 'camera.ver') return pode(pessoa, 'ver_camera'); if (id === 'projetar.camera' && !pode(pessoa, 'ver_camera')) return false; if (/^(projetar\.energia|energia\.|cruz\.(conta|gastando|economizar))/.test(id) && !pode(pessoa, 'ver_energia')) return false; if (id === 'cruz.rotinas' && !pode(pessoa, 'rotinas') || id === 'habitos' && !pode(pessoa, 'habitos')) return false;
  if (/^cruz\.ar$/.test(id) && !aps.some((a) => a.tipo === 'ar')) return false;
  if (id === 'tudo.desligar') return aps.some((a) => a.acoes?.includes('desligar')); if (!x.mexe) return !x.tipo || aps.some((a) => a.tipo === x.tipo); return doTipo(x, aps).length > 0;
}
/** As frases prontas (no máximo 4) para oferecer. onde: cômodo da conversa. */
export function frasesDe(id, frase, aps, { onde = null, ultimo = null } = {}) {
  const x = INTENCOES[id]; if (!x?.diz) return []; if (!x.mexe || !x.tipo || x.tipo === 'camera') return [x.diz];
  const t = ` ${limpar(frase).replace(/[^a-z0-9 ]/g, ' ')} `, tem = (n) => n && t.includes(` ${n} `), sala = (a) => limpar(a.comodo), l = doTipo(x, aps), primeiro = (...fs) => { for (const f of fs) { const r = l.filter(f); if (r.length) return r; } return l; };
  const quais = primeiro((a) => tem(limpar(a.nome)), (a) => tem(sala(a)), (a) => tem(sala(a).split(' ')[0]), (a) => onde && sala(a) === onde, (a) => a.id === ultimo);
  return quais.slice(0, 4).map((a) => {
    let d = x.diz; const m = /\{([+-]1)\}/.exec(d);
    if (m) { if (a.estado?.ligado === false) { if (m[1] === '+1') return null; d = 'Liga {n}'; } else { const g = (a.estado?.temperatura ?? 23) + Number(m[1]); if (g < 16 || g > 30) return null; d = d.replace(m[0], String(g).replace('.', ',')); } }
    return [d.replace('{n}', a.nome), d.replace(/ em \{n\}/, ' na TV').replace('{n}', a.nome)].find((f) => { const e = entender(f, aps, {}); return e.tipo === 'comando' && e.itens.length === 1 && e.itens[0].aparelhoId === a.id; });
  }).filter((f, i, v) => f && v.indexOf(f) === i);
}
