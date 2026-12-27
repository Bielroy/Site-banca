// Mostrar coisas na TV. A TV não entra na rede privada do Tailscale, então precisa de uma porta na rede de casa.
// Essa porta só existe ENQUANTO algo está na tela (no máximo 10 minutos), só atende o IP da TV e só entrega o que foi pedido.
import http from 'node:http';
import os from 'node:os';
import { pintarTv, CSS_TV } from '../comum/tv.js';
import { pode, podeVerAparelho, valida, decidir } from '../comum/politica.js';
import { validarCena } from '../comum/cenas.js';
import { desenho } from '../web/formas.js';
import { ipDeCasa, erro } from './util.js';
import { criarRegistro } from './registro.js';

const PAGINA = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Central da casa</title><link rel="stylesheet" href="/tv.css"></head><body><div id="p">${pintarTv(null)}</div><script src="/tv.js"></script></body></html>`;
// JavaScript antigo de propósito. Se a central fechar a porta, a página espera e volta sozinha no próximo pedido.
const JS = `var p=document.getElementById('p'),h='',vazio=p.innerHTML,dif=0;function pega(){var x=new XMLHttpRequest();x.open('GET','/pedaco?'+Date.now());x.timeout=4000;x.onload=function(){var a=Number(x.getResponseHeader('x-agora'));if(a)dif=a-Date.now();if(x.status===200&&x.responseText!==h){h=x.responseText;p.innerHTML=h;conta()}setTimeout(pega,2000)};x.onerror=x.ontimeout=function(){if(h){h='';p.innerHTML=vazio}setTimeout(pega,3000)};x.send()}
function foto(){var i=p.querySelector('img.q');if(!i)return setTimeout(foto,500);var n=new Image();n.onload=function(){var a=p.querySelector('img.q');if(a)a.src=n.src;setTimeout(foto,900)};n.onerror=function(){setTimeout(foto,2000)};n.src=i.getAttribute('data-src')+'&t='+Date.now()}
// O cronômetro anda na TV, pela hora da central: o relógio da TV pode estar errado.
function conta(){var b=p.querySelector('[data-fim]'),s;if(!b)return;s=Math.max(0,Math.ceil((Number(b.getAttribute('data-fim'))-Date.now()-dif)/1000));s=s?Math.floor(s/60)+':'+('0'+s%60).slice(-2):'Deu o tempo';if(b.innerHTML!==s)b.innerHTML=s}
setInterval(conta,500);pega();foto();`;

export function meuIp(ipTv, redes = os.networkInterfaces()) {
  const l = Object.values(redes).flat().filter((x) => x && !x.internal && ipDeCasa(x.address)).map((x) => x.address), pre = (n) => (a) => a.split('.').slice(0, n).join('.') === ipTv.split('.').slice(0, n).join('.');
  return l.find(pre(3)) || l.find(pre(2)) || l[0] || null;
}

export function criarProjecao({ casa: casaDe, cameras, pessoaDe, porta = 8788, minutos = 10, espera = 12000, registro = criarRegistro() }) {
  const telas = new Map(); // aparelho -> { oque, pessoa, ate, servidor, vista }
  const cenas = new Map(); // pessoa -> { sessao, cena, i, vez, tempo }. Só na memória, só enquanto está na TV.
  const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const permitido = (p, oque) => valida(p) && (oque === 'casa' || oque === 'cena' || pode(p, oque === 'camera' ? 'ver_camera' : 'ver_energia'));

  function dados(t) {
    const casa = casaDe(), pessoa = pessoaDe(t.pessoa); if (!permitido(pessoa, t.oque)) return null; // perdeu o acesso: some da TV também
    if (t.oque === 'camera') return { oque: 'camera', hora: hora(), cameras: casa.todos().filter((a) => a.tipo === 'camera').map((a) => { const e = cameras.estado(a.id); return { id: a.id, nome: a.nome, ok: e.gravando, src: `/quadro?id=${a.id}`, motivo: e.privado ? 'Câmera pausada' : e.problema }; }).sort((a, b) => b.ok - a.ok) };
    if (t.oque === 'cena') { const { cena, i, tempo } = t.cena, p = cena.passos[i]; return { oque: 'cena', cena, i, tempo, figura: desenho(p.forma) || (p.icone ? '' : desenho('lampada')) }; }
    if (t.oque === 'energia') return { oque: 'energia', mes: casa.energia('mes'), hoje: casa.energia('hoje') };
    return { oque: 'casa', hora: hora(), aparelhos: casa.listar(pessoa).filter((a) => a.tipo !== 'camera' && podeVerAparelho(pessoa, a)) };
  }
  const comCena = (g) => [...telas].filter(([, t]) => t.cena === g).map(([id]) => id), esquecer = (g) => { if (g && cenas.get(g.pessoa) === g && !comCena(g).length) cenas.delete(g.pessoa); };
  const prazo = (id, t) => { clearTimeout(t.fim); t.fim = setTimeout(() => fechar(id), minutos * 60000); t.fim.unref(); };
  /** passo e tempo vêm do celular: só entra número que faz sentido. O nome do tempo sai da própria cena. */
  function andar(g, { passo, tempo }) {
    if (!Number.isInteger(passo) || !g.cena.passos[passo]) throw erro(400, 'Esse passo não existe.');
    const de = tempo && g.cena.passos[tempo.passo], falta = Number(tempo?.falta), total = (de?.minutos || 0) * 60000; g.i = passo;
    g.tempo = total && falta >= 0 ? { nome: de.texto, total, fim: g.tempo?.de === tempo.passo && Math.abs(g.tempo.fim - Date.now() - falta) < 3000 ? g.tempo.fim : Date.now() + Math.min(falta, total), de: tempo.passo } : null;
  }
  function fechar(id) { const t = telas.get(id); if (!t) return; telas.delete(id); esquecer(t.cena); clearTimeout(t.fim); t.servidor?.close(); t.servidor?.closeAllConnections?.(); }

  function atender(id, ipTv, req, res) {
    const t = telas.get(id), de = String(req.socket.remoteAddress).replace(/^::ffff:/, ''), u = new URL(req.url, 'http://tv');
    res.setHeader('cache-control', 'no-store'); res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'");
    if (!t || de !== ipTv || req.method !== 'GET' || req.headers.host !== t.host) { res.writeHead(403); return res.end(); }
    const manda = (tipo, c) => { res.writeHead(200, { 'content-type': `${tipo}; charset=utf-8` }); res.end(c); };
    if (u.pathname === '/') return manda('text/html', PAGINA);
    if (u.pathname === '/tv.js') return manda('text/javascript', JS);
    if (u.pathname === '/tv.css') return manda('text/css', `html,body,#p{margin:0;height:100%;background:#0f1a28}html{font-size:1.67vw}${CSS_TV}`);
    const d = dados(t); if (!d) { res.writeHead(403); res.end(); return fechar(id); }
    if (u.pathname === '/pedaco') { t.vista?.(); t.vista = null; t.viu = true; res.setHeader('x-agora', Date.now()); return manda('text/html', pintarTv(d)); }
    if (u.pathname === '/quadro' && t.oque === 'camera') { const q = cameras.quadro(d.cameras.find((c) => c.id === u.searchParams.get('id'))?.id); if (q) { res.writeHead(200, { 'content-type': 'image/jpeg' }); return res.end(q); } }
    res.writeHead(404); res.end();
  }

  return {
    naTela: (id) => telas.get(id)?.oque || null, tirar: fechar, fecharTudo: () => [...telas.keys()].forEach(fechar),
    /** A receita aberta num celular. guardar() vem antes de mostrar(ap, 'cena'); quem confere a permissão é o caminho comum, casa.pedir(). */
    cena: {
      guardar(sessao, pessoa, c) { const cena = validarCena(c.cena); if (!cena) throw erro(400, 'Não entendi essa receita.'); const g = { sessao, pessoa: pessoa.id, cena, i: 0, vez: 0, tempo: null }; andar(g, c); cenas.set(pessoa.id, g); return () => { esquecer(g); return comCena(g).length > 0; }; },
      /** Só o celular que abriu muda o passo. Cada passo novo vale como pedir de novo: renova o prazo, se a pessoa ainda puder. */
      passo(sessao, pessoa, c) {
        const g = cenas.get(pessoa.id); if (!g || g.sessao !== sessao) return false; const vez = Number(c.vez) || 0; if (vez <= g.vez) return comCena(g).length > 0; /* chegou atrasado */
        const antes = g.i; andar(g, c); g.vez = vez; const ids = comCena(g);
        if (g.i !== antes) for (const id of ids) if (decidir({ pessoa, aparelho: casaDe().aparelho(id), acao: 'mostrar', valor: 'cena' }).decisao === 'sim') prazo(id, telas.get(id));
        return ids.length > 0;
      },
      /** Devolve as TVs em que ela estava. */
      fechar(sessao, pessoa) { const g = cenas.get(pessoa.id); if (!g || g.sessao !== sessao) return []; const ids = comCena(g); cenas.delete(pessoa.id); ids.forEach(fechar); return ids; },
    },
    /** abrir(url): pede para a TV abrir o navegador. Só devolve true quando a TV buscou a página de verdade. */
    async mostrar(ap, oque, pessoa, abrir) {
      const c = ap.config, g = oque === 'cena' ? cenas.get(pessoa.id) : null; let t = telas.get(ap.id);
      if (oque === 'cena' && !g) throw new Error('Abra uma receita no celular primeiro.');
      if (oque === 'camera' && !casaDe().todos().some((a) => a.tipo === 'camera')) throw new Error('Ainda não tem câmera cadastrada.');
      if (!t) {
        t = { viu: false }; telas.set(ap.id, t);
        if (ap.conexao !== 'simulado') {
          const ip = c.meuIpTeste || meuIp(c.ip); if (!ip) { telas.delete(ap.id); throw new Error('Este computador não está no Wi-Fi da casa.'); }
          const s = http.createServer((q, r) => { try { atender(ap.id, c.ip, q, r); } catch (e) { registro.falha('tela_da_tv', e); r.destroy(); } }); s.maxConnections = 12;
          await new Promise((ok, no) => { s.once('error', no); s.listen(c.meuIpTeste ? 0 : porta, ip, ok); }).catch((e) => { telas.delete(ap.id); throw new Error(e.code === 'EADDRINUSE' ? 'Outra TV já está mostrando algo.' : 'Não consegui abrir a tela na rede de casa.'); });
          t.servidor = s; t.host = `${ip}:${s.address().port}`;
        }
      }
      const antes = t.cena; Object.assign(t, { oque, pessoa: pessoa.id, cena: g }); if (antes !== g) esquecer(antes); prazo(ap.id, t);
      if (ap.conexao === 'simulado') return { visto: true };
      // Página que já estava aberta na TV reaparece em até 3 s; se não aparecer, manda abrir.
      const ver = (ms) => new Promise((ok) => { const x = setTimeout(() => { t.vista = null; ok(false); }, ms); t.vista = () => { clearTimeout(x); ok(true); }; });
      if (await ver(Math.min(3500, espera))) return { visto: true };
      if (telas.get(ap.id) !== t) throw new Error('Foi fechado antes de aparecer na TV.');
      let motivo = null; const v = ver(espera); await abrir(`http://${t.host}/`).catch((e) => { motivo = e.message; });
      return { visto: await v, url: `http://${t.host}`, motivo };
    },
  };
}
