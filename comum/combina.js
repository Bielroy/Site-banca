// Qual forma combina com este momento? Uma receita, uma dica de limpeza ou uma conversa caem na mesma forma quando o propósito é o mesmo:
// "refogue a cebola", "doure o alho" e "salteie os legumes" mostram a frigideira com os cubinhos pulando, com o ingrediente ao lado.
// Resposta: nome de uma forma pronta (cenas.js), "m:nome" de um molde, ou { juntos: [...] } com até 4.
import { limpar } from './entender.js';

const re = (t) => new RegExp(`(?:^|[^a-z])(?:${t})(?![a-z])`), T = (l) => l.trim().split('\n').map((x) => { const i = x.indexOf(':', x.startsWith('m:') ? 2 : 0); return [x.slice(0, i).trim(), re(x.slice(i + 1).trim())]; });
/** Tira "2 colheres de café", "1 xícara de chá": a medida não é o assunto. */
export const semMedida = (t) => t.replace(/\b(colher(?:es)?|xicaras?|copos?|conchas?)(?: \([^)]*\))?(?: medias?| rasas?| cheias?)?(?: de)? \(?(?:sopa|cha|cafe|sobremesa|americano)\)?( rasas?| cheias?)?/g, ' ').replace(/\b(\d+[.,]?\d*|[½¼⅓⅔¾]) ?(gramas?|g|kg|ml|litros?|l|cm|centimetros?)\b/g, ' ');

// O mais específico vem primeiro. O que está aqui serve para ingrediente e para conversa de cozinha.
const COISAS = T(`
m:leite condensado: leite condensado|creme de leite|nata
m:latinha: extrato de tomate|lata de \\w+
m:coco: leite de coco|coco|cocos
m:shoyu: shoyu|molho de soja|molho ingles|tucupi|vinagre balsamico
m:castanha: castanhas?(?: do| de)?(?:[- ]do[- ]para| caju)?|chicha|pinhao|pinhoes|amendoas?|amendoim|avelas?
m:baru: baru|nozes|noz(?![- ]moscada)|jatoba
m:pitanga: pitangas?|grumixamas?|cereja[- ]do[- ]rio[- ]grande
m:jabuticaba: jabuticabas?
m:acai: acai|jucara|murici|muruci|pataua|bacaba
m:uva: uvas?|passas
m:caju: cajus?|cajuzinhos?
m:pequi: pequi(?:[- ]branco)?
m:buriti: buriti|tucuma|macauba|pupunhas?|butia|coquinho[- ]azedo
m:cupuacu: cupuacu|cacau
m:caja: caja|tapereba|umbu[- ]caja|ameixas?
m:mangaba: mangabas?|cambuci|gabirobas?|guabirobas?|araca|umbu|cagaitas?|uvaias?|arumbeva
m:bacuri: bacuri|jenipapo
m:araticum: araticum|pinha|graviola
m:maracuja: maracuja(?:[- ]d[oe][- ]\\w+)?
m:goiaba: goiabas?(?:[- ]serrana)?
m:pera: peras?(?:[- ]do[- ]cerrado)?
m:abacate: abacates?|guacamole
m:mamao: mamao|mamaozinho(?:[- ]do[- ]mato)?
m:abacaxi: abacaxi
m:laranja: laranjas?|tangerinas?
m:melao: melao|melancia|melao[- ]croa
m:fisalis: fisalis
m:morango: morangos?|frutas vermelhas|framboesas?|amoras?
m:pimentao: pimentao|pimentoes
m:pimenta: pimentas? (?:dedo[- ]de[- ]moca|malagueta|bode|biquinho|vermelha|verde|de[- ]cheiro)|pimenta[- ](?:de[- ]cheiro|biquinho)|pimentinha|molho de pimenta
sal: sal|pimenta[- ]do[- ]reino|temperos?|cominho|noz[- ]moscada|curry|paprica|oregano seco|acafrao em po
m:cebola: cebolas?|cebola roxa|echalotas?
m:alho: alho(?! poro|-poro)|dentes de alho
m:cheiro verde: cheiro[- ]verde|salsinha|salsa|coentro|cebolinha|nira|alho[- ]poro|salsao|espinafre|beldroega|major[- ]gomes|chicoria(?:[- ]de[- ]caboclo)?|horenso
m:manjericao: manjericao|hortela|alecrim|tomilho|oregano|ervas?|alfavaca|erva[- ]doce|endro
m:folha: ora[- ]pro[- ]nobis|taioba|louro|couve|folhas de \\w+
m:alface: alface|repolho|acelga|rucula|agriao|folhas verdes
m:gengibre: gengibre|curcuma|acafrao(?:[- ]da[- ]terra)?|wasabi
m:raiz de lotus: lotus
m:mandioca: mandiocas?|aipim|macaxeira|gobo|bardana|nabo|daikon|gueroba|palmito|broto de bambu|takenoko
m:batata: batatas?(?:[- ](?:doce|baroa))?|inhame|cara(?:[- ]roxo)?|mangarito|mandioquinha
m:abobora: aboboras?|moranga
m:berinjela: berinjelas?
m:pepino: pepinos?|abobrinhas?|mini[- ]pepininho|jilo
m:beterraba: beterraba|rabanete|jurubeba
m:brocolis: brocolis|couve[- ]flor
m:vagem: vagens|vagem|ervilhas?|quiabos?
m:feijao: feijao|grao[- ]de[- ]bico|lentilha|soja(?! em)|gergelim|quinoa|aveia|graos
m:cogumelo: cogumelos?|shitakes?|shiitakes?|shimeji|eryngii?|enoki|champignons?|funghi
cenouras: cenouras?
milho: milho|fuba|espigas?
tomate: tomates?|tomatinhos
limao: limao|limoes
maca: macas?
banana: bananas?(?:[- ]da[- ]terra)?
m:camarao: camarao|camaroes
m:lula: lulas?
m:linguica: linguicas?|salsichas?|chourico|tripa
m:bacon: bacon|toucinho|pancetta|barriga de porco
m:tofu: tofu|ague
m:nori: nori|kombu|wakame|hijiki|algas?
m:moti: motis?|mochis?
m:udon: udon|soba
frango: frango|galinha|coxas?|sobrecoxas?|pato
peixe: peixes?|salmao|atum|pirarucu|filhote|truta|tilapia|robalo|bacalhau|katsuobushi|iriko|kamaboko|kani|kanikama|chikuwa
carne: carne|bife|file|patinho|costelinha|costela|lombo|cordeiro|porco|carre|pernil
m:manteiga: manteiga|margarina|gordura vegetal
m:mel: mel|melado|glucose|xarope
m:geleia: geleias?|compota|requeijao|mostarda|maionese|catchup|iogurte|cream cheese|missô|misso|pate
queijo: queijos?|ricota|mussarela|parmesao|gorgonzola
ovos: ovos?|gemas?|claras?
m:leite: leite|kefir
m:sopa: dashi|caldo de \\w+|fundo (?:de|claro|escuro)[ \\w]*|caldo
m:taca de vinho: vinho|espumante
m:caipirinha: cachaca|gelo|rum|gim|vodca
barra: chocolate|cacau em po
cubos: acucar|rapadura
arroz: arroz|gohan|cuscuz|tapioca|goma
macarrao: macarrao|espaguete|talharim|risoni|massa filo
pao: pao|paes|baguete|farinha de rosca|torradas?
saco: farinhas?|polvilho|amido|fecula|fermento|bicarbonato|gelatina|agar[- ]agar|pectina|kinako
m:manjericao: canela|cravos?|baunilha|cardamomo|zimbro|anis
garrafa: azeite|oleo|vinagre|saque|mirin
copo: agua
`);
// O gesto. A ordem é a da importância: "misture e asse por 30 minutos" é o forno.
const GESTOS = T(`
forno: ass(?:e|ar|ando|adeira)|forno|gratin\\w*|dourar no forno
liquidificador: liquidific\\w*
m:processar: process(?:e|ar|ador)|tritur\\w*|moer|moa
batedeira: batedeira|sovar na maquina
m:banho maria: banho[- ]maria
m:desenformar: desenform\\w*
m:descascar: descas\\w*|(?:retirar|tirar|extrair) (?:os? |as? )?(?:caroc|coroa|semente|polpa)\\w*|retirar a (?:casca|pele)|tirar a (?:casca|pele)
m:ralar: ral(?:e|ar|ando)|raspas
m:cortar: cort(?:e|ar|ando)|piqu?(?:e|ar|ando)|picar|fati(?:e|ar)|brunoise|julienne|parta|partir|filet\\w*|em cubos|em tiras|tiras finas
m:modelar: model(?:e|ar)|mold(?:e|ar)|enrol(?:e|ar) (?:em|os|as) (?:bolinhas|brigadeiros)|bolinhas|bolear|formar (?:bolas|discos|bolinhos)
m:rocambole: enrol(?:e|ar)|enrolando|rocambole
m:abrir: abr(?:a|ir) a massa|abrir com|rolo|estic(?:ar|que)
m:amassar: sov(?:e|ar)|amass(?:e|ar)|trabalhar a massa|massa (?:lisa|homogenea)
m:rechear: reche(?:ie|ar)|recheio sobre|preench\\w*|fechar? (?:a|o|os|as|em)
m:pincelar: pincel\\w*
m:untar: unt(?:e|ar|ada|ado)|forrar?
m:polvilhar: polvilh\\w*|salpi\\w*|empan\\w*|passar? (?:no|na|em) (?:farinha|acucar|farofa)
m:fritar: frit(?:e|ar|ura)|imers\\w* em oleo
m:grelhar: grelh\\w*|brasa|churrasqueira|selar|sele
m:refogar: refog\\w*|salte\\w*|dour(?:e|ar)|frigideira|caramelizar a cebola|murchar
m:coar: coe|coar|coador|peneira fina|filtr\\w*
m:peneirar: peneir\\w*
m:escorrer: escorr\\w*|drenar|drene|retirar o excesso de agua|esprema bem
m:espremer: esprem\\w*|extrair o (?:suco|caldo)
torneira: lav(?:e|ar)|higieniz\\w*|enxagu\\w*
m:mergulhar: mergulh\\w*|escald\\w*|branque\\w*|aferventa\\w*|agua gelada
m:marinar: marin\\w*|de molho|hidrat\\w*
m:congelar: congel\\w*|freezer|sorveteira
geladeira: refriger\\w*|geladeira|gelar
m:panela tampada: tamp(?:e|ar|ada|ado)|vapor|pressao
m:ferver: ferv\\w*|levantar fervura
panela: cozinh\\w*|cozid\\w*|fogo|panela|reduz\\w*|aquec\\w*|calda|caramel\\w*|derret\\w*|engross\\w*
m:bater: bat(?:a|er|endo)|clara em neve|fouet|chantilly|incorpor\\w*
m:regar: reg(?:ue|ar)|cobrir com|cubra com|despej\\w*|por cima|verter
m:esperar: descans\\w*|aguard\\w*|esper(?:e|ar)|reserv(?:e|ar) por|crescer|repous\\w*|esfri\\w*|resfri\\w*|amorn\\w*
m:servir: serv(?:e|ir)|sirva|decor\\w*|finaliz\\w*|mont(?:e|ar|agem)|empratar
m:guardar: guard(?:e|ar)|armazen\\w*|conserv\\w*|embal\\w*
m:medir: med(?:ir|ida)|porcion\\w*
sal: temper(?:e|ar)|ajust(?:e|ar) (?:o |a )?(?:sal|tempero|sabor)
m:misturar: mistur\\w*|adicion\\w*|acrescent\\w*|junt(?:e|ar)|coloc\\w*|dissolv\\w*|mex(?:a|er)|homogene\\w*|agreg\\w*|distribu\\w*|ponha
`);
const PRATOS = T(`
m:coxinha: coxinhas?
m:pudim: chawanmushi|kanten|bavaroise|molotof|pudim|manjar|panna ?cotta|panacotta|flan|creme brulee
m:cupcake: cupcakes?
m:muffin: muffins?
m:brownie: brownies?|cocada|rapadura|torrone|quadradinhos?
m:biscoito: biscoitos?|cookies?|rosquinhas?|sequilhos?|broas?|macarons?
bolinhas: brigadeiros?|beijinhos?|docinhos?|trufas?|bombons?
m:rocambole: rocambole|involtin\\w*|envoltine|roulade|enrolad\\w*|charuto
m:torta: tortas?|tortinhas?|crostata|cheesecakes?|crumble|clafoutis|charlote
m:empada: empadas?|empadao|quiche|escondidinho|empadinhas?|sufles?|cestinha
m:pastel: pastel|pasteis|empanadas?|rissoles?|travesseiro
bolo: bolos?|cuca|panetone|tabletone|rosca
m:mousse: mousse|creme|pave|sagu|verrine|tacas?|espuma|curau|sorbet|parfait|zabaione
sorvete: sorvetes?|picole|gelato
m:panqueca: okonomiyaki|panquecas?|crepes?|waffles?
m:tapioca: tapiocas?|tapioquinhas?|omeletes?|beiju|pamonhas?
m:tamagoyaki: tamagoyaki
m:oniguiri: oniguiri
m:sushi: sushi|inarizushi
m:missoshiru: missoshiru|ozoni
m:udon: udon|soba|yakisoba
m:donburi: gyudon|oyakodon|gohan|domburi
m:moti: moti
m:tofu: tofu|hiyayakko|shira ae
m:lasanha: lasanhas?
m:nhoque: nhoques?
macarrao: espaguete|talharim|talharini|sorrentino|tortelli|fettucine|macarrao|ravioli|fettuccine|raviole|canelone
m:risoto: risotos?|farofa|cuscuz|pacoca|paella|baiao|arroz|galinhada|couscous
m:pure: pures?|pirao|polenta|angu
m:salada: saladas?|vinagrete|ceviche|tartar|carpaccio|sunomono|salpicao|tabule
m:sopa: sopas?|caldo|creme de|moqueca|ragu|ensopado|cozido|caldeirada|feijao|dashi|zosui|okayu|toridango|nikujaga|vatapa|curry|estrogonofe|chikuzen|gomoku|escaldado|chica doida
m:espeto: espet\\w*|robata|brochette
m:linguica: linguicas?
m:camarao: camarao|camaroes
m:lula: lulas?|polvo
hamburguer: hamburguer(?:es)?|sanduiches?|sanduba
pizza: pizzas?
m:bolinhos: bolinhos?|almondegas?|croquetes?|falafel|acaraje|quibes?|bolinha|nuggets|tempura|dadinhos? de peixe
pao: paes|pao|brusquetas?|canapes?|focaccia|torradas?|rabanadas?|bruschettas?|tortilhas?|folhado
frango: frango|galinha|coxas?|sobrecoxas?|galeto
m:peixe assado: peixe|pirarucu|filhote|truta|salmao|tambaqui|bacalhau|tilapia|sakana|robalo|dourada
m:bife: tornedor|bochecha|file|filet|carne|costelinha|lombo|porco|cordeiro|carre|bife|medalh\\w*|picanha|escalope|ossobuco
m:caipirinha: caipirinha|caipiroska|batida
m:drinque: margarita|bellini|drinks?|coquetel|gim|martini|mojito|sangria|licor|daiquiri|kyr|kir|pina colada|bitter
m:suco: sucos?|smoothies?|refrigerante|limonada|vitamina|shake|refresco|suchá|cha gelado
m:geleia: pickles|geleias?|compota|chutney|catchup|mostarda|molho|pate|homus|requeijao|doce|conserva|pesto|calda|maionese|guacamole|remoulade|manteiga
`);
// Casa, saúde do lar e dia a dia: respostas e dicas fora da cozinha.
const LAR = T(`
m:desentupidor: desentup\\w*|entupi\\w*|ralo
m:vaso sanitario: vaso sanitario|privada|descarga
m:botijao: botijao|cheiro de gas|gas de cozinha
m:disjuntor: disjuntor|quadro de luz|curto[- ]circuito|resistencia do chuveiro
m:extintor: extintor
m:ferro de passar: ferro de passar|passar (?:a )?roupa|amassad[ao]
m:camiseta: roupas?|camisas?|camisetas?|varal|tecido|manchas?|mancha de \\w+
m:tenis: tenis|sapatos?|chule
m:aspirador: aspirador|tapetes?|carpetes?|pelos? de (?:gato|cachorro)
m:lixeira: lixo|lixeira|recicla\\w*|descart\\w*
m:borrifador: borrif\\w*|vidros?|espelhos?|mofo|desinfet\\w*|limpar a tela|alcool
m:esponja: esponja|detergente|louca|engordurad\\w*|fogao sujo|gordura
m:sabonete: sabonete|sabao|lavar as maos
m:escova de dente: escova(?:r)?(?: os| de)? dentes?
m:mangueira: mangueira|regar as plantas|jardim|quintal
m:remedio: remedios?|comprimidos?|farmacia
m:moeda: dinheiro|economiz\\w*|conta de (?:luz|agua)|gastos?|reais|preco
m:calendario: feriados?|calendario|agenda|dia da semana|que dia
m:carta: e[- ]?mail|correio|carta|encomenda
m:carrinho de compras: mercado|compras|feira
m:lista: lista|anot\\w*|tarefas?
m:haltere: academia|exercicios?|musculacao|treino
m:fone de ouvido: fones?|podcast
m:mosquito: mosquitos?|pernilongos?|dengue
m:formiga: formigas?
m:barata: baratas?
vassoura: varr\\w*|poeira|faxina
balde: balde|pano de chao|vazamento
lampada: lampadas?
tomada: tomadas?|benjamim|extensao eletrica
chuveiro: chuveiro|banho
roteador: wi-?fi|roteador|internet
geladeira: geladeira|freezer
lavadora: maquina de lavar
`);
/** O que é dito primeiro ganha: "sopa creme" é sopa. */
const cedo = (l, t) => l.map(([k, r]) => [k, r.exec(t)?.index ?? 1e9]).reduce((a, b) => (b[1] < a[1] ? b : a), ['', 1e9])[0];
const acha = (l, t) => l.find(([, r]) => r.test(t))?.[0] || '', nu = (t) => semMedida(limpar(t)).replace(/[()]/g, ' '), unir = (l) => (l.length > 1 ? { nome: 'objetos', juntos: l.slice(0, 4) } : l[0] || '');
/** O ingrediente mais certo do texto: vale o que aparece primeiro ("caldo de limão" é limão; "óleo de coco", óleo). */
export const formaDoIngrediente = (t) => { const x = nu(t).replace(/^.*?\bcaldo de (limao|laranja)/, '$1').replace(/\bsuco de /, ''), cab = x.split(/[,;]/)[0]; return acha(COISAS, cab) || acha(COISAS, x); };
/** Até 4 ingredientes viram até 4 objetos, sem repetir. */
export const formaDosIngredientes = (l) => unir([...new Set(l.map(formaDoIngrediente).filter(Boolean))]);
export const formaDoPrato = (nome) => { const t = nu(nome), x = t.split(/ (?:com|ao|a|de|no|na|em|sobre|recheado|e) /)[0]; return cedo(PRATOS, x) || formaDoIngrediente(x) || cedo(PRATOS, t) || formaDoIngrediente(nome); };
/** Um passo do preparo: o gesto e, se couber, em quê. */
export function formaDoPreparo(texto) {
  const t = nu(texto).replace(/\bao fogo baixo\b/g, 'fogo baixo'), g = acha(GESTOS, t); if (!g) return formaDoIngrediente(texto); if (['forno', 'geladeira', 'liquidificador', 'batedeira', 'm:servir', 'm:esperar', 'm:guardar', 'm:congelar', 'm:desenformar', 'm:banho maria'].includes(g)) return g;
  const c = COISAS.map(([k, r]) => [k, r.exec(t)?.index ?? -1]).filter(([k, i]) => i >= 0 && !['sal', 'copo'].includes(k)).sort((a, b) => a[1] - b[1])[0]?.[0]; return c && c !== g ? { nome: 'passo', juntos: [g, c] } : g;
}
/** Texto solto, de qualquer assunto: casa, prato, gesto ou ingrediente. '' = nada combina. */
export function formaDoTexto(texto) { const t = nu(texto); return acha(LAR, t) || acha(PRATOS, t.split(/[.:]/)[0]) || (acha(GESTOS, t) && acha(COISAS, t) ? formaDoPreparo(texto) : '') || ''; }
