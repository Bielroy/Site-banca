// Estudar sozinho: pega o que ficou sem resposta, procura na Wikipédia, lê o artigo inteiro, guarda e tenta responder de novo.
// Para fora vai só o assunto ("luas Marte"), nunca a frase, e só de pergunta que já passou no filtro de "isto não é da casa nem de ninguém".
import { limpar } from '../comum/entender.js';
import { perguntaMundo } from '../comum/pergunta.js';
import { lerPergunta, sobreIsto, partes, raiz } from '../comum/leitor.js';
import { duravel } from '../comum/mesma.js';
import { diaLocal } from './util.js';
import { criarRegistro } from './registro.js';

const POR_DIA = 60, POR_RODADA = 4, FILA = 40, DESCANSO = 5 * 86400000, TENTATIVAS = 3;
/** O que procurar, do jeito que a pessoa escreveu e com acento: só as palavras que contam. */
export function assuntoDe(frase) {
  const q = perguntaMundo(frase); if (q) return q.termo; const p = lerPergunta(frase); if (!p) return null; const quero = new Set(p.crus), l = String(frase).replace(/[^\p{L}\p{N} -]/gu, ' ').split(/\s+/).filter((w) => quero.has(limpar(w))); return l.length ? l.join(' ').slice(0, 80) : null;
}
export function criarEstudo({ db, cofre, saber, cerebro, pesquisa, lembradas, podeSair, daCasa, registro = criarRegistro() }) {
  const usados = () => { const u = db.ajuste('uso_estudo'); return u?.dia === diaLocal() ? u.n : 0; }, gastar = () => db.ajustar('uso_estudo', { dia: diaLocal(), n: usados() + 1 }), kFila = (p) => `estudo_fila:${p}`; let andando = false;
  const lerFila = (p) => { const s = db.ajuste(kFila(p)); if (!s) return []; try { return cofre.abrir(s, kFila(p)); } catch (e) { registro.falha('estudo', e); return []; } }, porFila = (p, l) => db.ajustar(kFila(p), l.length ? cofre.fechar(l, kFila(p)) : null); // o assunto conta sobre a pessoa: vai cifrado
  let semRede = 0; const fora = async (fn) => { try { const r = await fn(); gastar(); return r; } catch (e) { semRede = Date.now(); throw e; } }; // sem internet ou com a Wikipédia ocupada: não gasta a cota nem conta como "não achei"
  const ligado = (p) => lembradas.ligado(p) && db.ajuste(`estudar:${p}`) !== false; // null = nunca mexeu
  /** Lê até dois artigos sobre isto. Devolve os títulos novos. pergunta: ajuda a escolher o artigo certo quando o assunto não é um título. */
  async function ler(pessoa, assunto, { pergunta = null, quantos = 2 } = {}) {
    if (!podeSair(pessoa) || usados() >= POR_DIA) return []; const l = (await fora(() => pesquisa.artigos(assunto))).filter((x) => !x.varios), q = pergunta ? lerPergunta(pergunta) : null, termos = new Set(partes(assunto).map(raiz));
    // Primeiro o artigo cujo título É o assunto; depois os que mais falam dele no começo.
    const nota = (x) => { const t = partes(x.titulo).map(raiz), tx = new Set(partes(x.texto).map(raiz)), cobre = [...termos].filter((y) => tx.has(y) || t.includes(y)).length / (termos.size || 1); return (q && sobreIsto(q, x.titulo) ? 2 : 0) + (t.every((y) => termos.has(y)) ? 1.5 : 0) + cobre; }, bons = l.map((x) => ({ x, n: nota(x) })).filter((y) => y.n >= 0.6).sort((a, b) => b.n - a.n).slice(0, quantos).map((y) => y.x), novos = [];
    for (const x of bons) { if (saber.tem(pessoa.id, x.url)) continue; if (usados() >= POR_DIA) break; const a = await fora(() => pesquisa.inteiro(x.titulo)); if (a && saber.guardar(pessoa.id, a)) novos.push(a.titulo); } return novos;
  }
  /** Responde com o que já leu; com o cérebro local ligado, ele lê os trechos quando a conta não basta. */
  async function pensar(pessoa, frase, { sinal = null, soSeForSobre = false } = {}) {
    const r = saber.responder(pessoa.id, frase); if (r) return { ...r, de: 'estudo' }; const l = cerebro.ligado() && (await cerebro.vivo()) ? saber.trechos(pessoa.id, frase) : [], q = lerPergunta(frase); if (!l.length || (soSeForSobre && !l.some((x) => sobreIsto(q, x.titulo)))) return null; // ainda não li sobre isto: ler vem antes de pensar
    const r2 = await cerebro.ler(frase, l, { sinal }); return r2 && !saber.recusada(pessoa.id, r2.texto) ? { texto: r2.texto, fontes: saber.fontes(r2.apoio.artigo), de: 'cerebro' } : null;
  }
  const serve = (pessoa, frase) => ligado(pessoa.id) && duravel(frase) && !daCasa(frase);
  return {
    ligado, ligar: (p, v) => db.ajustar(`estudar:${p}`, !!v), usados,
    jaSei: (pessoa, frase) => { const r = serve(pessoa, frase) ? saber.responder(pessoa.id, frase) : null; return r && { ...r, de: 'estudo' }; },
    /** Agora, com a pessoa esperando: usa o que sabe; se não basta, lê e tenta outra vez. */
    async agora(pessoa, frase, { sinal = null, espera = 9000, ler: podeLer = true } = {}) {
      if (!serve(pessoa, frase)) return null; const antes = await pensar(pessoa, frase, { sinal, soSeForSobre: podeLer && podeSair(pessoa) }); if (antes || !podeLer || !podeSair(pessoa)) return antes; const assunto = assuntoDe(frase); if (!assunto) return null;
      const lendo = ler(pessoa, assunto, { pergunta: frase }).catch((e) => { if (!e.publico) registro.falha('estudo', e); return []; }); // se demorar, continua lendo ao fundo: na próxima ela já sabe
      const novos = await Promise.race([lendo, new Promise((ok) => { setTimeout(ok, espera, null).unref(); })]); if (sinal?.aborted || !novos?.length) return null; return pensar(pessoa, frase, { sinal });
    },
    /** Assunto para ler com calma: o que está em volta do que a pessoa perguntou. */
    depois(pessoa, frase) { if (!serve(pessoa, frase)) return; const a = assuntoDe(frase), l = lerFila(pessoa.id); if (a && !l.some((x) => limpar(x) === limpar(a))) porFila(pessoa.id, [...l, a].slice(-FILA)); },
    /** "Estuda sobre Marte". */
    async sobre(pessoa, assunto) { const novos = await ler(pessoa, assunto, { pergunta: `o que é ${assunto}`, quantos: 1 }); return novos; },
    acabou: () => usados() >= POR_DIA,
    /** Ao fundo: primeiro o que não soube, depois a fila. Uma rodada por vez e poucos artigos, para não cansar o celular nem a Wikipédia. */
    async rodada(pessoas, agora = Date.now()) {
      if (andando) return 0; andando = true; let feitas = 0;
      try {
        for (const pessoa of pessoas) {
          if (!ligado(pessoa.id) || !podeSair(pessoa)) continue; const kT = `estudo_tentou:${pessoa.id}`, tentou = db.ajuste(kT) || {}; let n = 0; const faltas = lembradas.listar(pessoa.id).faltou, vivas = new Set(faltas.map((x) => x.id)); for (const k of Object.keys(tentou)) if (!vivas.has(k)) delete tentou[k];
          for (const f of faltas) {
            if (n >= POR_RODADA || usados() >= POR_DIA) break; const t = tentou[f.id], cerebroVivo = await cerebro.vivo(); if (t && (t.n >= TENTATIVAS || agora - t.em < DESCANSO) && !(cerebroVivo && !t.cerebro)) continue; if (!serve(pessoa, f.pergunta)) continue; n++; const t0 = Date.now();
            const r = await this.agora(pessoa, f.pergunta, { espera: 60000 }).catch((e) => { registro.falha('estudo', e); return null; }); if (r) { lembradas.guardar(pessoa.id, f.pergunta, { texto: r.texto, de: r.de, fontes: r.fontes }); delete tentou[f.id]; feitas++; } else if (semRede >= t0) { n = POR_RODADA; break; } else tentou[f.id] = { em: agora, n: (t?.n || 0) + 1, ...(cerebroVivo ? { cerebro: true } : {}) };
          }
          db.ajustar(kT, tentou); while (n < POR_RODADA && usados() < POR_DIA) { const [a, ...resto] = lerFila(pessoa.id); if (!a) break; porFila(pessoa.id, resto); n++; await ler(pessoa, a, { pergunta: `o que é ${a}`, quantos: 1 }).catch((e) => { if (!e.publico) registro.falha('estudo', e); }); }
        }
      } finally { andando = false; } return feitas;
    },
    esquecer(p) { saber.esquecer(p); for (const k of ['estudo_fila', 'estudo_tentou', 'estudar']) db.ajustar(`${k}:${p}`, null); },
    fila: lerFila,
  };
}
