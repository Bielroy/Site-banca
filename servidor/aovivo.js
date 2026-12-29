// A linha direta entre a central, a tela aberta e o app de segundo plano.
// 1. Um ouvido só: com a tela aberta neste celular, quem responde ao que o segundo plano ouviu é a TELA (mesma conversa, mesmo rosto, mesma voz). O app fica com o microfone fechado até ela terminar.
// 2. Avisos: o timer que acabou chega a quem estiver ligado. Nada disto fica no disco.
import { id as novoId } from './util.js';

const FRENTE = 35000, RECEBER = 1500, FALAR = 75000, GUARDA = 600000;
export function criarAoVivo({ agora = () => Date.now() } = {}) {
  const gente = new Map(); // pessoa -> { fila, espera: Set, telas: Map(sessao -> { em, fundo, mic }), ouvidas: Map(id -> fim), app }
  const de = (p) => { let g = gente.get(p); if (!g) gente.set(p, g = { fila: [], espera: new Set(), telas: new Map(), ouvidas: new Map(), app: 0, n: 0 }); return g; };
  const acorda = (g) => { for (const f of [...g.espera]) f(); };
  const naFrente = (g) => { for (const [k, t] of g.telas) if (agora() - t.em > FRENTE) g.telas.delete(k); return [...g.telas.values()].filter((t) => t.fundo).length > 0; };
  const mic = (g) => [...g.telas.values()].some((t) => t.fundo && agora() - t.em < FRENTE && t.mic && agora() - t.mic < 20000);
  function por(g, x) { const y = { n: ++g.n, em: agora(), ...x }; g.fila = [...g.fila.filter((z) => agora() - z.em < GUARDA), y].slice(-50); acorda(g); return y; }
  /** Espera novidade depois de "desde", até o prazo. */
  async function esperar(g, tem, prazo, sinal) {
    const t0 = agora(); while (!tem() && agora() - t0 < prazo && !sinal?.aborted) await new Promise((ok) => { let r; const f = () => { clearTimeout(r); g.espera.delete(f); sinal?.removeEventListener('abort', f); ok(); }; r = setTimeout(f, Math.max(5, prazo - (agora() - t0))); g.espera.add(f); sinal?.addEventListener('abort', f, { once: true }); });
  }
  return {
    /** A tela avisa que está na frente e espera o que chegar. fundo: a escuta deste celular é o app de segundo plano. */
    async tela(p, sessao, { desde = 0, fundo = false, prazo = 25000, sinal = null } = {}) {
      const g = de(p); if (!desde || desde > g.n) desde = g.n; const t = { mic: 0, ...g.telas.get(sessao), em: agora(), fundo }; g.telas.set(sessao, t); acorda(g);
      const meus = () => g.fila.filter((x) => x.n > desde && (!x.sessao || x.sessao === sessao) && x.para !== 'app'); await esperar(g, () => meus().length > 0, prazo, sinal); if (!sinal?.aborted) t.em = agora(); return { n: g.n, itens: meus().map(({ tipo, id, frase, texto }) => ({ tipo, id, frase, texto })) };
    },
    /** A tela saiu da frente, ou abriu e fechou o próprio microfone. */
    estado(p, sessao, { saiu = false, microfone = null } = {}) { const g = de(p), t = g.telas.get(sessao); if (saiu) g.telas.delete(sessao); else if (t && microfone !== null) t.mic = microfone ? agora() : 0; acorda(g); },
    /** O app ouviu uma frase. true = a tela pegou e já terminou de responder; false = responda você. */
    async ouviu(p, frase) {
      const g = de(p); if (!naFrente(g)) return false; const [sessao] = [...g.telas].filter(([, t]) => t.fundo).sort((a, b) => b[1].em - a[1].em)[0], i = novoId(); let recebeu = false, fim = false; g.ouvidas.set(i, (x) => { if (x === 'recebi') recebeu = true; else fim = recebeu = true; acorda(g); });
      const y = por(g, { tipo: 'ouvi', id: i, frase, sessao }); await esperar(g, () => recebeu, RECEBER); if (!recebeu) { g.ouvidas.delete(i); g.fila = g.fila.filter((x) => x !== y); g.telas.delete(sessao); return false; } // tela congelada pelo Android
      await esperar(g, () => fim, FALAR); g.ouvidas.delete(i); return true;
    },
    /** A tela diz "recebi" e, quando acaba de falar, "pronto". false: chegou tarde, o app já respondeu. */
    contou(p, i, oque) { const f = de(p).ouvidas.get(String(i || '')); f?.(oque); return !!f; },
    avisar(p, texto) { por(de(p), { tipo: 'aviso', id: novoId(), texto }); },
    /** O app de segundo plano: avisos para falar (só se não houver tela na frente) e se deve soltar o microfone. */
    async app(p, { desde = 0, micAntes = false, prazo = 25000, sinal = null } = {}) {
      const g = de(p); g.app = agora(); if (!desde || desde > g.n) desde = g.n; const meus = () => (naFrente(g) ? [] : g.fila.filter((x) => x.n > desde && x.tipo === 'aviso'));
      await esperar(g, () => meus().length > 0 || mic(g) !== micAntes, prazo, sinal); if (!sinal?.aborted) g.app = agora(); return { n: g.n, avisos: meus().map((x) => x.texto), microfone: mic(g) };
    },
    /** O app novo está escutando agora? */
    appVivo: (p) => agora() - (gente.get(p)?.app || 0) < FRENTE,
    /** Tem alguém para ouvir um aviso agora? */
    alguem: (p) => { const g = gente.get(p); return !!g && (g.telas.size > 0 && [...g.telas.values()].some((t) => agora() - t.em < FRENTE) || agora() - g.app < FRENTE); },
    fechar() { for (const g of gente.values()) { g.telas.clear(); acorda(g); } gente.clear(); },
  };
}
