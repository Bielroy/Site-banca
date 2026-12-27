// Deixa os outros celulares abrirem a central que roda neste celular, só por dentro do Tailscale. Passo a passo: docs/OUTROS-CELULARES.md
// O app do Tailscale para Android não tem o "tailscale serve"; isto faz só a parte que falta: HTTPS no endereço 100.x, repassando para 127.0.0.1.
//   node termux/acesso.js certificado   pede o certificado (só na primeira vez; pode fazer perguntas)
//   node termux/acesso.js               atende e renova o certificado sozinho (quem chama é o ligar.sh)
import fs from 'node:fs';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), falha = (m) => { throw new Error(m); };
/** 100.64.0.0/10: a faixa que o Tailscale usa. Não existe na internet nem no Wi-Fi de casa. */
export const doTailscale = (ip) => { const m = /^(?:::ffff:)?100\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip || '')); return !!m && +m[1] >= 64 && +m[1] <= 127 && +m[2] < 256 && +m[3] < 256; };

export function lerConfig(env, pasta = path.join(RAIZ, 'dados', 'acesso')) {
  let u; try { u = new URL(env.ORIGEM); } catch { falha('Preencha ORIGEM no .env.'); }
  if (u.protocol !== 'https:' || net.isIP(u.hostname) || u.hostname === 'localhost') falha('ORIGEM precisa ser https com o nome escolhido, ex.: https://meu-nome.duckdns.org:8443');
  const porta = Number(u.port || 443); if (porta < 1024) falha('O Android não deixa usar porta abaixo de 1024. Ponha :8443 no fim de ORIGEM.');
  if (!doTailscale(env.ACESSO_IP)) falha('ACESSO_IP precisa ser o endereço 100.x deste celular, que aparece no app do Tailscale.');
  const dns = env.ACESSO_DNS || 'duckdns'; if (!/^[a-z0-9]+$/.test(dns)) falha('ACESSO_DNS inválido.');
  const base = path.join(pasta, '.lego', 'certificates', u.hostname); return { ip: env.ACESSO_IP, porta, host: u.host, nome: u.hostname, destino: Number(env.PORTA || 8787), dns, pasta, cert: `${base}.crt`, chave: `${base}.key` };
}
/** O lego recebe só o que precisa: as chaves da IA, da voz e da nuvem ficam de fora. */
export const envDoLego = (env, dns) => Object.fromEntries(Object.entries(env).filter(([k]) => /^(PATH|HOME|PREFIX|TMPDIR|LANG|LD_\w+|ANDROID_\w+)$/.test(k) || k.startsWith(`${dns.toUpperCase()}_`)));
/** Pede ou renova: o mesmo comando do lego 5 decide se já está na hora. */
export function certificar(c, env, stdio = 'ignore') {
  fs.mkdirSync(c.pasta, { recursive: true, mode: 0o700 });
  return new Promise((ok) => { const p = spawn('lego', ['run', '--dns', c.dns, '-d', c.nome], { cwd: c.pasta, env: envDoLego(env, c.dns), stdio }); p.on('error', () => ok(false)); p.on('exit', (n) => ok(n === 0)); });
}

const SALTO = new Set(['connection', 'keep-alive', 'proxy-authorization', 'proxy-connection', 'te', 'trailer', 'upgrade', 'expect']);
/** aceita: quem pode conectar. Só os testes trocam. */
export function criarPorta(c, { aceita = doTailscale } = {}) {
  const ler = () => ({ cert: fs.readFileSync(c.cert), key: fs.readFileSync(c.chave) }), marca = () => fs.statSync(c.cert).mtimeMs; let visto = marca();
  const s = https.createServer({ ...ler(), minVersion: 'TLSv1.2' }, (req, res) => {
    const nega = (st, m) => { if (res.headersSent) return res.destroy(); res.writeHead(st, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end(m); };
    if (req.headers.host !== c.host) return nega(421, 'Endereço errado.');
    const h = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !SALTO.has(k) && !k.startsWith('tailscale-') && !k.startsWith('x-forwarded-')));
    h['tailscale-user-login'] = `ip:${req.socket.remoteAddress}`; // a central conta as tentativas de entrada por este cabeçalho; quem está de fora não o escolhe
    const q = http.request({ host: '127.0.0.1', port: c.destino, method: req.method, path: req.url, headers: h, agent: false }, (r) => { const v = { ...r.headers }; delete v.connection; delete v['keep-alive']; res.writeHead(r.statusCode, v); r.on('error', () => res.destroy()); r.pipe(res); });
    q.on('error', () => nega(502, 'A central está desligada ou reiniciando. Tente de novo em um minuto.')); res.on('close', () => q.destroy()); req.on('error', () => q.destroy()); req.pipe(q);
  });
  s.prependListener('connection', (x) => { if (!aceita(x.remoteAddress)) x.destroy(); }); s.maxConnections = 200; s.on('tlsClientError', (e, x) => x.destroy());
  /** Certificado novo entra sem derrubar ninguém. */
  s.recarregar = () => { const m = marca(); if (m === visto) return false; s.setSecureContext({ ...ler(), minVersion: 'TLSv1.2' }); visto = m; return true; };
  return s;
}
/** Atende até alguém mandar parar. O endereço 100.x só existe com o Tailscale ligado: sem ele, espera e tenta de novo. */
export function atender(c, { aceita, tentar = 30000, diz = console.log } = {}) {
  let s = null, parou = false, dito = ''; const fala = (m) => { if (m !== dito) diz(`acesso: ${dito = m}`); };
  const abrir = () => new Promise((ok) => { let x; try { x = criarPorta(c, { aceita }); } catch { fala('sem certificado. Rode: node termux/acesso.js certificado'); return ok(); } x.once('error', (e) => { fala(e.code === 'EADDRNOTAVAIL' ? 'esperando o Tailscale ligar neste celular' : `não abriu (${e.code})`); ok(); }); x.listen(c.porta, c.ip, () => { if (parou) x.close(); else { s = x; x.on('error', () => {}); fala('aberto para os celulares do Tailscale'); } ok(); }); });
  const responde = () => new Promise((ok) => { const x = net.connect(c.porta, c.ip), fim = (v) => { x.destroy(); ok(v); }; x.setTimeout(5000, () => fim(false)); x.on('connect', () => fim(true)); x.on('error', () => fim(false)); });
  const fechar = () => { const x = s; s = null; x?.close(); x?.closeAllConnections(); };
  const pronto = (async () => { while (!parou) { if (!s) await abrir(); else if (!await responde()) fechar(); /* o Android pode derrubar a porta quando o Tailscale desliga */ else try { s.recarregar(); } catch { fala('certificado novo com defeito; sigo com o antigo'); } if (!parou) await new Promise((r) => { setTimeout(r, tentar); }); } })();
  return { get aberto() { return !!s; }, parar() { parou = true; fechar(); }, pronto };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arq = path.join(RAIZ, '.env'); if (fs.existsSync(arq)) process.loadEnvFile(arq);
  let c; try { c = lerConfig(process.env); } catch (e) { console.error(`acesso: ${e.message}`); process.exit(1); }
  if (process.argv[2] === 'certificado') { const ok = await certificar(c, process.env, 'inherit') && fs.existsSync(c.cert); console.log(ok ? '\nCertificado pronto. Agora: bash termux/ligar.sh reiniciar' : '\nNão deu certo. Confira o nome, a chave do DNS e se o lego está instalado (pkg install lego).'); process.exit(ok ? 0 : 1); }
  const renova = async () => { if (fs.existsSync(c.cert) && !await certificar(c, process.env)) console.log('acesso: a renovação do certificado falhou; tento de novo amanhã'); };
  setTimeout(renova, 120000); setInterval(renova, 86400000); atender(c);
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));
}
