// Câmera: puxa o vídeo pela rede de casa, corta em pedaços de 1 minuto, guarda só os que têm movimento,
// CIFRA e só então manda para a nuvem. O vídeo aberto existe no disco por cerca de 1 minuto.
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { id } from './util.js';

const FF = process.env.FFMPEG || 'ffmpeg';
const q = encodeURIComponent;
export function enderecos(c) {
  const u = c.usuario || 'admin', s = c.senha || '';
  if (c.urlTeste) return [c.urlTeste];
  const m = {
    icsee: `rtsp://${q(u)}:${q(s)}@${c.ip}:554/user=${q(u)}&password=${q(s)}&channel=1&stream=0.sdp?`,
    icsee2: `rtsp://${c.ip}:554/user=${q(u)}_password=${q(s)}_channel=1_stream=0.sdp?real_stream`,
    intelbras: `rtsp://${q(u)}:${q(s)}@${c.ip}:554/cam/realmonitor?channel=1&subtype=0`,
    go2rtc: `rtsp://${c.ip}:8554/camera`,
  };
  return [m[c.jeito] || m.icsee];
}
/** A senha vai num arquivo só do dono, nunca na linha de comando (qualquer programa lê a lista de processos). */
export function entrada(url, arq) {
  if (!url.startsWith('rtsp')) return ['-re', '-stream_loop', '-1', '-i', url];
  fs.writeFileSync(arq, `ffconcat version 1.0\nfile '${url.replace(/'/g, '%27')}'\noption rtsp_transport tcp\noption timeout 10000000\n`, { mode: 0o600 });
  return ['-f', 'concat', '-safe', '0', '-protocol_whitelist', 'file,rtsp,rtp,udp,tcp', '-i', arq];
}
const rodar = (args, ms = 60000) => new Promise((ok) => execFile(FF, args, { timeout: ms, maxBuffer: 4e6 }, (e, so, se) => ok({ e, saida: `${so}${se}` })));
/** Quantos quadros mudaram bastante em relação ao anterior (2 por segundo, imagem pequena: leve para notebook). */
export async function movimento(arq, limite = 0.012) {
  const r = await rodar(['-hide_banner', '-i', arq, '-an', '-vf', `fps=2,scale=160:90,format=gray,select='gt(scene,${limite})',metadata=print`, '-f', 'null', '-']);
  return (r.saida.match(/lavfi\.scene_score/g) || []).length;
}

export function criarCameras({ db, cofre, r2, pasta, aparelhoDe, aviso = () => {}, segmento = 60 }) {
  const vivas = new Map(), ocupado = new Set();
  const guarda = path.join(pasta, 'gravacoes'), rascunho = path.join(pasta, 'rascunho');
  fs.mkdirSync(guarda, { recursive: true, mode: 0o700 });
  const arqDe = (g) => path.join(guarda, `${g}.enc`), nuvemDe = (g) => `gravacoes/${g.aparelho}/${g.id}.enc`.replace(/[^a-z0-9/_.-]/gi, '');

  function iniciar(ap) {
    if (vivas.get(ap.id)?.querer) return;
    const dir = path.join(rascunho, ap.id); fs.mkdirSync(dir, { recursive: true });
    const v = { querer: true, dir, proc: null, tentativas: 0, quadro: path.join(dir, 'agora.jpg') }; vivas.set(ap.id, v);
    const ligar = () => {
      if (!v.querer) return;
      try { abrir(); } catch (e) { console.error('[câmera]', e.message); v.erro = 'Não consegui abrir o vídeo.'; v.timer = setTimeout(ligar, Math.min(5000 * 2 ** ++v.tentativas, 300000)); } // disco cheio, por exemplo
    };
    const abrir = () => {
      const url = enderecos(ap.config)[0];
      v.proc = spawn(FF, ['-hide_banner', '-loglevel', 'error', '-nostdin', ...entrada(url, path.join(dir, 'entrada.txt')),
        '-map', '0:v:0', ...(ap.config.audio ? ['-map', '0:a:0?', '-c:a', 'aac'] : ['-an']), '-c:v', 'copy', '-f', 'segment', '-segment_time', String(segmento), '-segment_format', 'mp4', '-segment_format_options', 'movflags=+faststart', '-reset_timestamps', '1', path.join(dir, `${Date.now()}-%05d.mp4`),
        '-map', '0:v:0', '-an', '-vf', "fps=1,scale='min(960,iw)':-2", '-q:v', '6', '-update', '1', '-atomic_writing', '1', '-y', v.quadro], { stdio: ['ignore', 'ignore', 'pipe'] });
      let fim = ''; v.proc.stderr.on('data', (d) => { fim = (fim + d).slice(-400); });
      v.proc.on('error', (e) => { v.erro = e.code === 'ENOENT' ? 'Falta instalar o ffmpeg neste computador.' : 'Não consegui abrir o vídeo.'; });
      const inicio = Date.now();
      v.proc.on('exit', () => { recolher(ap.id, true); if (!v.querer) return; v.erro ||= /401|Unauthorized/i.test(fim) ? 'Usuário ou senha da câmera errados.' : 'A câmera não respondeu.'; v.tentativas = Date.now() - inicio > 60000 ? 0 : v.tentativas + 1; v.timer = setTimeout(ligar, Math.min(5000 * 2 ** v.tentativas, 300000)); });
    };
    ligar(); v.varrer = setInterval(() => recolher(ap.id, false), Math.min(segmento * 250, 10000));
  }
  function parar(aid) { const v = vivas.get(aid); if (!v) return; v.querer = false; clearTimeout(v.timer); clearInterval(v.varrer); v.proc?.kill('SIGTERM'); fs.rmSync(v.quadro, { force: true }); fs.rmSync(path.join(v.dir, 'entrada.txt'), { force: true }); }
  const gravando = (aid) => { const v = vivas.get(aid); if (!v?.querer) return false; try { return Date.now() - fs.statSync(v.quadro).mtimeMs < 15000; } catch { return false; } };

  async function recolher(aid, todosProntos) {
    const v = vivas.get(aid); if (!v) return;
    const l = fs.existsSync(v.dir) ? fs.readdirSync(v.dir).filter((f) => f.endsWith('.mp4')).sort() : [];
    for (const f of todosProntos ? l : l.slice(0, -1)) {   // o último ainda está sendo escrito
      const arq = path.join(v.dir, f); if (ocupado.has(arq)) continue; ocupado.add(arq);
      try { await guardar(aid, arq); } catch (e) { console.error('[câmera] pedaço perdido:', e.message); } finally { fs.rmSync(arq, { force: true }); ocupado.delete(arq); }
    }
  }
  async function guardar(aid, arq) {
    const st = fs.statSync(arq); if (st.size < 2000) return;
    const mov = await movimento(arq), so = db.ajuste('gravar_so_movimento', true);
    if (so && !mov) return;
    const gid = id(), { dados, chave } = cofre.fecharArquivo(fs.readFileSync(arq), gid);
    fs.writeFileSync(arqDe(gid), dados, { mode: 0o600 });
    db.rodar('INSERT INTO gravacoes (id,aparelho,inicio,segundos,bytes,movimento,chave) VALUES (?,?,?,?,?,?,?)', gid, aid, Math.round(st.mtimeMs - segmento * 1000), segmento, dados.length, mov, chave);
    await subir();
  }
  let subindo = false;
  async function subir() { // sem internet, fica na fila e tenta de novo na faxina
    if (!r2 || subindo) return; subindo = true;
    try { for (const g of db.todos('SELECT * FROM gravacoes WHERE na_nuvem=0 AND local=1 AND chave IS NOT NULL ORDER BY inicio LIMIT 200')) { if (!fs.existsSync(arqDe(g.id))) { db.rodar('DELETE FROM gravacoes WHERE id=?', g.id); continue; } await r2.enviar(nuvemDe(g), fs.readFileSync(arqDe(g.id))); db.rodar('UPDATE gravacoes SET na_nuvem=1 WHERE id=?', g.id); } aviso(null); }
    catch (e) { aviso(`Nuvem: ${e.message}`); } finally { subindo = false; }
  }
  async function apagar(g) {
    db.rodar('UPDATE gravacoes SET chave=NULL WHERE id=?', g.id); // sem a chave, qualquer cópia vira lixo
    fs.rmSync(arqDe(g.id), { force: true });
    if (g.na_nuvem && r2) await r2.apagar(nuvemDe(g));
    db.rodar('DELETE FROM gravacoes WHERE id=?', g.id);
  }
  return {
    iniciar, parar, gravando, subir, apagar, recolher,
    estado: (aid) => ({ gravando: !!gravando(aid), privado: !db.ajuste(`camera_ligada:${aid}`, true), ...(vivas.get(aid)?.erro && !gravando(aid) ? { problema: vivas.get(aid).erro } : {}) }),
    async comandar(ap, acao) { const ligar = acao === 'gravar'; db.ajustar(`camera_ligada:${ap.id}`, ligar); if (ligar) iniciar(ap); else parar(ap.id); },
    quadro: (aid) => { if (!gravando(aid)) return null; try { return fs.readFileSync(vivas.get(aid).quadro); } catch { return null; } },
    listar: (aid, desde, ate) => db.todos('SELECT id,inicio,segundos,bytes,movimento,na_nuvem FROM gravacoes WHERE aparelho=? AND inicio>=? AND inicio<? AND chave IS NOT NULL ORDER BY inicio DESC LIMIT 1500', aid, desde, ate),
    achar: (gid) => db.um('SELECT * FROM gravacoes WHERE id=? AND chave IS NOT NULL', String(gid)),
    async abrir(g) { const local = arqDe(g.id); const b = fs.existsSync(local) ? fs.readFileSync(local) : g.na_nuvem && r2 ? await r2.baixar(nuvemDe(g)) : null; if (!b) throw new Error('Arquivo não encontrado'); return cofre.abrirArquivo(b, g.chave, g.id); },
    async faxina(agora = Date.now()) {
      await subir();
      const dias = db.ajuste('guardar_dias', 15);
      db.rodar('UPDATE gravacoes SET chave=NULL WHERE inicio<?', agora - dias * 86400000); // venceu: ilegível já, mesmo se a nuvem recusar apagar
      for (const g of db.todos('SELECT * FROM gravacoes WHERE chave IS NULL ORDER BY RANDOM() LIMIT 500')) await apagar(g).catch((e) => console.error('[câmera] apagar', e.message));
      if (r2) for (const g of db.todos('SELECT * FROM gravacoes WHERE na_nuvem=1 AND local=1 AND inicio<?', agora - 2 * 86400000)) { fs.rmSync(arqDe(g.id), { force: true }); db.rodar('UPDATE gravacoes SET local=0 WHERE id=?', g.id); }
    },
    reiniciar() { fs.rmSync(rascunho, { recursive: true, force: true }); fs.mkdirSync(rascunho, { recursive: true, mode: 0o700 }); for (const a of aparelhoDe()) if (a.tipo === 'camera' && db.ajuste(`camera_ligada:${a.id}`, true)) iniciar(a); },
    pararTudo: () => [...vivas.keys()].forEach(parar),
  };
}
