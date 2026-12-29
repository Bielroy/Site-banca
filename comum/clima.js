// Pergunta sobre o tempo: entende a frase e monta a resposta. Só conta e texto; quem busca a previsão é servidor/clima.js.
import { limpar } from './entender.js';

const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'], NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const QUANDO = [
  ['depois', /\b(para |pra |de )?depois de amanha\b/], ['amanha', /\b(para |pra |de |ate )?amanha( (de manha|cedo|a tarde|de tarde|a noite|de noite))?\b/],
  ['fds', /\b((no|nesse|neste|esse|este|para o|pra o|pro|do|de) )?(fim|final) de semana\b/], ['semana', /\b((a|da|na|essa|esta|dessa|desta|nessa|nesta|para a|pra|de) )?(proxima )?semana( toda| que vem)?\b|\b((os|nos|dos|para os|pros) )?proximos dias\b/],
  ['hoje', /\b(para |pra |de |ainda )?(hoje( (de manha|a tarde|de tarde|a noite|de noite))?|mais tarde|essa noite|esta noite|essa tarde|esta tarde)\b/], ['agora', /\b(agora|nesse momento|neste momento|no momento)\b/],
];
const CHUVA = /^(sera que )?(vai|pode|deve|ta para|ta pra|esta para) (ter )?(chover|cair (uma )?(chuva|agua)|chuva|temporal|garoar|dar (chuva|temporal|praia))( muito)?$|^(ta|esta|sera que ta|sera que esta) (chovendo|garoando)$|^(tem|vem|vai vir) (chuva|temporal)( vindo)?$|^(sera que )?(chove|chuva)$|^(qual (e )?(a )?)?(chance|probabilidade|previsao) de chuva$|^(eu )?(preciso|precisa|devo|e bom|e para|e pra|tenho que|vou precisar|levo)( de)?( levar| de levar)?( o| um)? ?(guarda ?chuva|capa de chuva)$/;
const GERAL = /^(o )?tempo$|^(como|qual)( e que)?( (esta|ta|e|vai (ficar|estar|ser)|fica|anda))?( o| a)? (tempo|clima|previsao( do tempo)?)$|^como (o|a) (tempo|clima) (esta|ta|vai (ficar|estar))$|^((me )?(diz|diga|fala|fale|mostra|da|ve) )?(a |o )?(previsao( do tempo)?|clima|tempo la)$|^como (esta|ta) la$|^(vai|sera que vai) (fazer|dar|ter|abrir)( o| um)? ?(sol|tempo bom)$|^vai (ta|estar) (sol|nublado|bonito|bom|feio)$|^(ta|esta) (sol|nublado)$/;
const GRAUS = /^(qual|quantos|quanto)( e)?( a| os)? ?(temperatura|graus)( (esta|ta|esta fazendo|ta fazendo|vai fazer|faz|vai ficar|maxima|minima))?$|^(sera que )?(vai|ta|esta) (fazer|fazendo|ficar|estar|dar)?( muito)? ?(calor|frio|quente|abafado)$|^(sera que )?vai (esfriar|esquentar|refrescar)$|^(preciso|devo|e bom|levo)( de)?( levar)?( um| uma| o| a)? ?(casaco|blusa|agasalho)$/;
/** { quando, sobre: chuva|geral|graus, lugar } ou null. recente: acabou de falar do tempo, então "e amanhã?" também vale. */
export function perguntaTempo(frase, { recente = false } = {}) {
  let t = limpar(frase).replace(/[,-]/g, ' ').replace(/\b(por favor|entao|gente)\b/g, ' ').replace(/\s+/g, ' ').trim(), quando = null, lugar = null;
  if (/^quando (e que |que )?(vai )?(chover|chove)( de novo)?$/.test(t)) return { quando: 'semana', sobre: 'chuva', lugar: null };
  if (/\b(se|quando|toda vez|sempre que|avisa\w*|como (se )?diz|traduz\w*)\b/.test(t) && !/^sera que\b/.test(t)) return null;
  const fora = /\b((la|aqui|ali) (fora|na rua)|na rua|(por )?aqui( na cidade)?|la fora|na (minha |nossa )?cidade|por (ai|la)|ai)\b/, foraDeCasa = fora.test(t); t = t.replace(fora, ' ').replace(/\s+/g, ' ').trim();
  for (const [k, re] of QUANDO) if (re.test(t)) { quando = k; t = t.replace(re, ' '); break; }
  if (!quando) { const m = /\b(?:n[ao] |de |para |pra |ess[ae] |est[ae] )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?: ?feira)?(?: que vem)?\b/.exec(t); if (m) { quando = DIAS.indexOf(m[1]); t = t.replace(m[0], ' '); } }
  t = t.replace(/\s+/g, ' ').trim(); const solta = t;
  const l = / (?:em|no|na|de|do|da|para|pra) ([a-z][a-z' ]{2,39})$/.exec(t), testa = (x) => (CHUVA.test(x) ? 'chuva' : GERAL.test(x) ? 'geral' : GRAUS.test(x) ? 'graus' : null);
  let sobre = testa(t); if (!sobre && l) { sobre = testa(t.slice(0, l.index).trim()); if (sobre === 'graus' && !/ (em|no|na) /.test(l[0])) return null; /* "temperatura do sol" não é cidade; "em Santos" é */ if (sobre) lugar = l[1].trim(); }
  if (!sobre && recente && quando !== null && /^(e\b ?)?(como fica|vai (chover|ficar)|chove)?$/.test(solta)) sobre = /chov|chuv/.test(solta) ? 'chuva' : 'geral';
  if (t === 'tempo' && quando === null) return null; // "tempo" sozinho pode ser qualquer coisa
  // "está quente?" e "quantos graus?" dentro de casa são sobre o ar; só vira tempo com "lá fora" ou um dia
  if (!sobre || (sobre === 'graus' && !foraDeCasa && !lugar && (quando === null || quando === 'agora') && !recente)) return null;
  return { quando: quando ?? (sobre === 'chuva' && !/\b(chovendo|garoando)\b/.test(solta) ? 'hoje' : 'agora'), sobre, lugar };
}

// Códigos da Organização Meteorológica Mundial, como o Open-Meteo devolve.
const CEU = [[[0], 'céu limpo', 'sol'], [[1], 'céu quase limpo', 'sol'], [[2], 'algumas nuvens', 'nuvem'], [[3], 'tempo nublado', 'nuvem'], [[45, 48], 'neblina', 'nuvem'], [[51, 53, 55, 56, 57], 'garoa', 'chuva'], [[61, 80], 'chuva fraca', 'chuva'], [[63, 81], 'chuva', 'chuva'], [[65, 82, 66, 67], 'chuva forte', 'chuva'], [[71, 73, 75, 77, 85, 86], 'neve', 'nuvem'], [[95, 96, 97, 99], 'trovoada', 'chuva']];
export const ceu = (c) => { const x = CEU.find(([l]) => l.includes(c)); return x ? { texto: x[1], forma: x[2] } : { texto: null, forma: 'nuvem' }; };
const g = (v) => `${Math.round(v)} ${Math.abs(Math.round(v)) === 1 ? 'grau' : 'graus'}`, tem = Number.isFinite;
const chance = (c, hora) => (!tem(c) ? '' : c >= 70 ? `Deve chover: ${c}% de chance${hora}. Leve guarda-chuva.` : c >= 40 ? `Pode chover: ${c}% de chance${hora}.` : c >= 20 ? `Pouca chance de chuva: ${c}%.` : `Não deve chover: ${c}% de chance.`);
/**
 * d: { cidade, uf, hoje: 'AAAA-MM-DD', hora: 0-23, agora: { temperatura, sensacao, codigo, chuva }, dias: [{ dia, codigo, max, min, chance, mm }], horas: [chance de cada hora de hoje], velha: 'HH:MM' | null }
 * Devolve { texto, forma }. Número que não veio não é inventado.
 */
export function responderTempo(d, { quando, sobre }) {
  const onde = `Em ${d.cidade}`, i0 = d.dias.findIndex((x) => x.dia === d.hoje), dia = (n) => (i0 < 0 ? null : d.dias[i0 + n]), sem = (x) => new Date(`${x.dia}T12:00:00Z`).getUTCDay(), fim = d.velha ? ` Esse dado é das ${d.velha}, porque não consegui atualizar agora.` : '';
  const nao = { texto: `Não tenho a previsão desse dia para ${d.cidade}.`, forma: 'nuvem', falta: true }, faixa = (x) => (tem(x.min) && tem(x.max) ? `de ${Math.round(x.min)} a ${g(x.max)}` : ''), junta = (...l) => l.filter(Boolean).join(' ');
  if (quando === 'agora') {
    const a = d.agora, c = ceu(a.codigo); if (!tem(a.temperatura)) return nao; const h = dia(0), chove = (tem(a.chuva) && a.chuva > 0) || c.forma === 'chuva', s = tem(a.sensacao) && Math.abs(a.sensacao - a.temperatura) >= 2 ? `, com sensação de ${Math.round(a.sensacao)}` : '';
    if (sobre === 'chuva') return { texto: `${junta(`${onde}, ${chove ? 'está chovendo agora' : 'não parece estar chovendo agora'}, com ${g(a.temperatura)}.`, chove ? '' : resto(d, h))}${fim}`, forma: chove ? 'chuva' : c.forma };
    return { texto: `${junta(`${onde}, ${g(a.temperatura)} agora${s}${c.texto ? `, ${c.texto}` : ''}.`, resto(d, h))}${fim}`, forma: c.forma };
  }
  if (quando === 'semana' || quando === 'fds') {
    const l = d.dias.slice(Math.max(0, i0)).filter((x) => (quando === 'fds' ? [0, 6].includes(sem(x)) : true)).slice(0, quando === 'fds' ? (i0 >= 0 && sem(d.dias[i0]) === 0 ? 1 : 2) : 7); if (i0 < 0 || !l.length) return nao;
    if (quando === 'fds') return { texto: `${onde}: ${l.map((x) => `${NOME[sem(x)]}, ${[ceu(x.codigo).texto, faixa(x), tem(x.chance) && `${x.chance}% de chance de chuva`].filter(Boolean).join(', ')}`).join('; ')}.${fim}`, forma: ceu(l[0].codigo).forma };
    const mx = l.map((x) => x.max).filter(tem), mn = l.map((x) => x.min).filter(tem), ch = l.filter((x) => x.chance >= 50).map((x) => (x.dia === d.hoje ? 'hoje' : NOME[sem(x)])); if (!mx.length || !mn.length) return nao;
    return { texto: `${onde}, nos próximos dias: de ${Math.round(Math.min(...mn))} a ${g(Math.max(...mx))}. ${!l.some((x) => tem(x.chance)) ? '' : ch.length ? `Mais chance de chuva: ${ch.length > 1 ? `${ch.slice(0, -1).join(', ')} e ${ch.at(-1)}` : ch[0]}.` : 'Sem dia com muita chance de chuva.'}`.trim() + fim, forma: ch.length ? 'chuva' : 'sol' };
  }
  const n = quando === 'hoje' ? 0 : quando === 'amanha' ? 1 : quando === 'depois' ? 2 : i0 < 0 ? -1 : (quando - sem(d.dias[i0]) + 7) % 7, x = n < 0 ? null : dia(n); if (!x) return nao;
  const nome = { hoje: 'hoje', amanha: 'amanhã', depois: 'depois de amanhã' }[quando] || (n ? NOME[quando] : 'hoje'), c = ceu(x.codigo), chuva = n === 0 ? resto(d, x) : chance(x.chance, '');
  if (n === 0 && sobre === 'chuva') return chuva ? { texto: `${onde}, hoje. ${chuva}${fim}`, forma: /^(Deve|Pode)/.test(chuva) ? 'chuva' : c.forma === 'chuva' ? 'nuvem' : c.forma } : nao;
  const corpo = [nome, c.texto, faixa(x)].filter(Boolean).join(', '); if (corpo === nome && !chuva) return nao;
  return { texto: `${sobre === 'chuva' && chuva ? `${onde}, ${nome}. ${chuva} ${faixa(x) ? `Faz ${faixa(x)}.` : ''}`.trim() : junta(`${onde}, ${corpo}.`, chuva)}${fim}`, forma: c.forma };
}
/** Chuva no que ainda FALTA do dia: às 22 h não adianta falar da chuva da manhã. */
function resto(d, x) {
  const l = (d.horas || []).map((c, h) => [h, c]).filter(([h, c]) => h > d.hora && tem(c)); if (!l.length) return d.hora >= 23 ? 'O dia já está acabando; pergunte de amanhã.' : chance(x?.chance, '');
  const [h, c] = l.reduce((m, y) => (y[1] > m[1] ? y : m)); return chance(c, `, mais perto das ${h} h`);
}

/** Sol, umidade, vento, UV, sensação e máxima: 'nasce' | 'poe' | 'umidade' | 'vento' | 'uv' | 'sensacao' | 'faixa', ou null. */
export function perguntaCeu(frase) {
  const t = limpar(frase).replace(/,/g, ' '); if (/\b(liga|desliga|apaga|acende|todo dia|todos os dias|se (?!poe)|avisa|lembra|quarto|sala|dentro)\b/.test(t)) return null;
  if (/\bsol\b.*\b(nasce|nascer)\b|\b(nascer do sol|amanhece)\b/.test(t)) return 'nasce'; if (/\bsol\b.*\b(poe|se poe|por)\b|\b(por do sol|anoitece|escurece)\b/.test(t) && /\b(hora|horas|que horas|quando)\b/.test(t)) return 'poe';
  if (/\bumidade\b|\bar\b.*\b(seco|umido)\b/.test(t) && !/\b(modo|bota|coloca|deixa)\b/.test(t)) return 'umidade'; if (/\b(ventando|velocidade do vento|vento (la fora|hoje|forte)|muito vento)\b/.test(t)) return 'vento'; if (/\b(indice )?uv\b|\bprotetor solar\b/.test(t)) return 'uv'; if (/\bsensacao termica\b/.test(t)) return 'sensacao';
  return /\bmaxima\b.*\bminima\b|\bminima\b.*\bmaxima\b|^qual a (maxima|minima)( de)? hoje$/.test(t) ? 'faixa' : null;
}
export function responderCeu(d, q) {
  const h = d.dias.find((x) => x.dia === d.hoje) || {}, a = d.agora, em = `Em ${d.cidade}`, hm = (s) => s.replace(/^0/, '').replace(':', 'h').replace(/h00$/, 'h'), nao = `Não recebi esse dado para ${d.cidade} agora.`;
  if (q === 'nasce') return h.nasce ? `${em}, o sol nasce às ${hm(h.nasce)}.` : nao; if (q === 'poe') return h.poe ? `${em}, o sol se põe às ${hm(h.poe)}.` : nao;
  if (q === 'umidade') return tem(a.umidade) ? `${em}, a umidade do ar lá fora está em ${Math.round(a.umidade)}%${a.umidade < 30 ? ', bem seco. Beba água e evite exercício no calor' : a.umidade < 40 ? ', um pouco seco' : ''}.` : nao; if (q === 'vento') return tem(a.vento) ? `${em}, o vento está a ${Math.round(a.vento)} km por hora${a.vento >= 40 ? ', forte' : a.vento >= 20 ? ', moderado' : ', fraco'}.` : nao;
  if (q === 'uv') return tem(h.uv) ? `${em}, o índice UV chega a ${Math.round(h.uv)} hoje${h.uv >= 8 ? ', muito alto. Evite o sol do meio do dia e use protetor' : h.uv >= 6 ? ', alto. Use protetor' : h.uv >= 3 ? ', moderado' : ', baixo'}.` : nao; if (q === 'sensacao') return tem(a.sensacao) ? `${em}, a sensação é de ${g(a.sensacao)}, com ${g(a.temperatura)} no termômetro.` : nao;
  return tem(h.min) && tem(h.max) ? `${em}, hoje faz de ${Math.round(h.min)} a ${g(h.max)}.` : nao;
}
