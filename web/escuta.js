// Escuta: parada, só reage ao nome. Depois do nome (ou de um toque) abre uma janela de conversa, que o silêncio fecha.
// Só funciona com o app aberto na tela; a do segundo plano é a do app Android (android/).
import { depoisDoNome } from '/comum/entender.js';
export const temEscuta = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

let ctx = null;
/** Sinal de "estou ouvindo": duas notas subindo; "terminei de ouvir": uma nota só; "fechei a conversa": duas descendo, baixinho. */
export function sinal(notas = [660, 990], volume = 0.22) {
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); notas.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.11; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.22); }); } catch { /* sem som */ }
}

/**
 * nome(): como ela se chama. janela(): silêncio, em ms, que encerra a conversa. acabou(frase): a pessoa se despediu? entende(frase): já é um pedido completo?
 * aoEncerrar(porque): 'silencio', 'frase' ou 'toque'. aoMudar(estado): { ligada, atento, mudo, local, erro? }.
 */
export function criarEscuta({ nome, janela = () => 8000, acabou = () => false, entende = () => false, aoChamar, aoPedir, aoEncerrar = () => {}, aoMudar, tocar = sinal }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, ABRE = 4000;
  // ligada: a pessoa deixou escutando pelo nome. Desligada, o microfone só abre durante a janela de uma conversa começada por um toque.
  let ligada = false, r = null, ate = 0, abrir = false, falhas = 0, timer = null, fecha = null, espera = null, vivo = 0, trava = null, local = false;
  const mudos = new Set(); // quem está usando o som agora: 'fala' (ela falando), 'mic', 'gravar'. Só escuta com isto vazio
  const atento = () => abrir || ate > Date.now(), ativa = () => ligada || atento(), escondida = () => document.hidden;
  const estado = (extra = {}) => aoMudar({ ligada, atento: atento(), mudo: mudos.size > 0, local, ...extra });
  const soltar = () => { const x = r; r = null; clearTimeout(espera); try { x?.abort(); } catch { /* já parou */ } };
  const agendar = (ms) => { clearTimeout(timer); timer = setTimeout(comecar, ms); }, recuo = (base) => Math.min(base * 2 ** Math.min(falhas, 6), 15000);
  // ---- a janela da conversa
  const prazo = (ms) => { clearTimeout(fecha); fecha = setTimeout(() => { if (!mudos.size) encerrar('silencio'); }, ms); };
  const contar = (ms) => { abrir = false; ate = Date.now() + ms; prazo(ms); }, fechar = () => { ate = 0; abrir = false; clearTimeout(fecha); };
  const falando = () => contar(Math.max(ate - Date.now(), 2500)); // está no meio de uma frase: não corta
  function encerrar(porque) { fechar(); if (!ligada) { clearTimeout(timer); timer = null; soltar(); } if (porque !== 'toque') tocar([520, 390], 0.08); estado(); aoEncerrar(porque); }
  function pedir(t) {
    fechar(); soltar(); agendar(350); // sessão nova: no Android a antiga repete o que já foi dito
    if (acabou(t)) return encerrar('frase'); tocar([780]); estado(); aoPedir(t);
  }
  // ---- o microfone
  function comecar() {
    clearTimeout(timer); timer = null; if (!ativa() || r || mudos.size || escondida()) return;
    const x = r = new SR(), t0 = vivo = Date.now(); let chamado = -1, ruim = false, guardado = null; /* frase pronta, esperando para ver se cresce */ x.lang = 'pt-BR'; x.continuous = true; x.interimResults = true; if (local) x.processLocally = true;
    x.onstart = () => { if (r !== x) return; vivo = Date.now(); if (abrir) { contar(janela()); estado(); } }; // o silêncio só conta com o microfone aberto
    x.onresult = (e) => {
      if (r !== x || mudos.size) return; falhas = 0; vivo = Date.now(); clearTimeout(espera); guardado = null;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const { transcript, confidence } = e.results[i][0], t = transcript.trim(); if (!t) continue; const resto = depoisDoNome(t, nome());
        if (resto !== null && chamado !== i && !atento()) { chamado = i; tocar(); aoChamar(); contar(janela()); estado(); }
        if (!atento()) continue; falando(); if (!e.results[i].isFinal) continue;
        const pedido = resto ?? t; if (!pedido) { contar(janela()); continue; } // só o nome: espera o pedido
        if (confidence !== 0) return pedir(pedido);
        guardado = pedido; espera = setTimeout(() => { if (r === x && !mudos.size) pedir(pedido); }, entende(pedido) ? 350 : 700); // o Chrome do Android marca como final, com nota zero, o que ainda vai crescer
      }
    };
    x.onerror = (e) => {
      if (r !== x) return;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { const era = ligada; ligada = false; fechar(); clearTimeout(timer); timer = null; soltar(); largar(); return estado(era ? { erro: 'Libere o microfone para eu escutar.' } : {}); }
      if (local && e.error === 'language-not-supported') local = false; else if (e.error !== 'no-speech' && e.error !== 'aborted') { ruim = true; falhas++; }
    };
    x.onend = () => { if (r !== x) return; r = null; if (guardado && atento() && !mudos.size) return pedir(guardado); // o Chrome fechou antes da espera: a frase já estava inteira
      if (!ruim) falhas = Date.now() - t0 < 1000 ? falhas + 1 : 0; agendar(recuo(250)); }; // o navegador para sozinho de tempos em tempos
    try { x.start(); } catch { r = null; falhas++; agendar(recuo(500)); }
  }
  const largar = () => { trava?.release?.().catch(() => {}); trava = null; };
  const acordada = async () => { try { if (!trava || trava.released) trava = await navigator.wakeLock?.request('screen'); if (!ligada) largar(); } catch { /* sem permissão */ } };
  const religar = () => { if (escondida()) { clearTimeout(timer); timer = null; soltar(); if (atento()) { fechar(); estado(); aoEncerrar('toque'); } } else if (ligada) { falhas = 0; acordada(); agendar(200); } };
  document.addEventListener('visibilitychange', religar); window.addEventListener('online', religar);
  // Rede de segurança: sessão que morreu calada (tela apagada, ligação) não deixa a central surda.
  setInterval(() => { if (!ativa() || mudos.size || escondida()) return; if (r && Date.now() - vivo > 90000) soltar(); if (!r && !timer) agendar(0); }, 5000);
  return {
    get ligada() { return ligada; }, get atento() { return atento(); }, avisar: () => estado(),
    /** quieta: voltou sozinha ao abrir o app, sem sinal. */
    async ligar({ quieta = false } = {}) {
      ligada = true; falhas = 0; if (!quieta) tocar(); estado();
      // Onde o Chrome sabe reconhecer no próprio aparelho, a voz não sai daqui.
      try { const o = { langs: ['pt-BR'], processLocally: true }, s = await SR.available?.(o); local = s === 'available'; if (s === 'downloadable') SR.install?.(o).then((ok) => { if (ok) { local = true; soltar(); agendar(0); estado(); } }).catch(() => {}); } catch { local = false; }
      if (!ligada) return; acordada(); agendar(0); estado();
    },
    parar() { ligada = false; fechar(); clearTimeout(timer); timer = null; soltar(); largar(); estado(); },
    /** Alguém vai usar o som: ela falando, o botão do microfone, uma gravação. Cada um devolve o seu com voltar(). */
    calar(quem) { mudos.add(quem); clearTimeout(timer); timer = null; soltar(); if (ativa()) estado(); },
    /** seguir = a próxima frase vale sem dizer o nome, mesmo com a escuta desligada. */
    voltar(quem, seguir = false) {
      const tinha = mudos.delete(quem); if (seguir) { abrir = true; prazo(janela() + ABRE); } // se o microfone nem abrir, a janela também acaba
      else if (tinha && atento()) prazo(abrir ? janela() + ABRE : ate - Date.now()); if (!tinha && !seguir) return; if (!mudos.size && !r) agendar(350); estado();
    },
    /** A pessoa fechou o balão: acaba a conversa e volta a esperar o nome. */
    encerrar() { if (atento()) encerrar('toque'); },
  };
}
