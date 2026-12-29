// Timers, alarmes e lembretes: guarda, espera a hora e avisa. Continuam valendo se a central reiniciar.
// Avisa por três caminhos: a tela aberta e o app de segundo plano (servidor/aovivo.js) e, com o Termux:API instalado, uma notificação do celular.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { limpar } from '../comum/entender.js';
import { proxima } from '../comum/lembrete.js';
import { criarRegistro } from './registro.js';

const MAX = 100, ATRASO = 120000;
export function criarLembretes({ guardados, avisar, env = process.env, registro = criarRegistro(), agora = () => Date.now(), notificar = null }) {
  let relogio = null, parado = false; const programa = env.PREFIX && path.join(env.PREFIX, 'bin', 'termux-notification'), temNotificacao = () => !!notificar || (!!programa && fs.existsSync(programa));
  const manda = notificar || ((titulo, texto, i) => execFile(programa, ['--id', `casa-${i}`, '--title', titulo, '--content', texto, '--priority', 'high', '--sound', '--vibrate', '500,300,500'], { timeout: 10000 }, (e) => { if (e) registro.falha('notificacao', e); }));
  const dizer = (x, atrasado) => { const n = x.nome ? x.nome[0].toUpperCase() + x.nome.slice(1) : ''; return `${atrasado ? 'Passou da hora, eu estava desligada. ' : ''}${x.tipo === 'lembrete' ? `Lembrete: ${n || 'você pediu para eu avisar'}.` : x.tipo === 'alarme' ? `Hora ${n ? `de: ${n}` : 'do alarme'}.` : `Acabou o tempo${n ? `: ${n}` : ''}.`}`; };
  function vencer() {
    const t = agora(); for (const x of guardados.todos('lembrete')) { if (x.pausado || x.saida || x.em > t) continue; const texto = dizer(x, t - x.em > ATRASO); if (x.repete) guardados.mudar(x.id, x, proxima(x.repete, t)); else guardados.tirar(x.dono, 'lembrete', x.id); avisar(x.dono, texto); if (temNotificacao()) manda('Central da casa', texto, x.id.slice(0, 8)); registro.agente('casa', 'pedidos'); }
  }
  function armar() { clearTimeout(relogio); if (parado) return; const l = guardados.todos('lembrete').filter((x) => !x.pausado && !x.saida); if (!l.length) return; const falta = Math.min(...l.map((x) => x.em)) - agora(); relogio = setTimeout(() => { try { vencer(); } catch (e) { registro.falha('lembrete', e); } armar(); }, Math.max(20, Math.min(falta, 3600000))); relogio.unref?.(); }
  const ativos = (p) => guardados.listar(p, 'lembrete').sort((a, b) => a.em - b.em), mexe = (fn) => (...a) => { const r = fn(...a); armar(); return r; };
  return {
    armar, temNotificacao, ativos,
    criar: mexe((p, { tipo, em, nome = null, repete = null, ms = null, saida = false }) => (guardados.quantos(p, 'lembrete') >= MAX ? null : guardados.por(p, 'lembrete', { tipo, nome, repete, ms, saida }, em ?? agora()))),
    /** Os que combinam com o nome dito. Sem nome: os timers e alarmes; se não houver, todos. */
    achar(p, nome = null) { const l = ativos(p); if (!nome) return l.some((x) => x.tipo !== 'lembrete') ? l.filter((x) => x.tipo !== 'lembrete') : l; const w = limpar(nome).split(' ').filter((x) => x.length > 2); return l.filter((x) => x.nome && w.some((y) => limpar(x.nome).split(' ').some((z) => z === y || (y.length > 4 && z.startsWith(y.slice(0, -1)))))); },
    tirar: mexe((p, i) => guardados.tirar(p, 'lembrete', i)),
    somar: mexe((x, ms) => { const em = Math.max(agora() + 1000, x.em + ms); guardados.mudar(x.id, x.pausado ? { ...x, pausado: Math.max(1000, x.pausado + ms) } : x, em); return x.pausado ? Math.max(1000, x.pausado + ms) : em - agora(); }),
    pausar: mexe((x) => { const falta = Math.max(1000, x.em - agora()); guardados.mudar(x.id, { ...x, pausado: falta }); return falta; }), retomar: mexe((x) => { const { pausado, ...y } = x; guardados.mudar(x.id, y, agora() + pausado); return pausado; }),
    parar() { parado = true; clearTimeout(relogio); }, dizer,
  };
}
