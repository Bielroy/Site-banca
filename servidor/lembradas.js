// Respostas gerais que já vieram da IA ou da Wikipédia, para não perguntar (nem esperar) duas vezes. Por pessoa, cifradas com o cofre, só neste aparelho.
// O que pode entrar está em comum/mesma.js; quem chama confere antes que nada da casa entra. Não vai para registro, diagnóstico nem cópia de segurança.
import { chaveDe, mesma } from '../comum/mesma.js';
import { criarRegistro } from './registro.js';

const MAX = 150, VALE = 30 * 86400000;
export function criarLembradas({ db, cofre, registro = criarRegistro() }) {
  const chave = (p) => `respostas:${p}`; let aberta = { dados: null, l: [] }; // a última lista aberta: decifrar a cada frase gastaria à toa
  function ler(p) { const s = db.ajuste(chave(p)); if (!s) return []; if (aberta.dados === s) return aberta.l; try { const l = cofre.abrir(s, chave(p)); aberta = { dados: s, l: Array.isArray(l) ? l : [] }; return aberta.l; } catch (e) { registro.falha('respostas', e); return []; } }
  const gravar = (p, l) => { aberta = { dados: null, l: [] }; db.ajustar(chave(p), l.length ? cofre.fechar(l, chave(p)) : null); };
  return {
    /** r: { texto, de: 'gemini'|'claude'|'wikipedia', fontes?, ag? } */
    guardar(p, frase, r, agora = Date.now()) { const c = chaveDe(frase); if (!c) return false; gravar(p, [...ler(p).filter((x) => !mesma(x.c, c) && agora - x.em < VALE), { c, em: agora, r }].slice(-MAX)); return true; },
    achar(p, frase, agora = Date.now()) { const c = chaveDe(frase); return (c && ler(p).findLast((x) => mesma(x.c, c) && agora - x.em < VALE && x.em <= agora + 86400000)?.r) || null; },
    esquecer: (p) => gravar(p, []),
    /** Vencidas somem mesmo que ninguém pergunte de novo. */
    limpar(agora = Date.now()) { for (const { chave: k } of db.todos("SELECT chave FROM ajustes WHERE chave LIKE 'respostas:%'")) { const p = k.slice(10), l = ler(p), v = l.filter((x) => agora - x.em < VALE); if (v.length !== l.length) gravar(p, v); } },
  };
}
