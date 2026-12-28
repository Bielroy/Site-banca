import { TIPOS, PAPEIS, MODOS_AR, VENTOS, APPS_TV, ACOES } from '/comum/politica.js';
import { CONEXOES, porModelo, POTENCIA_PADRAO } from '/comum/catalogo.js';

import { DIAS_MINIMOS } from '/comum/aprender.js';
import { criarEscuta, temEscuta, sinal } from '/escuta.js';
import { encerra, cala } from '/comum/encerrar.js';
import { ehCelular, jeito, atrapalhou, comNome, resumoDe, gravar } from '/quem.js';
import { AMOSTRAS, TAMANHO } from '/comum/timbre.js';
import { criarRosto } from '/rosto.js';
import { pontos, arco, colunas } from '/pontos.js';
import { validarCena, comandoCena, formaDaFala } from '/comum/cenas.js';
import { limpar, entender } from '/comum/entender.js';

const $ = (s, e = document) => e.querySelector(s), tela = $('#tela'), folha = $('#folha'), fala = $('#fala'), doca = $('#doca');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n1 = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }), reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const I = { cheia: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', lua: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>', sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>', tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>', ar: '<rect x="2" y="5" width="20" height="8" rx="2"/><path d="M6 10h12M7 17v2M12 17v3M17 17v2"/>', geladeira: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 10h12M9 6v1M9 13v3"/>', camera: '<path d="M3 8h11v8H3zM14 11l7-3v8l-7-3z"/>', luz: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z"/>', tomada: '<circle cx="12" cy="12" r="9"/><path d="M9 11v2M15 11v2"/>', som: '<rect x="6" y="2" width="12" height="20" rx="3"/><circle cx="12" cy="14" r="3"/><path d="M12 6h.01"/>', ideia: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.500 16v4M16.500 18h4"/>', aviso: '<path d="M12 4 3 19h18zM12 10v4M12 16.500v.01"/>', casa: '<path d="M3 11 12 4l9 7v9H3z"/>', energia: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', rotinas: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', ajustes: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7M17 8h5M19.500 5.500v5"/>', liga: '<path d="M12 3v8M7 6a8 8 0 1 0 10 0"/>', mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>', envia: '<path d="M5 12h14M13 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', tela: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M9 11l2 2 4-4"/>', ouvido: '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', mudo: '<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>', play: '<path d="M7 4v16l13-8z"/>', pausa: '<path d="M8 5v14M16 5v14"/>' };
const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n] || I.tomada}</svg>`;
// claro, escuro ou o que o celular estiver usando
const raiz = document.documentElement, guarda = { ler: () => { try { return localStorage.tema || ''; } catch { return ''; } }, por: (v) => { try { localStorage.tema = v; } catch { /* só nesta visita */ } } };
const porTema = (v) => { if (v) raiz.dataset.tema = v; else delete raiz.dataset.tema; }, escuro = () => getComputedStyle(raiz).colorScheme === 'dark'; porTema(guarda.ler());
let E = null, aba = 'casa', dados = {}, vivoT = null, periodo = 'mes';

// ------------------------------------------------------------------ servidor
const foraDoAr = (m = 'A central não respondeu. Ela está ligada e você está conectado?') => Object.assign(new Error(m), { rede: true });
/** Quanto esperar: quem passa pela IA demora; abrir o app não pode demorar. */
const prazoDe = (rota) => (/^\/api\/(conversa|habitos\/pensar)$/.test(rota) ? 120000 : rota === '/api/inicio' ? 15000 : 45000);
const pedirCru = globalThis.CASA_API || (async (metodo, rota, corpo, tipo) => {
  const signal = AbortSignal.timeout?.(prazoDe(rota)), caiu = () => foraDoAr(signal?.aborted && metodo === 'POST' ? 'A central demorou demais para responder. O pedido pode ter sido feito: confira antes de repetir.' : undefined);
  let r; try { r = await fetch(rota, { signal, method: metodo, headers: metodo === 'POST' ? { 'content-type': tipo || 'application/json' } : {}, body: metodo === 'POST' ? (tipo ? corpo : JSON.stringify(corpo || {})) : undefined }); } catch { throw caiu(); }
  let d = await r.json().catch(() => null); if (!d && (r.ok || (r.status >= 502 && r.status <= 504))) throw caiu(); /* parou no meio, ou quem respondeu foi a porta de entrada, com a central desligada */ d ||= {}; if (!r.ok) throw Object.assign(new Error(d.erro || 'Não deu certo.'), { st: r.status, reautenticar: d.reautenticar }); return d;
});
async function api(metodo, rota, corpo, tipo) {
  try { return await pedirCru(metodo, rota, corpo, tipo); } catch (e) {
    if (e.reautenticar) { await digital(); return pedirCru(metodo, rota, corpo, tipo); }
    if (e.st === 401 && E) { E = null; telaEntrar(); } throw e;
  }
}
const u8 = (t) => new TextEncoder().encode(t), b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const aparelhoNome = () => (/iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computador');
const semDigital = (e) => (e.name === 'NotAllowedError' ? new Error('Cancelado. Nada mudou.') : e);
async function digital() {
  if (globalThis.CASA_API) return;
  const d = await pedirCru('POST', '/api/entrar/desafio');
  const c = await navigator.credentials.get({ publicKey: { challenge: u8(d.desafio), rpId: d.rpId, userVerification: 'required', timeout: 60000 } }).catch((e) => { throw semDigital(e); });
  await pedirCru('POST', '/api/entrar', { aparelho: aparelhoNome(), resposta: { id: c.id, response: { clientDataJSON: b64(c.response.clientDataJSON), authenticatorData: b64(c.response.authenticatorData), signature: b64(c.response.signature) } } });
}

// ------------------------------------------------------------------ entrada
function casca(v) { doca.hidden = $('#abas').hidden = !v; }
function telaEntrar(msg = '') {
  casca(false); fala.hidden = true; if (folha.open) folha.close(); if (escuta?.ligada) escuta.parar(); // a escuta volta depois de entrar
  tela.innerHTML = `<div class="entrada"><img src="/icone.svg" alt=""><h1>Central da casa</h1><p class="fraca">Entre com o Face ID, a digital ou o bloqueio de tela deste celular.</p><p class="erro" role="alert">${esc(msg)}</p><button class="bt cheio" data-a="entrar">Entrar</button><p class="fraca mini">Primeira vez? Abra o link de convite que o dono da casa mandou.</p></div>`;
}
async function telaConvite(codigo) {
  casca(false); let d; try { d = await pedirCru('POST', '/api/convite/desafio', { codigo }); } catch (e) { telaEntrar(e.message); return void (e.rede && esperarCentral()); }
  tela.innerHTML = `<form class="entrada" id="fconvite"><img src="/icone.svg" alt=""><h1>${d.nome ? `De volta, ${esc(d.nome)}` : 'Você foi convidado para a casa'}</h1><p class="fraca">Acesso: ${esc(d.papel)}. Você entra com Face ID ou digital, sem senha.</p>${d.nome ? '' : '<label>Como você se chama?<input name="nome" required maxlength="40" autocomplete="given-name"></label>'}<p class="erro" role="alert"></p><button class="bt cheio">Criar meu acesso</button></form>`;
  $('#fconvite').onsubmit = async (ev) => {
    ev.preventDefault(); const f = ev.target, nome = f.nome?.value || d.nome;
    try {
      const c = await navigator.credentials.create({ publicKey: { challenge: u8(d.desafio), rp: { id: d.rpId, name: 'Central da casa' }, user: { id: u8(d.usuario), name: nome, displayName: nome }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, attestation: 'none', timeout: 60000 } }).catch((e) => { throw semDigital(e); });
      await pedirCru('POST', '/api/convite/aceitar', { codigo, nome, aparelho: aparelhoNome(), resposta: { id: c.id, response: { clientDataJSON: b64(c.response.clientDataJSON), attestationObject: b64(c.response.attestationObject) } } });
      history.replaceState(null, '', '/'); await comecar();
    } catch (e) { $('.erro', f).textContent = e.message; }
  };
}
let volteiT = null, abertura = 0;
/** Central fora do ar: tenta de novo sozinho, até ela voltar. */
function esperarCentral() { clearTimeout(volteiT); volteiT = setTimeout(() => { if (document.hidden) esperarCentral(); else comecar(); }, 5000); }
const tentarJa = () => { if (volteiT && !document.hidden) comecar(); };
async function comecar() {
  clearTimeout(volteiT); volteiT = null; const minha = ++abertura, m = /convite=([\w-]+)/.exec(location.hash); if (m) return telaConvite(m[1]);
  let d; try { d = await pedirCru('GET', '/api/inicio'); } catch (e) { if (minha !== abertura) return; telaEntrar(e.st === 401 ? '' : e.message); return void (e.rede && esperarCentral()); }
  if (minha !== abertura) return; E = d;
  casca(true); $('#frase').placeholder = `Fale com ${E.nome}`; $('#mic').innerHTML = ic('mic'); $('#ouvido').innerHTML = ic('ouvido'); abas(); mostrar(); if (!pedidoDoApp()) retomarEscuta();
}
async function atualizar() { if (!E || document.hidden || aba !== 'casa') return; try { E = await api('GET', '/api/inicio'); if (!folha.open) mostrar(); } catch { /* próxima volta */ } }

// ------------------------------------------------------------------ telas
function abas() {
  const l = [['casa', 'Casa', true], ['energia', 'Energia', E.eu.pode.ver_energia], ['camera', 'Câmera', E.eu.pode.ver_camera], ['rotinas', 'Rotinas', E.eu.pode.rotinas], ['ajustes', 'Acesso', true]].filter((x) => x[2]);
  $('#abas').innerHTML = l.map(([k, n]) => `<button data-a="aba" data-v="${k}" ${k === aba ? 'aria-current="page"' : ''}>${ic(k)}${k === 'ajustes' && E.eu.pode.ajustes ? 'Ajustes' : n}</button>`).join('');
}
const estadoTexto = (a) => {
  const e = a.estado; if (a.fora || !e) return 'Sem resposta';
  if (a.tipo === 'geladeira') return [e.temperatura != null && `${n1(e.temperatura)} °C`, e.porta && `porta ${e.porta}`].filter(Boolean).join(', ') || 'Funcionando';
  if (a.tipo === 'camera') return e.gravando ? (e.aviso ? 'Sem guardar gravações' : 'Gravando') : e.problema || 'Pausada';
  if (e.tela) return `Na tela: ${{ camera: 'câmera', energia: 'energia', casa: 'painel', cena: 'passo a passo' }[e.tela]}`;
  if (!e.ligado) return 'Desligado'; if (a.tipo === 'ar') return `${e.temperatura != null ? n1(e.temperatura) + ' °C' : 'Ligado'}${e.vento === 'sem vento' ? ', sem vento' : ''}`;
  return e.volume != null ? `Volume ${e.volume}` : 'Ligado';
};
const acesa = (a) => !a.fora && (a.tipo === 'camera' ? a.estado?.gravando : a.tipo === 'geladeira' ? a.estado?.porta === 'aberta' : a.estado?.ligado);
async function mostrar() {
  clearInterval(vivoT); vivoT = null; if (aba !== 'casa') sairDoPalco(); const f = { casa: telaCasa, energia: telaEnergia, camera: telaCamera, rotinas: telaRotinas, ajustes: telaAjustes }[aba];
  try { await f(); } catch (e) { tela.innerHTML = `<h1>${esc(aba[0].toUpperCase() + aba.slice(1))}</h1><p class="erro">${esc(e.message)}</p><button class="bt leve" data-a="aba" data-v="${aba}">Tentar de novo</button>`; }
}
// O que a casa percebeu: avisos de agora, sugestões de costume e dicas da IA. Nada muda sem um toque.
const achado = (x) => { const v = `data-v="${esc(x.id)}"`, faz = x.acao ? `<button class="bt" data-a="habagir" ${v}>Desligar agora</button>` : x.tipo === 'desfaz' ? `<button class="bt" data-a="habtirar" ${v}>Apagar rotina</button>` : x.rascunho ? `<button class="bt" data-a="habcriar" ${v}>Criar rotina</button>` : '';
  return `<div class="cartao achado"><div class="linhaach">${ic(x.acao || x.tipo === 'porta' || x.tipo === 'gasto' ? 'aviso' : 'ideia')}<div>${x.titulo ? `<b>${esc(x.titulo)}</b>` : ''}<p>${esc(x.texto)}</p>${x.de && x.tipo !== 'desfaz' ? `<p class="fraca mini">Vi isso em ${x.vezes} de ${x.de} dias.</p>` : ''}${x.fontes?.length ? `<p class="mini">Fontes: ${x.fontes.map(fonte).join(', ')}</p>` : ''}</div></div><div class="fila">${faz}<button class="bt leve" data-a="habnao" ${v}>${x.tipo === 'desfaz' ? 'Manter' : x.rascunho ? 'Não quero' : 'Entendi'}</button></div></div>`; };
const fonte = (f) => (/^https:\/\//.test(f.url) ? `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}</a>` : '');
const achados = (h) => (h ? [...h.avisos, ...h.sugestoes, ...h.dicas] : []);
const pegar = (i) => [...achados(E.habitos), ...achados(dados.hab)].find((x) => x.id === i);
let comodo = '*', gastoEm = 0;
const jarvis = document.createElement('section'); jarvis.id = 'jarvis'; jarvis.innerHTML = `<canvas role="img" aria-label="Rosto da assistente" data-a="saudar"></canvas><p class="leg"><i></i><span></span></p><button class="redondo" data-a="palco" aria-label="Tela cheia">${ic('cheia')}</button><div class="cena" hidden></div>`;
const FALAS = { calmo: () => 'Toque no rosto para ouvir o resumo', ouvindo: () => 'Ouvindo', pensando: () => 'Pensando', falando: () => 'Falando' }, legenda = (m) => { $('.leg span', jarvis).textContent = FALAS[m](); };
const rosto = criarRosto($('canvas', jarvis), { aoMudar: legenda }); legenda('calmo');
const oiDe = () => { const h = new Date().getHours(); return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
const ligados = () => E.aparelhos.filter((a) => a.tipo !== 'camera' && a.tipo !== 'geladeira' && acesa(a));
function resumoFalado() { const l = ligados().map((a) => a.nome), av = achados(E.habitos)[0]; return `${oiDe()}, ${E.eu.nome}. ${l.length ? `${l.length > 1 ? 'Estão ligados' : 'Está ligado'}: ${l.join(' e ')}.` : 'Está tudo desligado.'}${av ? ` ${av.texto}` : ''}`; }
function telaCasa() {
  const com = [...new Set(E.aparelhos.map((a) => a.comodo || 'Outros'))], n = ligados().length; if (comodo !== '*' && !com.includes(comodo)) comodo = '*';
  const l = E.aparelhos.filter((a) => comodo === '*' || (a.comodo || 'Outros') === comodo).sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo)), rolou = $('.comodos')?.scrollLeft || 0;
  tela.innerHTML = `<div class="topo"><div><h1>${oiDe()}, ${esc(E.eu.nome)}</h1><p class="fraca">${E.aparelhos.length ? (n ? `${n} ${n > 1 ? 'aparelhos ligados' : 'aparelho ligado'}` : 'Tudo desligado') : ''}</p></div><div class="dupla"><button class="redondo" data-a="tema" aria-label="Trocar entre claro e escuro">${ic(escuro() ? 'sol' : 'lua')}</button>${E.eu.pode.cadastrar ? `<button class="redondo" data-a="novo" aria-label="Cadastrar aparelho">${ic('mais')}</button>` : ''}</div></div><div class="painel"><div><div id="lugar"></div></div><div>`
    + (com.length > 1 ? `<div class="comodos" role="group" aria-label="Cômodos">${['*', ...com].map((c) => `<button data-a="comodo" data-v="${esc(c)}" aria-pressed="${c === comodo}">${c === '*' ? 'Casa toda' : esc(c)}</button>`).join('')}</div>` : '')
    + (achados(E.habitos).length && comodo === '*' ? `${achados(E.habitos).slice(0, 1).map(achado).join('')}${achados(E.habitos).length > 1 ? `<button class="bt leve cheio" style="margin-top:10px" data-a="aba" data-v="rotinas">Ver mais ${achados(E.habitos).length - 1}</button>` : ''}` : '')
    + (l.length ? `<div class="pecas">${l.map(peca).join('')}${comodo === '*' ? pecaGasto() + pecaGiro(n) : ''}</div>` : `<div class="cartao"><h3>Nenhum aparelho ainda</h3><p class="fraca">${E.eu.pode.cadastrar ? 'Digite o modelo da etiqueta e a central sugere como conectar.' : 'O dono da casa ainda não cadastrou nada.'}</p>${E.eu.pode.cadastrar ? '<button class="bt" data-a="novo">Cadastrar aparelho</button>' : ''}</div>`) + '</div></div>';
  $('#lugar').replaceWith(jarvis); rosto.acorda(); if ($('.comodos')) $('.comodos').scrollLeft = rolou;
  olhar(); clearInterval(vivoT); if ($('.olho')) vivoT = setInterval(olhar, 4000);
  if (E.eu.pode.ver_energia && Date.now() - gastoEm > 300000) { gastoEm = Date.now(); Promise.all([api('GET', '/api/energia?periodo=hoje'), api('GET', '/api/energia?periodo=semana')]).then(([h, s]) => { dados.gasto = { h, s }; const p = $('#gasto'); if (p) p.outerHTML = pecaGasto(); }).catch(() => {}); }
}
const ORDEM = ['ar', 'tv', 'som', 'geladeira', 'camera', 'luz', 'tomada'];
const olhar = () => { if (document.hidden) return; for (const o of tela.querySelectorAll('.olho')) { const im = new Image(), a = E.aparelhos.find((x) => x.id === o.dataset.v); im.alt = `Imagem de ${a?.nome}`; im.onload = () => o.replaceChildren(im); im.onerror = () => { o.innerHTML = `<span>${esc(a?.estado?.privado ? 'Câmera pausada' : a?.estado?.problema || 'Sem imagem agora')}</span>`; }; im.src = globalThis.CASA_QUADRO?.() || `/api/camera/quadro?id=${o.dataset.v}&t=${Date.now()}`; } };
function peca(a) {
  const on = acesa(a), e = a.estado || {}, faz = (x) => a.acoes.includes(x), larga = a.tipo === 'ar' || a.tipo === 'tv' || a.tipo === 'som';
  const bt = (acao, dentro, x, rot, press) => `<button data-a="cmd" data-id="${a.id}" data-v="${acao}"${x !== undefined ? ` data-x="${x}"` : ''}${rot ? ` aria-label="${esc(rot)}"` : ''}${press !== undefined ? ` aria-pressed="${press}"` : ''}>${dentro}</button>`;
  const vira = faz('ligar') ? `<button class="vira" role="switch" aria-checked="${!!on}" data-a="cmd" data-id="${a.id}" data-v="${on ? 'desligar' : 'ligar'}" aria-label="${esc(a.nome)}"><i></i></button>` : '';
  let m = '';
  if (a.fora || !a.estado) m = '';
  else if (a.tipo === 'ar' && e.temperatura != null) { const t = e.temperatura, pm = faz('temperatura'); m = `<div class="clima ${on ? '' : 'apagada'}">${pm ? bt('temperatura', ic('menos'), t - 1, 'Diminuir a temperatura').replace('<button', '<button class="bola"') : '<i></i>'}<div class="mostra">${arco(29, Math.round((t - 16) * 2) + 1)}${pontos(`${n1(t)}°`, `${n1(t)} graus`)}<small>${on ? ({ frio: 'Frio', quente: 'Quente', seco: 'Seco', vento: 'Ventilar', auto: 'Automático' }[e.modo] || 'Ligado') : 'Desligado'}</small></div>${pm ? bt('temperatura', ic('mais'), t + 1, 'Aumentar a temperatura').replace('<button', '<button class="bola"') : '<i></i>'}</div>${faz('vento') ? `<div class="trio">${[['baixo', 'Fraco'], ['medio', 'Médio'], ['alto', 'Forte']].map(([v, r]) => bt('vento', r, v, `Vento ${r.toLowerCase()}`, !!on && e.vento === v)).join('')}${bt('sem_vento', 'Sem vento', undefined, '', !!on && e.vento === 'sem vento')}</div>` : ''}`; }
  else if (a.tipo === 'tv' || a.tipo === 'som') m = `${faz('app') ? `<div class="trio">${[['netflix', 'Netflix'], ['youtube', 'YouTube'], ['spotify', 'Spotify']].map(([v, r]) => bt('app', r, v)).join('')}</div>` : ''}${faz('volume_mais') ? `<div class="trio">${bt('volume_menos', ic('menos'), undefined, 'Abaixar volume')}${a.tipo === 'tv' ? bt('mudo', ic('mudo'), undefined, 'Mudo') : bt('pausar', ic('pausa'), undefined, 'Pausar')}${bt('volume_mais', ic('mais'), undefined, 'Aumentar volume')}</div>` : ''}`;
  else if (a.tipo === 'geladeira' && e.temperatura != null) m = `<div class="fim">${pontos(`${n1(e.temperatura)}°`, `${n1(e.temperatura)} graus`)}</div>`;
  else if (a.tipo === 'camera') m = `<button class="olho fim" data-a="abrir" data-v="${a.id}" aria-label="Abrir ${esc(a.nome)}"><span>Abrindo</span></button>`;
  const est = a.tipo === 'geladeira' && e.porta ? `Porta ${e.porta}` : a.tipo === 'ar' && on ? (e.ambiente != null ? `No cômodo: ${n1(e.ambiente)} °C` : 'Ligado') : estadoTexto(a);
  return `<div class="peca ${larga ? 'larga' : ''} ${a.fora ? 'fora' : ''}"><div class="alto"><button class="nome" data-a="abrir" data-v="${a.id}"><b>${esc(a.nome)}</b><span>${esc(est)}</span></button>${vira}</div>${m}</div>`;
}
function pecaGasto() { const g = dados.gasto; if (!E.eu.pode.ver_energia) return ''; return `<div class="peca larga" id="gasto"><button class="nome" data-a="aba" data-v="energia" style="min-height:0"><b>Energia hoje</b></button>${g?.s.dias.length ? `<div class="gasto"><div>${pontos(g.h.reais.toFixed(2).replace('.', ','), reais(g.h.reais))}<p class="fraca mini">reais, ${n1(g.h.kwh)} kWh${g.h.estimado ? ' (estimado)' : ''}</p></div>${colunas(g.s.dias.map((d) => d.kwh), 'Consumo dos últimos 7 dias', 7)}</div>` : '<p class="fraca mini" style="margin:0">A conta anda enquanto a central fica ligada.</p>'}</div>`; }
function pecaGiro(n) { const t = E.aparelhos.filter((a) => a.tipo !== 'camera' && a.tipo !== 'geladeira').length; return t ? `<div class="peca larga"><div class="gasto" style="align-items:center"><div><b>Ligados agora</b><p class="fraca mini" style="margin:4px 0 0">${n ? ligados().map((a) => esc(a.nome)).join(', ') : 'Nada ligado'}</p></div><div class="giro">${arco(36, Math.round(n / t * 36), { abre: 360 })}${pontos(`${n}/${t}`, `${n} de ${t}`)}</div></div></div>` : ''; }

async function telaEnergia() {
  const e = await api('GET', `/api/energia?periodo=${periodo}`), max = Math.max(...e.dias.map((d) => d.kwh), 0.01), top = e.aparelhos[0]?.kwh || 1, br = (d) => d.split('-').reverse().slice(0, 2).join('/');
  tela.innerHTML = `<h1>Energia</h1><div class="fila" style="margin-top:14px">${[['hoje', 'Hoje'], ['semana', '7 dias'], ['mes', 'Mês']].map(([k, n]) => `<button class="op" data-a="periodo" data-v="${k}" aria-pressed="${k === periodo}">${n}</button>`).join('')}</div>`
    + (e.aparelhos.length ? `<div class="cartao"><div class="numero" style="display:flex;align-items:baseline;gap:8px">${pontos(e.reais.toFixed(2).replace('.', ','), reais(e.reais))}<span class="fraca mini">reais</span></div><p class="fraca" style="margin:2px 0 0">${n1(e.kwh)} kWh a ${reais(e.tarifa)} cada${e.estimado ? ', estimado' : ', medido'}</p>${e.dias.length > 1 ? `<div class="barras" role="img" aria-label="Consumo por dia">${e.dias.map((d) => `<i style="height:${d.kwh / max * 100}%" title="${br(d.dia)}: ${n1(d.kwh)} kWh"></i>`).join('')}</div><div class="eixo"><span>${br(e.dias[0].dia)}</span><span>maior dia: ${n1(max)} kWh</span><span>${br(e.dias.at(-1).dia)}</span></div>` : ''}</div><h2>Quem gasta mais</h2><div class="cartao" style="margin-top:0"><ul class="lista">${e.aparelhos.map((a) => `<li style="display:block"><div style="display:flex;justify-content:space-between;gap:12px"><b>${esc(a.nome)}</b><span>${reais(a.reais)}</span></div><div class="medida"><i style="width:${a.kwh / top * 100}%"></i></div></li>`).join('')}</ul></div><p class="fraca mini">Mostra só os aparelhos cadastrados, não a conta inteira.${e.estimado ? ' O estimado usa a potência da etiqueta vezes o tempo ligado. O ar inverter costuma gastar menos que isso. Um medidor deixa o número exato.' : ''}</p>` : '<div class="cartao"><h3>Ainda sem dados</h3><p class="fraca">A conta começa a andar enquanto a central fica ligada.</p></div>');
}
let camAtual = null;
async function telaCamera() {
  const l = E.aparelhos.filter((a) => a.tipo === 'camera'); if (!l.length) { tela.innerHTML = `<h1>Câmera</h1><div class="cartao"><h3>Nenhuma câmera ainda</h3><p class="fraca">A central puxa o vídeo pelo Wi-Fi de casa, guarda só quando há movimento e cifra antes de mandar para a sua nuvem.</p>${E.eu.pode.cadastrar ? '<button class="bt" data-a="novo" data-v="camera">Cadastrar câmera</button>' : ''}</div>`; return; }
  const a = l.find((x) => x.id === camAtual) || l[0]; camAtual = a.id; const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  tela.innerHTML = `<h1>${esc(a.nome)}</h1>${l.length > 1 ? `<div class="fila" style="margin:12px 0">${l.map((x) => `<button class="op" data-a="cam" data-v="${x.id}" aria-pressed="${x.id === a.id}">${esc(x.nome)}</button>`).join('')}</div>` : ''}<div id="vivo" style="margin-top:14px"><div class="vivo semvideo">Abrindo a imagem...</div></div>${a.estado?.aviso ? `<p class="erro">${esc(a.estado.aviso)}</p>` : ''}<p class="fraca mini">Imagem nova a cada segundo, sem som.</p>${a.acoes.includes('gravar') ? `<button class="bt leve cheio" data-a="cmd" data-id="${a.id}" data-v="${a.estado?.privado ? 'gravar' : 'pausar_gravacao'}">${a.estado?.privado ? 'Voltar a gravar' : 'Pausar câmera'}</button>` : ''}${E.eu.pode.ver_gravacoes ? `<h2>Gravações</h2><label style="margin:0">Dia<input type="date" id="dia" value="${hoje}" max="${hoje}"></label><button class="bt cheio" style="margin-top:12px" data-a="gravacoes">Ver gravações</button><div id="lgrav"></div>` : ''}`;
  const troca = () => { if (document.hidden) return; const im = new Image(); im.onload = () => { const v = $('#vivo'); if (v) { im.className = 'vivo'; im.alt = 'Imagem ao vivo'; v.replaceChildren(im); } }; im.onerror = () => { const v = $('#vivo'); if (v && !$('img', v)) v.innerHTML = `<div class="vivo semvideo">${esc(a.estado?.privado ? 'Câmera pausada' : a.estado?.problema || 'Sem imagem agora')}</div>`; }; im.src = globalThis.CASA_QUADRO?.() || `/api/camera/quadro?id=${a.id}&t=${Date.now()}`; };
  troca(); vivoT = setInterval(troca, 1200);
}
async function gravacoes() {
  const l = await api('GET', `/api/camera/gravacoes?id=${camAtual}&dia=${$('#dia').value}`); dados.grav = l;
  $('#lgrav').innerHTML = l.length ? `<div class="cartao"><ul class="lista">${l.map((g) => `<li><div><b>${new Date(g.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</b><br><span class="fraca mini">${g.movimento > 20 ? 'bastante movimento' : g.movimento ? 'pouco movimento' : g.movimento === null ? 'não deu para analisar o movimento' : 'sem movimento'}${g.na_nuvem ? ', na nuvem' : ''}</span></div><button class="op" data-a="ver" data-v="${g.id}">Ver</button></li>`).join('')}</ul></div>` : '<p class="fraca">Nada gravado nesse dia.</p>';
}
const ROT = { ligar: 'Ligar', desligar: 'Desligar', temperatura: 'Temperatura', modo: 'Modo', vento: 'Vento', sem_vento: 'Sem vento', mostrar: 'Mostrar na TV', tirar_da_tela: 'Tirar da tela', volume_mais: 'Aumentar volume', volume_menos: 'Abaixar volume', mudo: 'Mudo', tocar: 'Tocar', pausar: 'Pausar', app: 'Abrir app', gravar: 'Gravar', pausar_gravacao: 'Pausar gravação' };
const nomeAp = (i) => E.aparelhos.find((a) => a.id === i)?.nome || 'aparelho';
async function telaRotinas() {
  const [l, ag, h] = await Promise.all([api('GET', '/api/rotinas'), api('GET', '/api/agenda'), E.eu.pode.habitos ? api('GET', '/api/habitos') : null]), D = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  dados.hab = h; tela.innerHTML = `<div class="topo"><h1>Rotinas</h1><button class="redondo" data-a="nrotina" aria-label="Criar rotina">${ic('mais')}</button></div>${l.map((r) => `<div class="cartao"><h3>${esc(r.nome)}</h3><p class="fraca mini">${r.hora ? `${r.hora}${r.dias.length ? ', ' + r.dias.map((d) => D[d]).join(' ') : ', todo dia'}. ` : ''}Fale "${esc(r.frase)}"</p><p>${r.acoes.map((a) => `${esc(nomeAp(a.aparelhoId))}: ${esc((ROT[a.acao] || a.acao).toLowerCase())}${a.valor != null ? ' ' + esc(a.valor) : ''}`).join('<br>')}</p><div class="fila"><button class="bt" data-a="usarrot" data-v="${r.id}">Usar agora</button><button class="bt perigo" data-a="delrot" data-v="${r.id}">Apagar</button></div></div>`).join('') || '<div class="cartao"><h3>Nenhuma rotina ainda</h3><p class="fraca">Exemplo: "Modo cinema" liga a TV e põe o ar em 22.</p><button class="bt" data-a="nrotina">Criar rotina</button></div>'}${ag.length ? `<h2>Agendado</h2><div class="cartao" style="margin-top:0"><ul class="lista">${ag.map((x) => `<li><div><b>${new Date(x.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</b><br><span class="fraca mini">${x.acoes.map((a) => `${esc(nomeAp(a.aparelhoId))}: ${esc((ROT[a.acao] || a.acao).toLowerCase())}`).join(', ')}</span></div><button class="op" data-a="delag" data-v="${x.id}">Cancelar</button></li>`).join('')}</ul></div>` : ''}${h ? costumes(h) : ''}`;
}
function costumes(h) {
  if (!h.ligado) return '<h2>Costumes da casa</h2><div class="cartao" style="margin-top:0"><p style="margin:0">O aprendizado está desligado. O dono pode ligar em Ajustes.</p></div>';
  const l = achados(h), falta = Math.max(0, DIAS_MINIMOS - h.dias);
  return `<h2>Sugestões</h2>${l.map(achado).join('') || `<div class="cartao" style="margin-top:0"><p style="margin:0">${falta ? `Ainda estou conhecendo a casa. ${falta === 1 ? 'Falta pelo menos 1 dia' : `Faltam pelo menos ${falta} dias`} com a central ligada.` : 'Nada novo para sugerir agora.'}</p></div>`}`
    + `<h2>O que já aprendi</h2><div class="cartao" style="margin-top:0">${h.sabe.length ? `<ul class="lista">${h.sabe.map((x) => `<li><div>${esc(x.texto)}<br><span class="fraca mini">${x.vezes} de ${x.de} dias${x.coberto ? ', já tem rotina' : ''}</span></div></li>`).join('')}</ul>` : '<p style="margin:0">Nenhum costume firme ainda.</p>'}<p class="fraca mini">${h.dias === 1 ? '1 dia acompanhado' : `${h.dias} dias acompanhados`}. Anoto só o aparelho e a hora, nunca quem foi.</p></div>`
    + (E.eu.pode.analisar ? `<button class="bt leve cheio" style="margin-top:12px" data-a="habpensar" ${h.ia ? '' : 'disabled'}>${ic('ideia')}Analisar com a IA</button><p class="fraca mini">${h.ia ? 'Envia um resumo dos costumes, dos aparelhos e do gasto do mês. Não envia nomes de pessoas nem imagens.' : 'Para usar, ponha a chave da IA no arquivo .env.'}</p>` : '');
}
async function telaAjustes() {
  const p = E.eu.pode, [a, pes, conv, fundo] = await Promise.all([p.ajustes ? api('GET', '/api/ajustes') : null, p.convidar ? api('GET', '/api/pessoas') : null, p.convidar ? api('GET', '/api/pessoas/convites') : null, ajustesDaEscuta()]); dados.aj = a;
  tela.innerHTML = `<h1>${p.ajustes ? 'Ajustes' : 'Seu acesso'}</h1><p class="fraca">${esc(E.eu.nome)}, ${esc(E.eu.papelNome)}</p>`
    + `<h2>Aparência</h2><div class="fila">${[['', 'Automática'], ['claro', 'Clara'], ['escuro', 'Escura']].map(([k, n]) => `<button class="op" data-a="tema" data-v="${k}" aria-pressed="${guarda.ler() === k}">${n}</button>`).join('')}</div><button class="op" style="margin-top:8px" data-a="galeria">Ver os objetos que ${esc(E.nome)} monta</button>`
    + (a?.aviso ? `<div class="cartao"><p class="erro" style="margin:0" role="status">${esc(a.aviso)}</p></div>` : '')
    + ajustesDeVoz() + ajustesDeQuem()
    + (pes ? `<h2>Pessoas</h2><div class="cartao" style="margin-top:0"><ul class="lista">${pes.map((x) => `<li><div><b>${esc(x.nome)}</b><br><span class="fraca mini">${esc(PAPEIS[x.papel])}${x.camera ? ', vê a câmera' : ''}${x.vence ? (x.vencida ? ', vencido' : `, até ${new Date(x.vence).toLocaleDateString('pt-BR')}`) : ''}</span></div>${x.id === E.eu.id ? '' : `<button class="op" data-a="delpes" data-v="${x.id}" data-n="${esc(x.nome)}">Remover</button>`}</li>`).join('')}</ul><button class="bt cheio" data-a="convidar" style="margin-top:8px">Convidar alguém</button>${conv.length ? `<p class="fraca mini">${conv.length > 1 ? `${conv.length} convites abertos` : '1 convite aberto'}, ainda sem usar.</p><button class="bt perigo cheio" data-a="delconv">Cancelar convites abertos</button>` : ''}</div>` : '')
    + (a ? `<h2>Aparelhos</h2><div class="cartao" style="margin-top:0"><ul class="lista">${E.aparelhos.map((x) => `<li><div><b>${esc(x.nome)}</b><br><span class="fraca mini">${esc(x.modelo || TIPOS[x.tipo])}, ${esc(CONEXOES[x.conexao]?.nome || '')}${x.erro ? `<br><span class="erro">${esc(x.erro)}</span>` : ''}</span></div><button class="op" data-a="editar" data-v="${x.id}">Editar</button></li>`).join('')}</ul><button class="bt cheio" data-a="novo">Cadastrar aparelho</button></div>
<h2>Casa</h2><form class="cartao" style="margin-top:0" id="faj"><label style="margin-top:0">Nome da assistente<input name="nome" maxlength="20" value="${esc(a.nome)}"></label><label>Preço do kWh em reais <span class="mini fraca">(valor total da conta dividido pelos kWh)</span><input name="tarifa" inputmode="decimal" value="${String(a.tarifa).replace('.', ',')}"></label><label>Guardar gravações por quantos dias<input name="dias" type="number" min="1" max="90" value="${a.dias}"></label><label>Limite de espaço das gravações, em GB <span class="mini fraca">(vazio: sem limite, só avisa quando faltar espaço)</span><input name="tetoGb" type="number" min="1" max="4000" value="${a.tetoGb ?? ''}"></label><label class="marca"><input type="checkbox" name="soMovimento" ${a.soMovimento ? 'checked' : ''}>Gravar só quando há movimento</label><label class="marca"><input type="checkbox" name="vozPausada" ${a.vozPausada ? 'checked' : ''}>Pausar a conversa (só botões)</label><label class="marca"><input type="checkbox" name="aprender" ${a.aprender ? 'checked' : ''}>Aprender os costumes da casa</label><label class="marca"><input type="checkbox" name="quemFala" ${a.quemFala ? 'checked' : ''}><span>Reconhecer quem fala <span class="mini fraca">(só para chamar pelo nome; desligar apaga as vozes cadastradas)</span></span></label><label class="marca"><input type="checkbox" name="semanal" ${a.semanal ? 'checked' : ''}>Análise da IA toda semana</label><label class="marca"><input type="checkbox" name="internet" ${a.internet ? 'checked' : ''}>Pode usar a internet (pesquisa e previsão do tempo)</label><label>Cidade <span class="mini fraca">(para a previsão do tempo; ex.: Santos SP)</span><input name="cidade" maxlength="40" value="${esc(a.cidade)}"></label><button class="bt cheio" style="margin-top:14px">Salvar</button></form>
<h2>Ligações</h2><div class="cartao" style="margin-top:0"><ul class="lista"><li><div><b>Home Assistant</b><br><span class="fraca mini">${a.homeAssistant ? 'Ligado' : 'Para ar, geladeira e outras marcas'}</span></div><button class="op" data-a="ha">${a.homeAssistant ? 'Trocar' : 'Ligar'}</button></li><li><div><b>Nuvem das gravações</b><br><span class="fraca mini">${a.nuvem ? 'Ligada' : 'Desligada: preencha o R2 no arquivo .env'}</span></div></li><li><div><b>IA para frases difíceis</b><br><span class="fraca mini">${a.ia ? 'Ligada' : 'Desligada: comandos simples funcionam sem ela'}</span></div></li><li><div><b>Transcrição de voz</b><br><span class="fraca mini">${a.transcricao ? 'Ligada' : 'Usando a do próprio celular, quando ele tem'}</span></div></li></ul></div>` : '')
    + (p.atalhos ? '<h2>Siri</h2><div class="cartao" style="margin-top:0"><p style="margin-top:0">Crie uma chave para o app Atalhos e fale com a casa pela Siri, sem abrir a central.</p><div class="fila"><button class="bt leve" data-a="siri">Criar chave</button><button class="bt perigo" data-a="delsiri">Apagar chaves</button></div></div>' : '')
    + fundo + '<h2>O que aprendi</h2><button class="bt leve cheio" data-a="aprendi">Ver, corrigir e ensinar respostas</button>' + (p.ajustes ? '<h2>Aprendizado</h2><button class="bt perigo cheio" data-a="habesquecer">Apagar tudo o que a casa aprendeu</button>' : '') + (p.auditoria ? '<h2>Atividade</h2><button class="bt leve cheio" data-a="atividade">Ver quem fez o quê</button>' : '') + (p.diagnostico ? '<button class="bt leve cheio" style="margin-top:10px" data-a="diagnostico">Como a central está</button>' : '') + '<button class="bt leve cheio" style="margin-top:24px" data-a="sair">Sair deste celular</button>';
  ligarAjustesDeVoz(); $('#quemaqui')?.addEventListener('change', (e) => { porAjVoz({ quem: e.target.checked, quemFalhou: false }); quemFala = null; mostrar(); });
  $('#faj')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target; tentar(async () => { await api('POST', '/api/ajustes', { nome: f.nome.value, tarifa: Number(f.tarifa.value.replace(',', '.')), dias: Number(f.dias.value), tetoGb: f.tetoGb.value ? Number(f.tetoGb.value) : null, soMovimento: f.soMovimento.checked, vozPausada: f.vozPausada.checked, aprender: f.aprender.checked, quemFala: f.quemFala.checked, semanal: f.semanal.checked, internet: f.internet.checked, cidade: f.cidade.value }); E = await api('GET', '/api/inicio'); $('#frase').placeholder = `Fale com ${E.nome}`; responder({ texto: 'Ajustes salvos.' }); if (f.quemFala.checked !== !!a.quemFala) mostrar(); }); });
}

// ------------------------------------------------------------------ folha (painel de baixo)
function abrirFolha(titulo, html, sub = '') { folha.innerHTML = `<div class="dentro"><div class="cab"><div><h3>${esc(titulo)}</h3>${sub ? `<span class="fraca" id="sub">${esc(sub)}</span>` : ''}</div><button class="redondo" data-a="fechar" aria-label="Fechar">${ic('x')}</button></div>${html}</div>`; if (!folha.open) folha.showModal(); }
function painel(i) {
  const a = E.aparelhos.find((x) => x.id === i); if (!a) return; if (a.tipo === 'camera') { camAtual = i; aba = 'camera'; abas(); return mostrar(); }
  const b = (acao, rot, icn, v) => (a.acoes.includes(acao) ? `<button class="op" data-a="cmd" data-id="${a.id}" data-v="${acao}" ${v !== undefined ? `data-x="${v}"` : ''}>${icn ? ic(icn) : ''}${rot}</button>` : ''), e = a.estado || {}, on = acesa(a);
  const liga = a.acoes.includes('ligar') ? `<button class="bt cheio ${on ? 'leve' : ''}" data-a="cmd" data-id="${a.id}" data-v="${on ? 'desligar' : 'ligar'}">${ic('liga')}${on ? 'Desligar' : 'Ligar'}</button>` : '';
  let h = '';
  if ((a.tipo === 'ar' || a.tipo === 'geladeira') && a.acoes.includes('temperatura')) { const t = e.temperatura ?? (a.tipo === 'ar' ? 23 : 3); h += `<div class="graus"><button data-a="cmd" data-id="${a.id}" data-v="temperatura" data-x="${t - 1}" aria-label="Diminuir">${ic('menos')}</button><output>${pontos(`${n1(t)}°`, `${n1(t)} graus`)}</output><button data-a="cmd" data-id="${a.id}" data-v="temperatura" data-x="${t + 1}" aria-label="Aumentar">${ic('mais')}</button></div>`; }
  if (a.tipo === 'ar') { const nm = { frio: 'Frio', quente: 'Quente', seco: 'Seco', vento: 'Ventilar', auto: 'Auto', baixo: 'Baixo', medio: 'Médio', alto: 'Alto' }, op = (acao, l, at) => `<div class="grade3">${l.map((v) => `<button class="op" data-a="cmd" data-id="${a.id}" data-v="${acao}" data-x="${v}" aria-pressed="${on && at === v}">${nm[v]}</button>`).join('')}${acao === 'vento' ? `<button class="op" data-a="cmd" data-id="${a.id}" data-v="sem_vento" aria-pressed="${on && at === 'sem vento'}">Sem vento</button>` : ''}</div>`; if (a.acoes.includes('modo')) h += `<h2>Modo</h2>${op('modo', MODOS_AR, e.modo)}<h2>Vento</h2>${op('vento', VENTOS, e.vento)}`; if (e.ambiente != null) h = `<p class="fraca">No cômodo: ${n1(e.ambiente)} °C</p>${h}`; }
  if (a.tipo === 'tv' || a.tipo === 'som') { h += `<div class="grade3">${b('volume_menos', 'Volume', 'menos')}${b('mudo', 'Mudo', 'mudo')}${b('volume_mais', 'Volume', 'mais')}${b('tocar', 'Tocar', 'play')}${b('pausar', 'Pausar', 'pausa')}</div>`; if (a.acoes.includes('app')) h += `<h2>Abrir na TV</h2><div class="grade3">${APPS_TV.map((x) => b('app', { youtube: 'YouTube', netflix: 'Netflix', spotify: 'Spotify', prime: 'Prime Video', disney: 'Disney+' }[x], '', x)).join('')}</div>`; const ms = [['camera', 'Câmera', 'camera', E.eu.pode.ver_camera], ['energia', 'Energia', 'energia', E.eu.pode.ver_energia], ['casa', 'Painel da casa', 'casa', true]].filter((x) => x[3]); if (a.acoes.includes('tirar_da_tela')) h += `<h2>Mostrar na TV</h2><div class="grade3">${ms.map(([k, n, i]) => b('mostrar', n, i, k)).join('')}</div>${e.tela ? `<button class="bt leve cheio" style="margin-top:10px" data-a="cmd" data-id="${a.id}" data-v="tirar_da_tela">Tirar da tela</button>` : ''}`; }
  if (!h && !liga) h = '<p class="fraca">Este aparelho só mostra o estado.</p>';
  abrirFolha(a.nome, `${h}<div style="margin-top:20px">${liga}</div>`, estadoTexto(a));
}
function formAparelho(ap, tipoIni) {
  const c = ap || {}, novo = !ap;
  abrirFolha(novo ? 'Cadastrar aparelho' : 'Editar aparelho', `<form id="fap"><label style="margin-top:0">Modelo da etiqueta<input name="modelo" maxlength="40" placeholder="Ex.: AR12, QN50, iCSee" value="${esc(c.modelo || (tipoIni === 'camera' ? 'iCSee' : ''))}"></label><div class="dica" id="dica" hidden></div>
<label>O que é<select name="tipo" ${novo ? '' : 'disabled'}>${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}" ${k === (c.tipo || tipoIni) ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Nome<input name="nome" required maxlength="40" placeholder="Ar do quarto" value="${esc(c.nome)}"></label><label>Cômodo<input name="comodo" maxlength="30" placeholder="Quarto" value="${esc(c.comodo)}"></label><label>Como conectar<select name="conexao"></select></label><div id="campos"></div><label>Potência em watts <span class="mini fraca">(está na etiqueta; serve para estimar o gasto)</span><input name="watts" type="number" min="0" max="15000" value="${c.watts ?? ''}"></label><p class="erro" role="alert"></p><button class="bt cheio">Salvar</button>${novo ? '' : `<button type="button" class="bt perigo cheio" style="margin-top:10px" data-a="delap" data-v="${c.id}" data-n="${esc(c.nome)}">Remover aparelho</button>${c.tipo === 'camera' ? '<p class="fraca mini">Remover a câmera apaga também as gravações dela.</p>' : ''}`}</form>`);
  const f = $('#fap'), campos = () => {
    const k = f.conexao.value, inp = (n, r, ph, v = '', t = 'text') => `<label>${r}<input name="${n}" type="${t}" placeholder="${ph}" value="${esc(v)}" autocomplete="off" autocapitalize="none"></label>`;
    $('#campos').innerHTML = k === 'samsung-tv' ? inp('ip', 'IP da TV <span class="mini fraca">(na TV: Rede, Status da rede)</span>', '192.168.0.20', c.ip) : k === 'home-assistant' ? inp('entidade', 'Nome no Home Assistant', 'climate.ar_do_quarto', c.entidade) + inp('entidadePotencia', 'Medidor de potência <span class="mini fraca">(opcional)</span>', 'sensor.ar_potencia', c.entidadePotencia) + (f.tipo.value === 'geladeira' ? inp('entidadePorta', 'Sensor da porta <span class="mini fraca">(opcional)</span>', 'binary_sensor.porta', c.entidadePorta) : '') : k === 'camera' ? inp('ip', 'IP da câmera <span class="mini fraca">(no app dela ou no roteador)</span>', '192.168.0.30', c.ip) + inp('usuario', 'Usuário', 'admin', c.usuario || 'admin') + inp('senha', 'Senha da câmera', novo ? '' : 'Deixe vazio para manter', '', 'password') + '<label>Jeito do vídeo<select name="jeito"><option value="icsee">iCSee</option><option value="icsee2">iCSee (segundo jeito)</option><option value="intelbras">Intelbras</option><option value="go2rtc">go2rtc</option></select></label>' : ''; if (f.jeito && c.jeito) f.jeito.value = c.jeito;
  }, conex = (pref) => { const t = f.tipo.value, l = t === 'camera' ? ['camera'] : t === 'tv' ? ['samsung-tv', 'home-assistant', 'simulado'] : ['home-assistant', 'simulado']; f.conexao.innerHTML = l.map((k) => `<option value="${k}">${CONEXOES[k].nome}</option>`).join(''); if (l.includes(pref)) f.conexao.value = pref; if (!f.watts.value || novo) f.watts.value = porModelo(f.modelo.value)?.watts ?? POTENCIA_PADRAO[t]; campos(); };
  const modelo = () => { const m = porModelo(f.modelo.value), d = $('#dica'); d.hidden = !m; if (m) { d.innerHTML = `<b>${esc(m.nome)}</b><br>${esc(m.dica)}`; if (novo) { f.tipo.value = m.tipo; conex(m.jeitos[0]); if (m.marca === 'Intelbras' && f.jeito) f.jeito.value = 'intelbras'; } } };
  f.tipo.onchange = () => conex(); f.conexao.onchange = campos; f.modelo.oninput = modelo; conex(c.conexao); modelo();
  f.onsubmit = async (ev) => { ev.preventDefault(); const v = Object.fromEntries(new FormData(f)), { modelo: md, tipo, nome, comodo, conexao, watts, ...config } = v; try { const r = await api('POST', '/api/aparelhos', { id: c.id, modelo: md, tipo: tipo || c.tipo, nome, comodo, conexao, watts: Number(watts), config }); folha.close(); E = await api('GET', '/api/inicio'); mostrar(); responder({ texto: r.erro ? `${nome} foi salvo, mas ainda não respondeu: ${r.erro}` : `${nome} cadastrado.` }); } catch (e) { $('.erro', f).textContent = e.message; } };
}
function formRotina(r = {}) {
  const passos = r.acoes?.length ? r.acoes : [{}], l = E.aparelhos.filter((a) => !['camera', 'geladeira'].includes(a.tipo));
  if (!l.length) return responder({ texto: 'Cadastre um aparelho primeiro.' });
  abrirFolha('Criar rotina', `<form id="frot"><label style="margin-top:0">Nome<input name="nome" required maxlength="40" placeholder="Modo cinema" value="${esc(r.nome)}"></label><label>Frase para ativar <span class="mini fraca">(vazio usa o nome)</span><input name="frase" maxlength="40" value="${esc(r.frase)}"></label><label>Horário <span class="mini fraca">(opcional)</span><input name="hora" type="time" value="${esc(r.hora)}"></label><fieldset class="dias"><legend>Dias <span class="mini fraca">(nenhum marcado vale todo dia)</span></legend>${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => `<label><input type="checkbox" name="dia" value="${i}" aria-label="${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][i]}" ${r.dias?.includes(i) ? 'checked' : ''}><span aria-hidden="true">${d}</span></label>`).join('')}</fieldset><h2>Passos</h2><div id="passos"></div><button type="button" class="bt leve cheio" data-a="passo" style="margin-top:10px">${ic('mais')}Outro passo</button><p class="erro" role="alert"></p><button class="bt cheio">Salvar rotina</button></form>`);
  const add = (p = {}) => { const d = document.createElement('div'); d.className = 'cartao'; d.innerHTML = `<select name="ap" aria-label="Aparelho" class="op" style="width:100%">${l.map((a) => `<option value="${a.id}" ${a.id === p.aparelhoId ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select><div class="fila" style="margin-top:8px"><select name="ac" aria-label="Ação" class="op"></select><span class="val"></span></div>`; $('#passos').append(d); const s = $('[name=ap]', d), k = $('[name=ac]', d), val = () => { const g = ACOES[l.find((a) => a.id === s.value).tipo][k.value].valor; $('.val', d).innerHTML = !g ? '' : g.tipo === 'num' ? `<input name="va" class="op" style="width:100%" type="number" aria-label="Valor" min="${g.min}" max="${g.max}" value="${p.valor ?? (g.un ? 23 : 2)}">` : `<select name="va" class="op" style="width:100%" aria-label="Valor">${g.valores.map((v) => `<option ${v === p.valor ? 'selected' : ''}>${v}</option>`).join('')}</select>`; $('.val', d).hidden = !g; }, ac = () => { k.innerHTML = Object.keys(ACOES[l.find((a) => a.id === s.value).tipo]).map((x) => `<option value="${x}" ${x === p.acao ? 'selected' : ''}>${ROT[x]}</option>`).join(''); val(); }; s.onchange = ac; k.onchange = val; ac(); };
  passos.forEach(add); dados.addPasso = add;
  $('#frot').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target; try { await api('POST', '/api/rotinas', { nome: f.elements.nome.value, frase: f.elements.frase.value || null, hora: f.elements.hora.value || null, dias: [...f.querySelectorAll('[name=dia]:checked')].map((x) => Number(x.value)), ...(r.sugestao ? { sugestao: r.sugestao } : {}), acoes: [...$('#passos').children].map((d) => { const v = $('[name=va]', d); return { aparelhoId: $('[name=ap]', d).value, acao: $('[name=ac]', d).value, ...(v ? { valor: v.type === 'number' ? Number(v.value) : v.value } : {}) }; }) }); folha.close(); E = await api('GET', '/api/inicio'); aba = 'rotinas'; abas(); mostrar(); } catch (e) { $('.erro', f).textContent = e.message; } };
}
function formConvite() {
  abrirFolha('Convidar alguém', `<form id="fcv"><label style="margin-top:0">Tipo de acesso<select name="papel"><option value="morador">Morador: usa tudo da casa</option><option value="visitante">Visitante: TV, luz e ar, por alguns dias</option><option value="crianca">Criança: TV e luz, das 7h às 21h</option><option value="leitura">Só ver: não mexe em nada</option><option value="dono">Dono: controla também pessoas e câmera</option></select></label><label id="ldias" hidden>Por quantos dias<input name="dias" type="number" min="1" max="30" value="2"></label><label class="marca" id="lcam"><input type="checkbox" name="camera">Pode ver a câmera e as gravações</label><p class="erro" role="alert"></p><button class="bt cheio">Gerar convite</button></form>`);
  const f = $('#fcv'); f.papel.onchange = () => { $('#ldias').hidden = f.papel.value !== 'visitante'; $('#lcam').hidden = f.papel.value !== 'morador'; };
  f.onsubmit = async (ev) => { ev.preventDefault(); try { const r = await api('POST', '/api/pessoas/convidar', { papel: f.papel.value, dias: Number(f.dias.value), camera: f.camera.checked }); abrirFolha('Convite pronto', `<p>Vale 24 horas e só pode ser usado uma vez. Mande só para a pessoa.</p><code>${esc(r.link)}</code><button class="bt cheio" style="margin-top:14px" data-a="partilhar" data-v="${esc(r.link)}">Enviar convite</button>`); } catch (e) { $('.erro', f).textContent = e.message; } };
}

/** Por que ela está com a voz do celular, se está. */
const caida = () => { const x = vozCaiu || E.vozCaiu; return x ? `<p class="mini erro" role="status">Usando a voz do celular desde ${new Date(x.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. ${esc(x.porque)}</p>` : ''; };
function ajustesDeVoz() {
  const v = ajVoz(), l = vozesDoAparelho(), faixa = (k, n, min, max) => `<label>${n}<input type="range" name="${k}" min="${min}" max="${max}" step="0.05" value="${v[k] || 1}"></label>`;
  return `<h2>Voz</h2><form id="fvoz" class="cartao" style="margin-top:0">`
    + (E.vozNatural ? `<label class="marca" style="margin-top:0"><input type="checkbox" name="natural" ${v.natural !== false ? 'checked' : ''}>Voz natural (ElevenLabs)</label><label>Qual voz<select name="id"><option value="">Padrão</option></select></label>${caida()}` : '<p class="fraca mini">Para uma voz natural, coloque a chave ELEVENLABS_API_KEY no arquivo .env.</p>')
    + `<label>Voz do celular<select name="voz"><option value="">A melhor disponível</option>${l.map((x) => `<option value="${esc(x.name)}" ${x.name === v.voz ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>${faixa('ritmo', 'Velocidade', 0.8, 1.3)}${faixa('tom', 'Tom', 0.6, 1.4)}<label class="marca"><input type="checkbox" name="continuar" ${continua() ? 'checked' : ''}>Depois de um pedido, ouvir o próximo sem dizer o nome</label><label>Quanto silêncio encerra a conversa<select name="janela">${[...new Set([5, 8, 12, 20, janelaDe()])].sort((a, b) => a - b).map((n) => `<option value="${n}" ${n === janelaDe() ? 'selected' : ''}>${n} segundos</option>`).join('')}</select></label><p class="fraca mini">Para encerrar na hora, diga "obrigado", "só isso" ou "pode parar". Com a TV ligada, o som dela pode virar pedido: use menos segundos.</p><button type="button" class="bt cheio" data-a="voztestar">Ouvir a voz</button></form>`;
}
function ligarAjustesDeVoz() {
  const f = $('#fvoz'); if (!f) return;
  f.addEventListener('submit', (e) => e.preventDefault());
  f.addEventListener('change', () => porAjVoz({ voz: f.elements.voz.value, ritmo: Number(f.elements.ritmo.value), tom: Number(f.elements.tom.value), continuar: f.elements.continuar.checked, janela: Number(f.elements.janela.value), ...(f.elements.natural ? { natural: f.elements.natural.checked, id: f.elements.id.value } : {}) }) || contarVoz());
  if (E.vozNatural) api('GET', '/api/vozes').then((r) => { const s = f.elements.id; for (const x of r.vozes) s.add(new Option(x.nome, x.id, false, x.id === ajVoz().id)); }).catch((e) => responder({ texto: e.message }));
}
// ------------------------------------------------------------------ o que aprendi: perguntas e respostas gerais, só de quem está usando
const ORIGEM = { gemini: 'Veio da IA (Gemini). Pode estar errada', claude: 'Veio da IA (Claude). Pode estar errada', wikipedia: 'Veio da Wikipédia', pessoa: 'Você ensinou' };
async function telaAprendi(busca = '') {
  const a = dados.aprendi = await api('GET', `/api/aprendi?busca=${encodeURIComponent(busca)}`), bt = (acao, v, n, x = '') => `<button class="op ${x}" data-a="${acao}" data-v="${esc(v)}">${n}</button>`;
  abrirFolha('O que aprendi', `<p class="mini fraca">Quando eu não sei uma pergunta geral e a IA ou a Wikipédia responde, eu guardo aqui, só para você, e na próxima respondo na hora. Nada da casa entra, e isto nunca liga nem desliga nada.</p><p class="erro mini" id="aprerro" role="alert"></p>
    ${a.faltou.length ? `<h2>Não soube responder</h2><ul class="lista">${a.faltou.map((x) => `<li style="display:block"><b>${esc(x.pergunta)}</b>${x.vezes > 1 ? ` <span class="fraca mini">${x.vezes} vezes</span>` : ''}<div class="fila" style="margin-top:10px">${bt('aprmudar', x.id, 'Ensinar')}${a.temIA ? bt('aprperguntar', x.id, 'Perguntar à IA') : ''}${bt('aprapagar', x.id, 'Apagar')}</div></li>`).join('')}</ul>` : ''}
    <h2>Já sei responder${a.total ? `: ${a.total}` : ''}</h2>${a.total > 8 || busca ? `<form id="aprbusca"><label>Procurar<input name="t" value="${esc(busca)}" autocomplete="off"></label></form>` : ''}${a.itens.length ? `<ul class="lista">${a.itens.map((x) => `<li style="display:block"><b>${esc(x.pergunta)}</b><p style="margin:4px 0">${esc(x.resposta)}</p><p class="fraca mini" style="margin:0">${ORIGEM[x.de] || ''}, ${quandoDia(x.em)}${x.vezes ? `. Usei ${x.vezes} ${x.vezes === 1 ? 'vez' : 'vezes'}` : ''}${x.jeitos.length ? `. Também vale para: ${x.jeitos.map((j) => `"${esc(j)}"`).join(', ')}` : ''}${x.fontes?.length ? `. Fontes: ${x.fontes.map(fonte).join(', ')}` : ''}</p><div class="fila" style="margin-top:10px">${bt('aprmudar', x.id, 'Corrigir')}${bt('aprapagar', x.id, 'Apagar')}</div></li>`).join('')}</ul>` : `<p class="fraca">${busca ? 'Nada com essas palavras.' : 'Nada ainda.'}</p>`}
    <button class="bt leve cheio" style="margin-top:14px" data-a="aprligar" data-v="${a.ligado ? 0 : 1}">${a.ligado ? 'Parar de aprender respostas' : 'Voltar a aprender respostas'}</button>${a.total || a.faltou.length ? '<button class="bt perigo cheio" style="margin-top:10px" data-a="aprapagar" data-v="">Apagar tudo</button>' : ''}`);
  $('#aprbusca')?.addEventListener('submit', (e) => { e.preventDefault(); tentar(() => telaAprendi(e.target.t.value)); });
}
function telaEnsinar(id) {
  const x = [...dados.aprendi.itens, ...dados.aprendi.faltou].find((y) => y.id === id); if (!x) return;
  abrirFolha(x.resposta ? 'Corrigir' : 'Ensinar', `<form id="aprform"><p><b>${esc(x.pergunta)}</b></p><label>O que eu devo responder<textarea name="r" rows="5" maxlength="600" required>${esc(x.resposta || '')}</textarea></label><p class="erro mini" role="alert"></p><button class="bt cheio">Salvar</button><button type="button" class="bt leve cheio" style="margin-top:10px" data-a="aprendi">Voltar</button></form>`);
  $('#aprform').addEventListener('submit', async (e) => { e.preventDefault(); try { await api('POST', '/api/aprendi/ensinar', { id, resposta: e.target.r.value }); telaAprendi(); } catch (er) { $('#aprform .erro').textContent = er.message; } });
}
// ------------------------------------------------------------------ quem está falando: só um palpite, para chamar pelo nome
let quemFala = null, quemAntes = null; // { nome, ritmo, eu, ate }: só na memória, some em 5 minutos
const quemVale = () => !!(E?.quem?.ligado && ajVoz().quem && !globalThis.CASA_API), quemAgora = () => (quemVale() && quemFala?.ate > Date.now() ? quemFala : null);
const RITMO = { devagar: 0.85, normal: 1, rapido: 1.15 }, FALTA = { curta: 'Ficou curto. Leia a frase inteira.', baixa: 'Quase não ouvi. Fale mais perto.', ruido: 'Tem muito barulho em volta. Tente num lugar mais quieto.' };
function ajustesDeQuem() {
  const q = E.quem; if (!q?.ligado || globalThis.CASA_API) return '';
  return `<h2>Quem está falando</h2><div class="cartao" style="margin-top:0"><p style="margin-top:0">${q.cadastrada ? `Sua voz está cadastrada. Quando eu reconhecer, chamo você de <b>${esc(q.apelido || E.eu.nome)}</b>.` : 'Cadastre a sua voz e eu tento chamar você pelo nome, mesmo no aparelho de outra pessoa da casa.'}</p><p class="fraca mini">É só um palpite: não dá acesso a nada nem confirma nada.</p><label class="marca"><input type="checkbox" id="quemaqui" ${ajVoz().quem ? 'checked' : ''}>Tentar reconhecer neste aparelho</label>${ajVoz().quem ? `<p class="fraca mini">${jeito({ transcricao: E.transcricao, celular: ehCelular(), falhou: ajVoz().quemFalhou }) === 'nao' ? 'Aqui o microfone só atende um de cada vez, então não reconheço durante o pedido. Use o botão "Quem está falando?": vale por 5 minutos.' : 'Funciona quando você toca no microfone para falar. Chamando pelo nome, sem tocar, use antes o botão "Quem está falando?": vale por 5 minutos.'}</p>` : ''}<div class="fila"><button class="bt leve" data-a="quemnovo">${q.cadastrada ? 'Gravar de novo' : 'Cadastrar minha voz'}</button>${q.cadastrada ? '<button class="bt perigo" data-a="quemapagar" aria-label="Apagar minha voz">Apagar</button>' : ''}</div>${ajVoz().quem ? '<button class="bt leve cheio" style="margin-top:10px" data-a="quemsou">Quem está falando?</button>' : ''}</div>`;
}
/** Manda só o resumo numérico. Qualquer problema vale como "não sei": o pedido nunca espera nem falha por isso. */
async function palpitar(resumo) {
  if (!resumo?.v) return null; let q = null; try { q = (await api('POST', '/api/quem/palpite', { amostra: resumo.v })).quem; } catch { /* não sei */ }
  return quemFala = q && { ...q, ate: Date.now() + 300000 };
}
const logo = (p, ms = 1500) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(r, ms, null))]);
/** Grava uma frase com a escuta pelo nome parada, para as duas não brigarem pelo microfone. */
async function ouvirVoz(aoNivel) {
  const viva = escuta?.ligada; escuta?.calar('gravar'); if (viva) await new Promise((r) => setTimeout(r, 400));
  try { return await resumoDe(await (await gravar({ aoNivel, min: 2500 })).som); } catch (e) { throw e.name === 'NotAllowedError' ? new Error('Libere o microfone para eu ouvir.') : new Error('Não consegui gravar neste aparelho.'); } finally { escuta?.voltar('gravar'); }
}
const FRASES_VOZ = ['Jarvis, liga a luz da sala e abaixa o volume da televisão', 'Que horas começa a chover amanhã de tarde', 'Coloca o ar do quarto em vinte e três graus', 'Quanto a gente gastou de energia essa semana', 'Me ajuda a fazer um bolo de cenoura com chocolate', 'Desliga tudo e boa noite, até amanhã cedo'].slice(0, AMOSTRAS);
function formQuem() {
  abrirFolha('Cadastrar minha voz', `<form id="fquem"><p>Você vai ler ${AMOSTRAS} frases. Este aparelho transforma a sua voz em ${TAMANHO} números. Só eles são guardados, com o nome e o ritmo escolhidos abaixo.</p><ul class="mini" style="padding-left:20px"><li>O som não é guardado nem enviado. Os números ficam cifrados na central da casa e fora da cópia de segurança.</li><li>Quem usar a casa pode ver o seu nome quando eu achar que é você falando.</li><li>É dado biométrico. Você apaga quando quiser, aqui mesmo, e continua usando tudo normalmente.</li><li>Eu erro. Por isso a voz nunca libera nem confirma nada.</li><li>Só a sua voz: não grave outra pessoa, nem criança.</li></ul><label>Como quer ser chamado<input name="apelido" required maxlength="40" value="${esc(E.quem.apelido || E.eu.nome)}"></label><label>Quando for você, falar<select name="ritmo">${[['normal', 'No ritmo normal'], ['devagar', 'Mais devagar'], ['rapido', 'Mais rápido']].map(([k, n]) => `<option value="${k}" ${k === E.quem.ritmo ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="marca"><input type="checkbox" name="aceite" required>Li e aceito guardar o resumo da minha voz para isso</label><p class="erro" role="alert"></p><button class="bt cheio">Começar</button></form>`);
  $('#fquem').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target, d = { apelido: f.apelido.value, ritmo: f.ritmo.value, aceite: f.aceite.checked }; try { await api('POST', '/api/quem/comecar'); lerFrases(d); } catch (e) { $('.erro', f).textContent = e.message; } };
}
function lerFrases(d) {
  const amostras = [], tela = (erro = '') => { const i = amostras.length; abrirFolha('Cadastrar minha voz', `<div id="lequem"><p class="fraca" style="margin-top:0">Frase ${i + 1} de ${AMOSTRAS}. Toque em gravar e leia no seu jeito normal de falar.</p><p class="lefrase">${esc(FRASES_VOZ[i])}</p><div class="medida"><i style="width:0"></i></div><p class="erro" role="alert">${esc(erro)}</p><button class="bt cheio" data-a="quemgrava">Gravar</button></div>`); };
  dados.quemGrava = async (el) => {
    el.disabled = true; el.textContent = 'Ouvindo'; const barra = $('#lequem .medida i'); let r; calarVoz(); try { r = await ouvirVoz((n) => { barra.style.width = `${n * 100}%`; }); } catch (e) { if ($('#lequem') && folha.open) tela(e.message); return; }
    if (!$('#lequem') || !folha.open) return void (amostras.length = 0); if (!r.v) return tela(FALTA[r.falta]); amostras.push(r.v); if (amostras.length < AMOSTRAS) return tela();
    $('#lequem').innerHTML = '<p class="fraca">Guardando</p>'; try { E.quem = await api('POST', '/api/quem/cadastrar', { ...d, amostras }); porAjVoz({ quem: true }); folha.close(); mostrar(); responder({ texto: `Pronto, ${E.quem.apelido}. Vou tentar reconhecer a sua voz neste aparelho.` }); } catch (e) { amostras.length = 0; tela(e.message); }
  }; tela();
}
// ------------------------------------------------------------------ conversa
let falaT, porVoz = false, historico = [], historicoEm = 0;
const ajVoz = () => { try { return JSON.parse(localStorage.voz || '{}'); } catch { return {}; } };
/** Conversa sem repetir o nome. Vem ligada; quem salvou esta tela antes de existir o tempo de espera também começa com ela ligada. */
const continua = () => { const v = ajVoz(); return !v.janela || !!v.continuar; }, janelaDe = () => Math.min(30, Math.max(4, Number(ajVoz().janela) || 8));
const porAjVoz = (x) => { try { localStorage.voz = JSON.stringify({ ...ajVoz(), ...x }); } catch { /* só nesta visita */ } };
function responder(r, disse = '') {
  clearTimeout(falaT); const p = r.pendencia, seguro = (u) => /^https:\/\/(open\.spotify\.com|music\.youtube\.com|duckduckgo\.com)\//.test(u);
  fala.innerHTML = `<button class="fecha" data-a="calar" aria-label="Fechar">${ic('x')}</button>${anteriores(disse)}${disse ? `<p class="disse">${esc(disse)}</p>` : ''}<p>${esc(r.texto)}</p>${p?.oque.length > 1 ? `<ul>${p.oque.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${p ? `<div class="fila"><button class="op forte" data-a="confirmar" data-v="${p.id}">Confirmar</button><button class="op" data-a="calar">Cancelar</button></div>` : ''}${r.opcoes?.length ? `<div class="fila">${r.opcoes.map((o) => `<button class="op" data-a="dizer" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>` : ''}${r.links?.length ? `<div class="fila">${r.links.filter((l) => seguro(l.url)).map((l) => `<a class="op forte" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.nome)}</a>`).join('')}</div>` : ''}${r.fontes?.length ? `<p class="mini">Fontes: ${r.fontes.map(fonte).join(', ')}</p>` : ''}${r.sugestoes?.length ? `<div class="fila sug">${r.sugestoes.map((o) => `<button class="op" data-a="dizer" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>` : ''}`;
  if (r.esqueceu) historico = []; else if (disse && r.texto !== '...') { historico = [...historico, { disse, texto: r.texto }].slice(-4); historicoEm = Date.now(); }
  fala.hidden = false; setTimeout(() => { fala.scrollTop = 0; }, 0); if (folha.open && !p) folha.append(fala); else if (folha.open && p) { folha.close(); document.body.append(fala); } else document.body.append(fala);
  if (!p && !r.opcoes?.length && !r.links?.length && !r.fontes?.length) falaT = setTimeout(() => { fala.hidden = true; }, r.sugestoes?.length ? 20000 : 9000); else if (p) falaT = setTimeout(() => { fala.hidden = true; }, p.vence * 1000);
  if (r.texto === '...') return void (disse === 'Estou ouvindo' ? rosto.ouvir() : rosto.pensar()); if (!porVoz) rosto.dizer(r.texto); // por voz, a boca só mexe quando o som começa
  const q = disse && r.quem; if (q !== undefined && q !== '') fala.insertAdjacentHTML('afterbegin', `<p class="disse">${q ? `Parece ${esc(q.nome)} falando` : 'Não sei quem falou'}</p>`);
  if (porVoz) falarAlto(r.texto, { seguir: (!!disse || !!r.segue) && !r.tchau && (continua() || !!r.opcoes || /\?$/.test(r.texto)), pendente: !!p });
}
/** Turnos anteriores, apagados, para não perder o fio da conversa. */
function anteriores(disse) {
  if (Date.now() - historicoEm > 600000) historico = [];
  return disse && historico.length ? `<div class="ant">${historico.slice(-1).map((h) => `<p class="disse">${esc(h.disse)}</p><p>${esc(h.texto)}</p>`).join('')}</div>` : '';
}
// ------------------------------------------------------------------ cena: as bolinhas montam cada passo
let cena = null, sono = null; const quadroCena = $('.cena', jarvis);
const relogio = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const faltaDe = (t) => `Cancelar ${relogio(Math.max(0, (t.fim - Date.now()) / 1000))} (${t.nome})`;
function abrirCena(c, { passo = 0, tarefa = null } = {}) {
  c = validarCena(c); if (!c) return; if (cena) fecharCena(); cena = { ...c, tarefa, i: 0, mudo: false, tempo: null, tv: null, vez: 0, saiDoPalco: !document.body.classList.contains('palco') }; clearTimeout(falaT); fala.hidden = true; if (folha.open) folha.close();
  if (aba !== 'casa') { aba = 'casa'; abas(); mostrar(); } entrarNoPalco(); document.body.classList.add('emcena'); quadroCena.hidden = false; liberarSom(); navigator.wakeLock?.request('screen').then((w) => { if (cena) sono = w; else w.release(); }).catch(() => {}); passoCena(Math.min(passo, c.passos.length - 1));
}
function fecharCena() { if (!cena) return; if (cena.tv) api('POST', '/api/cena/fechar').catch(() => {}); clearInterval(cena.tempo?.bate); clearTimeout(cena.anda); const sai = cena.saiDoPalco; cena = null; sono?.release?.().catch(() => {}); sono = null; calarVoz(); rosto.calar(); rosto.formar(null); quadroCena.hidden = true; document.body.classList.remove('emcena'); if (sai) sairDoPalco(); }
function pintarCena() {
  const p = cena.passos[cena.i], n = cena.passos.length, t = cena.tempo;
  quadroCena.innerHTML = `<p class="onde">${esc(cena.titulo)}, passo ${cena.i + 1} de ${n}</p><div class="trilho" aria-hidden="true">${cena.passos.map((_, k) => `<i class="${k <= cena.i ? 'foi' : ''}"></i>`).join('')}</div><h2>${esc(p.texto)}</h2><p class="dito" aria-live="polite">${esc(p.fala)}</p>${t || p.minutos ? `<button class="bt leve cheio" data-a="cenatempo">${ic('rotinas')}<span id="falta">${t ? esc(faltaDe(t)) : `Marcar ${n1(p.minutos)} ${p.minutos > 1 ? 'minutos' : 'minuto'}`}</span></button>` : ''}<div class="fila"><button class="bt leve" data-a="cenavai" data-v="-1" ${cena.i ? '' : 'disabled'}>Voltar</button><button class="bt leve" data-a="cenavai" data-v="0">Repetir</button><button class="bt forte" data-a="cenavai" data-v="1">${cena.i === n - 1 ? 'Terminar' : 'Próximo'}</button></div><button class="mudo" data-a="cenamudo" aria-pressed="${cena.mudo}">${cena.mudo ? 'Ligar a voz' : 'Tirar a voz'}</button>${botoesTv()}`;
}
// A mesma cena na TV: o celular manda o passo e o tempo; quem desenha lá é a central.
const tvsDaCena = () => E.aparelhos.filter((a) => a.tipo === 'tv' && a.acoes.includes('mostrar')).slice(0, 3);
function botoesTv() { const l = tvsDaCena(), t = cena.tv; return (t ? `<button class="mudo" data-a="cenatv" ${t.abrindo ? 'disabled' : ''}>${t.abrindo ? 'Abrindo na TV...' : 'Tirar da TV'}</button>` : l.map((a) => `<button class="mudo" data-a="cenatv" data-v="${a.id}">${l.length > 1 ? `Ver em ${esc(a.nome)}` : 'Ver na TV'}</button>`).join('')) + (cena.avisoTv ? `<p class="mini" role="status">${esc(cena.avisoTv)}</p>` : ''); }
const ondeCena = (c) => ({ passo: c.i, tempo: c.tempo ? { passo: c.tempo.passo, falta: Math.max(0, c.tempo.fim - Date.now()) } : null });
async function cenaNaTv(id) {
  const c = cena; if (c.tv) { if (c.tv.abrindo) return; c.tv = null; c.avisoTv = ''; pintarCena(); return void api('POST', '/api/cena/fechar').catch(() => {}); }
  if (!id) return; c.tv = { id, abrindo: true }; c.avisoTv = ''; pintarCena(); const { titulo, passos } = c;
  try { const r = await api('POST', '/api/cena/mostrar', { aparelhoId: id, cena: { titulo, passos }, ...ondeCena(c) }), x = r.resultados[0]; if (cena !== c) return; aplicar(r); c.tv = r.naTv ? { id } : null; c.avisoTv = x.status === 'confirmado' ? '' : r.texto; globalThis.CASA_NATV?.(); } catch (e) { c.tv = null; c.avisoTv = e.message; }
  if (cena === c) { pintarCena(); passarParaTv(); }
}
/** Leva o passo de agora para a TV. Sem resposta, a receita segue no celular. */
function passarParaTv() {
  const c = cena; if (!c?.tv) return; api('POST', '/api/cena/passo', { ...ondeCena(c), vez: ++c.vez }).then((r) => { if (cena !== c || !c.tv || c.tv.abrindo) return; if (!r.naTv) { c.tv = null; c.avisoTv = 'Saiu da TV.'; pintarCena(); } else globalThis.CASA_NATV?.(); }).catch(() => {});
}
function passoCena(i) {
  if (!cena) return; const ondeParou = (x) => { if (cena.tarefa) api('POST', '/api/tarefa/passo', { id: cena.tarefa, ...x }).catch(() => {}); }; // "continua de onde paramos"
  if (i >= cena.passos.length) { ondeParou({ fim: true }); fecharCena(); return responder({ texto: 'Pronto, terminamos.' }); }
  clearTimeout(cena.anda); fala.hidden = true; i = Math.max(0, i); if (i !== cena.i) ondeParou({ passo: i }); cena.i = i; const p = cena.passos[cena.i]; rosto.formar(p.forma, p.icone); pintarCena(); passarParaTv(); falarNaCena(p.fala, p.segue);
}
function falarNaCena(t, segue = false) {
  const c = cena, i = c.i, t0 = Date.now(), fim = () => { if (segue && cena === c && c.i === i) c.anda = setTimeout(() => cena === c && c.i === i && passoCena(i + 1), Math.max(900, 1200 + t.length * 45 - (Date.now() - t0))); }; // sem voz no aparelho, dá tempo de ler
  if (c.mudo) { calarVoz(); rosto.dizer(t); if (segue) fim(); return; } falarAlto(t, { seguir: !segue, fim });
}
/** Marca o tempo do passo. O anel em volta acende conforme o tempo passa. */
function marcarTempo() {
  const c = cena, p = c.passos[c.i]; if (c.tempo) { clearInterval(c.tempo.bate); c.tempo = null; rosto.progresso(null); pintarCena(); passarParaTv(); return; } if (!p.minutos) return;
  const total = p.minutos * 60000, t = c.tempo = { fim: Date.now() + total, nome: p.texto, passo: c.i }; t.bate = setInterval(() => {
    const falta = t.fim - Date.now(), e = $('#falta', quadroCena); if (e) e.textContent = faltaDe(t); rosto.progresso(1 - Math.max(0, falta) / total);
    if (falta > 0) return; clearInterval(t.bate); c.tempo = null; rosto.progresso(null); sinal([660, 990, 660, 990]); pintarCena(); clearTimeout(c.anda); falarNaCena(`Deu o tempo: ${t.nome}.`);
  }, 500); rosto.progresso(0); pintarCena(); passarParaTv();
}
/** Fala ou texto durante a cena. true = resolvido aqui, sem ir ao servidor. */
function naCena(t) {
  const x = cena && comandoCena(t, cena, cena.i); if (!x) return false; clearTimeout(cena.anda);
  if (x.tv !== undefined) { const l = tvsDaCena(); if (x.tv !== !!cena.tv) cenaNaTv(l.length === 1 ? l[0].id : null); if (x.tv && !cena.tv) falarNaCena(l.length ? 'Em qual TV? Toque no nome dela aqui na tela.' : 'Não tem TV que você possa usar por aqui.'); else falarNaCena(cena.passos[cena.i].fala, cena.passos[cena.i].segue); }
  else if (x.fecha) fecharCena(); else if (x.para !== undefined) passoCena(x.para); else if (x.vai !== undefined) passoCena(cena.i + x.vai); else if (x.tempo) { if (!cena.tempo) marcarTempo(); falarNaCena('Tempo marcado.'); }
  else if (x.falta) falarNaCena(cena.tempo ? `Faltam ${Math.ceil((cena.tempo.fim - Date.now()) / 60000)} minutos.` : 'Nenhum tempo marcado.'); else if (x.resposta) falarNaCena(x.resposta); return true;
}
const FORMA_DE = { tv: 'tv', ar: 'ar', luz: 'lampada', tomada: 'tomada', geladeira: 'geladeira' }; let volta = null;
let despe = null;
/** O rosto mostra quem respondeu e com que humor; depois de um tempo volta ao normal. A Casa é o próprio rosto, sem objeto ao lado. */
function vestirRosto(r) {
  clearTimeout(despe); rosto.humor(r.humor || 'neutro'); rosto.agente(r.agente && r.agente.id !== 'casa' ? r.agente : null);
  despe = setTimeout(() => { rosto.humor('neutro'); despe = setTimeout(() => rosto.agente(null), 12000); }, Math.max(6000, String(r.texto || '').length * 75));
}
/** Numa resposta comum, o rosto monta por uns segundos o aparelho, ou o assunto da conversa. */
function espiar(r, frase = '') {
  if (cena || aba !== 'casa') return; const l = (r.resultados || []).filter((x) => ['confirmado', 'enviado'].includes(x.status)), f = l.length === 1 ? FORMA_DE[E?.aparelhos.find((a) => a.id === l[0].aparelhoId)?.tipo] : r.forma || (r.resultados || r.pendencia || r.opcoes?.length || !['neutro', 'feliz'].includes(r.humor || 'neutro') ? '' : formaDaFala(frase) || formaDaFala(String(r.texto || '').slice(0, 160)));
  if (!f) return; clearTimeout(volta); rosto.formar(f); volta = setTimeout(() => { if (!cena) rosto.formar(null); }, 6500);
}
// ------------------------------------------------------------------ voz
const falavel = (t) => String(t).replace(/°C?/g, ' graus').replace(/kWh/g, 'quilowatt-hora').replace(/: /g, ', ').replace(/WindFree/g, 'uind fri');
/** As vozes "naturais" ou de rede costumam soar melhor que a padrão. */
const vozesDoAparelho = () => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter((v) => /^pt/i.test(v.lang)).sort((a, b) => nota(b) - nota(a));
const nota = (v) => (/pt[-_]br/i.test(v.lang) ? 4 : 0) + (/natural|neural/i.test(v.name) ? 3 : 0) + (/network|online|enhanced|premium/i.test(v.name) || v.localService === false ? 1 : 0);
let som = null, tocando = null, vez = 0;
function liberarSom() { try { som ||= new (window.AudioContext || window.webkitAudioContext)(); som.resume(); } catch { /* sem áudio */ } if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance('')); }
function calarVoz() { vez++; try { tocando?.stop(); } catch { /* já parou */ } tocando = null; globalThis.speechSynthesis?.cancel(); escuta?.voltar('fala'); }
/** Frases curtas, para a primeira sair logo e as outras chegarem enquanto ela fala. */
function emPartes(t) {
  const l = []; for (const f of t.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý0-9"“])/)) for (let x = f; x;) { const c = x.length <= 300 ? x.length : Math.max(80, x.lastIndexOf(' ', 300)), y = x.slice(0, c).trim(); x = x.slice(c).trim(); if (l.length && (l.at(-1).length < 40 || (l.length > 1 && l.at(-1).length + y.length < 220))) l[l.length - 1] += ` ${y}`; else l.push(y); } return l;
}
let vozCaiu = null, avisouVoz = false; // { em, porque }: por que a voz natural parou, para os Ajustes
const comLimite = (p, ms) => Promise.race([p, new Promise((_, no) => { setTimeout(no, ms, new Error('A voz natural demorou demais.')); })]);
async function falarAlto(texto, { seguir = false, pendente = false, fim = null } = {}) {
  calarVoz(); const minha = vez, viva = escuta?.ligada || escuta?.atento || (seguir && toqueVale()), t = falavel(texto), v = ajVoz(); let relogio, acabou = false, partes = emPartes(t);
  const volta = () => { if (acabou || minha !== vez) return; acabou = true; clearTimeout(relogio); rosto.calar(); if (viva) criaEscuta().voltar('fala', seguir && !pendente); fim?.(); };
  const vigia = (x) => { clearTimeout(relogio); relogio = setTimeout(volta, 4000 + x.length * 110); }; // se o aviso de "terminei" não vier. Só conta depois que o som começa: antes disso o microfone abriria e ela se ouviria
  if (viva) criaEscuta().calar('fala'); if (!t) return volta();
  if (E?.vozNatural && v.natural !== false && som) {
    contarVoz(); const pedir = (x) => comLimite(api('POST', '/api/falar', { texto: x, voz: v.id }).then((r) => som.decodeAudioData(Uint8Array.from(atob(r.audio), (c) => c.charCodeAt(0)).buffer)), 9000); let proxima = pedir(partes[0]);
    try {
      while (partes.length) {
        const buf = await proxima; if (minha !== vez) return; vozCaiu = null; if (partes[1]) { proxima = pedir(partes[1]); proxima.catch(() => {}); }
        await new Promise((ok) => { const f = som.createBufferSource(); f.buffer = buf; f.connect(som.destination); f.onended = ok; tocando = f; vigia(partes[0]); rosto.dizer(partes[0]); f.start(); }); clearTimeout(relogio); if (minha !== vez) return; partes = partes.slice(1);
      }
      return volta();
    } catch (e) { if (minha !== vez) return; vozCaiu = { em: Date.now(), porque: e.message }; if (!avisouVoz && E.eu.papel === 'dono' && !fala.hidden) { avisouVoz = true; fala.insertAdjacentHTML('beforeend', `<p class="mini fraca">Voz do celular: ${esc(e.message)}</p>`); } /* segue com a voz do celular, do ponto em que parou */ }
  }
  if (!('speechSynthesis' in window)) return volta();
  const resto = partes.join(' '), s = new SpeechSynthesisUtterance(resto), l = vozesDoAparelho(); vigia(resto);
  s.lang = 'pt-BR'; s.voice = l.find((x) => x.name === v.voz) || l[0] || null; s.rate = (v.ritmo || 1) * (RITMO[quemAgora()?.ritmo] || 1); s.pitch = v.tom || 1;
  s.onstart = () => rosto.dizer(resto); s.onboundary = (ev) => rosto.marca(ev.charIndex); s.onend = s.onerror = volta; speechSynthesis.speak(s);
}
/** A escolha da voz natural mora também na central: a escuta em segundo plano fala com a mesma. */
let contou = '';
function contarVoz() { const v = ajVoz(), x = JSON.stringify({ id: v.id || '', natural: v.natural !== false }); if (!E?.vozNatural || x === contou || globalThis.CASA_API) return; contou = x; api('POST', '/api/voz/escolha', JSON.parse(x)).catch(() => { contou = ''; }); }
function aplicar(r) { for (const x of r.resultados || []) { const a = E.aparelhos.find((y) => y.id === x.aparelhoId); if (a && x.estado) { a.estado = x.estado; a.fora = false; } else if (a && x.status === 'falhou') a.fora = true; } }
let pedido = 0, esperando = 0; // o número do último pedido, e o que ainda não respondeu
async function dizer(t, ouvida = false, palpite = null) {
  t = t.trim(); if (!t) return; if (quemVale() && /^(voce )?(sabe )?quem (e que )?(ta|esta) falando$/.test(limpar(t))) return tentar(A.quemsou); $('#frase').value = ''; $('#mic').innerHTML = ic('mic'); if (naCena(t)) return void (fala.hidden = true); if (cala(t, E?.nome)) return calarTudo(); const n = ++pedido, troca = !!esperando; esperando = n; if (cena) { clearTimeout(cena.anda); calarVoz(); } responder({ texto: '...' }, t); clearTimeout(falaT); const demora = setTimeout(() => { if (n === pedido && porVoz) falarAlto('Deixa eu ver.', { fim: () => { if (esperando === n) rosto.pensar(); } }); }, 700), chegou = () => { clearTimeout(demora); if (esperando === n) esperando = 0; return n === pedido; }; const f = fechou, tchau = porVoz && encerra(t, E.nome) /* "obrigado" dito no botão: responde e não segue ouvindo */, quieto = () => { if (f !== fechou) porVoz = false; }; // fechou enquanto ela pensava: a resposta aparece, sem voz
  try { const r = await api('POST', '/api/conversa', { frase: t, escuta: ouvida, ...(troca ? { troca } : {}) }); if (!chegou()) return aplicar(r); /* já pediram outra coisa: a resposta velha não aparece nem é falada */ quieto(); const q = palpite ? await logo(palpite) : porVoz ? quemAgora() : null; if (q) { r.texto = comNome(r.texto, E.eu.nome, q, quemAntes !== q.nome); quemAntes = q.nome; } if (n !== pedido) return aplicar(r); if (palpite) r.quem = q; calarVoz(); aplicar(r); vestirRosto(r); if (r.cena) { historico = [...historico, { disse: t, texto: r.texto }].slice(-4); historicoEm = Date.now(); return abrirCena(r.cena, r); } if (r.rascunho) formRotina(r.rascunho); responder({ ...r, tchau }, t); espiar(r, t); if (r.abrir) { aba = r.abrir; abas(); mostrar(); } else if (aba === 'casa') { E = await api('GET', '/api/inicio'); if (n === pedido) mostrar(); } } catch (e) { if (!chegou()) return; calarVoz(); quieto(); vestirRosto({ texto: e.message, humor: 'duvida' }); responder({ texto: e.message }, t); }
}
/** "Para", "chega", "silêncio": cala na hora e larga o que estava esperando. */
function calarTudo() { if (esperando) api('POST', '/api/conversa/parar').catch(() => {}); pedido++; esperando = 0; clearTimeout(falaT); calarVoz(); rosto.calar(); fala.hidden = true; escuta?.encerrar(); }
// ------------------------------------------------------------------ "Jarvis..." sem tocar no celular
let escuta = null, conversaMic = false, fechou = 0; // conversaMic: esta conversa começou no botão do microfone. fechou: conta os toques no X
const querEscuta = (v) => { try { if (v === undefined) return localStorage.escuta === '1'; if (v) localStorage.escuta = '1'; else delete localStorage.escuta; } catch { /* só nesta visita */ } return false; };
const toqueVale = () => conversaMic && continua() && temEscuta() && !globalThis.CASA_API;
const semSom = () => navigator.userActivation?.hasBeenActive === false; // sem nenhum toque, o navegador não deixa a página falar
/** O aviso em cima da barra: a pessoa sempre vê se o microfone está aberto. toque = precisa de um toque para voltar. */
function pilula(s, toque = false) {
  const b = $('#escutando'), nome = E?.nome || 'Jarvis', t = toque ? 'Toque aqui para eu voltar a escutar' : s?.atento ? 'Ouvindo você' : s?.ligada ? (s.mudo ? 'Microfone em pausa' : `Esperando "${nome}"${semSom() ? '. Toque para eu poder falar' : ''}`) : '';
  b.hidden = !t; if (b.textContent !== t) b.textContent = t; b.classList.toggle('viva', !!s?.atento && !toque); b.disabled = !toque;
}
const criaEscuta = () => (escuta ||= criarEscuta({ entende: (t) => entender(t, E?.aparelhos || []).tipo === 'comando', nome: () => E?.nome || 'Jarvis', janela: () => janelaDe() * 1000, acabou: (t) => !cena && encerra(t, E?.nome), aoChamar: () => { calarVoz(); responder({ texto: '...' }, 'Estou ouvindo'); }, aoPedir: (t) => { porVoz = true; if (E) dizer(t, true); },
  aoEncerrar: () => { conversaMic = false; if ($('.disse:last-of-type', fala)?.textContent === 'Estou ouvindo') fala.hidden = true; },
  aoMudar: (s) => { $('#ouvido').setAttribute('aria-pressed', s.ligada); doca.classList.toggle('atento', s.atento); $('#frase').placeholder = s.ligada ? `Diga "${E?.nome || 'Jarvis'}"` : `Fale com ${E?.nome || 'Jarvis'}`; if (!cena && !parar) { if (s.atento && rosto.modo === 'calmo') rosto.ouvir(); else if (!s.atento && rosto.modo === 'ouvindo') rosto.calar(); } pilula(s, !!s.erro); if (s.erro) responder({ texto: s.erro }); } }));
function ligarEscuta(quieta = false) { porVoz = true; if (!quieta) liberarSom(); querEscuta(true); criaEscuta().ligar({ quieta }); }
/** Ao abrir o app: volta sozinha se a pessoa deixou ligada e o microfone já está liberado; senão, pede um toque. */
async function retomarEscuta() {
  if (globalThis.CASA_API || !temEscuta() || !querEscuta() || escuta?.ligada) return;
  let p = ''; try { p = (await navigator.permissions.query({ name: 'microphone' })).state; } catch { /* este navegador não conta */ }
  if (!E || !querEscuta() || escuta?.ligada) return; if (p === 'granted') ligarEscuta(true); else pilula(null, true);
}
// ---- segundo plano: quem escuta é o app Android (android/). Aqui a pessoa só autoriza, com a digital, e apaga.
const quandoDia = (ms) => (ms ? new Date(ms).toLocaleDateString('pt-BR') : 'nunca');
/** O app abre esta página com o desafio dele no endereço. */
function pedidoDoApp() {
  const d = /[#&]escuta=([\w-]{43})(?:&|$)/.exec(location.hash)?.[1]; if (!d) return false; history.replaceState(null, '', '/'); if (!E.eu.pode.atalhos) { responder({ texto: 'Seu acesso não permite a escuta em segundo plano.' }); return true; }
  dados.desafio = d; abrirFolha('Escutar em segundo plano', `<p>O app Central da casa quer escutar <b>"${esc(E.nome)}"</b> neste celular, mesmo com a tela apagada, e mandar os pedidos com o seu acesso, ${esc(E.eu.nome)}.</p><ul class="mini" style="padding-left:20px"><li>Quem falar perto do celular também consegue pedir.</li><li>Ele só conversa. Ação sensível, câmera e ajustes continuam pedindo a tela.</li><li>Você apaga este acesso quando quiser, em Ajustes. Sem uso, ele vence em 30 dias.</li></ul><p><b>Só continue se foi você quem começou, agora, no app.</b></p><button class="bt cheio" data-a="escutaok">Autorizar com a digital</button><button class="bt leve cheio" style="margin-top:10px" data-a="fechar">Não autorizar</button>`); return true;
}
async function ajustesDaEscuta() {
  if (!E.eu.pode.atalhos || globalThis.CASA_API) return ''; const l = await api('GET', '/api/escuta').catch(() => []); if (!l.length) porAjVoz({ fundo: false });
  return `<h2>Escuta em segundo plano</h2><div class="cartao" style="margin-top:0"><p style="margin-top:0">${l.length ? 'Estes celulares podem escutar com a tela apagada e pedir com o seu acesso.' : `Para chamar "${esc(E.nome)}" com a tela apagada, instale o app Central da casa no Android e toque em "Escutar em segundo plano" dentro dele.`}</p>${l.length ? `<ul class="lista">${l.map((x) => `<li><div><b>${esc(x.nome)}</b><br><span class="fraca mini">Desde ${quandoDia(x.criado)}, usado em ${quandoDia(x.usado)}</span></div><button class="op" data-a="escutaapaga" data-v="${esc(x.id)}">Apagar</button></li>`).join('')}</ul>` : ''}</div>`;
}
function pararEscuta() { querEscuta(false); conversaMic = false; escuta?.parar(); pilula(null); }
document.addEventListener('pointerup', () => { if (escuta?.ligada && $('#escutando').textContent.includes('poder falar')) { liberarSom(); escuta.avisar(); } });
let parar = null;
async function ouvir() {
  if (parar) return parar(); const m = $('#mic'); porVoz = conversaMic = true; calarVoz(); liberarSom(); // o navegador só libera o som dentro de um toque
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, fim = () => { parar = null; if (rosto.modo === 'ouvindo') rosto.calar(); m.classList.remove('ouvindo'); escuta?.voltar('mic'); };
  if (escuta?.ligada || escuta?.atento) { let desistiu = false; parar = () => { desistiu = true; }; escuta.calar('mic'); await new Promise((r) => setTimeout(r, 300)); parar = null; if (desistiu) return fim(); } // o microfone é de um por vez
  if (E.transcricao && navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
    let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { fim(); return responder({ texto: 'Libere o microfone para eu ouvir, ou escreva o pedido.' }); }
    const g = new MediaRecorder(st), ps = [], ctx = new (window.AudioContext || window.webkitAudioContext)(), an = ctx.createAnalyser(), bf = new Uint8Array(an.fftSize); ctx.createMediaStreamSource(st).connect(an); let quieto = 0, falou = false, n = 0;
    const olho = setInterval(() => { an.getByteTimeDomainData(bf); const v = Math.max(...bf) - 128; rosto.nivel(v / 60); if (v > 14) { falou = true; quieto = 0; } else quieto++; if (++n > 90 || (falou && quieto > 11)) parar?.(); }, 100);
    g.ondataavailable = (e) => ps.push(e.data); g.onstop = async () => { clearInterval(olho); st.getTracks().forEach((t) => t.stop()); ctx.close(); fim(); if (!falou) return responder({ texto: 'Não ouvi nada. Tente de novo.' }); try { const som = new Blob(ps, { type: g.mimeType }), palpite = quemVale() ? resumoDe(som).then(palpitar) : null; palpite?.catch(() => {}); const r = await api('POST', '/api/voz', som, g.mimeType); r.frase ? dizer(r.frase, false, palpite) : responder({ texto: 'Não entendi o áudio. Tente de novo.' }); } catch (e) { responder({ texto: e.message }); } };
    g.start(); rosto.ouvir(); m.classList.add('ouvindo'); parar = () => g.state !== 'inactive' && g.stop(); return;
  }
  if (SR && !globalThis.CASA_API) {
    const junto = quemVale() && navigator.mediaDevices?.getUserMedia && window.MediaRecorder && jeito({ celular: ehCelular(), falhou: ajVoz().quemFalhou }) === 'junto' ? gravar({ sozinho: false, max: 12000 }).catch(() => null) : null; let erroVoz = '', solta; const fimFala = new Promise((s) => { solta = s; });
    const palpite = junto && fimFala.then(async () => { const g = await junto; if (!g) return null; g.parar(); const x = await resumoDe(await g.som); if (atrapalhou({ entendeu: ok, erro: erroVoz, resumo: x })) { porAjVoz({ quemFalhou: true }); return null; } return ok ? palpitar(x) : null; }); palpite?.catch(() => {});
    const r = new SR(); r.lang = 'pt-BR'; let ok = false; const lim = setTimeout(() => r.abort(), 12000);
    r.onresult = (e) => { ok = true; solta(); dizer(e.results[0][0].transcript, false, palpite); }; r.onerror = (e) => { erroVoz = e.error; if (e.error === 'not-allowed') { ok = true; responder({ texto: 'Libere o microfone para eu ouvir, ou escreva o pedido.' }); } }; r.onend = () => { clearTimeout(lim); solta(); fim(); if (!ok) { responder({ texto: 'Não ouvi. Toque no campo e use o microfone do teclado, se preferir.' }); } };
    try { r.start(); rosto.ouvir(); m.classList.add('ouvindo'); parar = () => r.stop(); return; } catch { solta(); fim(); }
  }
  fim(); $('#frase').focus(); responder({ texto: 'Escreva aqui, ou use o microfone do teclado do celular.' });
}

// ------------------------------------------------------------------ toques
const tentar = async (fn) => { try { await fn(); } catch (e) { responder({ texto: e.message }); } };
const A = {
  entrar: () => { clearTimeout(volteiT); volteiT = null; abertura++; /* a tela não troca com a digital aberta */ return digital().then(comecar).catch((e) => { telaEntrar(e.message); if (e.rede) esperarCentral(); }); }, aba: (d) => { aba = d.v; fala.hidden = true; abas(); scrollTo(0, 0); mostrar(); }, abrir: (d) => painel(d.v), fechar: () => folha.close(), calar: () => { fechou++; conversaMic = false; clearTimeout(falaT); fala.hidden = true; vestirRosto({}); rosto.calar(); calarVoz(); escuta?.encerrar(); /* fechar cala a fala e acaba a conversa; a espera pelo nome continua */ },
  cmd: async (d, el) => { porVoz = false; const j = el.closest('.peca') || el; j.classList.add('espera'); try { const r = await api('POST', '/api/comando', { aparelhoId: d.id, acao: d.v, ...(d.x !== undefined ? { valor: Number.isNaN(Number(d.x)) ? d.x : Number(d.x) } : {}) }); aplicar(r); globalThis.CASA_NATV?.(); if (r.pendencia || r.resultados[0].status !== 'confirmado') { if (!(r.resultados[0].status === 'enviado' && /volume|mudo|tocar|pausar/.test(d.v))) responder(r); } } finally { j.classList.remove('espera'); } if (folha.open) painel(d.id); if (aba === 'casa') telaCasa(); },
  comodo: (d) => { comodo = d.v; telaCasa(); }, saudar: () => { if (cena) return passoCena(cena.i); porVoz = true; conversaMic = false; liberarSom(); responder({ texto: resumoFalado() }); }, palco: () => (document.body.classList.contains('palco') ? sairDoPalco() : entrarNoPalco()),
  cenavai: (d) => passoCena(cena.i + Number(d.v)), cenatempo: () => marcarTempo(), cenatv: (d) => void cenaNaTv(d.v), cenamudo: () => { cena.mudo = !cena.mudo; pintarCena(); if (cena.mudo) { clearTimeout(cena.anda); calarVoz(); rosto.calar(); if (cena.passos[cena.i].segue) falarNaCena(cena.passos[cena.i].fala, true); } else falarNaCena(cena.passos[cena.i].fala, cena.passos[cena.i].segue); },
  galeria: async () => { abrirFolha('Objetos de bolinhas', '<div id="galeria"><p class="fraca">Abrindo...</p></div>'); const { abrirGaleria } = await import('/galeria.js'); await abrirGaleria($('#galeria')); },
  quemnovo: formQuem, quemgrava: (d, el) => dados.quemGrava?.(el),
  voztestar: () => { liberarSom(); falarAlto(`Oi, ${E.eu.nome}. É assim que eu vou falar com você.`); },
  tema: (d) => { const v = d.v ?? (escuro() ? 'claro' : 'escuro'); guarda.por(v); porTema(v); rosto.acorda(); mostrar(); },
  ouvido: () => { if (escuta?.ligada) { pararEscuta(); return responder({ texto: 'Parei de escutar.' }); } const ip = /iPhone|iPad/.test(navigator.userAgent), ok = temEscuta() && !globalThis.CASA_API; abrirFolha(`Chamar pelo nome`, `<p>Com isto ligado, diga <b>"${esc(E.nome)}"</b>, espere o sinal e fale o pedido. Ou tudo junto: "${esc(E.nome)}, aumenta o volume".</p><p>${continua() ? `Depois da resposta, continue falando sem repetir o nome. ${janelaDe()} segundos de silêncio, "obrigado" ou "só isso" encerram a conversa.` : 'A cada pedido, diga o nome de novo. Para conversar sem repetir, ligue isso em Ajustes, Voz.'}</p><ul class="mini" style="padding-left:20px"><li>Só funciona com esta tela aberta e acesa. Volta sozinha quando você abrir o app; toque de novo neste botão para desligar.</li><li>Quem estiver por perto também consegue mandar. Nesse aparelho, entre com um acesso de Morador, não de Dono.</li><li>O navegador pode mandar o que ouve para a empresa dele (no Chrome, o Google) para virar texto.</li>${ajVoz().fundo ? '<li>A escuta em segundo plano está autorizada neste celular. Use uma de cada vez: pare a outra na notificação antes de ligar esta.</li>' : ''}${ip ? '<li>No iPhone isto costuma parar sozinho. Prefira a Siri, em Ajustes.</li>' : ''}</ul>${ok ? '<button class="bt cheio" data-a="ouvidoliga">Começar a escutar</button>' : `<p class="erro">${globalThis.CASA_API ? 'A demonstração não usa o microfone. Escreva o pedido para experimentar.' : 'Este navegador não sabe escutar. Use o Chrome.'}</p>${globalThis.CASA_API ? '<button class="bt cheio" data-a="ouvidosom">Ouvir o sinal</button>' : ''}`}`); },
  ouvidoliga: () => { folha.close(); ligarEscuta(); }, ouvidovolta: () => ligarEscuta(),
  escutaok: async () => { const { codigo } = await api('POST', '/api/escuta/autorizar', { desafio: dados.desafio }); pararEscuta(); porAjVoz({ fundo: true }); /* dois ouvidos no mesmo celular disputariam o microfone */ abrirFolha('Autorizado', `<p>Volte para o app em até 5 minutos. Este código vale uma vez e só funciona no app que pediu.</p><a class="bt cheio" style="text-decoration:none" href="intent://escuta?codigo=${encodeURIComponent(codigo)}#Intent;scheme=centraldacasa;package=io.github.bielroy.central;end">Voltar para o app</a>`); },
  escutaapaga: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/escuta/apagar', { id: d.v }); responder({ texto: 'Acesso apagado. Aquele celular não pede mais nada.' }); mostrar(); }, ouvidosom: () => sinal(),
  confirmar: async (d) => { fala.hidden = true; const r = await api('POST', '/api/confirmar', { id: d.v }); aplicar(r); responder({ ...r, segue: true }); E = await api('GET', '/api/inicio'); mostrar(); }, dizer: (d) => dizer(d.v), periodo: (d) => { periodo = d.v; mostrar(); }, cam: (d) => { camAtual = d.v; mostrar(); }, gravacoes,
  ver: (d) => { const g = dados.grav.find((x) => x.id === d.v); abrirFolha(new Date(g.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }), `<video controls autoplay playsinline muted src="/api/camera/video?id=${g.id}"></video>${E.eu.pode.apagar_gravacao ? `<button class="bt perigo cheio" style="margin-top:14px" data-a="delgrav" data-v="${g.id}">Apagar gravação</button>` : ''}`); },
  delgrav: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/camera/apagar', { id: d.v }); folha.close(); gravacoes(); },
  novo: (d) => formAparelho(null, d.v), editar: (d) => formAparelho(E.aparelhos.find((x) => x.id === d.v)), delap: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/aparelhos/apagar', { id: d.v }); folha.close(); E = await api('GET', '/api/inicio'); mostrar(); },
  nrotina: () => formRotina(), passo: () => dados.addPasso(), usarrot: async (d) => { const r = await api('POST', '/api/rotinas/usar', { id: d.v }); aplicar(r); responder(r); }, delrot: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/rotinas/apagar', { id: d.v }); mostrar(); },
  habcriar: (d) => { const x = pegar(d.v); if (x) formRotina({ ...x.rascunho, sugestao: x.id }); },
  habnao: async (d) => { await api('POST', '/api/habitos/responder', { id: d.v, resposta: 'recusar' }); E = await api('GET', '/api/inicio'); mostrar(); },
  habagir: async (d) => { const x = pegar(d.v); if (!x?.acao) return; const r = await api('POST', '/api/comando', x.acao); aplicar(r); responder(r); E = await api('GET', '/api/inicio'); mostrar(); },
  habtirar: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/rotinas/apagar', { id: pegar(d.v).rotina }); E = await api('GET', '/api/inicio'); mostrar(); },
  habpensar: async (d, el) => { el.disabled = true; el.textContent = 'Analisando, pode levar um minuto'; try { const r = await api('POST', '/api/habitos/pensar'); responder({ texto: r.novas ? `Encontrei ${r.novas === 1 ? '1 dica' : `${r.novas} dicas`}.` : 'Analisei e não achei nada que valha a pena mudar.' }); E = await api('GET', '/api/inicio'); } finally { if (aba === 'rotinas') mostrar(); } },
  habesquecer: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/habitos/esquecer'); E = await api('GET', '/api/inicio'); responder({ texto: 'Apaguei o que tinha aprendido. Começo do zero.' }); mostrar(); },
  convidar: formConvite, partilhar: async (d, el) => { if (navigator.share) return void navigator.share({ text: `Seu acesso à central da casa: ${d.v}` }).catch(() => {}); await navigator.clipboard.writeText(d.v); el.textContent = 'Copiado'; }, delpes: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/pessoas/remover', { id: d.v }); mostrar(); },
  delconv: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/pessoas/cancelar'); mostrar(); }, delag: async (d) => { await api('POST', '/api/agenda/apagar', { id: d.v }); mostrar(); },
  ha: () => { abrirFolha('Home Assistant', '<form id="fha"><label style="margin-top:0">Endereço<input name="url" required placeholder="http://192.168.0.10:8123" inputmode="url" autocapitalize="none"></label><label>Token de longa duração <span class="mini fraca">(no perfil do Home Assistant, em Segurança)</span><input name="token" type="password" required autocomplete="off"></label><p class="erro" role="alert"></p><button class="bt cheio">Salvar</button></form>'); $('#fha').onsubmit = async (ev) => { ev.preventDefault(); const f = ev.target; try { await api('POST', '/api/ajustes', { homeAssistant: { url: f.url.value, token: f.token.value } }); folha.close(); mostrar(); } catch (e) { $('.erro', f).textContent = e.message; } }; },
  siri: async () => { const r = await api('POST', '/api/atalhos', { nome: 'Siri' }); abrirFolha('Chave da Siri', `<p>Aparece só agora. No app Atalhos: Ditar texto, depois Obter conteúdo de URL (POST, JSON com <b>frase</b>), depois Falar texto.</p><p class="mini fraca">URL</p><code>${esc(r.url)}</code><p class="mini fraca">Cabeçalho Authorization</p><code>Bearer ${esc(r.token)}</code>`); }, delsiri: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/atalhos/apagar'); responder({ texto: 'Chaves apagadas. A Siri não mexe mais na casa.' }); mostrar(); },
  diagnostico: async () => {
    const us = (v) => `US$ ${v.toFixed(v < 0.1 ? 4 : 2).replace('.', ',')}`, FORA = { sem_chave: 'sem chave', desligado: 'desligado no .env', crianca: 'fora: há acesso de criança', pausa: 'cota grátis acabou por enquanto', teto: 'chegou ao teto', saldo: 'conta sem saldo', so_geral: 'modelo errado no .env', sem_provedor: 'modelo errado no .env', chave: 'chave recusada: confira no .env', projeto: 'projeto recusado pelo Google', modelo: 'o modelo não existe mais', rede: 'sem internet', demorou: 'demorando demais, descansando', fora: 'serviço com problema, descansando' }, QUEM = { anthropic: 'Claude', gemini: 'Gemini' };
    const cerebros = (g, li, lista, quando) => `<h2>IA neste mês</h2>${lista([...Object.entries(QUEM).map(([k, nome]) => { const x = g.provedores[k], f = g[k === 'gemini' ? 'gemini' : 'claude']; return li(nome, `${f ? `${FORA[f] || f}, ` : ''}respondeu ${x.respostas}, falhou ${x.falhas}`, x.falhas > 0 || f === 'teto'); }), li('Última resposta', g.ultimo ? `${QUEM[g.ultimo.provedor]}, ${quando(g.ultimo.em)}` : 'nenhuma desde que ligou'), li('Gasto com o Claude', `${us(g.gasto)} de ${us(g.teto)}`, g.falta <= 0), li('Falta para o teto', us(g.falta)), ...(g.incerto ? [li('Contado sem resposta', us(g.incerto))] : [])])}`;
    const d = await api('GET', '/api/diagnostico'), gb = (b) => `${n1(b / 1e9)} GB`, ha = (ms) => (ms < 5400000 ? `${Math.round(ms / 60000)} min` : ms < 172800000 ? `${Math.round(ms / 3600000)} h` : `${Math.round(ms / 86400000)} dias`), quando = (em) => (em ? `há ${ha(Date.now() - em)}` : 'nunca');
    const A = { ia: 'Claude', gemini: 'Gemini', voz: 'Voz natural', transcricao: 'Transcrição', nuvem: 'Nuvem', aparelhos: 'Aparelhos', clima: 'Previsão do tempo' }, G = { casa: 'Casa', cozinha: 'Cozinha', entretenimento: 'Entretenimento', guia: 'Guia turístico', meteorologista: 'Meteorologista', tradutor: 'Tradutor' }, li = (n, v, ruim) => `<li><div><b>${esc(n)}</b></div><span class="mini ${ruim ? 'erro' : 'fraca'}">${esc(v)}</span></li>`, lista = (l) => `<ul class="lista">${l.join('')}</ul>`;
    abrirFolha('Como a central está', lista([li('Ligada', quando(Date.now() - d.ligadaHa)), li('Memória', `${Math.round(d.memoria / 1e6)} MB`), li('Processador, em média', `${d.cpu}%`), li('Espaço livre', d.discoLivre == null ? 'não sei' : gb(d.discoLivre), d.discoLivre != null && d.discoLivre < 2e9), li('Gravações aqui', gb(d.gravacoes)), li('Banco', d.banco.inteiro ? `inteiro, versão ${d.banco.versao}` : 'com defeito', !d.banco.inteiro), li('Última cópia de segurança', quando(d.copia), !d.copia || Date.now() - d.copia > 172800000), li('Aparelhos sem resposta', `${d.aparelhos.semResposta} de ${d.aparelhos.total}`, d.aparelhos.semResposta > 0), li('Celulares conectados', d.sessoes), li('Conversas guardadas', d.conversas)])
      + `<h2>Quem respondeu desde que ligou</h2>${lista([['base', 'A própria central'], ['memoria', 'Respostas guardadas'], ['wikipedia', 'Wikipédia'], ['ia', 'IA'], ['nada', 'Ficou sem resposta']].map(([k, nome]) => { const x = d.falas?.[k]; return li(nome, x ? `${x.n} ${x.n === 1 ? 'fala' : 'falas'}, em geral ${x.mediana < 1000 ? `${x.mediana} ms` : `${n1(x.mediana / 1000)} s`}` : 'nenhuma'); }))}`
      + `<h2>IA hoje</h2>${lista([li('Chamadas', `${d.ia.chamadas}${d.ia.falhas ? `, ${d.ia.falhas} com falha` : ''}`), li('Tokens recebidos por ela', `${n1(d.ia.entrada)} (estimativa ${n1(d.ia.estimada)})`), li('Tokens de resposta', n1(d.ia.saida))])}`
      + cerebros(d.cerebros, li, lista, quando)
      + `<h2>Serviços</h2>${lista(Object.keys(A).map((k) => { const x = d.areas[k], mal = x?.falha && x.falha > (x.ok || 0); return li(A[k], !x ? 'sem uso desde que ligou' : mal ? `falhou ${quando(x.falha)} (${x.codigo})` : `bem ${quando(x.ok)}${x.media != null ? `, ${x.media} ms` : ''}`, mal); }))}`
      + (Object.keys(d.agentes || {}).length ? `<h2>Agentes desde que ligou</h2>${lista(Object.entries(d.agentes).map(([k, x]) => li(G[k] || k, [`${x.pedidos} ${x.pedidos === 1 ? 'pedido' : 'pedidos'}`, x.acoes && `${x.acoes} ${x.acoes === 1 ? 'ação' : 'ações'}`, x.passou && `passou a vez ${x.passou}x`, x.falhas && `${x.falhas} ${x.falhas === 1 ? 'falha' : 'falhas'} (${x.codigo})`].filter(Boolean).join(', '), x.falhas > 0)))}` : '')
      + `<h2>Falhas desde que ligou</h2>${d.erros.length ? lista(d.erros.map((e) => li(`${e.area}: ${e.codigo}`, `${e.vezes > 1 ? `${e.vezes} vezes, ` : ''}${quando(e.em)}`))) : '<p class="fraca">Nenhuma.</p>'}`);
  },
  aprendi: () => telaAprendi(), aprapagar: async (d, el) => { if (!certeza(el)) return; await api('POST', '/api/aprendi/apagar', d.v ? { id: d.v } : { tudo: true }); telaAprendi(); },
  aprligar: async (d) => { await api('POST', '/api/aprendi/ligar', { ligado: d.v === '1' }); telaAprendi(); }, aprmudar: (d) => telaEnsinar(d.v),
  aprperguntar: async (d, el) => { el.disabled = true; el.textContent = 'Perguntando'; try { await api('POST', '/api/aprendi/perguntar', { id: d.v }); telaAprendi(); } catch (e) { el.disabled = false; el.textContent = 'Perguntar à IA'; $('#aprerro').textContent = e.message; } },
  atividade: async () => { const l = await api('GET', '/api/auditoria'), R = { confirmado: 'feito', enviado: 'sem confirmação', falhou: 'falhou', negado: 'negado', feito: 'feito' }; abrirFolha('Quem fez o quê', `<ul class="lista">${l.map((x) => `<li><div><b>${esc(x.nome)}</b> ${esc(x.oque)}${x.n > 1 ? ` (${x.n} vezes)` : ''}<br><span class="fraca mini">${new Date(x.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}, ${esc(x.origem)}</span></div><span class="mini ${x.resultado === 'negado' || x.resultado === 'falhou' ? 'erro' : 'fraca'}">${esc(R[x.resultado] || x.resultado)}</span></li>`).join('')}</ul>`); },
  sair: async () => { quemFala = quemAntes = null; await api('POST', '/api/sair'); pararEscuta(); E = null; aba = 'casa'; telaEntrar(); },
};
function entrarNoPalco() { document.body.classList.add('palco'); const b = $('.redondo', jarvis); b.innerHTML = ic('x'); b.setAttribute('aria-label', 'Sair da tela cheia'); }
function sairDoPalco() { fecharCena(); document.body.classList.remove('palco'); const b = $('.redondo', jarvis); b.innerHTML = ic('cheia'); b.setAttribute('aria-label', 'Tela cheia'); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') sairDoPalco(); });
/** Apagar pede dois toques: o primeiro troca o texto do botão. */
function certeza(el) { if (el.dataset.certo) return true; const t = el.textContent; el.dataset.certo = '1'; el.textContent = 'Toque de novo para confirmar'; setTimeout(() => { delete el.dataset.certo; if (el.isConnected) el.textContent = t; }, 4000); return false; }
document.addEventListener('click', (ev) => { const el = ev.target.closest('[data-a]'); if (el) tentar(async () => A[el.dataset.a]?.(el.dataset, el)); else if (ev.target === folha) folha.close(); });
folha.addEventListener('close', () => { if (folha.contains(fala)) document.body.append(fala); if (aba === 'casa' && E) telaCasa(); });
doca.addEventListener('submit', (e) => { e.preventDefault(); porVoz = conversaMic = false; dizer($('#frase').value); $('#frase').blur(); });
$('#frase').addEventListener('input', (e) => { $('#mic').innerHTML = ic(e.target.value ? 'envia' : 'mic'); $('#mic').setAttribute('aria-label', e.target.value ? 'Enviar' : 'Falar'); });
$('#mic').addEventListener('click', () => { if ($('#frase').value) doca.requestSubmit(); else tentar(ouvir); });
window.addEventListener('hashchange', () => { if (E && /[#&]escuta=/.test(location.hash)) pedidoDoApp(); });
setInterval(atualizar, 15000); document.addEventListener('visibilitychange', atualizar); document.addEventListener('visibilitychange', tentarJa); window.addEventListener('online', tentarJa);
if ('serviceWorker' in navigator && !globalThis.CASA_API) navigator.serviceWorker.register('/sw.js').catch(() => {});
comecar();
