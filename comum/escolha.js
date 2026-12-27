// Qual agente responde? Regra local, sem gastar IA: chamado pelo nome, assunto da frase ou continuação da conversa.
import { limpar, pareceOrdem } from './entender.js';
import { AGENTES, PADRAO } from './agentes.js';

export const agente = (id) => AGENTES.find((a) => a.id === id) || null;
/** O que a tela recebe. */
export const cara = (a) => ({ id: a.id, nome: a.nome, cor: a.cor, objeto: a.objeto });
const IDIOMA = '(ingles|espanhol|frances|italiano|alemao|japones|coreano|mandarim|chines|russo|arabe|hebraico|grego|latim|holandes|turco|esperanto|guarani|ucraniano|polones|sueco|portugues)';
// Na ordem: o mais específico primeiro.
const ASSUNTO = [
  ['tradutor', new RegExp(`\\b(traduz\\w*|traducao|traducoes)\\b|\\bcomo (e que )?(se |eu |a gente )?(diz|digo|dizer|fala|falo|falar|escreve|escrevo|pronuncia|pergunta|pergunto)\\b.*\\b(em|no) ${IDIOMA}\\b|\\b(em|no) ${IDIOMA} como (se |eu )?(diz|fala|escreve)\\b|\\b(pratica\\w*|treina\\w*|aprender|estudar|conversa\\w*|fala\\w*|aula de|licao de)\\b.*\\b${IDIOMA}\\b|\\bo que (significa|quer dizer)\\b.*\\bem ${IDIOMA}\\b`)],
  ['cozinha', /\b(receitas?|cozinhar|ingredientes?|sobremesas?|marinar|tempero|temperar)\b|\bo que (eu )?(faco|fazer|posso fazer|da pra fazer|cozinho) (para |pra |de |no )(o )?(comer|jantar|janta|almoco|almocar|lanche|cafe da manha)\b|\b(assar|fritar|refogar) (um|uma|o|a|os|as)\b|\bcomo (se |eu )?(faz|faco|fazer|prepara|preparar) .*\b(bolo|pao|arroz|feijao|frango|carne|peixe|massa|molho|sopa|torta|pudim|cafe|suco|salada|doce)\b/],
  ['meteorologista', /\b(chover|chove|chovendo|chuva|garoa\w*|temporal|guarda ?chuva|meteorolog\w+|umidade do ar)\b|\bprevisao\b.*\b(tempo|hoje|amanha|semana)\b|\btempo\b.*\b(hoje|amanha|semana|la fora|esta|ta|vai (ficar|estar|fazer))\b|\b(esta|ta|vai (ficar|estar)|vai fazer)\b.*\b(tempo|calor amanha|frio amanha|sol)\b/],
  ['guia', /\b(viagem|viagens|viajar|turis\w+|passeios?|roteiros?|destinos?|trilhas?|mochilao|pontos? turisticos?)\b|\b(lugar|lugares|cidade|cidades|praia|praias)\b.*\b(conhecer|visitar|passear|ir|ferias)\b|\bo que (fazer|visitar|conhecer) (em|no|na)\b/],
  ['entretenimento', /\b(indica\w*|recomend\w+|suger\w+|sugest\w+|parecid[oa]s?|estilo|que|qual|quais|algum|alguma|um|uma)\b.*\b(filmes?|series?|seriados?|novelas?|animes?|desenhos?|documentarios?|jogos?|games?|musicas?|bandas?|playlists?)\b|\b(filmes?|series?|jogos?|musicas?) (parecid|bo[ma]|boas|bons|de|para|pra)\b/],
];
export function porAssunto(frase) { const t = limpar(frase).replace(/-/g, ' '); return ASSUNTO.find(([, re]) => re.test(t))?.[0] || null; }
/** "como se diz liga a luz em inglês" é pergunta, não ordem: aqui o assunto vale antes do comando. */
export const soTraduz = (frase) => { const t = limpar(frase); return ASSUNTO[0][1].test(t) && !(pareceOrdem(t) && !/^para /.test(t)); };

const foge = (x) => x.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'), todos = AGENTES.flatMap((a) => a.apelidos.map((n) => [n, a.id])).sort((a, b) => b[0].length - a[0].length);
const NOMES = todos.map(([n]) => foge(n)).join('|'), VOCATIVO = AGENTES.flatMap((a) => a.chamado).sort((a, b) => b.length - a.length).map(foge).join('|');
const CHAMA = new RegExp(`^(?:(?:eu )?(?:quero|queria|posso|deixa eu) )?(?:me )?(?:chama|chamar|chame|fala|falar|fale|conversar|passa|passar|passe|troca|trocar|muda|mudar|volta|voltar|volte)(?: me)?(?: (?:o|a|com|com o|com a|pro|pra|para|para o|para a|ao))?(?: agente)? (${NOMES})(?: (?:por favor|ai|agora))*(?:(?:,| e| para| pra) *(.+))?$`);
/** "chama o tradutor", "quero falar com o guia e ...", "tradutor, ...". Devolve { id, resto } ou null. */
export function chamado(frase) {
  const t = limpar(frase), m = CHAMA.exec(t); if (m) return { id: todos.find(([n]) => n === m[1])[1], resto: (m[2] || '').trim() };
  const v = new RegExp(`^(?:o )?(${VOCATIVO})(?:,| |$)\\s*(.*)$`).exec(t); return v ? { id: todos.find(([n]) => n === v[1])[1], resto: v[2].trim() } : null;
}
export const listaAgentes = (frase) => /^(quem sao|quais( sao)?|lista|mostra|me mostra|que)( os)?( seus)? (agentes|especialistas|ajudantes)( (voce|vc) tem| tem| existem)?$/.test(limpar(frase));

const CONTINUA = /^(e |entao |mais (um|uma|algum|alguma)\b|outr[oa]s?\b|e se |por que\b|como assim|explica|repete|de novo|sim\b|nao\b|pode ser|quero\b|gostei|nao gostei|esse|essa|o (primeiro|segundo|terceiro|ultimo)|a (primeira|segunda|terceira|ultima))/;
/** atual: { id, fixo, em } da conversa. "fixo" = chamado pelo nome: fica até mandar embora ou esfriar. */
export function escolherAgente(frase, atual, agora = Date.now(), vale = 900000) {
  const vivo = atual && agora - atual.em < vale ? atual : null; const tema = porAssunto(frase); if (vivo?.fixo) return vivo.id === 'tradutor' ? vivo.id : tema || vivo.id; // na prática de idioma, qualquer assunto vale
  return tema || (vivo && agora - vivo.em < 300000 && CONTINUA.test(limpar(frase)) ? vivo.id : PADRAO);
}
/** Resposta de quem precisa da IA e ela ainda não está ligada. */
export const faltaIA = (a, dono = false) => `${a.id === PADRAO ? 'Para isso eu preciso da IA, que ainda não está ligada.' : `Isso é com o agente ${a.nome}, que precisa da IA, e ela ainda não está ligada.`} ${dono ? 'Para ligar, ponha a chave no arquivo .env da central.' : 'O dono da casa pode ligar.'}${a.semIA && a.id !== PADRAO ? ` ${a.semIA}` : ''}`;
