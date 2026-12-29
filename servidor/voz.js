// Voz natural (opcional): a ElevenLabs transforma a resposta em áudio. Sem a chave, ou quando ela falha, o celular fala sozinho.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { erro, diaLocal, buscar } from './util.js';
import { cabe } from './ia.js';
import { criarRegistro } from './registro.js';
import { emFrases } from './pesquisa.js';
import { INTENCOES } from '../comum/exemplos.js';
import { ASSUNTOS } from '../comum/papo.js';
import { criarCotidiano } from './cotidiano.js';

const PEDACO = 400, MAXIMO = 1600, PRIMEIRO = 7000, TUDO = 14000, LISTA = 7 * 86400000, GUARDA = 3e7, VELHO = 60 * 86400000;
/** Por que a voz natural parou, em linguagem simples. */
const PORQUE = { chave: 'A chave da voz não foi aceita.', cota: 'A cota de voz acabou.', limite: 'Limite de voz natural de hoje.', rede: 'A voz natural não respondeu: parece faltar internet.', demorou: 'A voz natural demorou demais.', fora: 'A voz natural está com problema.', plano: 'O plano grátis da ElevenLabs não deixa mais usar esta voz por fora do site.', sem_voz: 'Sua conta da ElevenLabs não tem nenhuma voz liberada para a central.', permissao: 'A chave da ElevenLabs está sem permissão. Ela precisa de "Text to Speech" e de "Voices" (leitura).' }, DESCANSO = { chave: 3600000, cota: 1800000, rede: 4000, demorou: 4000, fora: 4000 /* tropeço passa: tenta de novo já na próxima frase */, plano: 3600000, sem_voz: 3600000, permissao: 3600000 };
/** Texto comprido em pedaços que ela consegue falar, sem cortar palavra. */
export function emPedacos(texto, max = PEDACO) {
  const l = []; for (const f of emFrases(texto)) for (let x = f; x;) { const c = x.length <= max ? x.length : Math.max(1, x.lastIndexOf(' ', max) + 1 || max), y = x.slice(0, c).trim(); x = x.slice(c).trim(); if (l.length && l.at(-1).length + y.length < max) l[l.length - 1] += ` ${y}`; else if (y) l.push(y); } return l;
}
// Frases prontas, iguais em qualquer casa: podem ficar guardadas em áudio. Nada que tenha nome de pessoa, anotação ou resposta de IA.
const PRONTAS = new Set(['Deixa eu ver.', 'Certo, parei.', 'De nada!', 'Sempre que precisar.', 'Até logo. Estou por aqui se precisar.', 'Tudo bem, e você?', 'Tudo certo por aqui. E com você?', 'Tudo em ordem. Precisa de alguma coisa?', 'Certo, deixei como estava.', 'Certo, não mexi em nada.', 'Está tudo desligado.', 'Qual deles?', 'Qual delas?', 'Em qual TV?', 'Em qual ar?', ...Object.values(INTENCOES).flatMap((x) => [...(x.respostas || []), ...(x.naoFaz ? [x.naoFaz] : [])]).flatMap((x) => [x, ...emFrases(x)]), ...ASSUNTOS.flatMap(([, , l]) => l).filter((x) => !x.includes('{v}'))]);
let doLivro; /** Resposta pronta do dia a dia, inteira ou um pedaço dela: também é igual em qualquer casa. */
const doDia = (t) => t.length > 30 && (doLivro ||= criarCotidiano({}).respostas()).some((r) => r.includes(t));
const DITO = /^(ligado|desligado|em \d\d(,5)? graus|com o volume mais (alto|baixo)|pausado|tocando|no WindFree|com o mudo alternado|tela liberada)\.$/;

export function criarVoz({ db, cofre = null, pasta = null, aparelhos = () => [], env = process.env, base = 'https://api.elevenlabs.io', registro = criarRegistro(), local = null }) {
  const guardados = new Map(), dir = pasta && cofre ? path.join(pasta, 'voz') : null; let vozes = null, buscando = null, queda = null; // queda: { em, motivo, ate }
  const chave = () => env.ELEVENLABS_API_KEY?.trim(), fechadas = new Map(); // fechadas: vozes que o plano da pessoa recusou, para não insistir hoje
  const falhou = (motivo) => Object.assign(erro(motivo === 'limite' ? 429 : 502, PORQUE[motivo], { motivo }), { motivo }), cair = (motivo) => { queda = { em: queda?.motivo === motivo ? queda.em : Date.now(), motivo, ate: Date.now() + (DESCANSO[motivo] || 0) }; return falhou(motivo); };
  /** ler(r): o que fazer com o corpo. O relógio só fica folgado depois que a resposta começa. */
  /** Um tropeço da internet ou da ElevenLabs não cala ninguém: tenta mais uma vez antes de desistir. */
  async function pedir(caminho, opc, ler) { try { return await pedirUma(caminho, opc, ler); } catch (e) { if (e.repetida || !(e.http >= 500 || (e.motivo === 'rede' && !e.http))) throw e; queda = null; await new Promise((r) => { setTimeout(r, 350); }); return pedirUma(caminho, opc, ler); } }
  async function pedirUma(caminho, opc, ler) {
    if (!chave()) throw erro(501, 'A voz natural não está ligada.'); if (queda && Date.now() < queda.ate) throw Object.assign(falhou(queda.motivo), { repetida: true }); // acabou de falhar: não faz a pessoa esperar de novo
    const t0 = Date.now(), corte = new AbortController(); let relogio = setTimeout(() => corte.abort(), PRIMEIRO);
    try {
      const r = await buscar(base + caminho, { ...opc, redirect: 'error', headers: { 'xi-api-key': chave(), ...opc?.headers }, signal: corte.signal }); clearTimeout(relogio); relogio = setTimeout(() => corte.abort(), TUDO - PRIMEIRO);
      if (!r.ok && r.status === 404 && opc?.method) throw Object.assign(new Error('Essa voz não existe mais.'), { publico: true, motivo: 'plano', http: 404 });
      if (!r.ok) { const d = await r.json().catch(() => null), c = String(d?.detail?.status || d?.detail?.code || ''), motivo = /missing_permission|insufficient_permission/.test(c) ? 'permissao' : /paid_plan|subscription|voice_access|library|free_user/.test(c) || (r.status === 402 && !/quota|credit/.test(c) && /librar|free user|subscri|upgrade/i.test(String(d?.detail?.message || ''))) ? 'plano' : /quota|credit/.test(c) || r.status === 402 || r.status === 429 ? 'cota' : r.status === 401 || r.status === 403 ? 'chave' : 'fora'; registro.falha('voz', { status: r.status }); if (opc?.method && motivo === 'plano') throw Object.assign(falhou(motivo), { motivo, http: r.status }); /* a voz é que não serve: tenta outra antes de desistir */ throw Object.assign(cair(motivo), { motivo, http: r.status }); }
      const x = await ler(r); registro.ok('voz', Date.now() - t0); queda = null; return x;
    } catch (e) { if (e.publico) throw e; registro.falha('voz', e); throw cair(corte.signal.aborted ? 'demorou' : e?.name === 'TypeError' ? 'rede' : 'fora'); } finally { clearTimeout(relogio); }
  }
  /** As vozes ficam anotadas por uma semana: a primeira fala depois de ligar não faz uma ida a mais. */
  async function listar({ nova = false } = {}) {
    const g = vozes || db.ajuste('vozes_lista'); if (!nova && g?.l?.length && Date.now() - g.em < LISTA) { vozes = g; return g.l; }
    buscando ||= pedir('/v1/voices', {}, (r) => r.json()).then((d) => { const ordem = (v) => ['generated', 'cloned', undefined, 'premade'].indexOf(v.category) + 1 || 9, l = (d.voices || []).sort((x, y) => ordem(x) - ordem(y)) /* as criadas pela pessoa funcionam até no plano grátis; as da biblioteca, só no pago */.slice(0, 40).map((v) => ({ id: String(v.voice_id), nome: String(v.name).slice(0, 60) })); vozes = { em: Date.now(), l }; if (l.length) db.ajustar('vozes_lista', vozes); return l; }).finally(() => { buscando = null; }); return buscando;
  }
  // ---- áudio guardado no disco, cifrado: só das frases prontas
  const comum = (t) => PRONTAS.has(t) || doDia(t) || aparelhos().some((n) => t.startsWith(`${n}: `) && DITO.test(t.slice(n.length + 2)));
  const arquivo = (k) => path.join(dir, `${crypto.createHmac('sha256', cofre.segredoHmac).update(`voz|${k}`).digest('hex').slice(0, 40)}.enc`);
  function doDisco(k) { if (!dir) return null; const a = arquivo(k); try { const x = cofre.abrir(fs.readFileSync(a, 'utf8'), 'voz'); if (x.k !== k) return null; const d = new Date(); fs.utimesSync(a, d, d); return x.audio; } catch { return null; } }
  function noDisco(k, audio) {
    if (!dir) return; try {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); const a = arquivo(k); fs.writeFileSync(`${a}.tmp`, cofre.fechar({ k, audio }, 'voz'), { mode: 0o600 }); fs.renameSync(`${a}.tmp`, a);
      let soma = 0; for (const f of fs.readdirSync(dir).map((n) => ({ n, s: fs.statSync(path.join(dir, n)) })).sort((x, y) => y.s.mtimeMs - x.s.mtimeMs)) { soma += f.s.size; if (soma > GUARDA || Date.now() - f.s.mtimeMs > VELHO) fs.rmSync(path.join(dir, f.n), { force: true }); }
    } catch (e) { registro.falha('voz_guardada', e); }
  }
  const letras = (dia = diaLocal()) => { const l = db.ajuste('uso_fala', {}); return l.dia === dia ? l : { n: 0 }; };
  const fazendo = new Map(); // o mesmo pedaço pedido duas vezes ao mesmo tempo gasta uma vez só
  function umPedaco(texto, id, pessoa) {
    const modelo = env.MODELO_FALA || 'eleven_flash_v2_5', k = `${id}|${modelo}|${texto}`; if (guardados.has(k)) return guardados.get(k); if (fazendo.has(k)) return fazendo.get(k);
    const p = fazer(texto, id, pessoa, modelo, k).finally(() => fazendo.delete(k)); fazendo.set(k, p); return p;
  }
  async function fazer(texto, id, pessoa, modelo, k) {
    const vale = comum(texto), d = vale && doDisco(k); // frase repetida não gasta cota
    let audio = d; if (!audio) {
      const uso = letras(), pede = texto.length, meu = uso.por?.[pessoa?.id] || 0, outros = uso.outros || 0;
      if (!cabe({ teto: Number(env.VOZ_LETRAS_POR_DIA || 3000), papel: pessoa?.papel, total: uso.n, meu, outros, pede })) { if (pessoa?.papel === 'dono') cair('limite'); throw falhou('limite'); }
      db.ajustar('uso_fala', { dia: diaLocal(), n: uso.n + pede, outros: outros + (pessoa && pessoa.papel !== 'dono' ? pede : 0), por: { ...uso.por, ...(pessoa ? { [pessoa.id]: meu + pede } : {}) } });
      audio = (await pedir(`/v1/text-to-speech/${encodeURIComponent(id)}?output_format=mp3_44100_64`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: texto, model_id: modelo, language_code: 'pt' }) }, async (r) => Buffer.from(await r.arrayBuffer()))).toString('base64'); if (vale && audio) noDisco(k, audio);
    }
    guardados.set(k, audio); if (guardados.size > 40) guardados.delete(guardados.keys().next().value); return audio;
  }
  /** voz: a que o aparelho pediu; sem ela, a que a pessoa escolheu nos Ajustes. */
  async function falar(texto, voz, pessoa = null) {
    if (db.ajuste('voz_pausada', false)) throw erro(403, 'A conversa está pausada pelo dono.');
    texto = String(texto || '').replace(/[\u0000-\u001f]/g, ' ').trim(); if (!texto) throw erro(400, 'Nada para falar.'); if (texto.length > MAXIMO) throw erro(413, 'Texto comprido demais para a voz natural.');
    const quer = voz || (pessoa && escolha(pessoa.id).id) || '', daqui = async (porque = null) => ({ audio: (await local.falar(texto, quer)).toString('base64'), jeito: 'local', ...(porque ? { porque } : {}) });
    if (local?.ligada() && (/^local:/.test(quer) || !chave() || (queda && Date.now() < queda.ate))) return daqui(/^local:/.test(quer) || !queda ? null : PORQUE[queda.motivo]);
    try { return await deFora(texto, quer, pessoa); } catch (e) { if (!local?.ligada()) throw e; return daqui(e.publico ? e.message : PORQUE.fora); } // a ElevenLabs falhou: fala a voz feita aqui, não a do Google
  }
  async function deFora(texto, quer, pessoa) {
    let l; try { l = await listar(); } catch (e) { if (e.motivo !== 'permissao' || !env.VOZ_ID) throw e; l = [{ id: env.VOZ_ID, nome: 'Padrão' }]; queda = null; }
    const livre = (v) => !(Date.now() < fechadas.get(v.id)), fila = [...new Set([l.find((v) => v.id === quer), l.find((v) => v.id === env.VOZ_ID), ...l])].filter((v) => v && livre(v)); if (!fila.length) throw cair(l.length ? 'plano' : 'sem_voz');
    for (const { id } of fila.slice(0, 4)) try {
      const sons = []; for (const x of emPedacos(texto)) sons.push(Buffer.from(await umPedaco(x, id, pessoa), 'base64')); return { audio: Buffer.concat(sons).toString('base64') }; // mp3 emendado toca como um só
    } catch (e) { if (e.motivo !== 'plano') throw e; fechadas.set(id, Date.now() + 86400000); }
    throw cair('plano');
  }
  const escolha = (pessoa) => ({ id: '', natural: true, reserva: 'texto', ...db.ajuste(`voz:${pessoa}`, {}) });
  return {
    falar, ligada: () => !!chave() || !!local?.ligada(), escolha, pronta: () => !!local?.ligada() || !(queda && Date.now() < queda.ate), temLocal: () => !!local?.ligada(),
    /** Para escolher nos Ajustes. A ElevenLabs fora do ar não esconde as vozes daqui. */
    async listar() { const aqui = local?.vozes() || []; if (!chave()) return aqui; try { return [...aqui, ...await listar()]; } catch (e) { if (!aqui.length) throw e; return aqui; } },
    /** "Testar": esquece a queda e tenta de novo agora, para dizer o motivo de verdade. */
    async testar(pessoa) { if (!chave()) return { ok: false, porque: local?.ligada() ? 'Sem chave da ElevenLabs. Uso a voz feita neste aparelho.' : 'Falta a chave ELEVENLABS_API_KEY no arquivo .env.' }; queda = null; fechadas.clear(); vozes = null; try { await listar({ nova: true }); const r = await deFora('Oi, tudo bem?', escolha(pessoa.id).id.replace(/^local:.*/, ''), pessoa); return { ok: !!r.audio, porque: 'A ElevenLabs respondeu.' }; } catch (e) { return { ok: false, porque: e.publico ? e.message : PORQUE.fora }; } },
    async escolher(pessoa, { id = '', natural = true, reserva = 'texto' }) { id = String(id || '').slice(0, 60); if (id && !/^(local:)?[\w-]+$/.test(id)) throw erro(400, 'Voz estranha.'); db.ajustar(`voz:${pessoa}`, { id, natural: natural !== false, reserva: reserva === 'celular' ? 'celular' : 'texto' }); },
    /** Deixa a lista de vozes pronta. Falhar aqui não é problema de ninguém. */
    aquecer() { if (chave() && !(vozes || db.ajuste('vozes_lista'))) listar().catch(() => {}); },
    /** Por que está sem voz natural agora: { em, porque } ou null. */
    caiu: () => (queda && (queda.motivo !== 'limite' || diaLocal(new Date(queda.em)) === diaLocal()) ? { em: queda.em, porque: PORQUE[queda.motivo] } : null),
  };
}
