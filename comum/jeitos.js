// Muitos jeitos de pedir a mesma coisa viram um só, antes de tudo: "poderia acrescentar banana à minha lista" -> "coloca banana na lista de compras".
// Só troca o COMEÇO da frase e só quando o pedido é claro. Nada aqui executa nada.
const IMP = { adicionar: 'adiciona', acrescentar: 'acrescenta', juntar: 'adiciona', junta: 'adiciona', incluir: 'inclui', colocar: 'coloca', botar: 'bota', 'pôr': 'põe', criar: 'cria', marcar: 'marca', agendar: 'marca', programar: 'programa', definir: 'cria', define: 'cria', defina: 'cria', cancelar: 'cancela', remover: 'tira', remova: 'tira', excluir: 'apaga', tirar: 'tira', limpar: 'limpa', reduzir: 'abaixa', reduz: 'abaixa', reduza: 'abaixa', baixar: 'abaixa', baixa: 'abaixa', baixe: 'abaixa', abaixar: 'abaixa', diminuir: 'diminui', aumentar: 'aumenta', silenciar: 'silencia', calcular: 'calcula', ligar: 'liga', desligar: 'desliga', apagar: 'apaga', acender: 'acende', abrir: 'abre', fechar: 'fecha', tocar: 'toca', pausar: 'pausa', mostrar: 'mostra' };
const VERBOS = Object.keys(IMP).filter((v) => /[aeiô]r$/.test(v)).join('|');
const CHAMA = /^(?:(?:por favor|por gentileza|alexa|siri|ok google|hey google|ei google|então|olha|escuta),?\s+)+/i;
const PEDE = new RegExp(`^(?:(?:voc[eê]|vc)\\s+)?(?:pode|podes|poderia|d[aá] (?:pra|para)|tem como|(?:eu\\s+)?(?:quero|queria|gostaria de|preciso)|[eé] (?:pra|para))\\s+(?:me\\s+)?(?=(?:${VERBOS})\\s)`, 'i');
const APARELHO = /\b(tomadas?|l[aâ]mpadas?|luz|luzes|tv|televis[aã]o|ar|som|ventilador)\b/i, EVENTO = '(?:reuni[aã]o|consulta|evento|compromisso|encontro|prova|entrevista|exame|dentista|m[eé]dico)';
export function natural(frase) {
  const cru = String(frase || '').normalize('NFC'); let t = cru.replace(CHAMA, '').replace(PEDE, '').replace(/\bcasa de banho\b/gi, 'banheiro');
  t = t.replace(/^(?:acorda|acorde|acordar|desperta|despertar)-me\b|^me acordar\b/i, 'me acorda').replace(/^(?:lembra|lembre|lembrar)-me\b|^me lembrar\b/i, 'me lembra').replace(/^(?:diz|diga)-me\b/i, 'me diz');
  t = t.replace(/^([\p{L}]+)(?=\s)/u, (w) => IMP[w.toLowerCase()] || w);
  if (APARELHO.test(t)) t = t.replace(/^(?:desativar?|desative)\b/i, 'desliga').replace(/^(?:ativar?|ative)\b/i, 'liga').replace(/\bas l[aâ]mpadas\b/gi, 'as luzes');
  let m = /^(?:adiciona|adicione|acrescenta|acrescente|inclui|inclua|coloca|bota|p[oõ]e)\s+(.+?)\s+(?:[aà]|n[ao])\s+(?:(?:minha|nossa)\s+)?lista(?:\s+(?:de|do|da)\s+(?:compras?|mercado|supermercado|mercearia|mantimentos|feira))?$/iu.exec(t.replace(/[.!]+$/, '')); if (m) return `coloca ${m[1]} na lista de compras`;
  m = new RegExp(`^(?:marca|cria|programa|adiciona|coloca)\\s+(?:(?:uma?|o|a|minha|meu)\\s+)?(${EVENTO}\\b.*)$`, 'iu').exec(t); if (m && !/\bcomo (?:feit|conclu)|\blista\b/i.test(t)) return `me lembra de ${m[1]}`;
  const n = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[?!.,]+/g, ' ').replace(/\s+/g, ' ').trim(), curta = n.split(' ').length <= 12; if (!curta || /\bnao\b/.test(n)) return t.trim() || cru;
  if (/\b(piadas?|anedotas?)\b/.test(n) && /^(conta|conte|me|sabe|tem|quero|queria|gostaria|voce|manda|fala|faz|qual|mais|outra|uma)\b/.test(n) && !/\b(o que e|significa)\b/.test(n)) return /\b(outra|mais uma)\b/.test(n) ? 'conta outra piada' : 'me conta uma piada';
  if (/^(fala|fale|falar) (um pouco |bem )?mais (alto|baixo)$/.test(n)) return / alto/.test(n) ? 'aumenta o volume' : 'abaixa o volume';
  if (/^((eu )?quero |preciso de |precisa de )?(um pouco )?mais (luz|luzes|claridade)$|^(aumenta|sobe) (a|o) (intensidade|luminosidade|claridade)( d[aeo]s? (luz|luzes|sala|quarto|cozinha))?$/.test(n)) return 'aumenta a luz';
  if (/^(quero |queria |bota |deixa )?(a )?luz (mais )?(baixa|fraca|baixinha|fraquinha)$|^(diminui|abaixa) (a|o) (intensidade|luminosidade|claridade)( d[aeo]s? (luz|luzes|sala|quarto|cozinha))?$/.test(n)) return 'diminui a luz';
  if (/^(ver|le|ler|exibe|exibir|verifica|verificar|confere|conferir|mostra|me mostra|quero ver|como (esta|ta)|quero ouvir) (o conteudo d)?(a )?(minha |nossa )?lista( de compras?| do mercado)?$/.test(n)) return 'o que tem na lista de compras';
  if (/^(tem|tenho|ha|quais|qual|mostra|me mostra|ver|quais sao)( sao)?( a| as| o| os)?( minhas?| meus?| nossas?)?( alguma?s?)? (proximas? |proximos? )?(reuniao|reunioes|compromissos?|eventos?|consultas?)\b/.test(n) && !/\b(com|sobre|onde|canceladas?)\b/.test(n)) return `quais são meus compromissos${/\bhoje\b/.test(n) ? ' de hoje' : /\bamanha\b/.test(n) ? ' de amanhã' : ''}`;
  m = /^(?:eu )?(?:quero|queria) (?:ouvir|escutar) (.{2,60})$/i.exec(t.trim()); if (m && !/\b(voce|resposta|historia|noticias?|lista|recado|audio|gravac\w+|curiosidade|opiniao)\b/.test(n)) return `toca ${m[1]}`;
  if (/^qual (e )?a (atual )?temperatura( atual)?( (la|ai) fora| na rua)?( agora| hoje)?$/.test(n)) return 'como está o tempo agora';
  return t.trim() || cru;
}
