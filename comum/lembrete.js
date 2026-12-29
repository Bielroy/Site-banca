// Timer, alarme e lembrete: entende a frase e calcula a hora. Só texto e conta; quem guarda e avisa é servidor/lembretes.js.
import { limpar, numero } from './entender.js';

const MIN = 60000, HORA = 3600000, DIA = 86400000, UN = { segundo: 1000, minuto: MIN, hora: HORA, dia: DIA, semana: 7 * DIA, mes: 30 * DIA };
const SEM = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'], NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const N = '(\\d{1,3}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|cinquenta|vinte e cinco|trinta e cinco|quarenta e cinco)', num = (x) => (x === 'um' || x === 'uma' ? 1 : numero(x));
/** "10 minutos", "uma hora e meia", "meia hora" -> { ms, achou } */
export function duracao(t) {
  let m = /\b(?:uma|1) hora e meia\b/.exec(t); if (m) return { ms: 1.5 * HORA, achou: m[0] }; if (m = /\bmeia hora\b/.exec(t)) return { ms: 30 * MIN, achou: m[0] }; if (m = new RegExp(`\\b${N} (?:minutos?|min) e meio\\b`).exec(t)) return { ms: (num(m[1]) + 0.5) * MIN, achou: m[0] };
  if (m = new RegExp(`\\b${N} ?(?:horas?|h) e ${N}(?: ?(?:minutos?|min))?\\b`).exec(t)) return { ms: num(m[1]) * HORA + num(m[2]) * MIN, achou: m[0] };
  m = new RegExp(`\\b${N} ?(segundos?|minutos?|min|horas?|dias?|semanas?|mes(?:es)?)\\b`).exec(t); if (!m) return null; const u = m[2].startsWith('min') ? 'minuto' : m[2].startsWith('mes') ? 'mes' : m[2].replace(/s$/, ''), n = num(m[1]); return n > 0 ? { ms: n * UN[u], achou: m[0], ...(u === 'mes' ? { meses: n } : {}) } : null;
}
/** A hora do relógio na frase: { h, m, achou } */
export function horario(t) {
  let m = /\b(?:ao |a )?meio ?-?dia(?: e meia)?\b/.exec(t); if (m) return { h: 12, m: /meia/.test(m[0]) ? 30 : 0, achou: m[0], certa: true }; if (m = /\b(?:a )?meia ?-?noite\b/.exec(t)) return { h: 0, m: 0, achou: m[0], certa: true };
  m = new RegExp(`\\b(?:as|pras|para as|a partir das|das|ate as|à)? ?(\\d{1,2})(?: ?h(?:oras?)? ?(\\d{2})?|:(\\d{2}))(?: (?:em ponto|e meia))?(?: d[ae] (manha|tarde|noite|madrugada))?\\b`).exec(t) || new RegExp(`\\b(?:as|pras|para as) ${N}(?: e (meia|\\d{1,2}|quinze|trinta|dez|vinte|quarenta))?(?: horas?)?(?: d[ae] (manha|tarde|noite|madrugada))?\\b`).exec(t);
  if (!m) return null; let h, min, parte; if (m.length === 5) { h = Number(m[1]); min = Number(m[2] || m[3] || (/e meia/.test(m[0]) ? 30 : 0)); parte = m[4]; } else { h = num(m[1]); min = m[2] === 'meia' ? 30 : m[2] ? num(m[2]) : 0; parte = m[3]; }
  if (!(h >= 0 && h <= 24) || !(min >= 0 && min < 60)) return null; if (/tarde|noite/.test(parte || '') && h < 12) h += 12; return { h: h % 24, m: min, achou: m[0], certa: !!parte || h > 12 || /:|h/.test(m[0]) };
}
const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** Dia e hora: { em, repete, achados, semHora } */
function quando(t, agora) {
  const d0 = new Date(agora), achados = [], pega = (re) => { const m = re.exec(t); if (m) achados.push(m[0]); return m; }; let dia = null, repete = null, m;
  if (m = new RegExp(`\\ba cada (?:${N} )?(minutos?|horas?|dias?)\\b`).exec(t)) { achados.push(m[0]); const ms = (m[1] ? num(m[1]) : 1) * UN[m[2].replace(/s$/, '')]; return ms >= 5 * MIN ? { em: agora + ms, repete: { cada: ms }, achados } : { curto: true, achados }; }
  const dias = [...t.matchAll(/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)s?(?: ?-?feiras?)?\b/g)];
  if (pega(/\b(todo dia|todos os dias|diariamente|toda (noite|manha))\b/)) repete = { dias: [0, 1, 2, 3, 4, 5, 6] }; else if (dias.length && pega(/\b(toda|todo|todas|todos)( as| os)? (?=(domingo|segunda|terca|quarta|quinta|sexta|sabado))/)) repete = { dias: [...new Set(dias.map((x) => SEM.indexOf(x[1])))].sort() };
  if (dias.length) achados.push(...dias.map((x) => x[0])); const h = horario(t); if (h) achados.push(h.achou);
  if (pega(/\b(de |para |pra )?depois de amanha\b/)) dia = 2; else if (pega(/\b(de |para |pra )?amanha( de manha| cedo| a tarde| a noite| de tarde| de noite)?\b/)) dia = 1; else if (pega(/\b(ainda )?hoje( a noite| a tarde| de noite| de tarde| mais tarde)?\b/)) dia = 0; else if (!repete && dias.length) dia = (SEM.indexOf(dias[0][1]) - d0.getDay() + 7) % 7 || 7;
  let parte = achados.join(' '), padrao = /noite/.test(parte) ? 20 : /tarde/.test(parte) ? 15 : /manha|cedo/.test(parte.replace(/amanha/g, '')) ? 8 : null; if (h && /noite|tarde/.test(parte) && h.h < 12 && !h.certa) h.h += 12;
  let data = null; if (dia === null && !repete && (m = /\bdia (\d{1,2})(?: de (janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))?\b/.exec(t))) { achados.push(m[0]); const mes = m[2] ? ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'].indexOf(m[2]) : d0.getMonth(), n = Number(m[1]); data = new Date(d0.getFullYear(), mes, n); if (data.getDate() !== n) return { achados, errada: true }; if (data < meiaNoite(d0)) { if (m[2]) data.setFullYear(data.getFullYear() + 1); else data.setMonth(data.getMonth() + 1); } }
  const hh = h || (padrao !== null ? { h: padrao, m: 0 } : null); if (!hh) return dia === null && !data && !repete ? null : { achados, semHora: true, dia, data, repete };
  if (repete) { repete.h = hh.h; repete.m = hh.m; return { em: proxima(repete, agora), repete, achados }; }
  let x = data ? new Date(data) : meiaNoite(d0); if (!data) x.setDate(x.getDate() + (dia || 0)); x.setHours(hh.h, hh.m, 0, 0);
  if (dia === null && !data && x <= d0) { if (h && !h.certa && h.h < 12 && new Date(x).setHours(h.h + 12) > agora) x.setHours(h.h + 12); else x.setDate(x.getDate() + 1); } // "às 7", dito às 15 h, é às 19 de hoje
  return x.getTime() > agora ? { em: x.getTime(), achados } : { achados, passou: true };
}
/** A próxima vez de um lembrete que repete. */
export function proxima(r, depois) { if (r.cada) return depois + r.cada; const x = new Date(depois); for (let i = 0; i < 8; i++) { const y = new Date(x.getFullYear(), x.getMonth(), x.getDate() + i, r.h, r.m); if (r.dias.includes(y.getDay()) && y.getTime() > depois) return y.getTime(); } return depois + DIA; }

const TIMER = /\b(timer|timers|cronometros?|temporizador(es)?)\b/, ALARME = /\b(alarmes?|despertador|me acorda|me acorde|me desperta|soneca)\b/, LEMBRA = /\b((me |mim )?(lembra|lembre|lembrar|avisa|avise|avisar|cutuca)( de)?( me)?( (lembrar|avisar))?|(nao (me )?deixa? (eu )?|nao me deixe )esquecer|me chama (?=as |daqui |amanha |hoje |a? ?meio)|me da um toque|poe na agenda|(adiciona|coloca|anota|marca|bota) (na|em minha|na minha) agenda|lembretes?|compromissos?)\b/;
const limpaNome = (s) => s.replace(/\b(por favor|jarvis|chamad[oa]|com o nome( de)?)\b/g, ' ').replace(/[,"']/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:(?:de|do|da|pra|para|pro|que|e|eu|o|a|um|uma|me|em|no|na|as|depois|daqui|por)\s+)+/, '').replace(/(?:\s+(?:de|do|da|pra|para|pro|em|no|na|as|a|o|e|daqui|por|que|com|toda|todo|todas|cada|mais tarde))+$/, '').replace(/^mais tarde (de |do |da |pra |para |pro )?/, '').trim().replace(/^(de|do|da|no|na|o|a|pro|pra|para|em|e|que|um|uma|ativa|desativa)$/, '');
/** A palavra dita com acento: casa o nome limpo com o que a pessoa escreveu. */
function comAcento(nome, cru) { const w = String(cru).replace(/[?!.,;:"“”]/g, ' ').split(/\s+/).filter(Boolean), n = nome.split(' '), l = w.map((x) => limpar(x)); for (let i = 0; i + n.length <= w.length; i++) if (n.every((x, k) => l[i + k] === x)) return w.slice(i, i + n.length).join(' '); return n.map((x) => { const k = l.indexOf(x); return k >= 0 ? w[k] : x; }).join(' '); }

/** { oque: 'criar'|'listar'|'falta'|'cancelar'|'somar'|'pausar'|'retomar'|'semhora', ... } ou null. */
export function pedidoDeLembrete(frase, agora = Date.now()) {
  const t = limpar(frase).replace(/,/g, ' ').replace(/\s+/g, ' ').trim(), timer = TIMER.test(t), alarme = ALARME.test(t), lembra = LEMBRA.test(t) && !/^(o que|que) (voce|vc) (lembra|sabe)|^(voce )?(se )?lembra (d[aeo](?! me\b)|quando|que)\b/.test(t) && !/\bse\b.*\b(chover|chuva|cair|passar|ficar)\b|\bquando (eu|a|o)\b/.test(t); let m;
  if (/^(se|quando) |^(ativa|desativa|liga|desliga) o alarme$/.test(t)) return null;
  if (/\b(tv|televisao|ar|luz|luzes|som|tomada)\b/.test(t) && /\b(liga|desliga|apaga|acende|desligar|ligar|apagar)\b/.test(t) && !lembra && !((timer || alarme) && /^(cancela|cancele|tira|remove|para)\b/.test(t))) return null; // é comando agendado
  const quem = (s) => { const x = limpaNome(s.replace(TIMER, ' ').replace(ALARME, ' ').replace(/\b(lembretes?|compromissos?|aquele|aquela|esse|essa|meu|minha|todos|todas|os|as)\b/g, ' ')); return x || null; };
  if (/^(quais|que|quantos|tem|lista|mostra|me mostra|me diz|quais sao)\b.*\b(timers?|alarmes?|lembretes?|cronometros?|compromissos?)\b|^(o que|que) (eu )?(tenho|tem) (pra|para) (fazer )?(hoje|amanha|essa semana)|^(qual|quais) (e )?(o |os )?(meu|meus) compromissos?|^(o que tem|tem alguma coisa) (na (minha )?agenda|marcad\w+|vencendo)/.test(t)) return { oque: 'listar', dia: /\bamanha\b/.test(t) ? 1 : /\bhoje\b/.test(t) ? 0 : null };
  if (/^(quanto|quantos)( tempo| minutos)? (ainda )?falta(m)?( (pra|para|pro|no|do|o|de|a)\b.*)?$/.test(t) && !/\b(natal|ano novo|carnaval|pascoa|fim do (mes|ano)|dias|feriado|comprar|aniversario)\b/.test(t) || /^ja (deu|acabou) o tempo/.test(t)) return { oque: 'falta', nome: quem(t.replace(/^(quanto|quantos)( tempo| minutos)? (ainda )?faltam?|^ja (deu|acabou) o tempo/, '')) };
  if ((timer || alarme || /\blembretes?|compromisso\b/.test(t)) && /^(por favor )?(cancela|cancele|apaga|para|pare|tira|remove|desliga|desativa|exclui|zera|esquece)\b/.test(t) && !duracao(t)) return { oque: 'cancelar', todos: /\b(todos|todas|os (timers|cronometros|alarmes|lembretes))\b/.test(t), nome: quem(t.replace(/^(por favor )?\w+/, '').replace(/\b(da|do|de) (?=reuniao)/, '')) };
  if (m = /^(?:marca|ja fiz|fiz|conclui|terminei)(?: a tarefa| o lembrete)?(?: d[aeo])? (.+?)(?: como (?:feit[oa]|pront[oa]|concluid[oa]))$/.exec(t)) return { oque: 'cancelar', feito: true, nome: quem(m[1]) };
  if (/^(pausa|pause|segura) (o )?(timer|cronometro)/.test(t)) return { oque: 'pausar', nome: quem(t.replace(/^\w+/, '')) }; if (/^(retoma|continua|volta|solta) (o )?(timer|cronometro)/.test(t)) return { oque: 'retomar', nome: quem(t.replace(/^\w+/, '')) };
  if ((m = /^(adiciona|bota|coloca|poe|soma|aumenta|da|acrescenta|tira|diminui|reduz)( so)?( mais)? /.exec(t)) && duracao(t) && (/\bmais\b/.test(t) || /^(tira|diminui|reduz|aumenta|soma)/.test(t)) && !/\b(lista|agenda)\b/.test(t)) { const d = duracao(t); return { oque: 'somar', ms: (/^(tira|diminui|reduz)/.test(m[1]) ? -1 : 1) * d.ms, nome: quem(t.slice(m[0].length).replace(d.achou, ' ')) }; }
  const marca = /^(marca|conta|bota|coloca|poe|cronometra|comeca a contar)\b/.test(t) && !!duracao(t) && !/\b(lista|graus|volume|ar|tarefa)\b/.test(t); if (!timer && !alarme && !lembra && !marca) return null;
  if (/^(como|por ?que|o que e|qual a|qual o|quem|voce (faz|tem|consegue))\b/.test(t)) return null;
  // dois timers de uma vez
  const v = t.split(/\s+e (?:outro|um) (?=de|com|para|pra|\d)/); if (timer && v.length === 2 && duracao(v[0])) v[1] = v[1].replace(/^(de |com )?(\d{1,3})(?! ?(segundo|minuto|min|hora))/, '$1$2 minutos'); if (timer && v.length === 2 && duracao(v[0]) && duracao(v[1])) return { oque: 'varios', itens: v.map((x) => { const d = duracao(x); return { tipo: 'timer', em: agora + d.ms, ms: d.ms, nome: acentuar(quem(x.replace(/^.*?(dois|2) timers?:?/, '').replace(d.achou, ' ').replace(/^\s*(bota|coloca|poe|marca)?( um)? (de )?/, ' ')), frase) }; }) };
  const semInicio = t.replace(/^(por favor |entao |e )?/, ''), d = /\b(as|dia) \d/.test(t) && !/\bdaqui\b/.test(t) ? null : duracao(t.replace(/\ba cada\b.*$/, ' ')), q = d ? null : quando(t, agora);
  let resto = semInicio.replace(TIMER, ' ').replace(ALARME, ' ').replace(LEMBRA, ' ').replace(/^(\s*(marca|conta|bota|coloca|poe|cria|criar|adiciona|anota|cronometra|programa|faz)\b)/, ' ').replace(/\b(me )?(avisar|lembrar|avisa|lembra)\b/g, ' '); if (d) resto = resto.replace(d.achou, ' '); for (const a of (q?.achados || []).sort((x, y) => y.length - x.length)) resto = resto.replace(a, ' ');
  const nome = acentuar(limpaNome(resto), frase), tipo = alarme ? 'alarme' : timer || marca || (d && d.ms < 3 * HORA) ? 'timer' : 'lembrete';
  if (d) return d.ms < 5000 ? null : { oque: 'criar', tipo, em: d.meses ? new Date(agora).setMonth(new Date(agora).getMonth() + d.meses) : agora + d.ms, ms: d.ms, nome };
  if (q?.curto) return { oque: 'recusa', texto: 'Repetir com menos de 5 minutos fica cansativo. Diga um intervalo maior.' }; if (q?.errada) return { oque: 'recusa', texto: 'Esse dia não existe nesse mês. Confere?' }; if (q?.passou) return { oque: 'recusa', texto: 'Esse horário já passou. Quer para amanhã?' };
  if (!q || q.semHora) return nome || q ? { oque: 'semhora', tipo, nome, dia: q?.dia ?? null, data: q?.data?.getTime() ?? null, repete: q?.repete || null } : { oque: 'semhora', tipo, nome: null, dia: null };
  return { oque: 'criar', tipo, em: q.em, nome, repete: q.repete || null };
}
const acentuar = (n, cru) => (n ? comAcento(n, cru).slice(0, 100) : null);
/** Completa um lembrete que ficou sem hora: "às 9", "daqui a meia hora". */
export function completarHora(falta, frase, agora = Date.now()) {
  const t = limpar(frase); if (t.split(' ').length > 8) return null; const d = duracao(t); if (d) return { ...falta, oque: 'criar', em: agora + d.ms, ms: d.ms }; const n = /^\d{1,2}$/.test(t) ? `as ${t}` : t, base = falta.repete ? ` ${falta.repete.dias.length === 7 ? 'todo dia' : `toda ${falta.repete.dias.map((x) => SEM[x]).join(' e ')}`}` : falta.dia === 1 && !/hoje|amanha/.test(n) ? ' amanha' : falta.dia === 0 && !/amanha/.test(n) ? ' hoje' : '';
  const q = quando(`${n}${base}`, agora); if (!q?.em) return null; if (falta.data && !q.repete) { const x = new Date(falta.data), y = new Date(q.em); x.setHours(y.getHours(), y.getMinutes(), 0, 0); if (x.getTime() <= agora) return null; q.em = x.getTime(); } return { ...falta, oque: 'criar', em: q.em, repete: q.repete || null };
}
const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
export function falarDuracao(ms) { const s = Math.max(1, Math.round(ms / 1000)); if (s < 60) return pl(s, 'segundo', 'segundos'); let m = Math.round(s / 60); if (s < 600 && s % 60 && s < 300) { const mm = Math.floor(s / 60); return `${pl(mm, 'minuto', 'minutos')} e ${pl(s % 60, 'segundo', 'segundos')}`; } if (m < 60) return pl(m, 'minuto', 'minutos'); if (m < 1440) { const h = Math.floor(m / 60); m %= 60; return `${pl(h, 'hora', 'horas')}${m ? ` e ${pl(m, 'minuto', 'minutos')}` : ''}`; } return pl(Math.round(m / 1440), 'dia', 'dias'); }
export function falarQuando(em, agora = Date.now(), repete = null) {
  const x = new Date(em), hm = `${x.getHours()}h${x.getMinutes() ? String(x.getMinutes()).padStart(2, '0') : ''}`, as = x.getHours() === 1 ? 'à' : 'às'; if (repete?.cada) return `a cada ${falarDuracao(repete.cada)}`; if (repete) return `${repete.dias.length === 7 ? 'todo dia' : `toda ${repete.dias.map((d) => NOME[d]).join(' e ')}`}, ${as} ${hm}`;
  const n = Math.round((meiaNoite(x) - meiaNoite(new Date(agora))) / DIA); return `${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 7 ? NOME[x.getDay()] : `dia ${x.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`}, ${as} ${hm}`;
}
