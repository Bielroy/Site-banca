// Para qual IA vai esta frase? Conta local, na hora e de graça: nenhuma IA é chamada para decidir.
//   simples e geral -> Gemini (cota grátis)          complexa -> Claude Haiku (pago, com teto no mês)
//   com qualquer sinal da casa ou de alguém -> só o Claude: na cota grátis o Google pode usar e revisar o que recebe.
// Na dúvida, a frase NÃO vai ao Gemini. A lista erra para o lado de segurar: "energia solar" também fica.
import { limpar } from './entender.js';
import { pedeCena } from './cenas.js';
import { perguntaMundo } from './pergunta.js';

const plano = (s) => limpar(s).replace(/[^a-z0-9]+/g, ' ').trim(), MIUDA = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'as', 'os', 'em', 'no', 'na', 'um', 'uma', 'com', 'para', 'novo', 'nova']);
const CASA = /\b(tvs?|tela|telao|televis\w+|ar|ares|arcondicionado|split|luz|luzes|lampadas?|abajur\w*|tomadas?|geladeiras?|freezer|cameras?|gravac\w+|som|caixinha|alexa|rotinas?|aparelhos?|dispositivos?|central|volume|termostato|ventilador\w*|energia|consumo|consum\w+|kwh|tarifa|wi ?fi|roteador|lig(a|o|ou|ue|ar|ado|ada|ados|adas|ando)|deslig\w*|apag\w*|acend\w*|aument\w*|abaix\w*|abr(e|a|ir)|fech(a|e|ar)|tranc\w*|porta|portao|janelas?|casa|aqui|quartos?|sala|cozinha|banheiro|garagem|quintal|varanda|lavanderia|costumes?|convid\w+|visitas?|vizinh\w*)\b/;
const PESSOAL = /\b(meu|minha|meus|minhas|nosso|nossa|nossos|nossas|mim|comigo|conosco|my|mine|our|i am|i m|mi|mis|familia|namorad\w*|marido|espos[oa]|filh\w*|mae|pai|avos?|irm(a|ao|as|aos)|sogr\w*|cunhad\w*|sobrinh\w*|bebe|moro|moramos|nasci|eu trabalho|trabalho (em|na|no|com)|estou|estamos|to com|tou|tenho|temos|sinto|sou|somos|fui|chamo|senhas?|cpf|rg|cnpj|cartao|cartoes|pix|enderecos?|telefone|celular|email|e mail|whatsapp|rua|avenida|cep|apartamento|lembr\w*|recados?|mensagem|mensagens|agenda|compromissos?|reuniao|aniversario|dor|dores|doenca\w*|doente|remedios?|medic\w+|gravid\w+|depress\w+|terapia|exames?|divida\w*|salario)\b/;
const NOMES = new Set('ana maria joao jose antonio francisco carlos paulo pedro lucas luiz luis marcos gabriel rafael daniel marcelo bruno eduardo felipe rodrigo manoel mateus matheus andre fernando fabio leonardo gustavo guilherme leandro tiago thiago anderson ricardo marcio jorge sebastiao alexandre roberto edson diego vitor victor sergio claudio thais juliana marcia fernanda patricia aline sandra camila amanda bruna jessica leticia julia luciana vanessa mariana gabriela vera larissa claudia beatriz rita sonia renata eliane josefa simone natalia cristina carla debora rosangela rafaela marina daniela isabela isabella sofia laura alice helena valentina lorena miguel arthur heitor bernardo davi samuel enzo caio renato roberta raquel regina tereza teresa priscila tatiane monica adriana adriano otavio murilo igor hugo vinicius joana luiza luisa livia yasmin bianca'.split(' '));
const COMPLEXA = /\b(receitas?|passo a passo|planej\w*|planos?|roteiros?|cronogramas?|organiz\w+|compar\w+|analis\w+|mont(a|e|ar)|cri(a|e|ar)|invent(a|e|ar)|escrev(a|e|er)|redij\w+|redig\w+|resum(a|e|ir|o)|detalh\w+|program(a|e|ar)|codigo|como (se )?(faz|faco|fazer|conserta|consertar|troca|trocar|instala|instalar))\b/;
// Fato que muda precisa de pesquisa na internet, e a cota grátis do Gemini não traz a busca do Google.
const ATUAL = /\b(hoje|agora|amanha|ontem|semana|mes que vem|noticias?|novidades?|precos?|cotac\w+|dolar|euro|atual|atuais|atualmente|ultim[oa]s?|resultado|placar|lancamentos?|em cartaz|quem ganhou|20[2-9]\d)\b/;
const VARIOS = /\b(depois|em seguida|e tambem|alem disso|primeiro)\b|;/;

/** Alguém da casa ou aparelho dela na frase? Compara palavra por palavra. */
const citada = (palavras, nomes) => nomes.some((n) => plano(n).split(' ').some((w) => w.length > 1 && !MIUDA.has(w) && palavras.has(w)));
/**
 * O motivo para a frase não sair para o Gemini, ou null se é geral.
 * pessoas: nomes de quem tem (ou teve) acesso; aparelhos: nomes e cômodos.
 */
export function dadoDaCasa(frase, { pessoas = [], aparelhos = [] } = {}) {
  const t = plano(frase), l = t.split(' '), palavras = new Set(l); if (!t) return 'vazia';
  if (citada(palavras, pessoas)) return 'pessoa'; if (citada(palavras, aparelhos) || CASA.test(t)) return 'casa'; if (PESSOAL.test(t)) return 'pessoal';
  if (/\d{5,}|\d[\d .()-]{7,}\d|@|https?:|www\./i.test(String(frase))) return 'numero';
  const q = perguntaMundo(frase), famoso = q && plano(q.termo).split(' ').length > 1; // "quem foi Santos Dumont": nome público, completo, numa pergunta sobre ele
  if (!famoso && l.some((w, i) => NOMES.has(w) && !/^(sao|santo|santa|san)$/.test(l[i - 1] || ''))) return 'pessoa';
  return null;
}
export const complexa = (frase) => { const t = limpar(frase); return t.length > 160 || pedeCena(frase) || COMPLEXA.test(t) || ATUAL.test(t) || VARIOS.test(t); };
const CONTINUA = /^(e |entao |mais (um|uma|algum|alguma|exemplos?)\b|outr[oa]s?\b|por que( nao)?$|como assim|(explica|conta|fala)( de novo| melhor| mais)?$|repete|de novo|continua|sim\b|nao\b|pode ser|gostei|(o|a) (primeir|segund|terceir|ultim)[oa]$)/;
/** Só faz sentido junto da fala anterior: "e o outro?", "explica melhor isso". */
export const seguimento = (frase) => { const t = limpar(frase).replace(/^(eu )?(quero|queria|gostaria de) (saber|entender) /, ''); return CONTINUA.test(t) || (t.length < 60 && /\b(iss[oa]|diss[oa]|niss[oa]|ess[ea]s?|dess[ea]s?|ele|ela|eles|elas|dele|dela|melhor que (ele|ela))\b/.test(t)); };
/** A ordem de tentativa. Cada um entra no máximo uma vez, então nunca vira laço. */
export const ordem = ({ claude, gemini, dificil }) => (dificil ? [claude && 'anthropic', gemini && 'gemini'] : [gemini && 'gemini', claude && 'anthropic']).filter(Boolean);
