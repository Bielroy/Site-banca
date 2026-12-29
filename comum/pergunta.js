// Pergunta sobre o mundo: "quem foi Santos Dumont?", "o que é fotossíntese". Só separa o termo; quem pesquisa é servidor/pesquisa.js.
import { limpar } from './entender.js';

const ANTES = '(?:(?:por favor|entao|me|voce|vc|sabe|sabe me|pode|pode me|poderia me|quero saber|queria saber|diz|diga|dizer|fala|fale|falar|explica|explicar|conta|contar) )*';
const TIPOS = [
  ['quem', 'quem (?:que )?(?:e|eh|foi|era|sao|foram)(?: que e)?'], ['oque', '(?:o que|oque|que) (?:e que )?(?:e|eh|foi|era|sao|foram|significa|quer dizer)|qual (?:e )?o significado d[eoa]|(?:a )?definicao d[eoa]'],
  ['onde', '(?:onde|aonde) (?:que )?(?:fica|e|esta localizad[oa])'], ['quando', 'quando (?:que )?(?:nasceu|morreu|foi|aconteceu|comecou|surgiu)'], ['fez', 'quem (?:foi que )?(?:inventou|descobriu|criou|escreveu|pintou|fundou|compos|construiu)'],
  ['sobre', '(?:pesquisa|pesquisar|pesquise|procura|procurar|procure|busca|buscar|busque)(?: ai)?(?: na internet| na wikipedia| no google)?(?: sobre| por| o que e| quem e| quem foi)?|(?:fala|fale|conta|explica|me fala|me conta|me explica)(?: mais)? sobre'],
].map(([tipo, r]) => [tipo, new RegExp(`^${ANTES}(${r}) `)]);
// Coisas daqui de dentro, ou que não dizem nada fora da conversa.
const DAQUI = /^(que|isso|isto|esse|essa|esses|essas|este|esta|aquilo|aquele|aquela|ele|ela|eles|elas|eu|voce|vc|voces|tu|ai|aqui|la|quem|melhor|pior|mais|bom|hoje|agora|amanha|entao|mesmo)\b|\b(meu|minha|meus|minhas|nosso|nossa|nossos|nossas|seu|sua|seus|suas|dele|dela|senha|cpf|rotina|rotinas|aqui em casa|da casa|em casa|ligad[oa]s?|acontecendo|passando|tocando|gastando)\b/;
const ARTIGO = /^(o|a|os|as|um|uma|do|da|de|dos|das|no|na|uns|umas)$/, FIM = /^(mesmo|ai|por|favor|agora|jarvis|entao|hein|afinal|ne)$/;
/** { tipo, termo, verbo } ou null. O termo guarda acento e maiúscula de quem escreveu. */
export function perguntaMundo(frase) {
  const cru = String(frase || '').replace(/[?!¿¡;:"“”<>[\]{}|#\\]/g, ' ').replace(/[.,…]+(?=\s|$)/g, ' ').trim().split(/\s+/).filter(Boolean), t = `${cru.map((w) => limpar(w) || '-').join(' ')} `;
  for (const [tipo, re] of TIPOS) {
    const m = re.exec(t); if (!m) continue; let l = cru.slice(m[0].trim().split(' ').length); while (l.length && ARTIGO.test(limpar(l[0]))) l = l.slice(1); while (l.length > 1 && FIM.test(limpar(l.at(-1)))) l = l.slice(0, -1);
    const termo = l.join(' ').replace(/ (na|pela) (internet|wikip[eé]dia)$/i, '').slice(0, 80), n = limpar(termo); if (n.length < 2 || l.length > 8 || DAQUI.test(n) || /\d{5,}/.test(n) || !/[a-z]/.test(n)) return null;
    return { tipo, termo, verbo: tipo === 'fez' ? m[1].split(' ').at(-1) : tipo === 'quando' ? m[1].split(' ').at(-1) : null };
  }
  return null;
}
/** Tem cara de pergunta? Aí vale oferecer uma busca. */
export const parecePergunta = (f) => /^(me )?(diz |fala |sabe )?(quem|qual|quais|quando|onde|aonde|por ?que|como|quanto|quantos|quantas|o que)\b/.test(limpar(f));
/** A mesma coisa, aceitando "me diz por favor...", "do que é feito" e "de onde vem". Só para decidir se vale procurar num artigo. */
export const querSaber = (f) => /^(?:(?:por favor|entao|e|me|voce|vc|sabe|sabes|pode|consegue|diz|diga|dizer|fala|fale|conta|responde|quero saber|queria saber|explica) )*(?:(?:de|do|da|para|pra|em|no|na|com|a|por) )?(?:quem|qual|quais|quando|onde|aonde|por ?que|quanto|quantos|quantas|o que|que)\b/.test(limpar(f).replace(/,/g, ''));
/** Quem ocupa um cargo muda; a primeira frase do artigo fala do cargo, não da pessoa. */
export const cargo = (termo) => /^(atual )?(presidente|vice|governador|governadora|prefeito|prefeita|ministr[oa]|papa|rei|rainha|tecnico|dono|dona|chefe|campe(ao|a)|senador|deputado|diretor|secretari[oa]|primeir[oa]|recordista|jogador mais|homem mais|mulher mais)\b/.test(limpar(termo));
/** "Como funciona um elevador", "o que é energia escura", "qual a diferença entre...": quer saber do mundo, não mexer na casa nem ver o consumo daqui. */
export const perguntaDeSaber = (f) => { const t = limpar(f).replace(/,/g, '').replace(/^((por favor|me|voce|vc|sabe|pode|diz|diga|fala|explica|explique|explicar|dizer|quero saber|queria saber|jarvis) )+/, ''); return /^((descreva|defina) |o que (e|sao|causa|significa)( (um|uma|o|a|os|as))? \w|como (que )?(funcionam?|se formam?|nasce|surgiu|surgiram)( (um|uma|o|a|os|as))? \w|como (e|sao) (gerad|produzid|feit|criad)|(qual|quais) ((e|sao) )?as? diferencas?|diferencas? entre |(para|pra) que servem? )/.test(t) && !/\b(voce|vc|jarvis|central|aqui|minha|meu|minhas|meus|agora|hoje|ontem|rotinas?|gast\w+|consum\w+|kwh|mais (gasta|consome))\b/.test(t); };
