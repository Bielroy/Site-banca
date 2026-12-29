// Voz natural feita aqui mesmo: sem internet, sem chave, sem cota. Quem instala é o termux/extras.sh, na pasta extras/ (fora do git).
// Sem a instalação, tudo segue como antes. A RAM volta depois de 10 minutos sem falar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { criarRegistro } from './registro.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), NOMES = { faber: 'Faber', cadu: 'Cadu', jeff: 'Jeff' };
export function criarVozLocal({ env = process.env, pasta = env.EXTRAS || path.join(RAIZ, 'extras'), registro = criarRegistro(), prazo = 30000, descanso = 600000, fio = new URL('./voz-local-fio.js', import.meta.url) } = {}) {
  let w = null, n = 0, relogio; const esperando = new Map(), feitos = new Map();
  let lista = null; const vozes = () => { if (lista && Date.now() - lista.em < 60000) return lista.l; let l = []; try { if (env.VOZ_LOCAL !== 'nao' && fs.existsSync(path.join(pasta, 'node_modules', 'sherpa-onnx'))) l = fs.readdirSync(path.join(pasta, 'vozes')).filter((x) => NOMES[x] && fs.existsSync(path.join(pasta, 'vozes', x, 'tokens.txt'))).sort((a, b) => Object.keys(NOMES).indexOf(a) - Object.keys(NOMES).indexOf(b)); } catch { /* não instalada */ } lista = { em: Date.now(), l }; return l; };
  function fechar(motivo) { const x = w; w = null; clearTimeout(relogio); x?.terminate(); for (const [, e] of esperando) e.no(new Error(motivo)); esperando.clear(); }
  function abrir() {
    if (w) return w; const x = new Worker(fio, { workerData: { pasta }, execArgv: [] }); w = x; x.unref();
    x.on('message', (m) => { const e = esperando.get(m.id); esperando.delete(m.id); if (m.erro) e?.no(new Error(m.erro)); else e?.ok(Buffer.from(m.som.buffer)); });
    x.on('error', (e) => { registro.falha('voz_local', e); if (w === x) fechar('A voz local parou.'); }); x.on('exit', () => { if (w === x) fechar('A voz local parou.'); }); return x;
  }
  return {
    vozes: () => vozes().map((v) => ({ id: `local:${v}`, nome: `${NOMES[v]} (feita neste aparelho)` })), ligada: () => vozes().length > 0,
    /** Devolve um WAV. id: "local:faber"; outro qualquer cai na primeira. */
    async falar(texto, id = '') {
      const l = vozes(); if (!l.length) throw new Error('Sem voz local.'); const quer = String(id).replace(/^local:/, ''), voz = l.includes(quer) ? quer : l.includes(env.VOZ_LOCAL) ? env.VOZ_LOCAL : l[0], k = `${voz}|${texto}`; if (feitos.has(k)) return feitos.get(k);
      const i = ++n, t0 = Date.now(), p = new Promise((ok, no) => { const r = setTimeout(() => { esperando.delete(i); no(new Error('demorou')); fechar('demorou'); }, prazo); esperando.set(i, { ok: (x) => { clearTimeout(r); ok(x); }, no: (e) => { clearTimeout(r); no(e); } }); });
      feitos.set(k, p); if (feitos.size > 40) feitos.delete(feitos.keys().next().value); abrir().postMessage({ id: i, texto, voz }); clearTimeout(relogio); relogio = setTimeout(() => { if (!esperando.size) fechar(''); }, descanso); relogio.unref();
      try { const x = await p; registro.ok('voz_local', Date.now() - t0); return x; } catch (e) { feitos.delete(k); registro.falha('voz_local', e); throw e; }
    },
    fechar: () => fechar('fim'),
  };
}
