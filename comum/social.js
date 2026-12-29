// Conversa básica sem IA: cumprimento, agradecimento, hora, data, "quem é você". Na hora, de graça e sem internet.
// Só responde quando a frase INTEIRA é conversa: "boa noite" sozinho sim, "boa noite, desliga a TV" é pedido.
import { limpar } from './entender.js';

const OI = 'oi+e*|ola+|opa+|alo+|salve|e ai|eai|eae|ei|hey|hello|fala ai|bom dia|boa tarde|boa noite|boa madrugada';
const SOBRA = /\b(por favor|gente|pessoal|querid[oa]|amig[oa]|meu amigo|minha amiga|todo mundo|(pra|para) (voce|vc|voces)( tambem)?|tambem)\b/g;
/** Tira o cumprimento do começo: "oi, desliga a TV" vira "desliga a TV". Devolve { oi, resto }. */
function separar(frase, nome) {
  const n = [...new Set([...limpar(nome || '').split(/[\s-]+/), 'jarvis'])].filter((x) => /^[a-z0-9]{2,}$/.test(x)).join('|');
  let t = limpar(frase).replace(/\p{Extended_Pictographic}|\uFE0F/gu, ' ').replace(/,(?!\d)/g, ' ').replace(/\s+/g, ' ').trim(), oi = null, antes;
  do { antes = t; const m = new RegExp(`^(${OI})(?= |$)`).exec(t); if (m) { oi = oi && !/^(bom|boa) /.test(m[1]) ? oi : m[1]; t = t.slice(m[0].length).trim(); } t = t.replace(new RegExp(`^(?:o )?(${n})(?= |$)|(?<= )(${n})$`), '').trim(); } while (t !== antes);
  return { oi, resto: t };
}
export function semSaudacao(frase, nome) { const { oi, resto } = separar(frase, nome); return oi && resto ? resto : frase; }

const VC = '(voce|vc|tu|ce)';
const TIPOS = [
  ['tudobem', new RegExp(`^(ta |esta |tudo )?tudo (bem|bom|certo|joia|tranquilo|beleza|ok)( (ai|por ai|com ${VC}|contigo))?( hoje)?$|^como ((${VC} )?(esta|ta|vai)|que ${VC} ta|(vao|estao) as coisas|vai a vida|vai indo)( ${VC})?( hoje)?$|^como ${VC} (anda|se sente)( hoje)?$`)],
  ['obrigado', /^(muito |mto )?(obrigad[oa]|obrigadao|brigad[oa]|brigadao|valeu|vlw|agradecid[oa]|agradeco)( mesmo| demais| viu| pela ajuda| por tudo| ajudou( muito)?)?$/],
  ['tchau', /^(tchau+( tchau)?|ate (mais|logo|amanha|depois|breve|ja)|falou|flw|vlw flw|fui|adeus|a gente se fala|vou (dormir|sair|nessa|indo)|to (indo|saindo)( embora)?)( entao)?$/],
  ['quem', new RegExp(`^(quem|o que) (e|eh) ${VC}( mesmo)?$|^(qual (e )?(o )?)seu nome$|^como ${VC} (se )?chama$|^se apresent[ae]$|^${VC} e (quem|um robo|uma pessoa|uma ia)$`)],
  ['ajuda', new RegExp(`^(me )?(ajuda|ajude|ajudar)( ai)?$|^(o que|oque|que|com o que) (e que |que )?(${VC} )?(ja )?(sabe|consegue|pode|faz)( me)?( fazer| ajudar)?$|^(o que|oque) (eu )?(posso|da pra|da para|consigo) (te |lhe )?(pedir|falar|dizer|perguntar|fazer)( (pra|para|com) ${VC}| aqui)?$|^como ${VC} (pode me ajudar|funciona)$|^(quais (sao )?)(os )?(seus )?comandos$`)],
  ['hora', /^(me )?((diz|diga|fala|fale) )?(que horas (sao|e|eh)|que horas|(as )?horas|qual (e )?(a )?hora|hora certa|sabe que horas sao|(voce )?tem horas)( agora| ai)?$/],
  ['dia', /^(me )?((diz|diga|fala|fale) )?(que dia (e|eh)( hoje)?|hoje e que dia|que dia (da semana|do mes) (e|eh)( hoje)?|(em )?que dia (nos )?estamos|qual (e )?(a )?data( de hoje)?|(qual (e )?)?(o )?dia de hoje|que data (e|eh)( hoje)?)$/],
  ['presente', new RegExp(`^(${VC} )?(ta|esta) (ai|me ouvindo|me escutando|ouvindo|acordad[oa]|funcionando)$|^(ta|esta) me (ouvindo|escutando)$|^teste( teste)*$`)],
];
const primeiro = (n) => String(n || '').trim().split(/\s+/)[0] || '';
/** Uma das respostas, sem repetir a última. */
const sortear = (l, ultima, sorte) => { const u = [...new Set(l)], k = u.length > 1 ? u.filter((x) => x !== ultima) : u; return k[Math.min(k.length - 1, Math.floor(sorte() * k.length))]; };

/** Devolve { texto, humor, sobre } ou null quando não é só conversa. sabe: frases do que dá para fazer (vem de quem conhece a casa e as permissões). */
export function social(frase, { nome = 'Jarvis', pessoa = '', agora = Date.now(), ultima = '', sabe = '', sorte = Math.random } = {}) {
  const { oi, resto } = separar(frase, nome), b = resto.replace(SOBRA, ' ').replace(/\s+/g, ' ').trim(), sobre = !b ? 'oi' : oi && /^(beleza|tranquilo|firmeza|suave)$/.test(b) ? 'tudobem' : TIPOS.find(([, re]) => re.test(b))?.[0]; // "beleza" sozinho é um sim
 if (!sobre) return null;
  const p = primeiro(pessoa), v = p ? `, ${p}` : '', d = new Date(agora), h = d.getHours(), diz = (l, humor = 'feliz') => ({ texto: sortear(l, ultima, sorte), humor, sobre });
  const parte = /^(bom|boa) /.test(oi || '') ? oi[0].toUpperCase() + oi.slice(1) : null, abre = parte ? `${parte}${v}. ` : oi ? `Oi${v}. ` : '';
  if (sobre === 'oi') {
    if (parte === 'Boa noite') return diz([`Boa noite${v}!`, `Boa noite${v}. Precisa de alguma coisa antes de descansar?`, `Boa noite${v}. Estou por aqui.`]);
    if (parte) return diz([`${parte}${v}!`, `${parte}${v}. O que vai ser?`, `${parte}${v}. Em que posso ajudar?`]);
    return oi ? diz([`Oi${v}! Tudo bem?`, `Olá${v}. Em que posso ajudar?`, `Oi${v}. O que você precisa?`]) : diz([`Oi${v}. Pode falar.`, `Estou aqui${v}. O que você precisa?`, `Pois não${v}?`], 'atento');
  }
  if (sobre === 'tudobem') return diz([`${abre}Tudo certo por aqui. E com você?`, `${abre}Tudo bem, e você?`, `${abre}Tudo em ordem. Precisa de alguma coisa?`]);
  if (sobre === 'obrigado') return diz([`Por nada${v}.`, 'De nada!', `Imagina${v}. Precisando, é só chamar.`, 'Sempre que precisar.']);
  if (sobre === 'tchau') return diz(/dormir/.test(b) ? [`Bom descanso${v}.`, `Durma bem${v}.`] : [`Tchau${v}!`, `Até mais${v}.`, 'Até logo. Estou por aqui se precisar.']);
  if (sobre === 'quem') return diz([`${abre}Eu sou ${nome}, a central da sua casa. Cuido dos aparelhos e converso com vocês. Pergunte o que eu sei fazer.`, `${abre}Meu nome é ${nome}. Moro aqui na central da casa: ligo e desligo as coisas, aviso o que está ligado e tiro dúvidas.`], 'neutro');
  if (sobre === 'ajuda') return { texto: `${abre}${sabe || 'Posso ligar e desligar aparelhos, mudar volume e temperatura e falar do consumo.'}`, humor: 'atento', sobre };
  if (sobre === 'presente') return diz([`Estou aqui${v}. Pode falar.`, `Estou ouvindo${v}.`], 'atento');
  if (sobre === 'hora') return { texto: `${abre}${h === 1 ? 'É' : 'São'} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`, humor: 'neutro', sobre };
  return { texto: `${abre}Hoje é ${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}.`, humor: 'neutro', sobre };
}

/** Frases que funcionam agora para esta pessoa, para a dica do "não entendi". aps = só os que ela pode ver, com as ações dela. */
export function exemplos(aps, { clima = false, energia = false } = {}, max = 3) {
  const faz = (tipo, acao) => aps.find((a) => a.tipo === tipo && a.acoes?.includes(acao)), l = [], tv = faz('tv', 'ligar'), ar = faz('ar', 'temperatura'), luz = faz('luz', 'ligar');
  if (tv) l.push(`${tv.estado?.ligado ? 'Desliga' : 'Liga'} ${tv.nome}`); if (ar) l.push(`Bota ${ar.nome} em 23`); if (!tv && !ar && luz) l.push(`${luz.estado?.ligado ? 'Desliga' : 'Liga'} ${luz.nome}`);
  if (clima) l.push('Vai chover hoje?'); if (energia) l.push('Quanto gastei de energia?'); l.push('Que horas são?', 'O que você sabe fazer?');
  return l.slice(0, max);
}
