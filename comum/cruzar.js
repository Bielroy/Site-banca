// Junta o que a casa já sabe (aparelhos, consumo, rotinas, tempo) para responder "vale a pena ligar o ar?", "posso estender roupa?", "esqueci algo ligado?".
// Só conta e texto. O que não veio, a resposta DIZ que não sabe. Nada aqui liga ou desliga: no máximo sugere um botão.
import { limpar } from './entender.js';
import { ceu } from './clima.js';

const OPINIAO = '(?:vale(?: a pena)?|compensa|devo|deveria|devia|e bom|e melhor|melhor|seria (?:bom|melhor)|faz sentido|precisa|preciso (?:mesmo )?(?:de|ligar|usar|abrir|fechar)|posso|ligo|desligo|abro|fecho|uso|(?:voce )?acha que(?: eu)?(?: devo)?)', APARELHO = '(?:ar|ar condicionado|split|tv|televisao|luz|geladeira|som|tomada|ventilador)';
const PERGUNTAS = [
  ['custo', new RegExp(`^(?:quanto|qual)\\b.*\\b(?:custa|gasta|gastaria|custaria|custo|gasto|sai|consome|vou gastar)\\b.*\\b(?:por hora|horas?|noite toda|noite inteira|dia todo|dia inteiro)\\b`)],
  ['ar', new RegExp(`^${OPINIAO}\\b.*\\b(?:ar|ar condicionado|split)\\b`)], ['janela', new RegExp(`^(?:${OPINIAO}|da para|posso)\\b.*\\bjanelas?\\b`)], ['roupa', /^(?:da para|posso|vale|devo|e bom|consigo|estendo|lavo|penduro)\b.*\b(?:roupas?|varal)\b|^(?:a )?roupas? (?:seca|vai secar)\b/],
  ['conta', /\b(?:previsao|estimativa) d[ao] (?:conta|fatura)\b|\b(?:quanto|previsao|estimativa|em quanto)\b.*\b(?:vai (?:dar|vir|ficar|ser|fechar)|vou pagar|fim do mes|final do mes)\b.*(?:\bconta\b|\bluz\b|\benergia\b)?|\bconta (?:de luz |de energia )?vai (?:vir|ser|ficar)\b/],
  ['gastando', /^(?:o que|quem|qual aparelho)\b.*\b(?:gastando|consumindo|puxando)\b|\bo que (?:e que )?(?:mais gasta|gasta mais)\b|^o que (?:e )?que? ?mais gasta\b/], ['economizar', /\b(?:como|quero|dicas?|da para)\b.*\b(?:economiz\w+|gastar menos|pagar menos|baixar a conta|diminuir a conta|reduzir a conta)\b/],
  ['casa', /^(?:como (?:esta|estao) (?:a casa|as coisas(?: em casa)?|tudo em casa)|(?:posso|da para) (?:sair|viajar)(?: (?:tranquilo|sossegado|de casa|em paz))?|(?:sera que )?(?:deixei|esqueci|ficou) (?:alguma coisa|algo|algum aparelho) (?:ligad[oa]|aces[oa]|abert[oa])|(?:esta )?tudo (?:certo|em ordem|desligado|ok) (?:em casa|na casa))$/],
  ['dia', /^(?:(?:me )?(?:da|faz|quero) )?(?:um |o )?resumo (?:do (?:meu )?dia|de hoje)$|^(?:como|o que) (?:vai ser|me espera)(?: o)?(?: meu)?(?: dia| hoje)(?: de hoje)?$/], ['rotinas', /^(?:quais|que|mostra|me mostra|lista)(?: sao)?(?: as)?(?: minhas)? (?:rotinas|automacoes)(?: (?:eu tenho|tem|existem|da casa|ativas))?$|^o que (?:esta|tem|vai) (?:programado|agendado|acontecer)(?: (?:para )?hoje| na casa)?$/],
];
const ajeita = (f) => limpar(f).replace(/,/g, ' ').replace(/\b(ta|tah)\b/g, 'esta').replace(/\btao\b/g, 'estao').replace(/\bpr[ao]\b/g, 'para').replace(/^(?:(?:e ai|entao|jarvis|ei|olha|me diz|sera que) )+/, '').replace(/ (?:agora|hoje|ou nao|por favor|jarvis|entao|ne)(?= |$)/g, (x) => (/hoje/.test(x) ? x : '')).replace(/\s+/g, ' ').trim();
/** Qual cruzamento a frase pede? null = nenhum. */
export function cruzamento(frase) { const t = ajeita(frase); if (/\bconta\b.*\b(?:piada|ate)\b/.test(t)) return null; for (const [id, re] of PERGUNTAS) if (re.test(t) && !(id === 'conta' && !/\b(?:conta|fatura|luz|energia|pagar)\b/.test(t))) return id; return null; }
/** "devo desligar a TV?" pede opinião, não ordem: as regras de comando não podem pegar. */
export const pedeOpiniao = (frase) => new RegExp(`^(?:vale(?: a pena)?|compensa|devo|deveria|devia|seria (?:bom|melhor)|faz sentido|ligo|desligo|abro|fecho|(?:voce )?acha que|quanto (?:custa|gasta|custaria|gastaria|sai|consome)|posso (?:ligar|desligar|deixar))\\b.*\\b(?:${APARELHO}|janelas?|tudo)\\b`).test(ajeita(frase));

const tem = Number.isFinite, reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), n1 = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), g = (v) => `${Math.round(v)} graus`, junta = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0] || ''), frase = (...l) => l.filter(Boolean).join(' ');
const NUM = { uma: 1, um: 1, duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12 };
function horasDe(t) { if (/\b(noite toda|noite inteira)\b/.test(t)) return [8, 'a noite toda, contando 8 horas,']; if (/\b(dia todo|dia inteiro)\b/.test(t)) return [24, 'o dia inteiro']; const m = /\b(\d{1,2}|[a-z]+) horas?\b/.exec(t), h = m && (Number(m[1]) || NUM[m[1]]); return h > 0 && h <= 24 ? [h, h === 1 ? 'uma hora' : `${h} horas`] : [1, 'uma hora']; }
/** Maior chance de chuva nas próximas n horas de hoje. null = não sei. */
function chuvaPerto(d, n) { const l = (d?.horas || []).map((c, h) => [h, c]).filter(([h, c]) => h >= d.hora && h <= d.hora + n && tem(c)); return l.length ? l.reduce((m, x) => (x[1] > m[1] ? x : m)) : null; }
const chovendo = (d) => (tem(d?.agora?.chuva) && d.agora.chuva > 0) || (tem(d?.agora?.codigo) && ceu(d.agora.codigo).forma === 'chuva');

/**
 * d: { aps, tempo: previsão de servidor/clima.js ou null, semTempo: por que não veio, energia: { mes, semana } ou null, watts: {id: W} ou null, tarifa, rotinas ou null, agenda ou null, agora }
 * Devolve { texto, sugestoes?, forma?, usouTempo }.
 */
export function cruzar(id, f, d) {
  const t = ajeita(f), { aps, tempo: p } = d, ligado = (a) => a.estado?.ligado === true && !a.fora, muda = aps.filter((a) => !['camera', 'geladeira'].includes(a.tipo)), on = muda.filter(ligado), mudos = muda.filter((a) => a.fora || !a.estado), W = (a) => d.watts?.[a.id], semTempo = d.semTempo ? `Não sei como está lá fora. ${d.semTempo}` : 'Não sei como está lá fora.';
  const quente = tem(p?.agora?.sensacao) ? p.agora.sensacao : p?.agora?.temperatura, fora = tem(p?.agora?.temperatura) ? `Lá fora faz ${g(p.agora.temperatura)}${tem(p.agora.sensacao) && Math.abs(p.agora.sensacao - p.agora.temperatura) >= 2 ? `, com sensação de ${Math.round(p.agora.sensacao)}` : ''}.` : '';
  const porHora = (a) => (tem(W(a)) && W(a) > 0 && d.tarifa ? W(a) / 1000 * d.tarifa : null), semRede = mudos.length ? `Não consegui ler: ${junta(mudos.map((a) => a.nome))}.` : '', desliga = (l) => l.filter((a) => a.acoes?.includes('desligar')).slice(0, 3).map((a) => `Desliga ${a.nome}`);

  if (id === 'ar') {
    const ares = aps.filter((a) => a.tipo === 'ar'); if (!ares.length) return { texto: 'Não tem ar que você possa usar por aqui.' };
    const citado = ares.filter((a) => [a.nome, a.comodo].some((x) => x && limpar(x).length > 2 && t.includes(limpar(x)))), l = citado.length ? citado : ares, ja = l.filter(ligado), dentro = l.map((a) => a.estado?.ambiente).find(tem), ref = dentro ?? quente, chuva = chovendo(p);
    const medida = tem(dentro) ? `Aqui dentro está em ${g(dentro)}.` : frase(fora, fora && 'Não tenho termômetro dentro de casa.'), caro = l.map(porHora).find(tem), custo = tem(caro) ? `Ligado, ele gasta cerca de ${reais(caro)} por hora, pela potência cadastrada.` : '';
    if (!tem(ref)) return { texto: frase(semTempo, ja.length ? `${ja[0].nome} já está ligado.` : '', custo, 'Pelo conforto, você decide.'), sugestoes: ja.length ? [] : l.filter((a) => a.acoes?.includes('ligar')).slice(0, 3).map((a) => `Liga ${a.nome}`) };
    if (ja.length) { const a = ja[0], s = a.estado?.temperatura; return { texto: frase(`${a.nome} já está ligado${tem(s) ? ` em ${n1(s)} graus` : ''}.`, medida, ref < 24 ? 'Já está fresco: dá para desligar.' : tem(s) && s < 23 ? 'Subir um ou dois graus gasta menos.' : 'Com esse calor, faz sentido deixar.'), usouTempo: !tem(dentro), sugestoes: ref < 24 ? desliga([a]) : [] }; }
    const acha = ref >= 28 ? 'Está quente: acho que vale.' : ref >= 24 ? (chuva ? 'Está no meio do caminho. Com a janela fechada por causa da chuva, pode valer.' : 'Está no meio do caminho: a janela aberta ou um ventilador pode bastar.') : 'Acho que não precisa: está fresco.';
    return { texto: frase(acha, medida, ref >= 24 ? custo : ''), usouTempo: !tem(dentro), forma: ref >= 28 ? 'sol' : undefined, sugestoes: ref >= 24 ? l.filter((a) => a.acoes?.includes('ligar')).slice(0, 3).map((a) => `Liga ${a.nome}`) : [] };
  }
  if (id === 'janela') {
    if (!p) return { texto: semTempo }; const c = chuvaPerto(p, 3), ares = on.filter((a) => a.tipo === 'ar'), ar = ares.length ? `${ares[0].nome} está ligado: com a janela aberta ele gasta à toa.` : '';
    const acha = chovendo(p) ? 'Melhor deixar fechada: parece estar chovendo.' : c && c[1] >= 50 ? `Pode abrir, mas fique de olho: ${c[1]}% de chance de chuva perto das ${c[0]} h.` : ar ? 'Sem chuva por perto.' : !c ? 'Não parece estar chovendo, mas não tenho a chance de chuva das próximas horas.' : quente >= 32 ? 'Sem chuva por perto, mas o ar de fora está bem quente.' : 'Pode abrir: sem muita chance de chuva nas próximas horas.';
    return { texto: frase(acha, fora, ar), usouTempo: true };
  }
  if (id === 'roupa') {
    if (!p) return { texto: semTempo }; const c = chuvaPerto(p, 6); if (chovendo(p)) return { texto: 'Melhor não: parece estar chovendo agora.', usouTempo: true, forma: 'chuva' };
    if (p.hora >= 17) { const am = p.dias.find((x) => x.dia > p.hoje); return { texto: frase('Já está tarde para secar no sol.', tem(am?.chance) ? `Amanhã a chance de chuva é de ${am.chance}%.` : 'Não tenho a chance de chuva de amanhã.'), usouTempo: true }; }
    if (!c) return { texto: 'Não está chovendo, mas não tenho a chance de chuva das próximas horas.', usouTempo: true };
    return { texto: c[1] >= 60 ? `Melhor não: ${c[1]}% de chance de chuva perto das ${c[0]} h.` : c[1] >= 30 ? `É um risco: ${c[1]}% de chance de chuva perto das ${c[0]} h.` : frase(`Pode estender: a chance de chuva nas próximas horas não passa de ${c[1]}%.`, fora), usouTempo: true, forma: c[1] >= 60 ? 'chuva' : 'sol' };
  }
  if (id === 'casa') {
    const gel = aps.find((a) => a.tipo === 'geladeira' && a.estado?.porta === 'aberta'), c = p && chuvaPerto(p, 4);
    return { texto: frase(on.length ? `${on.length === 1 ? 'Está ligado' : 'Estão ligados'}: ${junta(on.map((a) => a.nome))}.` : muda.length > mudos.length ? 'Não vejo nada ligado.' : '', gel ? 'A porta da geladeira está aberta.' : '', semRede, c && c[1] >= 50 ? `E leve guarda-chuva: ${c[1]}% de chance perto das ${c[0]} h.` : '', 'Porta, janela e fogão eu não vejo.'), usouTempo: !!(c && c[1] >= 50), sugestoes: desliga(on) };
  }
  if (id === 'gastando') {
    if (!d.watts) return { texto: 'Seu acesso não mostra o consumo.' }; const l = aps.filter((a) => ligado(a) && tem(W(a)) && W(a) > 0).sort((a, b) => W(b) - W(a)); if (!l.length) return { texto: frase('Dos aparelhos cadastrados, não vejo nenhum ligado agora.', semRede) };
    const s = l.reduce((x, a) => x + W(a), 0); return { texto: frase(`Agora, o que mais puxa é ${l[0].nome}, com cerca de ${Math.round(W(l[0]))} watts.`, l.length > 1 ? `Somando ${l.length} aparelhos, dá uns ${Math.round(s)} watts, ou ${reais(s / 1000 * d.tarifa)} por hora.` : `São uns ${reais(s / 1000 * d.tarifa)} por hora.`, 'É estimativa, só com o que está cadastrado.'), sugestoes: desliga(l.filter((a) => a.tipo !== 'geladeira')) };
  }
  if (id === 'custo') {
    if (!d.watts) return { texto: 'Seu acesso não mostra o consumo.' }; const tipo = [['ar', /\b(ar|split)\b/], ['tv', /\b(tv|televisao)\b/], ['luz', /\b(luz|luzes|lampada)\b/], ['geladeira', /\bgeladeira\b/], ['som', /\bsom\b/], ['tomada', /\btomada\b/]].find(([, r]) => r.test(t))?.[0], l = aps.filter((a) => a.tipo === tipo && tem(porHora(a))), a = l.find((x) => x.comodo && t.includes(limpar(x.comodo))) || l[0]; if (!a) return { texto: 'Desse aparelho eu não tenho a potência, então não sei calcular.' };
    const [h, nome] = horasDe(t); return { texto: `${a.nome} ligado ${nome} gasta perto de ${n1(W(a) * h / 1000)} kWh, uns ${reais(porHora(a) * h)}. Usei a potência cadastrada, de ${Math.round(W(a))} watts; na prática pode ser menos.` };
  }
  if (id === 'conta') {
    if (!d.energia) return { texto: 'Seu acesso não mostra o consumo.' }; const x = new Date(d.agora), hoje = x.getDate(), noMes = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(), cheios = d.energia.mes.dias.filter((y) => Number(y.dia.slice(8)) < hoje);
    if (cheios.length < 3) return { texto: 'Ainda tenho poucos dias deste mês anotados para prever. Pergunte de novo daqui a uns dias.' };
    const media = cheios.reduce((s, y) => s + y.kwh, 0) / cheios.length; return { texto: `Se continuar assim, os aparelhos cadastrados fecham o mês em cerca de ${reais(media * noMes * d.tarifa)}, uns ${Math.round(media * noMes)} kWh. Contei a média de ${cheios.length} dias. A conta de verdade é maior: tem chuveiro, taxas e o que não está cadastrado.` };
  }
  if (id === 'economizar') {
    if (!d.energia) return { texto: 'Seu acesso não mostra o consumo.' }; const m = d.energia.mes, a = m.aparelhos[0]; if (!a || !(m.kwh > 0)) return { texto: 'Ainda não tenho consumo anotado para apontar o maior gasto. A conta começa quando a central fica ligada.' };
    const dica = { ar: 'Deixe um ou dois graus mais quente, com porta e janela fechadas, e desligue ao sair.', tv: 'Desligue quando ninguém estiver vendo.', geladeira: 'Confira a borracha da porta e não guarde nada quente.', luz: 'Apague ao sair e prefira lâmpada LED.' }[a.tipo] || 'Desligue quando não estiver usando.';
    return { texto: frase(`Neste mês, o que mais pesou foi ${a.nome}: ${Math.round(a.kwh / m.kwh * 100)}% do que eu consigo medir.`, dica, on.length ? `Agora há ${on.length === 1 ? 'um aparelho ligado' : `${on.length} ligados`}.` : ''), sugestoes: ['O que está gastando energia agora?', 'O que está ligado?'] };
  }
  const x = new Date(d.agora), hm = `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`, hojeSo = (d.rotinas || []).filter((r) => r.hora && (!r.dias?.length || r.dias.includes(x.getDay())) && r.hora > hm).sort((a, b) => (a.hora < b.hora ? -1 : 1));
  if (id === 'rotinas') {
    if (!d.rotinas) return { texto: 'Seu acesso não inclui as rotinas.' }; if (/\bo que\b/.test(t)) { const n = (d.agenda || []).length, a = n ? `Há ${n === 1 ? 'um agendamento' : `${n} agendamentos`}, o próximo às ${new Date(d.agenda[0].em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` : ''; return { texto: hojeSo.length || a ? frase(hojeSo.length ? `Ainda hoje: ${junta(hojeSo.map((r) => `${r.nome}, às ${r.hora}`))}.` : '', a) : 'Não tem nada programado para o resto de hoje.' }; }
    return { texto: d.rotinas.length ? `Você tem ${d.rotinas.length === 1 ? 'uma rotina' : `${d.rotinas.length} rotinas`}: ${junta(d.rotinas.slice(0, 8).map((r) => r.nome + (r.hora ? `, às ${r.hora}` : '')))}.` : 'Ainda não tem rotina. Dá para criar na aba Rotinas.', abrir: 'rotinas' };
  }
  if (id === 'dia') {
    const h = p?.dias.find((y) => y.dia === p.hoje), c = p && chuvaPerto(p, 24), k = d.energia?.mes.dias.find((y) => y.dia === `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`);
    return { texto: frase(`${x.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (y) => y.toUpperCase())}.`, h && tem(h.min) && tem(h.max) ? `Em ${p.cidade}, de ${Math.round(h.min)} a ${g(h.max)}${c ? `, com até ${c[1]}% de chance de chuva no que falta do dia` : ''}.` : semTempo, on.length ? `Ligados agora: ${junta(on.map((a) => a.nome))}.` : 'Não vejo nada ligado.', hojeSo.length ? `Ainda hoje roda ${junta(hojeSo.slice(0, 3).map((r) => `${r.nome}, às ${r.hora}`))}.` : '', k ? `Gasto de hoje até aqui: ${n1(k.kwh)} kWh.` : ''), usouTempo: !!h };
  }
  return null;
}
export const USA_TEMPO = new Set(['ar', 'janela', 'roupa', 'casa', 'dia']);
