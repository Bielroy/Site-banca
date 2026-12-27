// O que aparece na TV. Desenhado para ler do sofá e para navegador antigo de TV: HTML pronto, sem firula.
// Tudo em "em": a TV usa font-size em vw, e a demonstração usa o tamanho da moldura.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), n1 = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export const CSS_TV = `.tv{position:relative;width:100%;height:100%;overflow:hidden;background:#101113;color:#f4f1ec;font-family:Roboto,"Segoe UI",system-ui,sans-serif;line-height:1.2}
.tv *{box-sizing:border-box}.tv .q{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:contain;background:#000}
.tv .faixa{position:absolute;left:0;right:0;bottom:0;padding:.8em 1.5em;background:rgba(8,16,26,.78);display:flex;justify-content:space-between;font-size:1.7em}
.tv .miolo{padding:1.5em 1.8em;font-size:1.55em}.tv h1{font-size:1.5em;margin:0 0 .5em;font-weight:700}.tv .grande{white-space:nowrap;font-size:3.5em;font-weight:800;line-height:1}.tv .sub{color:#aaa59d;margin-top:.3em}
.tv .dupla{display:flex}.tv .dupla>div{width:48%;padding-right:1.5em}.tv .dupla>div+div{width:52%;padding-right:0}.tv .l{margin-bottom:.75em}.tv .l b{float:right}.tv .t{height:.5em;background:#2a2b30;border-radius:.25em;margin-top:.3em;overflow:hidden}.tv .t i{display:block;height:100%;background:#ff6a3d}
.tv .casa{display:flex;flex-wrap:wrap;margin:1em -.5em 0}.tv .casa div{width:23%;margin:.5em 1%;padding:.8em;border-radius:.6em;background:#1a293b;min-height:5em}.tv .casa .on{background:#ff6a3d;color:#3a2600}.tv .casa span{display:block;margin-top:.4em}
.tv .meio{position:absolute;top:38%;left:0;right:0;text-align:center;font-size:1.6em;color:#c4d2de}
.tv .figura{position:absolute;left:1.5em;top:3em;width:26em;height:27em}.tv .figura svg{width:100%;height:100%}.tv .figura p{margin:0;font-size:15em;line-height:1.8;text-align:center}
.tv .passo{position:absolute;left:29em;right:2.4em;top:2.2em}.tv .onde{margin:0;font-size:1.4em;color:#aaa59d}.tv .trilho{margin:.9em 0 1.5em}.tv .trilho i{display:inline-block;width:.8em;height:.8em;margin-right:.45em;border-radius:50%;background:#2a2b30}.tv .trilho .foi{background:#ff6a3d}
.tv .passo h1{font-size:3.1em;line-height:1.1;margin:0 0 .4em}.tv .passo .dito{margin:0;font-size:1.9em;line-height:1.35;color:#d8d3cb}.tv .longo h1{font-size:2.5em}.tv .longo .dito{font-size:1.55em}.tv .cheio .trilho{margin:.7em 0 1em}.tv .cheio h1{font-size:2em}.tv .cheio .dito{font-size:1.35em;line-height:1.3}
.tv .tempo{position:absolute;left:29em;right:2.4em;bottom:1.4em;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.tv .tempo b{font-size:3.6em;line-height:1}.tv .tempo span{margin-left:1em;font-size:1.4em;color:#aaa59d}`;

const estado = (a) => { const e = a.estado; if (a.fora || !e) return 'Sem resposta'; if (a.tipo === 'geladeira') return [e.temperatura != null && `${n1(e.temperatura)} °C`, e.porta && `porta ${e.porta}`].filter(Boolean).join(', ') || 'Funcionando'; if (a.tipo === 'camera') return e.gravando ? 'Gravando' : 'Pausada'; if (!e.ligado) return 'Desligado'; return a.tipo === 'ar' && e.temperatura != null ? `${n1(e.temperatura)} °C` : 'Ligado'; };
const ligado = (a) => !a.fora && !['geladeira', 'camera'].includes(a.tipo) && a.estado?.ligado;

/** Segundos em 3:05. */
export const relogioTv = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Um passo da receita. d.figura é o desenho pronto de web/formas.js; o resto é texto e sai escapado. d.tempo: { nome, total, fim, agora }: fim fica no HTML e a TV conta sozinha. */
function pintarCenaTv({ cena, i, figura, tempo: t }) {
  const p = cena.passos[i];
  return `<div class="tv"><div class="figura">${figura || `<p>${esc(p.icone)}</p>`}</div><div class="passo${p.fala.length + 2 * p.texto.length > 300 ? ' cheio' : p.fala.length > 170 || p.texto.length > 34 ? ' longo' : ''}"><p class="onde">${esc(cena.titulo)}, passo ${i + 1} de ${cena.passos.length}</p><div class="trilho">${cena.passos.map((_, k) => `<i class="${k <= i ? 'foi' : ''}"></i>`).join('')}</div><h1>${esc(p.texto)}</h1><p class="dito">${esc(p.fala)}</p></div>${t ? `<div class="tempo"><b data-fim="${Number(t.fim)}">${relogioTv((t.agora ? t.fim - t.agora : t.total) / 1000)}</b><span>${esc(t.nome)}</span></div>` : ''}</div>`;
}

/** d: { oque, hora, cameras:[{id,nome,ok,src,motivo}], hoje, mes, aparelhos } */
export function pintarTv(d) {
  if (!d || !d.oque) return '<div class="tv"><p class="meio">Pronto. Quando pedirem algo na TV, aparece aqui.</p></div>';
  if (d.oque === 'cena') return pintarCenaTv(d);
  if (d.oque === 'camera') { const c = d.cameras[0]; return `<div class="tv">${c?.ok ? `<img class="q" alt="" data-src="${esc(c.src)}" src="${esc(c.src)}">` : `<p class="meio">${esc(c?.motivo || 'Sem imagem da câmera agora')}</p>`}<div class="faixa"><b>${esc(c?.nome || 'Câmera')}</b><span>${esc(d.hora)}</span></div></div>`; }
  if (d.oque === 'energia') { const l = d.mes.aparelhos.slice(0, 5), top = l[0]?.kwh || 1; return `<div class="tv"><div class="miolo"><h1>Energia</h1><div class="dupla"><div><div class="grande">${reais(d.mes.reais)}</div><p class="sub">neste mês, ${n1(d.mes.kwh)} kWh${d.mes.estimado ? ' (estimado)' : ''}</p><p style="font-size:1.5em;margin:1.2em 0 0"><b>${reais(d.hoje.reais)}</b></p><p class="sub">hoje, ${n1(d.hoje.kwh)} kWh</p></div><div>${l.map((a) => `<div class="l"><b>${reais(a.reais)}</b>${esc(a.nome)}<div class="t"><i style="width:${Math.round(a.kwh / top * 100)}%"></i></div></div>`).join('') || '<p class="sub">Ainda sem consumo registrado.</p>'}</div></div><p class="sub">Só os aparelhos cadastrados, não a conta inteira.</p></div></div>`; }
  return `<div class="tv"><div class="miolo"><div class="grande">${esc(d.hora)}</div><p class="sub">${d.aparelhos.filter(ligado).length || 'Nenhum'} ${d.aparelhos.filter(ligado).length > 1 ? 'aparelhos ligados' : 'aparelho ligado'}</p><div class="casa">${d.aparelhos.slice(0, 8).map((a) => `<div class="${ligado(a) ? 'on' : ''}"><b>${esc(a.nome)}</b><span>${esc(estado(a))}</span></div>`).join('')}</div></div></div>`;
}
