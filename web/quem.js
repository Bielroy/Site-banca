// Lado do aparelho do "quem está falando": grava um trecho curto, tira o resumo e joga o som fora. Nada de áudio sai daqui.
import { resumir, TAXA } from '/comum/timbre.js';

export const ehCelular = (n = navigator) => /Android|iPhone|iPad|iPod/.test(n.userAgent) || (/Mac/.test(n.userAgent) && n.maxTouchPoints > 1);
/**
 * Como dá para ouvir a voz junto do pedido:
 * 'gravacao': o app já grava para transcrever, e o mesmo som serve para as duas coisas.
 * 'junto': o navegador reconhece a fala e o app grava ao mesmo tempo. Só em computador.
 * 'nao': no celular o microfone é de um por vez; o pedido vem primeiro, e ninguém é reconhecido por ele.
 */
export const jeito = ({ transcricao, celular, falhou }) => (transcricao ? 'gravacao' : celular || falhou ? 'nao' : 'junto');
/** Reconheceu e gravou ao mesmo tempo deu certo? Se um dos dois ficou surdo, da próxima vez só o pedido usa o microfone. */
export const atrapalhou = ({ entendeu, erro = '', resumo }) => erro === 'audio-capture' || (entendeu ? resumo?.falta === 'baixa' : ['', 'no-speech'].includes(erro) && !!resumo?.v);

/** A resposta com o nome de quem parece falar. eu: nome de quem entrou neste aparelho. novo: primeira frase dessa pessoa agora. */
export function comNome(t, eu, q, novo) {
  if (!q?.nome || q.nome === eu) return t; const e = eu.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), r = t.replace(new RegExp(`(, |^)${e}(?=[.,!?:]|$)`, 'gu'), (_, a) => a + q.nome); // só quando é chamamento: "Oi, Alex!"
  return r !== t || q.eu || !novo ? r : `${q.nome}, ${/^(TV|Ar)\b|^\p{Lu}{2}/u.test(t) ? t : t[0].toLowerCase() + t.slice(1)}`;
}

/** Blob gravado -> resumo da voz. O navegador já entrega a 16 kHz; o som é zerado no fim. */
export async function resumoDe(blob) {
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, som = await new C(1, 1, TAXA).decodeAudioData(await blob.arrayBuffer()), x = som.getChannelData(0).subarray(0, TAXA * 12);
  try { return resumir(x); } finally { som.getChannelData(0).fill(0); }
}
/** Grava até a pessoa parar de falar. Devolve { parar, som }: som vira o Blob. cancelar joga fora. */
export async function gravar({ max = 9000, min = 1500, aoNivel = () => {}, sozinho = true } = {}) {
  const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), solta = () => st.getTracks().forEach((t) => t.stop()); let ctx = null;
  try {
    const g = new MediaRecorder(st), ps = [], t0 = Date.now(); ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); const an = ctx.createAnalyser(), bf = new Uint8Array(an.fftSize); ctx.createMediaStreamSource(st).connect(an); let quieto = 0, falou = false;
    const parar = () => { if (g.state !== 'inactive') g.stop(); }, olho = setInterval(() => { an.getByteTimeDomainData(bf); const v = Math.max(...bf) - 128; aoNivel(Math.min(1, v / 60)); if (v > 10) { falou = true; quieto = 0; } else quieto++; const ms = Date.now() - t0; if (ms > max || (sozinho && falou && ms > min && quieto > 11)) parar(); }, 100);
    const som = new Promise((ok) => { g.ondataavailable = (e) => ps.push(e.data); g.onstop = () => { clearInterval(olho); solta(); ctx.close(); ok(new Blob(ps, { type: g.mimeType })); }; }); g.start(); return { parar, som };
  } catch (e) { solta(); ctx?.close(); throw e; }
}
