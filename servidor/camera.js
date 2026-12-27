// Câmera: puxa o vídeo pela rede de casa, corta em pedaços de 1 minuto, guarda só os que têm movimento,
// CIFRA e só então manda para a nuvem. O vídeo aberto existe no disco por cerca de 1 minuto.
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { id, discoLivre } from './util.js';
import { criarRegistro } from './registro.js';

const FF = process.env.FFMPEG || 'ffmpeg';
const POUCO = 2e9, ABERTOS = 48e6; // avisa abaixo de 2 GB livres; até 48 MB de vídeo aberto na memória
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
/** Quantos quadros mudaram bastante em relação ao anterior (2 por segundo, imagem pequena: leve para notebook). null = a análise foi interrompida sem achar nada: não dá para dizer que estava parado. */
export async function movimento(arq, limite = 0.012, ms = 60000) {
  const r = await rodar(['-hide_banner', '-i', arq, '-an', '-vf', `fps=2,scale=160:90,format=gray,select='gt(scene,${limite})',metadata=print`, '-f', 'null', '-'], ms);
  const n = (r.saida.match(/lavfi\.scene_score/g) || []).length, cortada = r.e && (r.e.killed || typeof r.e.code !== 'number' || r.e.code === 255); // 255: o ffmpeg saiu por um sinal
  return !n && cortada ? null : n;
}

export function criarCameras({ db, cofre, r2, pasta, aparelhoDe, aviso = () => {}, segmento = 60, livre, mexe = movimento, registro = criarRegistro() }) {
  const vivas = new Map(), ocupado = new Set(), andando = new Set(); pasta = path.resolve(pasta);
  const guarda = path.join(pasta, 'gravacoes'), rascunho = path.join(pasta, 'rascunho');
  fs.mkdirSync(guarda, { recursive: true, mode: 0o700 });
  livre ||= () => discoLivre(guarda);
  let semEspaco = false; const abertos = new Map(); // gravação -> { p, bytes, em }: o iPhone pede o vídeo em pedaços; evita decifrar a cada pedaço
  const arqDe = (g) => path.join(guarda, `${g}.enc`), nuvemDe = (g) => `gravacoes/${g.aparelho}/${g.id}.enc`.replace(/[^a-z0-9/_.-]/gi, '');

  const seguir = (p) => { andando.add(p); p.finally(() => andando.delete(p)).catch(() => {}); return p; }; // o que o desligamento precisa esperar
  function iniciar(ap) {
    if (vivas.get(ap.id)?.querer) return;
    const dir = path.join(rascunho, ap.id); fs.mkdirSync(dir, { recursive: true });
    const v = { querer: true, dir, proc: null, tentativas: 0, quadro: path.join(dir, 'agora.jpg') }; vivas.set(ap.id, v);
    const ligar = () => {
      if (!v.querer) return;
      try { abrir(); } catch (e) { registro.falha('camera', e); v.erro = 'Não consegui abrir o vídeo.'; v.timer = setTimeout(ligar, Math.min(5000 * 2 ** ++v.tentativas, 300000)); } // disco cheio, por exemplo
    };
    const abrir = () => {
      const url = enderecos(ap.config)[0];
      v.proc = spawn(FF, ['-hide_banner', '-loglevel', 'error', '-nostdin', ...entrada(url, path.join(dir, 'entrada.txt')),
        '-map', '0:v:0', ...(ap.config.audio ? ['-map', '0:a:0?', '-c:a', 'aac'] : ['-an']), '-c:v', 'copy', '-f', 'segment', '-segment_time', String(segmento), '-segment_format', 'mp4', '-segment_format_options', 'movflags=+faststart', '-reset_timestamps', '1', path.join(dir, `${Date.now()}-%05d.mp4`),
        '-map', '0:v:0', '-an', '-vf', "fps=1,scale='min(960,iw)':-2", '-q:v', '6', '-update', '1', '-atomic_writing', '1', '-y', v.quadro], { stdio: ['ignore', 'ignore', 'pipe'] });
      const proc = v.proc, anota = path.join(dir, 'gravador.pid'); let saiu; seguir(new Promise((r) => { saiu = r; }));
      if (proc.pid) try { fs.writeFileSync(anota, String(proc.pid)); } catch (e) { registro.falha('camera', e); } // para achar o que sobrar de uma queda; sem anotar, grava do mesmo jeito
      let fim = ''; v.proc.stderr.on('data', (d) => { fim = (fim + d).slice(-400); });
      v.proc.on('error', (e) => { registro.falha('camera', e); if (!proc.pid) saiu(); v.erro = e.code === 'ENOENT' ? 'Falta instalar o ffmpeg neste computador.' : 'Não consegui abrir o vídeo.'; });
      const inicio = Date.now();
      v.proc.on('exit', () => { try { if (fs.readFileSync(anota, 'utf8') === String(proc.pid)) fs.rmSync(anota); } catch { /* já saiu */ } recolher(ap.id, vivas.get(ap.id) === v).finally(saiu); /* se outro gravador já assumiu, o último pedaço é dele */ if (!v.querer) return; v.erro ||= /401|Unauthorized/i.test(fim) ? 'Usuário ou senha da câmera errados.' : 'A câmera não respondeu.'; v.tentativas = Date.now() - inicio > 60000 ? 0 : v.tentativas + 1; v.timer = setTimeout(ligar, Math.min(5000 * 2 ** v.tentativas, 300000)); });
    };
    ligar(); v.varrer = setInterval(() => recolher(ap.id, false), Math.min(segmento * 250, 10000));
  }
  function parar(aid) { const v = vivas.get(aid); if (!v) return; v.querer = false; clearTimeout(v.timer); clearInterval(v.varrer); v.proc?.kill('SIGTERM'); fs.rmSync(v.quadro, { force: true }); fs.rmSync(path.join(v.dir, 'entrada.txt'), { force: true }); }
  const gravando = (aid) => { const v = vivas.get(aid); if (!v?.querer) return false; try { return Date.now() - fs.statSync(v.quadro).mtimeMs < 15000; } catch { return false; } };

  const recolher = (aid, todosProntos) => seguir(juntar(aid, todosProntos));
  async function juntar(aid, todosProntos) {
    const v = vivas.get(aid); if (!v) return;
    const l = fs.existsSync(v.dir) ? fs.readdirSync(v.dir).filter((f) => f.endsWith('.mp4')).sort() : [];
    for (const f of todosProntos ? l : l.slice(0, -1)) {   // o último ainda está sendo escrito
      const arq = path.join(v.dir, f); if (ocupado.has(arq) || !fs.existsSync(arq)) continue; ocupado.add(arq);
      try { await guardar(aid, arq); } catch (e) { registro.falha('camera_pedaco', e); } finally { fs.rmSync(arq, { force: true }); ocupado.delete(arq); }
    }
  }
  async function guardar(aid, arq) {
    const st = fs.statSync(arq); if (st.size < 2000) return;
    const mov = await mexe(arq), so = db.ajuste('gravar_so_movimento', true);
    if (mov === null) registro.falha('camera_analise', { code: 'interrompida' }); // na dúvida, guarda
    if (so && mov === 0) return; if (!db.um('SELECT 1 FROM aparelhos WHERE id=?', aid)) return; // câmera removida enquanto analisava
    if (!espaco(st.size)) { subir(); return; }
    const gid = id(), { dados, chave } = cofre.fecharArquivo(fs.readFileSync(arq), gid);
    try {
      fs.writeFileSync(arqDe(gid), dados, { mode: 0o600 });
      db.rodar('INSERT INTO gravacoes (id,aparelho,inicio,segundos,bytes,movimento,chave) VALUES (?,?,?,?,?,?,?)', gid, aid, Math.round(st.mtimeMs - segmento * 1000), segmento, dados.length, mov, chave);
    } catch (e) { fs.rmSync(arqDe(gid), { force: true }); throw e; } // sem o registro no banco, o arquivo só ocuparia espaço
    subir(); // sem esperar: o vídeo aberto some já, a nuvem pode demorar
  }
  /** Cabe mais "novos" bytes no limite do dono? Com limite, libera daqui o que JÁ está na nuvem, do mais antigo. Sem limite, só avisa. Nunca apaga o que só existe aqui. */
  function espaco(novos = 0) {
    const teto = Number(db.ajuste('camera_teto_gb')) * 1e9; let usado = db.um('SELECT COALESCE(SUM(bytes),0) n FROM gravacoes WHERE local=1').n; const gb = (n) => (n / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    if (teto && r2) for (const g of usado + novos > teto ? db.todos('SELECT * FROM gravacoes WHERE na_nuvem=1 AND local=1 AND chave IS NOT NULL ORDER BY inicio') : []) { if (usado + novos <= teto) break; soltar(g); usado -= g.bytes || 0; }
    semEspaco = !!teto && usado + novos > teto; const sobra = livre();
    aviso(semEspaco ? `As gravações chegaram no limite de ${gb(teto)} GB e não estou guardando novas. Aumente o limite ou apague gravações antigas.` : sobra < POUCO ? `Pouco espaço neste aparelho: ${gb(sobra)} GB livres, com ${gb(usado)} GB de gravações.` : null, 'disco');
    return !semEspaco;
  }
  function soltar(g) { fs.rmSync(arqDe(g.id), { force: true }); db.rodar('UPDATE gravacoes SET local=0 WHERE id=?', g.id); }
  let subindo = false, denovo = false;
  async function subir() { // sem internet, fica na fila e tenta de novo na faxina
    if (!r2) return; if (subindo) { denovo = true; return; } subindo = true;
    try { do { denovo = false; for (const g of db.todos('SELECT * FROM gravacoes WHERE na_nuvem=0 AND local=1 AND chave IS NOT NULL ORDER BY inicio LIMIT 200')) { if (!fs.existsSync(arqDe(g.id))) { /* banco restaurado de uma cópia: ela pode já ter subido */ if (await r2.existe?.(nuvemDe(g))) db.rodar('UPDATE gravacoes SET na_nuvem=1,local=0 WHERE id=?', g.id); else db.rodar('DELETE FROM gravacoes WHERE id=?', g.id); continue; } const t0 = Date.now(); await r2.enviar(nuvemDe(g), fs.readFileSync(arqDe(g.id))); registro.ok('nuvem', Date.now() - t0); if (!db.rodar('UPDATE gravacoes SET na_nuvem=1 WHERE id=? AND chave IS NOT NULL', g.id).changes) await r2.apagar(nuvemDe(g)); /* apagada durante o envio */ } } while (denovo); aviso(null); }
    catch (e) { registro.falha('nuvem', e); aviso(`Nuvem: ${e.message}`); } finally { subindo = false; }
  }
  /** Tira da memória. O relógio sai junto: ele seguraria o vídeo inteiro até o fim dos 2 minutos. */
  const largar = (k) => { clearTimeout(abertos.get(k)?.relogio); abertos.delete(k); };
  async function apagar(g) {
    largar(g.id);
    db.rodar('UPDATE gravacoes SET chave=NULL WHERE id=?', g.id); // sem a chave, qualquer cópia vira lixo
    fs.rmSync(arqDe(g.id), { force: true });
    if (g.na_nuvem && r2) await r2.apagar(nuvemDe(g));
    db.rodar('DELETE FROM gravacoes WHERE id=?', g.id);
  }
  /** Vídeo decifrado, guardado por 2 minutos. O teto é em bytes; o último aberto fica, mesmo que passe sozinho. */
  const memoria = () => [...abertos.values()].reduce((s, x) => s + x.bytes, 0);
  function abrir(g) {
    const a = abertos.get(g.id); if (a) return a.p;
    const x = { bytes: 0 }; abertos.set(g.id, x); const sai = () => { if (abertos.get(g.id) === x) largar(g.id); };
    x.p = decifrar(g).then((b) => { x.bytes = b.length; for (const [k, y] of abertos) { if (memoria() <= ABERTOS) break; if (y !== x && y.bytes) largar(k); } if (abertos.get(g.id) === x) x.relogio = setTimeout(sai, 120000).unref(); return b; }, (e) => { sai(); throw e; }); return x.p;
  }
  async function decifrar(g) { const local = arqDe(g.id); const b = fs.existsSync(local) ? fs.readFileSync(local) : g.na_nuvem && r2 ? await r2.baixar(nuvemDe(g)) : null; if (!b) throw new Error('Arquivo não encontrado'); return cofre.abrirArquivo(b, g.chave, g.id); }
  /** Encerra o gravador de uma execução anterior que caiu. Confere a pasta na linha de comando: o número pode já ser de outro programa. */
  async function encerrarOrfaos() {
    const meu = (pid, dir) => { try { return fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(dir + path.sep); } catch { return false; } }, mata = (pid, s) => { try { process.kill(pid, s); } catch { /* já saiu */ } };
    await Promise.all((fs.existsSync(rascunho) ? fs.readdirSync(rascunho) : []).map(async (n) => {
      const dir = path.join(rascunho, n); let pid; try { pid = Number(fs.readFileSync(path.join(dir, 'gravador.pid'), 'utf8')); } catch { return; } if (!Number.isInteger(pid) || pid < 2 || !meu(pid, dir)) return;
      mata(pid, 'SIGTERM'); for (let i = 0; i < 20 && meu(pid, dir); i++) await new Promise((r) => setTimeout(r, 100)); if (meu(pid, dir)) { mata(pid, 'SIGKILL'); await new Promise((r) => setTimeout(r, 100)); }
    }));
  }
  return {
    iniciar, parar, gravando, subir, apagar, recolher, guardar, abrir, memoria,
    estado: (aid) => ({ gravando: !!gravando(aid), privado: !db.ajuste(`camera_ligada:${aid}`, true), ...(vivas.get(aid)?.erro && !gravando(aid) ? { problema: vivas.get(aid).erro } : {}), ...(semEspaco ? { aviso: 'Sem guardar gravações: chegou no limite de disco.' } : {}) }),
    async comandar(ap, acao) { const ligar = acao === 'gravar'; db.ajustar(`camera_ligada:${ap.id}`, ligar); if (ligar) iniciar(ap); else parar(ap.id); },
    quadro: (aid) => { if (!gravando(aid)) return null; try { return fs.readFileSync(vivas.get(aid).quadro); } catch { return null; } },
    listar: (aid, desde, ate) => db.todos('SELECT id,inicio,segundos,bytes,movimento,na_nuvem FROM gravacoes WHERE aparelho=? AND inicio>=? AND inicio<? AND chave IS NOT NULL ORDER BY inicio DESC LIMIT 1500', aid, desde, ate),
    achar: (gid) => db.um('SELECT * FROM gravacoes WHERE id=? AND chave IS NOT NULL', String(gid)),
    async faxina(agora = Date.now()) {
      await subir();
      const dias = db.ajuste('guardar_dias', 15);
      db.rodar('UPDATE gravacoes SET chave=NULL WHERE inicio<?', agora - dias * 86400000); // venceu: ilegível já, mesmo se a nuvem recusar apagar
      for (const g of db.todos('SELECT * FROM gravacoes WHERE chave IS NULL ORDER BY RANDOM() LIMIT 500')) await apagar(g).catch((e) => registro.falha('camera_apagar', e));
      if (r2) for (const g of db.todos('SELECT * FROM gravacoes WHERE na_nuvem=1 AND local=1 AND inicio<?', agora - 2 * 86400000)) soltar(g);
      espaco();
    },
    async reiniciar() { await encerrarOrfaos(); fs.rmSync(rascunho, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); fs.mkdirSync(rascunho, { recursive: true, mode: 0o700 }); for (const a of aparelhoDe()) if (a.tipo === 'camera' && db.ajuste(`camera_ligada:${a.id}`, true)) iniciar(a); },
    /** Para e espera os gravadores saírem e o último pedaço ser guardado, até o prazo. */
    async pararTudo(prazo = 5000) {
      [...vivas.keys()].forEach(parar); let t; const limite = new Promise((r) => { t = setTimeout(r, prazo, true); });
      while (andando.size && !(await Promise.race([Promise.allSettled([...andando]), limite]) === true)); clearTimeout(t);
    },
  };
}
