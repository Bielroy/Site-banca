// Escuta contínua: só reage quando ouve o nome. Funciona com o app aberto na tela.
import { depoisDoNome } from '/comum/entender.js';
export const temEscuta = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

let ctx = null;
/** Sinal de "estou ouvindo": duas notas subindo; "terminei de ouvir": uma nota só. */
export function sinal(notas = [660, 990]) {
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); notas.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.11; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.22); }); } catch { /* sem som */ }
}

export function criarEscuta({ nome, aoChamar, aoPedir, aoMudar }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let ligada = false, r = null, atento = 0, falando = false, falhas = 0, timer = null, trava = null, local = false, avisado = -1;
  const estado = () => aoMudar({ ligada, atento: atento > Date.now(), local });
  const atencao = (ms = 8000) => { atento = Date.now() + ms; estado(); clearTimeout(atencao.t); atencao.t = setTimeout(estado, ms + 50); };
  function comecar() {
    if (!ligada || r || falando || document.hidden) return; const x = r = new SR(), t0 = Date.now(); x.lang = 'pt-BR'; x.continuous = true; x.interimResults = true; if (local) x.processLocally = true; avisado = -1;
    x.onresult = (e) => {
      if (falando) return; falhas = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript, resto = depoisDoNome(t, nome());
        if (resto !== null && avisado !== i && !(atento > Date.now())) { avisado = i; sinal(); aoChamar(); atencao(); }
        if (!e.results[i].isFinal) continue;
        const pedido = resto !== null ? resto : atento > Date.now() ? t.trim() : null;
        if (pedido) { atento = 0; estado(); sinal([780]); aoPedir(pedido); } else if (resto === '') atencao();
      }
    };
    x.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { api.parar(); aoMudar({ ligada: false, erro: 'Libere o microfone para eu escutar.' }); } else if (local && e.error === 'language-not-supported') local = false; else if (e.error !== 'no-speech' && e.error !== 'aborted') falhas++; };
    x.onend = () => { if (r === x) r = null; if (Date.now() - t0 < 1000) falhas++; clearTimeout(timer); if (ligada) timer = setTimeout(comecar, Math.min(250 * 2 ** falhas, 15000)); }; // o navegador para sozinho de tempos em tempos
    try { x.start(); } catch { r = null; }
  }
  const soltar = () => { const x = r; r = null; try { x?.abort(); } catch { /* já parou */ } };
  const acordada = async () => { try { trava = await navigator.wakeLock?.request('screen'); } catch { /* sem permissão */ } };
  const visivel = () => { if (!ligada) return; if (document.hidden) soltar(); else { acordada(); comecar(); } };
  document.addEventListener('visibilitychange', visivel);
  const api = {
    get ligada() { return ligada; },
    async ligar() {
      ligada = true; falhas = 0; sinal();
      // Onde o Chrome sabe reconhecer no próprio aparelho, a voz não sai daqui.
      try { const o = { langs: ['pt-BR'], processLocally: true }, s = await SR.available?.(o); local = s === 'available'; if (s === 'downloadable') SR.install?.(o).then((ok) => { if (ok) { local = true; soltar(); comecar(); estado(); } }).catch(() => {}); } catch { local = false; }
      if (!ligada) return; acordada(); comecar(); estado();
    },
    parar() { ligada = false; atento = 0; clearTimeout(timer); soltar(); trava?.release?.().catch(() => {}); trava = null; estado(); },
    /** Enquanto a central fala, ela não se escuta. pergunta = a próxima frase vale sem dizer o nome. */
    calar() { falando = true; soltar(); }, voltar(pergunta) { falando = false; if (pergunta) atencao(9000); clearTimeout(timer); if (ligada) timer = setTimeout(comecar, 350); },
  };
  return api;
}
