// Cenas: uma explicação em passos, cada um com uma fala e uma forma que as bolinhas montam.
// A IA pode escrever a cena, mas só passa daqui o que tem o formato certo. Nada vira HTML nem comando.
import { limpar } from './entender.js';

/** Formas em 3D que o app sabe montar. O que não estiver aqui sai de um emoji. */
export const FORMAS = ['panela', 'frigideira', 'tigela', 'forma', 'liquidificador', 'forno', 'fogo', 'batedor', 'colher', 'faca', 'copo', 'prato', 'garrafa', 'lata', 'saco', 'cubos', 'sal', 'caixa', 'barra', 'ovos', 'cenouras', 'bolo', 'bolinhas', 'gota', 'relogio', 'termometro', 'nuvem', 'chuva', 'sol', 'lampada', 'tv', 'ar', 'geladeira', 'tomada', 'casa', 'raio', 'chave', 'parafuso', 'globo', 'coracao', 'alerta'];

const texto = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** Devolve a cena limpa ou null. */
export function validarCena(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.passos)) return null;
  const passos = c.passos.slice(0, 20).map((p) => {
    const fala = texto(p?.fala, 320); if (!fala) return null;
    const m = Number(p.minutos), icone = /\p{Extended_Pictographic}/u.test(String(p.icone || '')) ? String(p.icone).replace(/[\p{L}\p{N}<>&"'\s]/gu, '').slice(0, 12) : '';
    return { fala, texto: texto(p.texto, 60) || fala.slice(0, 60), ...(FORMAS.includes(p.forma) ? { forma: p.forma } : {}), ...(icone ? { icone } : {}), ...(m >= 0.25 && m <= 720 ? { minutos: m } : {}), ...(p.segue === true ? { segue: true } : {}) };
  }).filter(Boolean);
  return passos.length ? { titulo: texto(c.titulo, 60) || 'Passo a passo', passos } : null;
}
/** O que a IA lembra da cena nas próximas perguntas. */
export const resumoCena = (c) => `${c.titulo}. ${c.passos.map((p, i) => `${i + 1}. ${p.fala}`).join(' ')}`.slice(0, 3500);

const p = (forma, texto_, fala, extra = {}) => ({ forma, texto: texto_, fala, ...extra }), s = { segue: true };
const DE_COR = [
  { nomes: ['bolo de cenoura'], titulo: 'Bolo de cenoura', passos: [
    p('bolo', 'Bolo de cenoura', 'Bolo de cenoura com cobertura de chocolate. Leva uns 15 minutos de preparo e 40 de forno. Separe os ingredientes comigo.', s),
    p('cenouras', '3 cenouras médias', 'Três cenouras médias, descascadas e picadas.', s),
    p('ovos', '3 ovos', 'Três ovos.', s),
    p('garrafa', '1 xícara de óleo', 'Uma xícara de óleo.', s),
    p('cubos', '2 xícaras de açúcar', 'Duas xícaras de açúcar.', s),
    p('saco', '2 xícaras e meia de farinha', 'Duas xícaras e meia de farinha de trigo e uma colher de sopa de fermento. O fermento fica para o fim.', s),
    p('forno', 'Forno a 180 graus', 'Ligue o forno a 180 graus e unte uma forma com óleo e farinha. Quando terminar, diga próximo.'),
    p('liquidificador', 'Bata por 3 minutos', 'No liquidificador, bata a cenoura, os ovos e o óleo por uns 3 minutos, até ficar bem liso.', { minutos: 3 }),
    p('tigela', 'Misture os secos', 'Passe para uma tigela. Junte o açúcar e a farinha aos poucos, mexendo. Por último, o fermento, bem de leve.'),
    p('forma', 'Despeje na forma', 'Despeje a massa na forma untada. Com cuidado, porque o forno já está quente, coloque para assar.'),
    p('relogio', '40 minutos no forno', 'Agora são 40 minutos de forno. Não abra antes de 30. Está pronto quando o palito sai limpo.', { minutos: 40 }),
    p('panela', 'Cobertura', 'Para a cobertura, leve ao fogo baixo 3 colheres de chocolate em pó, 3 de açúcar, 1 de manteiga e 4 de leite. Mexa até engrossar.', { minutos: 5 }),
    p('bolo', 'Pronto', 'Desligue o fogo, espalhe a cobertura no bolo e espere amornar. Pronto. Bom apetite!'),
  ] },
  { nomes: ['brigadeiro'], titulo: 'Brigadeiro', passos: [
    p('bolinhas', 'Brigadeiro', 'Brigadeiro. Leva 10 minutos no fogo, mais o tempo de esfriar.', s),
    p('lata', '1 lata de leite condensado', 'Uma lata de leite condensado.', s),
    p('colher', '3 colheres de chocolate em pó', 'Três colheres de sopa de chocolate em pó.', s),
    p('barra', '1 colher de manteiga', 'Uma colher de sopa de manteiga, e granulado para enrolar.', s),
    p('panela', 'Junte tudo na panela', 'Junte o leite condensado, o chocolate e a manteiga na panela, ainda com o fogo desligado, e misture.'),
    p('fogo', 'Fogo baixo, sem parar de mexer', 'Fogo baixo, mexendo sem parar, uns 10 minutos. O ponto é quando desgruda do fundo da panela.', { minutos: 10 }),
    p('prato', 'Deixe esfriar', 'Desligue o fogo e passe para um prato untado com manteiga. Espere esfriar bem: quente assim, queima de verdade.', { minutos: 30 }),
    p('bolinhas', 'Enrole', 'Unte as mãos, faça bolinhas e passe no granulado. Pronto!'),
  ] },
  { nomes: ['omelete'], titulo: 'Omelete', passos: [
    p('frigideira', 'Omelete', 'Omelete simples, para uma pessoa. Fica pronta em 10 minutos.', s),
    p('ovos', '3 ovos', 'Três ovos.', s),
    p('sal', 'Sal e recheio', 'Uma pitada de sal e o recheio que você quiser: queijo, tomate ou presunto.', s),
    p('batedor', 'Bata os ovos', 'Bata os ovos com o sal numa tigela, só até misturar.'),
    p('frigideira', 'Aqueça a frigideira', 'Aqueça a frigideira em fogo médio com um fio de óleo. Despeje os ovos.'),
    p('relogio', '3 minutos', 'Deixe uns 3 minutos, até firmar embaixo. Coloque o recheio em metade.', { minutos: 3 }),
    p('prato', 'Dobre e sirva', 'Dobre ao meio, espere mais um minuto, até o ovo ficar bem firme por dentro, e desligue o fogo. Pronto!'),
  ] },
];
export const SEI_DE_COR = DE_COR.map((c) => c.titulo.toLowerCase());
const PEDE = /\b(receita|ensina\w*|passo a passo|como (e que |que )?(se )?(eu )?(faz|faco|fazer|prepara|preparar|preparo)|(quero|vou|vamos|bora|ajuda a|me ajuda a) (fazer|preparar))\b/;
/** Receita que a central sabe sem IA e sem internet. */
export function acharCena(frase) {
  const t = limpar(frase); if (!PEDE.test(t) || /\b(nao|sem)\b/.test(t)) return null;
  // só a receita simples: "bolo de cenoura fit" é outra coisa, e vai para a IA
  const resto = t.replace(PEDE, ' ').replace(/\b(me|pra mim|jarvis|a|o|um|uma|de|do|da|fazer|faz|por favor|agora|hoje|ai|aqui|simples|e|que|como|quero|vamos|vou)\b/g, ' ').replace(/[\s,]+/g, ' ').trim();
  const c = DE_COR.find((x) => x.nomes.some((n) => resto === n.replace(/\bde\b/g, ' ').replace(/\s+/g, ' ').trim())); return c ? validarCena(c) : null;
}
export const pedeCena = (frase) => PEDE.test(limpar(frase));

const VAZIAS = /^(quanto|quantos|quanta|quantas|qual|de|do|da|dos|das|o|a|os|as|e|que|vai|vao|precisa|leva|usa|mesmo|eu|ponho|coloco|boto|xicara|xicaras|colher|colheres|quantidade)$/;
/** Comandos falados durante a cena. null = não é sobre a cena. */
export function comandoCena(frase, cena, i = 0) {
  const t = limpar(frase).replace(/^(ei |ok |hey )?(jarvis|central|casa)\b[ ,]*/, '').replace(/,/g, ' ').replace(/\b(por favor|ai|agora|pra mim)\b/g, '').replace(/\s+/g, ' ').trim();
  if (/^(proximo|proxima|proximo passo|avanca|segue|continua|continuar|vai|pronto|feito|ja fiz|terminei|ok|e depois|depois|o que mais)$/.test(t)) return { vai: 1 };
  if (/^(volta|voltar|anterior|passo anterior|volta um( passo)?)$/.test(t)) return { vai: -1 };
  if (/^(repete|repetir|de novo|como e|o que|fala de novo|nao entendi)$/.test(t)) return { vai: 0 };
  if (/^(do comeco|do inicio|comeca de novo|recomeca)$/.test(t)) return { para: 0 };
  if (/^(tira|tirar|tire|some)( isso| a receita)? (da|de) (tv|teve|televisao|tela)$/.test(t)) return { tv: false };
  if (/^(mostra|mostrar|mostre|passa|poe|ponha|bota|bote|coloca|coloque|joga|manda|projeta|quero ver)( isso| isto| a receita| o passo a passo| os passos| a explicacao)? (na|pra|para a|em) (tv|teve|televisao|telona|telao|tela da tv)\b/.test(t)) return { tv: true };
  if (/^(para|parar|fecha|fechar|sai|sair|chega|cancela|encerra|acabou)( a receita| tudo)?$/.test(t)) return { fecha: true };
  if (/^(marca|marcar|conta|inicia|comeca|liga|dispara)( o)? (tempo|timer|relogio|cronometro)$/.test(t) && cena.passos[i]?.minutos) return { tempo: true };
  if (/^quanto (tempo )?falta$/.test(t)) return { falta: true };
  const passo = /^(vai pro |vai para o |volta pro )?passo (\d+)$/.exec(t); if (passo && cena.passos[passo[2] - 1]) return { para: passo[2] - 1 };
  if (/^(quanto|quantos|quanta|quantas)\b/.test(t)) {
    const w = t.split(' ').filter((x) => x.length > 2 && !VAZIAS.test(x)).map((x) => x.replace(/s$/, '')); if (!w.length) return null;
    const l = cena.passos.filter((x) => { const f = limpar(`${x.texto} ${x.fala}`); return w.every((y) => new RegExp(`\\b${y}`).test(f)); }), a = l.find((x) => /\d/.test(x.texto)) || l[0];
    if (a) return { resposta: a.fala };
  }
  return null;
}
