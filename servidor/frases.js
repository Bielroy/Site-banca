// Os jeitos de falar que cada pessoa ensinou, ao confirmar um "você quis dizer". Por pessoa, cifrado com o cofre, no máximo 200; o mais antigo sai.
import { limpar } from '../comum/entender.js';
import { indice, NEGA } from '../comum/semelhanca.js';
import { criarRegistro } from './registro.js';

const MAX = 200;
export function criarFrases({ db, cofre, registro = criarRegistro() }) {
  const chave = (p) => `frases:${p}`, vetores = new Map(); // pessoa -> { dados, v }: só enquanto não muda
  function ler(p) { const s = db.ajuste(chave(p)); if (!s) return []; try { const l = cofre.abrir(s, chave(p)); return Array.isArray(l) ? l : []; } catch (e) { registro.falha('frases', e); return []; } }
  const gravar = (p, l) => { vetores.delete(p); db.ajustar(chave(p), l.length ? cofre.fechar(l, chave(p)) : null); };
  return {
    ler,
    /** f: o que a pessoa disse. diz: a frase que ela confirmou. fixa: é ação e quer dizer o mesmo em qualquer dia, então pode sair direto. */
    guardar(p, { f, id, diz, fixa = false }) { const t = limpar(f); if (t.length < 3 || t.length > 100 || !/[a-z]/.test(t) || t === limpar(diz) || NEGA.test(t) || /\d{5}|\b(senha|cartao|cpf|pin)\b/.test(t)) return false; gravar(p, [...ler(p).filter((x) => x.f !== t), { f: t, id, diz, fixa }].slice(-MAX)); return true; },
    igual(p, f) { const t = limpar(f); return ler(p).find((x) => x.f === t) || null; },
    /** A frase ensinada mais perto desta: { ...frase, nota } ou null. */
    parecida(p, f) {
      const s = db.ajuste(chave(p)); if (!s) return null; const ix = indice(); let c = vetores.get(p); if (c?.dados !== s) { c = { dados: s, v: ler(p).map((x) => [x, ix.vetor(x.f)]) }; vetores.delete(p); vetores.set(p, c); if (vetores.size > 4) vetores.delete(vetores.keys().next().value); }
      const v = ix.vetor(f); let m = null; for (const [x, y] of c.v) { const nota = ix.perto(v, y); if (nota > (m?.nota || 0)) m = { ...x, nota }; } return m;
    },
    tirar(p, f) { const t = limpar(f), l = ler(p), r = l.filter((x) => x.f !== t); if (r.length === l.length) return false; gravar(p, r); return true; },
    ultima: (p) => ler(p).at(-1) || null,
    esquecer: (p) => gravar(p, []),
  };
}
