// TV Samsung direto pela rede de casa: não passa pela SmartThings nem pela internet.
// 8001 = informações e aplicativos; 8002 = controle remoto (com token, depois de aceitar na tela).
import dgram from 'node:dgram';
import WebSocket from 'ws';

const APPS = { youtube: '111299001912', netflix: '3201907018807', spotify: '3201606009684', prime: '3201910019365', disney: '3201901017640' };
const TECLAS = { volume_mais: 'KEY_VOLUP', volume_menos: 'KEY_VOLDOWN', mudo: 'KEY_MUTE', tocar: 'KEY_PLAY', pausar: 'KEY_PAUSE', tirar_da_tela: 'KEY_EXIT', desligar: 'KEY_POWER', ligar: 'KEY_POWER' };
const http = (ap) => `http://${ap.config.ip}:${ap.config.portaHttp || 8001}/api/v2/`;
const ASSENTA = 8000, forca = new Map(); // aparelho -> última tecla de força: { ligar, em }
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function info(ap) {
  const r = await fetch(http(ap), { signal: AbortSignal.timeout(2500) });
  return (await r.json()).device || {};
}
export function acordar(mac) {
  const m = Buffer.from(String(mac).replace(/[^0-9a-f]/gi, ''), 'hex');
  if (m.length !== 6) return Promise.resolve(false);
  const pacote = Buffer.concat([Buffer.alloc(6, 0xff), ...Array(16).fill(m)]), s = dgram.createSocket('udp4');
  return new Promise((ok) => s.bind(() => { s.setBroadcast(true); let n = 0; const manda = () => s.send(pacote, 9, '255.255.255.255', () => (++n < 3 ? setTimeout(manda, 150) : s.close(() => ok(true)))); s.on('error', () => ok(false)); manda(); }));
}
function teclas(ap, tecla, vezes, salvar, crua = null) {
  const c = ap.config, nome = Buffer.from('Central da casa').toString('base64');
  const url = `${c.wsBase || `wss://${c.ip}:8002`}/api/v2/channels/samsung.remote.control?name=${nome}${c.token ? `&token=${c.token}` : ''}`;
  return new Promise((ok, falha) => {
    // A TV usa certificado próprio (autoassinado); a conexão fica restrita a IP da rede de casa.
    const ws = new WebSocket(url, { rejectUnauthorized: false, handshakeTimeout: 4000 });
    const t = setTimeout(() => { ws.terminate(); falha(new Error('Aceite o aviso na tela da TV e tente de novo.')); }, c.token ? 6000 : 30000);
    const fim = (e) => { clearTimeout(t); ws.close(); e ? falha(e) : ok(); };
    ws.on('error', fim);
    ws.on('message', async (m) => { try {
      let d; try { d = JSON.parse(m); } catch { return; }
      if (!d || typeof d !== 'object') return;
      if (d.event === 'ms.channel.unauthorized') return fim(new Error('A TV recusou. Libere a central em Gerenciador de dispositivos da TV.'));
      if (d.event !== 'ms.channel.connect') return;
      if (/^[\w-]{1,64}$/.test(d.data?.token ?? '') && String(d.data.token) !== c.token) { c.token = String(d.data.token); salvar({ token: c.token }); }
      if (crua) { ws.send(JSON.stringify(crua)); await espera(400); return fim(); }
      for (let i = 0; i < vezes; i++) { ws.send(JSON.stringify({ method: 'ms.remote.control', params: { Cmd: 'Click', DataOfCmd: tecla, Option: 'false', TypeOfRemote: 'SendRemoteKey' } })); await espera(180); }
      fim();
    } catch (e) { fim(e); } });
  });
}
export default {
  /** Abre um endereço no navegador da TV. TVs de 2025 em diante podem ignorar: por isso a central confere se a página foi buscada. */
  abrirPagina: (ap, url, salvar) => teclas(ap, '', 0, salvar, { method: 'ms.channel.emit', params: { event: 'ed.apps.launch', to: 'host', data: { appId: 'org.tizen.browser', action_type: 'NATIVE_LAUNCH', metaTag: url } } }),
  async estado(ap) {
    try { const d = await info(ap); return { ligado: d.PowerState ? d.PowerState === 'on' : true }; }
    catch { return { ligado: false, semResposta: true }; } // desligada, a TV some da rede
  },
  async comandar(ap, acao, valor, salvar) {
    const olhar = async () => { let d = null; try { d = await info(ap); } catch { /* desligada */ } return { d, ligada: !!d && (!d.PowerState || d.PowerState === 'on') }; };
    let { d, ligada } = await olhar();
    // A tecla de força alterna e a TV demora a mudar: outra tecla agora desfaria a anterior. Espera a TV chegar aonde ia, ou o prazo.
    const u = forca.get(ap.id); if (u && (acao === 'ligar' || acao === 'desligar')) while (ligada !== u.ligar && Date.now() - u.em < ASSENTA) { await espera(300); ({ d, ligada } = await olhar()); }
    const apertar = async () => { await teclas(ap, 'KEY_POWER', 1, salvar); forca.set(ap.id, { ligar: acao === 'ligar', em: Date.now() }); };
    if (d?.wifiMac && d.wifiMac !== ap.config.mac) { ap.config.mac = d.wifiMac; salvar({ mac: d.wifiMac }); }
    if (acao === 'ligar') {
      if (ligada) return;
      if (d) return apertar();
      if (!ap.config.mac) throw new Error('Ligue a TV pelo controle uma vez para eu aprender o endereço dela.');
      return void await acordar(ap.config.mac);
    }
    if (acao === 'desligar' && !ligada) return d ? undefined : { naoEnviado: true }; // KEY_POWER alterna: sem conferir, "desligar" ligaria a TV
    if (!ligada) throw new Error(d ? 'A TV está desligada.' : 'A TV não respondeu. Ela pode estar desligada.');
    if (acao === 'desligar') return apertar();
    if (acao === 'app') { const r = await fetch(`${http(ap)}applications/${APPS[valor]}`, { method: 'POST', signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error('A TV não abriu esse aplicativo.'); return; }
    return teclas(ap, TECLAS[acao], acao.startsWith('volume') ? valor : 1, salvar);
  },
};
