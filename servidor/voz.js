// Voz natural (opcional): a ElevenLabs transforma a resposta em áudio. Sem a chave, o celular fala sozinho.
import { erro, diaLocal } from './util.js';
import { cabe } from './ia.js';
import { criarRegistro } from './registro.js';

export function criarVoz({ db, env = process.env, base = 'https://api.elevenlabs.io', registro = criarRegistro() }) {
  const guardados = new Map(); let vozes = null;
  const chave = () => env.ELEVENLABS_API_KEY;
  async function pedir(caminho, opc = {}) {
    if (!chave()) throw erro(501, 'A voz natural não está ligada.');
    const t0 = Date.now(), r = await fetch(base + caminho, { ...opc, headers: { 'xi-api-key': chave(), ...opc.headers }, signal: AbortSignal.timeout(20000) }).catch((e) => { registro.falha('voz', e); throw erro(502, 'A voz natural não respondeu.'); });
    if (r.ok) registro.ok('voz', Date.now() - t0); else { registro.falha('voz', { status: r.status }); throw erro(502, r.status === 401 ? 'A chave da voz não foi aceita.' : r.status === 429 ? 'A cota de voz acabou.' : 'A voz natural não respondeu.'); }
    return r;
  }
  async function listar() {
    vozes ||= ((await (await pedir('/v1/voices')).json()).voices || []).filter((v) => !v.category || v.category === 'premade').slice(0, 30).map((v) => ({ id: String(v.voice_id), nome: String(v.name).slice(0, 60) }));
    return vozes;
  }
  async function falar(texto, voz, pessoa = null) {
    if (db.ajuste('voz_pausada', false)) throw erro(403, 'A conversa está pausada pelo dono.');
    texto = String(texto || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 400); if (!texto) throw erro(400, 'Nada para falar.');
    const l = await listar(), id = (l.find((v) => v.id === voz) || l.find((v) => v.id === env.VOZ_ID) || l[0])?.id; if (!id) throw erro(502, 'Nenhuma voz disponível nessa conta.');
    const k = `${id}|${texto}`; if (guardados.has(k)) return guardados.get(k); // frase repetida não gasta cota
    const dia = diaLocal(), lido = db.ajuste('uso_fala', {}), uso = lido.dia === dia ? lido : { n: 0 }, pede = texto.length, meu = uso.por?.[pessoa?.id] || 0, outros = uso.outros || 0;
    if (!cabe({ teto: Number(env.VOZ_LETRAS_POR_DIA || 3000), papel: pessoa?.papel, total: uso.n, meu, outros, pede })) throw erro(429, 'Limite de voz natural de hoje.');
    db.ajustar('uso_fala', { dia, n: uso.n + pede, outros: outros + (pessoa && pessoa.papel !== 'dono' ? pede : 0), por: { ...uso.por, ...(pessoa ? { [pessoa.id]: meu + pede } : {}) } });
    const r = await pedir(`/v1/text-to-speech/${encodeURIComponent(id)}?output_format=mp3_44100_64`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: texto, model_id: env.MODELO_FALA || 'eleven_flash_v2_5', language_code: 'pt' }) });
    const out = { audio: Buffer.from(await r.arrayBuffer()).toString('base64') };
    guardados.set(k, out); if (guardados.size > 40) guardados.delete(guardados.keys().next().value);
    return out;
  }
  return { listar, falar, ligada: () => !!chave() };
}
