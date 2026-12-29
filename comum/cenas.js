// Cenas: uma explicação em passos, cada um com uma fala e uma forma que as bolinhas montam.
// A IA pode escrever a cena, mas só passa daqui o que tem o formato certo. Nada vira HTML nem comando.
import { limpar } from './entender.js';
import { validarObjeto } from './pecas.js';
import { moldeDaFala, deMolde, pelaChave } from './moldes.js';
import { formaDoTexto, semMedida } from './combina.js';

/** Formas em 3D que o app sabe montar. O que não estiver aqui sai de um emoji. */
export const FORMAS = ['panela', 'frigideira', 'tigela', 'forma', 'liquidificador', 'forno', 'fogo', 'batedor', 'colher', 'faca', 'copo', 'prato', 'garrafa', 'lata', 'saco', 'cubos', 'sal', 'caixa', 'barra', 'ovos', 'cenouras', 'bolo', 'bolinhas', 'gota', 'relogio', 'termometro', 'nuvem', 'chuva', 'sol', 'lampada', 'tv', 'ar', 'geladeira', 'tomada', 'casa', 'raio', 'chave', 'parafuso', 'globo', 'coracao', 'alerta', 'pizza', 'pao', 'cafe', 'hamburguer', 'frango', 'macarrao', 'arroz', 'maca', 'banana', 'tomate', 'limao', 'queijo', 'sorvete', 'microondas', 'airfryer', 'tabua', 'ovo', 'carne', 'pipoca', 'milho', 'chaleira', 'batedeira', 'porta', 'janela', 'sofa', 'cama', 'chuveiro', 'torneira', 'vassoura', 'lavadora', 'ventilador', 'camera', 'roteador', 'celular', 'notebook', 'controle', 'lixeira', 'cadeado', 'aviao', 'carro', 'onibus', 'bicicleta', 'mala', 'praia', 'montanha', 'arvore', 'flor', 'guardachuva', 'neve', 'lua', 'arcoiris', 'violao', 'nota', 'bola', 'livro', 'foguete', 'planeta', 'presente', 'balao', 'taca', 'gato', 'cachorro', 'passaro', 'peixe', 'martelo', 'chavefenda', 'furadeira', 'escada', 'balde'];

// Palavra vira forma. A ordem importa: o mais específico vem antes ("bolo de cenoura" é bolo, não cenoura). Palavra que quer dizer muita coisa (casa, nota, porta, livre) fica de fora ou só vale acompanhada.
const DIZ = Object.entries({
  bolo: 'bolos?|cupcakes?', bolinhas: 'brigadeiros?|beijinhos?|docinhos?', pizza: 'pizzas?|pizzaria', hamburguer: 'hamburguer(es)?|x burguer|sanduiches?', pipoca: 'pipocas?', sorvete: 'sorvetes?|picoles?|sorveteria', macarrao: 'macarrao|espaguete|macarronada|lasanha|miojo', arroz: 'arroz|risoto', frango: 'frangos?|galinha|coxa de frango|peito de frango', carne: 'carnes?|bifes?|churrasco|picanha|strogonoff', pao: 'pao|paes|torradas?|padaria', cafe: 'cafe|cafezinho|cappuccino|cha', queijo: 'queijos?|requeijao|mussarela', ovo: 'ovo|quebr(a|e|ar|ando) (o|os|um) ovos?', ovos: 'ovos|omelete', milho: 'milho|pamonha|curau', tomate: 'tomates?|molho', limao: 'limao|limoes|limonada|laranjas?', banana: 'bananas?|vitamina de banana', maca: 'macas?|frutas?', cenouras: 'cenouras?|legumes|verduras',
  microondas: 'microondas|micro ondas|micro-ondas', airfryer: 'airfryer|air fryer|fritadeira', batedeira: 'batedeira', chaleira: 'chaleira|ferver agua|agua quente', liquidificador: 'liquidificador|vitamina|suco', tabua: 'tabua|picar|picad[oa]s?|fatie|fatiar', panela: 'panelas?|refog(a|ue|ar)|cozinhar|sopa|feijao', forno: 'forno|assar', geladeira: 'geladeira|freezer', garrafa: 'azeite|oleo|vinho|garrafas?', saco: 'farinha|fermento', cubos: 'acucar', copo: 'copo de agua|beber agua|leite',
  chuveiro: 'chuveiro|banho', torneira: 'torneira|pia|vazamento|encanador|lavar as maos', vassoura: 'vassoura|varrer|faxina|limpeza', lavadora: 'lavadora|maquina de lavar|lavar roupas?|roupa suja', ventilador: 'ventilador', camera: 'cameras?', roteador: 'roteador|wi-?fi|wi fi|internet', celular: 'celular|smartphone|telefone', notebook: 'notebook|computador|laptop', controle: 'controle remoto', lixeira: 'lixeira|lixo|coleta de lixo|reciclar', cadeado: 'cadeado|senhas?', sofa: 'sofa', cama: 'dormir|soneca|sono|insonia|hora de dormir', janela: 'janelas?', porta: 'portas?|portao|campainha', lampada: 'lampadas?', tomada: 'tomadas?|disjuntor', relogio: 'cronometro|despertador|que horas|alarme',
  aviao: 'aviao|avioes|voo|aeroporto', mala: 'malas?|viagem|viajar|ferias', onibus: 'onibus|rodoviaria', bicicleta: 'bicicletas?|bike|pedalar', carro: 'carros?|transito|estrada|dirigir', praia: 'praias?|litoral|areia', montanha: 'montanhas?|trilha|acampar', foguete: 'foguetes?|astronautas?|espaco sideral|nasa', planeta: 'planetas?|saturno|jupiter|marte|sistema solar|universo', globo: 'mapa mundi|volta ao mundo|paises|geografia|planeta terra', arcoiris: 'arco-?iris|arco iris', guardachuva: 'guarda-?chuva|guarda chuva|sombrinha', neve: 'neve|nevar|nevando', lua: 'lua|eclipse|estrelas?', sol: 'sol|protetor solar', chuva: 'chuva|chove|chover|chovendo', raio: 'raios?|trovao|relampago|tempestade|conta de luz|energia eletrica', arvore: 'arvores?|floresta|amazonia', flor: 'flor|flores|jardim|rosas|buque',
  violao: 'violao|guitarra|sertanejo', nota: 'musicas?|cancao|playlist|cantar|cantora?', bola: 'futebol|bola|gol|gols|brasileirao', taca: 'campeao|campeoes|trofeu|copa do mundo|medalha', livro: 'livros?|ler|leitura|estudar|escola', presente: 'presentes?|amigo secreto|natal', balao: 'aniversario|parabens|festa|baloes', coracao: 'te amo|namorad[ao]|amor|obrigad[ao]', tv: 'filmes?|series?|novela|cinema',
  gato: 'gat(o|a|os|as|inho|inha|inhos|inhas)', cachorro: 'cachorr(o|a|os|as|inho|inha|inhos|inhas)|filhotes?|pets?', passaro: 'passar(o|os|inho|inhos)|papagaio|calopsita|aves', peixe: 'peixes?|aquario|pescar|pescaria|sushi|salmao|tilapia',
  martelo: 'martelo|pregos?|marcenaria', furadeira: 'furadeira|furar', chavefenda: 'chave de fenda|chave philips', parafuso: 'parafusos?|parafusar', chave: 'chave inglesa|consertar|conserto', escada: 'escadas?', balde: 'baldes?|pano de chao',
}).filter(([, v]) => v).map(([forma, v]) => [forma, new RegExp(`(?:^|[^\\w-])(?:${v})(?![\\w-])`)]);
const TRISTE = /\b(morr\w*|falec\w*|morte|luto|velorio|enterro|hospital|doentes?|doenca|acidente|assalt\w*|roub\w*|trist\w*|depress\w*|suic\w*|machuc\w*|sangu\w*|dor|perdi|sumiu|incendio|socorro|emergencia|samu|vazamento de gas|cheiro de gas)\b/;
/** A forma que combina com o que foi dito, ou ''. Em assunto triste ou de susto, nenhuma. */
const VAGAS = new Set('banco banquinho banqueta torre pessoa homem mulher gente boneco onda ondas vela estrela bateria metro celula olho ema bode teclado caneta joia prateleira armario mesa cadeira dente ponte igreja predio edificio dengue barata mosca mosquito rato cobra pilha espada cristal cruzeiro lagarta'.split(' '));
/** Conversa sobre uma coisa que tem molde ("me fala da girafa"): o objeto, ou null. Palavra que quer dizer muita coisa fica de fora. */
export function objetoDaFala(frase) {
  const t = limpar(frase).replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t || TRISTE.test(t)) return null; const x = /(?:\b(?:o que (?:e|sao|faz|come)|quem e|sobre|fala d[eoa]s?|como (?:e|funciona|vive|nasce)|curiosidades? (?:d[eoa]s?|sobre)|quantos anos vive|por que|onde vive)) (?:um |uma |o |a |os |as )?([a-z0-9 -]{3,40})$/.exec(t); if (!x) return null;
  const w = x[1].split(' '); for (let n = Math.min(3, w.length); n > 0; n--) { const q = w.slice(0, n).join(' '); if (n === 1 && VAGAS.has(q)) return null; const o = moldeDaFala(q); if (o) return o; } return null;
}
/** Conversa sobre casa, limpeza, comida ou compras: a forma do mesmo assunto, ou ''. */
export const formaDoMomento = (frase) => (TRISTE.test(limpar(frase)) ? '' : formaDoTexto(frase));
export function formaDaFala(frase) { const t = semMedida(limpar(frase)).replace(/,/g, ' '); return t && !TRISTE.test(t) ? DIZ.find(([, r]) => r.test(t))?.[0] || '' : ''; }
const EMOJI = Object.fromEntries(Object.entries({ pizza: '🍕', pao: '🍞🥖🥐🥯', cafe: '☕🍵', hamburguer: '🍔🥪', frango: '🍗', carne: '🥩🍖', macarrao: '🍝🍜', arroz: '🍚🍙🍛', maca: '🍎🍏', banana: '🍌', tomate: '🍅', limao: '🍋🍊', queijo: '🧀', sorvete: '🍦🍨🍧', ovo: '🥚', frigideira: '🍳', pipoca: '🍿', milho: '🌽', cenouras: '🥕', bolo: '🎂🍰🧁', panela: '🍲🥘', tigela: '🥣', faca: '🔪', copo: '🥛🥤🧃', garrafa: '🍾', prato: '🍽', sal: '🧂', barra: '🍫🧈', colher: '🥄', porta: '🚪', janela: '🪟', sofa: '🛋', cama: '🛏🛌', chuveiro: '🚿', torneira: '🚰', vassoura: '🧹', lavadora: '🧺', camera: '📷📹📸', roteador: '📶🛜', celular: '📱', notebook: '💻🖥', lixeira: '🗑', cadeado: '🔒🔓🔐', aviao: '✈🛫🛬', carro: '🚗🚙🚕', onibus: '🚌🚍', bicicleta: '🚲🚴', mala: '🧳', praia: '🏖⛱', montanha: '⛰🏔🗻', arvore: '🌳🌲', flor: '🌸🌷🌹🌻🌼🌺', guardachuva: '☂☔🌂', neve: '❄🌨☃', lua: '🌙🌛🌜', arcoiris: '🌈', sol: '☀🌞', nuvem: '☁⛅', chuva: '🌧', raio: '⚡🌩', violao: '🎸', nota: '🎵🎶🎼', bola: '⚽', livro: '📖📚📕', foguete: '🚀', planeta: '🪐', globo: '🌍🌎🌏', presente: '🎁', balao: '🎈🎉🎊', taca: '🏆', gato: '🐱🐈😺', cachorro: '🐶🐕', passaro: '🐦🕊', peixe: '🐟🐠🎣', martelo: '🔨', chavefenda: '🪛', chave: '🔧', escada: '🪜', balde: '🪣', parafuso: '🔩', lampada: '💡', tomada: '🔌', relogio: '⏰⏱⏲', termometro: '🌡', gota: '💧', fogo: '🔥', coracao: '❤💖💕', alerta: '⚠', casa: '🏠🏡', tv: '📺' }).flatMap(([f, l]) => [...l].map((e) => [e, f])));
const doEmoji = (t) => [...t].map((e) => (Object.hasOwn(EMOJI, e) ? EMOJI[e] : '')).find(Boolean) || '';

const texto = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** Devolve a cena limpa ou null. */
export function validarCena(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.passos)) return null;
  const meus = new Map((Array.isArray(c.objetos) ? c.objetos.slice(0, 10) : []).map(validarObjeto).filter(Boolean).map((o) => [limpar(o.nome), o])); // objetos que a IA montou para esta explicação
  const passos = c.passos.slice(0, 40).map((p) => {
    const fala = texto(p?.fala, 320); if (!fala) return null;
    const m = Number(p.minutos), icone = /\p{Extended_Pictographic}/u.test(String(p.icone || '')) ? String(p.icone).replace(/[\p{L}\p{N}<>&"'\s]/gu, '').slice(0, 12) : '';
    const forma = p.forma && typeof p.forma === 'object' ? validarObjeto(p.forma) : meus.get(limpar(String(p.forma || ''))) || (FORMAS.includes(p.forma) || (/^m:/.test(p.forma) && pelaChave(p.forma.slice(2))) ? p.forma : null) || moldeDaFala(texto(p.forma, 60)) || formaDaFala(texto(p.forma, 30)) || doEmoji(icone) || (icone ? '' : formaDaFala(p.texto) || formaDoTexto(`${p.texto || ''}. ${fala}`)); // a IA às vezes escreve "maçã" ou manda só o emoji
    return { fala, texto: texto(p.texto, 60) || fala.slice(0, 60), ...(forma ? { forma } : {}), ...(icone ? { icone } : {}), ...(m >= 0.25 && m <= 720 ? { minutos: m } : {}), ...(p.segue === true ? { segue: true } : {}) };
  }).filter(Boolean);
  const fonte = texto(c.fonte, 140); return passos.length ? { titulo: texto(c.titulo, 60) || 'Passo a passo', passos, ...(fonte ? { fonte } : {}) } : null;
}
/** O que a IA lembra da cena nas próximas perguntas. */
export const resumoCena = (c) => `${c.titulo}. ${c.passos.map((p, i) => `${i + 1}. ${p.fala}`).join(' ')}`.slice(0, 3500);

const p = (forma, texto_, fala, extra = {}) => ({ forma, texto: texto_, fala, ...extra }), s = { segue: true };
const vulcao = (fase) => deMolde({ nome: 'vulcao', molde: 'ciencia', m: { tipo: 'vulcao', fase } }), ciencia = (tipo, m = {}) => deMolde({ nome: tipo, molde: 'ciencia', m: { tipo, ...m } });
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
  { nomes: ['arroz', 'arroz branco', 'arroz soltinho'], titulo: 'Arroz branco', passos: [
    p('arroz', 'Arroz branco', 'Arroz branco para três pessoas. Leva uns 25 minutos.', s),
    p('saco', '1 xícara de arroz', 'Uma xícara de arroz. Se quiser, lave e escorra bem.', s),
    p('chaleira', '2 xícaras de água quente', 'Duas xícaras de água quente.', s),
    p('sal', 'Óleo, alho e sal', 'Uma colher de sopa de óleo, um dente de alho picado e uma colher de chá de sal.', s),
    p('panela', 'Refogue', 'Em fogo médio, doure o alho no óleo, sem deixar queimar. Junte o arroz e mexa por 2 minutos.', { minutos: 2 }),
    p('chaleira', 'Ponha a água', 'Junte o sal e a água quente devagar, longe do rosto, porque sobe vapor. Espere ferver.'),
    p('fogo', 'Fogo baixo, 15 minutos', 'Abaixe o fogo e deixe a tampa um pouco aberta por uns 15 minutos, até a água secar. Não mexa.', { minutos: 15 }),
    p('relogio', 'Descanse 5 minutos', 'Desligue, tampe e espere 5 minutos.', { minutos: 5 }),
    p('arroz', 'Solte e sirva', 'Solte com um garfo e sirva. O que sobrar vai para a geladeira em até duas horas. Pronto!'),
  ] },
  { nomes: ['cafe', 'cafe coado', 'cafezinho'], titulo: 'Café coado', passos: [
    p('cafe', 'Café coado', 'Café coado, meio litro. Fica pronto em 5 minutos.', s),
    p('copo', 'Meio litro de água', 'Meio litro de água filtrada.', s),
    p('colher', '3 colheres bem cheias de pó', 'Três colheres de sopa bem cheias de pó. Ajuste ao seu gosto na próxima vez.', s),
    p('chaleira', 'Aqueça a água', 'Aqueça a água e desligue quando começar a ferver.'),
    p('gota', 'Escalde o filtro', 'Ponha o filtro no coador, passe um pouco de água quente nele e jogue essa água fora. Aí coloque o pó, sem apertar.'),
    p('gota', 'Molhe o pó e espere', 'Molhe todo o pó com um pouco de água e espere 30 segundos.', { minutos: 0.5 }),
    p('cafe', 'Despeje em círculos', 'Despeje o resto devagar, em círculos. Mantenha as crianças longe da água quente. Quando terminar de passar, está pronto.'),
  ] },
  { nomes: ['pipoca', 'pipoca de panela'], titulo: 'Pipoca de panela', passos: [
    p('pipoca', 'Pipoca de panela', 'Pipoca de panela. Pronta em 10 minutos. Use uma panela grande, com tampa.', s),
    p('garrafa', '3 colheres de óleo', 'Três colheres de sopa de óleo.', s),
    p('milho', 'Meia xícara de milho', 'Meia xícara de milho de pipoca. Os grãos cobrem o fundo da panela, em uma camada só.', s),
    p('panela', 'Fogo médio, com tampa', 'Ponha o óleo e o milho na panela, misture e tampe. Fogo médio. Não saia de perto.'),
    p('pipoca', 'Balance a panela', 'Quando começar a estourar, segure com um pano seco e balance de vez em quando, sempre com a tampa.'),
    p('relogio', 'Ouça os estouros', 'Quando passar uns 3 segundos entre um estouro e outro, desligue. Espere parar antes de abrir, com a tampa virada para longe do rosto.'),
    p('sal', 'Sal e pronto', 'Ponha sal e misture. Pipoca não é para criança com menos de 4 anos, porque pode engasgar. Bom filme!'),
  ] },
  { nomes: ['macarrao', 'macarrao ao alho e oleo', 'macarrao alho e oleo', 'espaguete', 'espaguete ao alho e oleo'], titulo: 'Macarrão ao alho e óleo', passos: [
    p('macarrao', 'Macarrão ao alho e óleo', 'Macarrão ao alho e óleo, para duas ou três pessoas. Leva 20 minutos.', s),
    p('macarrao', '250 gramas de espaguete', 'Duzentos e cinquenta gramas de espaguete, meio pacote.', s),
    p('tabua', '4 dentes de alho', 'Quatro dentes de alho em lâminas finas. Dedos dobrados para dentro na hora de cortar.', s),
    p('garrafa', '5 colheres de azeite', 'Cinco colheres de sopa de azeite.', s),
    p('panela', 'Ferva a água', 'Ferva dois litros e meio de água com uma colher de sopa de sal.'),
    p('relogio', 'Cozinhe o macarrão', 'Ponha o macarrão e siga o tempo do pacote, em geral uns 9 minutos. Mexa no começo para não grudar.', { minutos: 9 }),
    p('copo', 'Guarde meia xícara da água', 'Guarde meia xícara da água do cozimento. Escorra o resto na pia com cuidado: o vapor queima.'),
    p('frigideira', 'Doure o alho', 'Em fogo baixo, doure o alho no azeite só até ficar claro. Se escurecer, amarga.', { minutos: 2 }),
    p('macarrao', 'Misture e sirva', 'Desligue o fogo, junte o macarrão e um pouco da água guardada, e misture. Prove o sal. Pronto!'),
  ] },
  { nomes: ['ovo cozido', 'ovos cozidos', 'ovo'], titulo: 'Ovo cozido', passos: [
    p('ovos', 'Ovo cozido', 'Ovo cozido, com a gema firme. Leva uns 15 minutos.', s),
    p('panela', 'Cubra com água', 'Ponha os ovos na panela, em uma camada só, e cubra com água fria, um dedo acima deles.'),
    p('fogo', 'Espere ferver', 'Ligue o fogo e espere ferver. O tempo só conta depois da fervura.'),
    p('relogio', '10 minutos', 'Ferveu? Agora são 10 minutos.', { minutos: 10 }),
    p('tigela', 'Água gelada', 'Desligue. Tire os ovos com uma colher e ponha em água gelada por 5 minutos: para o cozimento e solta a casca.', { minutos: 5 }),
    p('ovo', 'Descasque', 'Bata de leve, role na mesa e descasque. Se não for comer agora, guarde na geladeira. Pronto!'),
  ] },
  { nomes: ['panqueca', 'panquecas'], titulo: 'Panqueca', passos: [
    p('frigideira', 'Panqueca', 'Panqueca simples. Rende umas 8 e leva 25 minutos.', s),
    p('copo', '1 xícara de leite', 'Uma xícara de leite.', s),
    p('ovo', '1 ovo', 'Um ovo.', s),
    p('saco', '1 xícara de farinha', 'Uma xícara de farinha de trigo.', s),
    p('sal', 'Óleo e sal', 'Uma colher de sopa de óleo e uma pitada de sal.', s),
    p('liquidificador', 'Bata 2 minutos', 'Bata tudo no liquidificador por 2 minutos, até ficar liso.', { minutos: 2 }),
    p('frigideira', 'Frite uma por vez', 'Aqueça a frigideira untada em fogo médio. Ponha uma concha rasa de massa e gire para espalhar.'),
    p('frigideira', 'Vire', 'Quando a borda soltar, em um ou dois minutos, vire e doure o outro lado. A massa não pode ficar mole por dentro.'),
    p('prato', 'Recheie', 'Recheie como quiser e enrole. Recheio de carne ou frango entra já cozido. Pronto!'),
  ] },
  { nomes: ['frango na airfryer', 'frango na air fryer', 'coxa na airfryer', 'sobrecoxa na airfryer', 'coxa de frango na airfryer', 'sobrecoxa de frango na airfryer'], titulo: 'Frango na airfryer', passos: [
    p('frango', 'Frango na airfryer', 'Coxa ou sobrecoxa na airfryer. Leva 10 minutos de preparo e uns 30 no aparelho.', s),
    p('frango', '4 pedaços de frango', 'Quatro pedaços já descongelados na geladeira. Não lave o frango cru: a água espalha bactéria pela pia.', s),
    p('sal', 'Tempero', 'Sal, alho, limão e uma colher de sopa de óleo.', s),
    p('torneira', 'Lave as mãos', 'Tempere e lave bem as mãos, a faca e a tábua com sabão antes de tocar em outra comida.'),
    p('airfryer', '180 graus, 20 minutos', 'Ponha os pedaços no cesto sem empilhar, com a pele para baixo. 180 graus por 20 minutos.', { minutos: 20 }),
    p('airfryer', 'Vire e doure', 'Puxe o cesto com cuidado, vire os pedaços e deixe mais 10 minutos a 200 graus.', { minutos: 10 }),
    p('termometro', '74 graus por dentro', 'Confira na parte mais grossa, sem encostar no osso: 74 graus. Sem termômetro, corte: nada pode estar rosado, e o caldo sai claro. Se não estiver, volte mais 5 minutos.'),
    p('frango', 'Sirva', 'Espere 5 minutos e sirva em um prato limpo, nunca no que estava com o frango cru. Pronto!'),
  ] },
  { nomes: ['hamburguer', 'hamburguer caseiro'], titulo: 'Hambúrguer caseiro', passos: [
    p('hamburguer', 'Hambúrguer caseiro', 'Hambúrguer caseiro, quatro unidades. Leva 25 minutos.', s),
    p('carne', '500 gramas de carne moída', 'Quinhentos gramas de carne moída, bem gelada.', s),
    p('pao', '4 pães', 'Quatro pães de hambúrguer, e queijo, tomate e folhas se quiser.', s),
    p('carne', 'Modele 4 discos', 'Sem amassar demais, faça quatro discos um pouco maiores que o pão. Lave as mãos depois de mexer na carne crua.'),
    p('sal', 'Sal na hora', 'Ponha o sal só na hora de ir para o fogo.'),
    p('frigideira', '4 minutos de um lado', 'Frigideira bem quente, com um fio de óleo. Quatro minutos sem apertar.', { minutos: 4 }),
    p('queijo', 'Vire e ponha o queijo', 'Vire. Mais quatro minutos, com o queijo por cima no fim.', { minutos: 4 }),
    p('termometro', '71 graus no meio', 'Carne moída precisa cozinhar até o centro: 71 graus. Sem termômetro, deixe até não ter nada cru no meio.'),
    p('hamburguer', 'Monte', 'Pão, folhas, carne, tomate. Pronto. Bom apetite!'),
  ] },
  { nomes: ['vitamina de banana', 'vitamina', 'batida de banana'], titulo: 'Vitamina de banana', passos: [
    p('banana', 'Vitamina de banana', 'Vitamina de banana, dois copos. Fica pronta em 5 minutos, sem fogo.', s),
    p('banana', '2 bananas maduras', 'Duas bananas maduras, descascadas.', s),
    p('caixa', '300 ml de leite gelado', 'Trezentos mililitros de leite gelado, um copo e meio.', s),
    p('colher', '1 colher de aveia', 'Uma colher de sopa de aveia, se gostar.', s),
    p('liquidificador', 'Bata 1 minuto', 'Bata tudo por um minuto, com a tampa bem presa. Não ponha a mão nem colher com ele ligado.', { minutos: 1 }),
    p('copo', 'Sirva na hora', 'Sirva logo, porque escurece. Pronto!'),
  ] },
  { nomes: ['limonada', 'limonada suica', 'suco de limao'], titulo: 'Limonada', passos: [
    p('limao', 'Limonada', 'Limonada batida, um litro. Pronta em 5 minutos.', s),
    p('limao', '2 limões', 'Dois limões bem lavados, cortados em quatro. Tire a parte branca do meio, que amarga.', s),
    p('garrafa', '1 litro de água gelada', 'Um litro de água gelada.', s),
    p('cubos', '4 colheres de açúcar', 'Quatro colheres de sopa de açúcar, ou a seu gosto.', s),
    p('liquidificador', 'Bata só 10 segundos', 'Bata tudo por uns 10 segundos. Mais que isso, a casca deixa amargo.'),
    p('copo', 'Coe e sirva', 'Coe e sirva com gelo. Lave bem as mãos antes de ir ao sol, porque limão na pele com sol queima e mancha. Pronto!'),
  ] },
];
const como = (r) => new RegExp(`^(como|ensina|explica|mostra|passo a passo)( (e que|que|se|eu|a|de|para|pra|como|fazer para|faz para|faz pra|faco para|faco pra))* ${r}$`);
/** Explicações que não são receita: a pergunta precisa ser essa, inteira. */
const EXPLICO = [
  { pede: como('(troca|trocar|troco) (a |uma |as )?lampadas?( queimada)?'), titulo: 'Trocar uma lâmpada', passos: [
    p('lampada', 'Trocar uma lâmpada', 'Trocar uma lâmpada comum, de rosca. Primeiro, a segurança.', s),
    p('alerta', 'Desligue o disjuntor', 'Desligue o disjuntor daquela luz. Só o interruptor não basta. Não tem certeza de qual é? Desligue o geral.'),
    p('relogio', 'Espere esfriar', 'Se ela estava acesa, espere uns 10 minutos. Lâmpada quente queima.', { minutos: 10 }),
    p('escada', 'Escada firme', 'Use uma escada firme e toda aberta, em chão seco. Cadeira e móvel não servem. Se puder, tenha alguém por perto.'),
    p('lampada', 'Tire a antiga', 'Gire para a esquerda, segurando de leve. Se o vidro estiver quebrado, não mexa: chame um eletricista.'),
    p('lampada', 'Ponha a nova', 'Confira se a rosca e a voltagem são as mesmas e se a potência não passa do limite da luminária. Gire para a direita até firmar, sem forçar.'),
    p('raio', 'Religue e teste', 'Desça, ligue o disjuntor e teste. Se piscar, esquentar o bocal ou desarmar o disjuntor, desligue e chame um eletricista.'),
  ] },
  { pede: como('(reinicia|reiniciar|reinicio|reseta|resetar) (o )?(roteador|modem|wifi|wi-fi|internet|a internet)'), titulo: 'Reiniciar o roteador', passos: [
    p('roteador', 'Reiniciar o roteador', 'Reiniciar o roteador resolve boa parte das quedas de internet. Leva 5 minutos. A minha ligação com os aparelhos também cai nesse tempo.', s),
    p('tomada', 'Tire da tomada', 'Tire o roteador e o modem da tomada. Não aperte o furinho de reset: ele apaga a senha e a configuração.'),
    p('relogio', 'Espere 30 segundos', 'Espere 30 segundos.', { minutos: 0.5 }),
    p('tomada', 'Ligue de novo', 'Ligue primeiro o modem. Quando as luzes firmarem, ligue o roteador.'),
    p('roteador', 'Espere 3 minutos', 'Dê uns 3 minutos para a rede voltar.', { minutos: 3 }),
    p('celular', 'Teste', 'Teste no celular. Se não voltar, veja se a operadora está com problema na sua região.'),
  ] },
  { pede: como('(limpa|limpar|limpo|lava|lavar|lavo) (o )?(filtro (do )?)?ar(-| )?condicionado'), titulo: 'Limpar o filtro do ar', passos: [
    p('ar', 'Limpar o filtro do ar', 'Limpar o filtro do ar-condicionado de parede. Faça uma vez por mês, ou a cada 15 dias se usa muito.', s),
    p('alerta', 'Desligue da energia', 'Desligue o ar e também o disjuntor dele, ou tire da tomada.'),
    p('escada', 'Suba com firmeza', 'Use uma escada firme. Abra a tampa da frente com as duas mãos, pelos lados.'),
    p('ar', 'Puxe os filtros', 'Puxe os filtros, que são as telas finas. Não toque nas lâminas de metal atrás deles: elas cortam.'),
    p('torneira', 'Lave', 'Lave com água fria e sabão neutro, com uma escova macia. Nada de água quente nem produto forte.'),
    p('ventilador', 'Seque na sombra', 'Seque na sombra, até ficar bem seco. No sol, a tela entorta.'),
    p('ar', 'Monte e ligue', 'Encaixe os filtros secos, feche a tampa e religue a energia. A limpeza de dentro é para um técnico, uma vez por ano. Pronto!'),
  ] },
  { pede: como('(lava|lavar|lavo) (a |as )?roupas?( na maquina)?'), titulo: 'Lavar roupa na máquina', passos: [
    p('lavadora', 'Lavar roupa na máquina', 'Lavar roupa na máquina, sem manchar.', s),
    p('lavadora', 'Separe', 'Separe brancas, coloridas e escuras. Roupa nova e colorida vai sozinha na primeira vez.'),
    p('lavadora', 'Bolsos e etiqueta', 'Esvazie os bolsos, feche os zíperes e olhe a etiqueta: algumas peças só podem ir à mão.'),
    p('lavadora', 'Não encha demais', 'Ponha a roupa solta. Tem que sobrar um palmo no alto do cesto, senão não lava.'),
    p('copo', 'Sabão na medida', 'Use a medida que está na embalagem. Sabão demais deixa resíduo na roupa.'),
    p('alerta', 'Água sanitária', 'Água sanitária só em roupa branca, e nunca misturada com outro produto de limpeza: solta gás tóxico.'),
    p('sol', 'Estenda logo', 'Acabou, estenda logo para não ficar com cheiro. Peça colorida seca melhor na sombra. Pronto!'),
  ] },
  { pede: como('(desentope|desentupir|desentupo) (a |uma |o )?(pia|ralo)( da cozinha| do banheiro)?'), titulo: 'Desentupir a pia', passos: [
    p('torneira', 'Desentupir a pia', 'Desentupir a pia sem produto químico.', s),
    p('alerta', 'Já usou produto?', 'Se alguém já jogou soda ou desentupidor químico, pare aqui: respinga e queima. Nunca misture produtos. Nesse caso, chame um encanador.'),
    p('torneira', 'Desentupidor de borracha', 'Deixe um pouco de água na pia, tampe o ladrão com um pano e bombeie com o desentupidor umas 15 vezes.'),
    p('balde', 'Balde embaixo do sifão', 'Não resolveu? Ponha um balde embaixo do sifão, o cano curvo debaixo da pia.'),
    p('chave', 'Abra o sifão', 'Com a torneira fechada, solte as roscas do sifão com a mão, girando para a esquerda. Lembre a ordem das borrachas.'),
    p('vassoura', 'Limpe', 'Tire a sujeira com uma escova velha, por cima do balde. Use luva.'),
    p('torneira', 'Monte e confira', 'Monte de novo, abra a água devagar e veja se pinga. Se continuar entupido, o problema está mais fundo: chame um encanador.'),
  ] },
  { pede: como('(pendura|pendurar|penduro) (um |o )?quadros?( na parede)?'), titulo: 'Pendurar um quadro', passos: [
    p('martelo', 'Pendurar um quadro', 'Pendurar um quadro leve em parede de tijolo, com prego.', s),
    p('alerta', 'Onde não pregar', 'Não pregue acima, abaixo nem ao lado de tomada, interruptor, registro ou torneira: ali passam fios e canos.'),
    p('chavefenda', 'Marque o ponto', 'Marque o lugar com lápis. O centro do quadro fica bem a um metro e meio do chão.'),
    p('escada', 'Suba com firmeza', 'Se for alto, use uma escada firme. Óculos de proteção ajudam: o reboco solta lascas.'),
    p('martelo', 'Pregue inclinado', 'Segure o prego perto da cabeça, um pouco inclinado para cima. Comece com batidas leves; quando firmar, solte e termine.'),
    p('furadeira', 'Pesado pede bucha', 'Quadro pesado pede furadeira, bucha e parafuso. Parede de gesso pede bucha própria para gesso.'),
    p('casa', 'Pendure', 'Pendure, puxe de leve para testar e alinhe. Pronto!'),
  ] },
  { pede: /^(me )?(explica )?((o )?por ?que( e)?( que)? chove|como (se forma|e formada|acontece|nasce) a chuva)$/, titulo: 'Por que chove', passos: [
    p('chuva', 'Por que chove', 'Por que chove? A água da Terra vive dando voltas.', s),
    p('sol', 'O sol aquece a água', 'O sol aquece o mar, os rios e as plantas. Parte da água vira vapor, que a gente não vê.', s),
    p('nuvem', 'O vapor vira nuvem', 'O vapor sobe, encontra ar frio e vira gotinhas bem pequenas, presas em grãos de poeira. Muitas juntas formam a nuvem.', s),
    p('gota', 'As gotas crescem', 'Dentro da nuvem, as gotinhas batem umas nas outras e crescem. Nas nuvens mais altas, começam como gelo.', s),
    p('chuva', 'Fica pesada e cai', 'Quando ficam pesadas demais para o ar segurar, caem. É a chuva.', s),
    p('globo', 'E começa de novo', 'A água volta para os rios, o mar e o solo, e tudo recomeça. É o ciclo da água.'),
  ] },
  { pede: /^(me )?(explica )?(como (se forma|e formado|acontece|surge|nasce|funciona) (o|um) |(o )?por ?que (aparece|existe|tem) (o |um )?|(o )?que e (o |um )?)arco(-| )iris$/, titulo: 'Como se forma o arco-íris', passos: [
    p('arcoiris', 'O arco-íris', 'Como se forma o arco-íris? Precisa de sol e de gotas de água no ar, ao mesmo tempo.', s),
    p('sol', 'A luz tem todas as cores', 'A luz do sol parece branca, mas é a mistura de todas as cores.', s),
    p('gota', 'A gota separa', 'Ao entrar na gota, a luz se dobra, e cada cor se dobra um pouco diferente. Lá no fundo ela reflete e sai de volta, já separada.', s),
    p('arcoiris', 'Cada gota, uma cor', 'De cada gota chega ao seu olho uma cor só. Milhões de gotas juntas desenham o arco, com o vermelho por fora e o violeta por dentro.', s),
    p('sol', 'Onde procurar', 'Para achar um, fique de costas para o sol, com a chuva na sua frente. De manhã cedo e no fim da tarde é mais fácil.'),
  ] },
  { pede: /^(me )?(explica )?((o )?por ?que (a )?lua muda( de (forma|fase))?|como (funcionam|sao|acontecem) as fases da lua|(quais sao )?as fases da lua|(o )?por ?que (a )?lua tem fases)$/, titulo: 'As fases da Lua', passos: [
    p('lua', 'As fases da Lua', 'Por que a Lua muda? Ela não muda de forma. Muda o pedaço iluminado que a gente vê.', s),
    p('sol', 'Quem ilumina é o Sol', 'A Lua não tem luz própria. O Sol sempre ilumina metade dela.', s),
    p('globo', 'Ela dá a volta na Terra', 'A Lua dá a volta na Terra, e de uma lua nova até a outra passam uns 29 dias e meio.', s),
    p('lua', 'Nova e crescente', 'Na lua nova, o lado iluminado está virado para longe de nós. Nos dias seguintes aparece uma fatia, que cresce: é a crescente.', s),
    p('planeta', 'Cheia e minguante', 'Na lua cheia, vemos a metade iluminada inteira. Depois ela diminui, na minguante, até sumir e recomeçar.', s),
    p('lua', 'E a sombra da Terra?', 'A sombra da Terra não causa as fases. Quando ela cobre a Lua, é outra coisa: um eclipse.'),
  ] },
  { pede: /^(me )?(explica )?(como (funciona|e|acontece|nasce|se forma|entra em erupcao) (um |o )?|(o )?que e (um |o )?|por ?que (um |o )?)vulc(ao|oes)( entra em erupcao| explode)?$/, titulo: 'Como funciona um vulcão', passos: [
    p(vulcao(0), 'Um vulcão', 'Um vulcão é uma abertura na crosta da Terra. Por fora, parece uma montanha.', s),
    p(vulcao(1), 'O magma embaixo', 'Bem fundo, o calor derrete parte da rocha. Essa rocha derretida é o magma, e ela se junta numa câmara.', s),
    p(vulcao(2), 'A pressão sobe', 'O magma é mais leve que a rocha em volta e traz gases dissolvidos. Ele vai subindo pela chaminé, e a pressão aumenta.', s),
    p(vulcao(3), 'A erupção', 'Quando a pressão vence, ele sai pelo topo. Do lado de fora, o magma passa a se chamar lava, e saem também gases e cinzas.', s),
    p(vulcao(0), 'A montanha cresce', 'A lava esfria e vira rocha. Camada sobre camada, é assim que muitos vulcões ficam altos.'),
  ] },
  { pede: /^(me )?(explica )?((o )?que e (um |o )?|como (e|funciona) (um |o )?|do que e feito (um |o )?)atomos?$/, titulo: 'O que é um átomo', passos: [
    p('átomo', 'A menor parte', 'O átomo é o tijolinho da matéria. Tudo em volta de você é feito deles.', s),
    p(ciencia('atomo', { eletrons: 1 }), 'O núcleo no meio', 'No meio fica o núcleo, com prótons e nêutrons. Quase todo o peso do átomo está ali.', s),
    p(ciencia('atomo', { eletrons: 4 }), 'Os elétrons em volta', 'Em volta ficam os elétrons, bem mais leves. O desenho mostra caminhos certinhos, mas na verdade eles ocupam uma espécie de nuvem.', s),
    p('molécula de água', 'Juntos, viram moléculas', 'Átomos se ligam e formam moléculas. A da água tem um oxigênio e dois hidrogênios.'),
  ] },
  { pede: /^(me )?(explica )?((o )?que e (um |o )?|como (acontece|funciona|e|se forma) (um |o )?)eclipse( solar| do sol)?$/, titulo: 'Como acontece um eclipse do Sol', passos: [
    p('sistema solar', 'Tudo se move', 'A Terra gira em volta do Sol, e a Lua gira em volta da Terra.', s),
    p('eclipse', 'Os três em linha', 'Às vezes a Lua passa bem entre o Sol e a Terra. Aí a sombra dela cai num pedaço da Terra.', s),
    p('sol', 'O dia escurece', 'Quem está nessa sombra vê o Sol coberto por alguns minutos.', s),
    p('óculos', 'Cuidado com os olhos', 'Nunca olhe direto para o Sol, nem com óculos escuros comuns. Só com óculos próprios para eclipse.'),
  ] },
  { pede: /^(me )?(explica )?((o )?que e (o |um )?|como (e|funciona) (o |um )?)dna$/, titulo: 'O que é o DNA', passos: [
    p('célula', 'Dentro da célula', 'Seu corpo é feito de células. Em quase todas existe um núcleo, e é lá que fica a maior parte do DNA.', s),
    p('DNA', 'Uma escada torcida', 'O DNA parece uma escada torcida. Os degraus são pares de quatro peças, chamadas A, T, C e G.', s),
    p(ciencia('dna', { giros: 1 }), 'A receita do corpo', 'A ordem dessas peças é uma receita: diz como fazer as proteínas, que fazem o corpo funcionar.', s),
    p('pessoa', 'Vem dos pais', 'Metade do seu DNA veio da mãe e metade do pai. Por isso a gente se parece com a família.'),
  ] },
  { pede: /^(me )?(explica )?((o )?que e (um |o )?|como (funciona|e) (um |o )?|por ?que (um |o )?)(ima|imas)( gruda| atrai)?$/, titulo: 'Como funciona um ímã', passos: [
    p('ímã', 'Dois polos', 'Todo ímã tem dois lados, o polo norte e o polo sul.', s),
    p(ciencia('atomo', { eletrons: 2 }), 'Ímãs pequenininhos', 'Em certos metais, cada átomo age como um imãzinho. Quando a maioria aponta para o mesmo lado, a força se soma.', s),
    p('ímã', 'Opostos se atraem', 'Norte com sul se puxam. Norte com norte se empurram. Se você quebrar um ímã, cada pedaço continua com os dois polos.', s),
    p('globo', 'A Terra também é um', 'A Terra tem um campo magnético, como um ímã enorme. É por isso que a bússola aponta para o norte.'),
  ] },
];
export const SEI_DE_COR = DE_COR.map((c) => c.titulo.toLowerCase());
export const SEI_EXPLICAR = EXPLICO.map((c) => c.titulo.toLowerCase());
const PEDE = /\b(receita|ensina\w*|passo a passo|como (e que |que )?(se )?(eu )?(faz|faco|fazer|prepara|preparar|preparo|cozinha|cozinhar|cozinho)|(quero|vou|vamos|bora|ajuda a|me ajuda a) (fazer|preparar))\b/;
/** Receita ou explicação que a central sabe sem IA e sem internet. */
export function acharCena(frase) {
  const t = limpar(frase); if (/\b(nao|sem)\b/.test(t)) return null;
  const q = t.replace(/[\s,]+/g, ' ').replace(/^(ei |oi |ok )?(jarvis )?/, '').replace(/\b(por favor|pra mim|para mim)\b/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(me|voce sabe|sabe|quero saber|queria saber) /, ''), x = EXPLICO.find((c) => c.pede.test(q)); if (x) return validarCena(x);
  if (!PEDE.test(t)) return null; // só a receita simples: "bolo de cenoura fit" é outra coisa, e vai para a IA
  const nua = (v) => v.replace(/\b(me|pra mim|jarvis|a|ao|o|um|uma|de|do|da|na|no|fazer|faz|por favor|agora|hoje|ai|aqui|simples|e|que|como|quero|vamos|vou)\b/g, ' ').replace(/[\s,]+/g, ' ').trim(), resto = nua(t.replace(PEDE, ' '));
  const c = DE_COR.find((x2) => x2.nomes.some((n) => resto === nua(n))); return c ? validarCena(c) : null;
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
