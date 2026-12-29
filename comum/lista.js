// Lista de compras e gastos: entende a frase. Só texto; quem guarda é servidor/afazeres.js.
import { limpar } from './entender.js';

const LISTA = '(?:lista(?: de compras?| do mercado| do supermercado| da feira)?|listinha)', FORA = /^(a|o|as|os|um|uma|uns|umas|mais|de|da|do|que|e|tambem|la|ai)$/;
const nomear = (s) => { const w = s.replace(/["“”.!?]/g, '').trim().split(/\s+/); while (w.length && FORA.test(limpar(w[0]))) w.shift(); return w.join(' ').slice(0, 60); };
/** "leite, pão e manteiga" -> três itens. "sabão em pó" e "pilha AA" ficam inteiros. */
export const partirItens = (s) => String(s).split(/\s*,\s*(?:e\s+)?|\s+e\s+(?!meia?\b)/i).map(nomear).filter((x) => x.length > 1 && x.length < 60).slice(0, 20);
export function pedidoDeLista(frase) {
  const cru = String(frase).replace(/[.!?]+$/, '').trim(), t = limpar(cru); let m; const tira = (re) => { const x = re.exec(cru.normalize('NFC')); return x ? x[1] : null; };
  if (new RegExp(`^(?:por favor )?(?:limpa|zera|esvazia|apaga)\\b.*\\b${LISTA}\\b`).test(t)) return { oque: 'limpar' };
  if (new RegExp(`^(?:o que|que|quais|quantos|le|leia|mostra|me mostra|me fala|me diz|fala|qual|ve|abre)\\b.*\\b${LISTA}\\b`).test(t) && !/\bfaz\b/.test(t) || /^(quantos|quais|o que)( itens| coisas)? (ainda )?(falta|faltam|tenho que|preciso)( pra| para)? comprar$/.test(t)) return { oque: 'ler' };
  if (m = tira(new RegExp(`^(?:tira|tire|remove|risca|apaga|exclui)\\s+(.+?)\\s+d[ae]s?\\s+(?:minha\\s+)?${LISTA}(?:\\s.*)?$`, 'i'))) return { oque: 'tirar', itens: partirItens(m) };
  if (m = tira(/^(?:marca|risca)\s+(.+?)\s+como\s+comprad[oa]s?$/i) || tira(/^(?:j[aá]\s+)?comprei\s+(.+)$/i)) return { oque: 'comprei', itens: partirItens(m.replace(/\s+(hoje|ontem|agora)$/i, '')) };
  if (m = tira(new RegExp(`^(?:por favor,? )?(?:coloca|coloque|bota|bote|p[oõ]e|ponha|adiciona|adicione|anota|inclui|acrescenta|joga)\\s+(.+?)\\s+(?:n[ao]|pra|para a|em)\\s+(?:minha\\s+)?${LISTA}(?:\\s.*)?$`, 'i'))) return { oque: 'por', itens: partirItens(m) };
  if (m = tira(/^(?:eu\s+)?(?:preciso|tenho que|temos que|precisamos|falta|n[aã]o (?:me )?deixa? eu esquecer de|n[aã]o esquece de|lembra de)\s+comprar\s+(.+)$/i)) return { oque: 'por', itens: partirItens(m.replace(/\s+(hoje|amanh[aã]|depois)$/i, '')) };
  if ((m = tira(/^(?:anota(?: a[ií])? que |lembra que )?(?:acabou|acabaram|t[aá] acabando|est[aá] acabando)\s+(?:o|a|os|as)\s+(.+)$/i) || tira(/^(?:anota(?: a[ií])? que )?(?:o|a|os|as)\s+(.+?)\s+(?:t[aá]|est[aá]|t[aã]o)\s+(?:no fim|acabando)$/i)) && !/\b(jogo|filme|novela|aula|tempo|energia|luz|internet|bateria|paciencia|dia|trabalho|prova|ano|mes|semana|musica|festa|cota)\b/.test(limpar(m)) && m.split(' ').length <= 4) return { oque: 'por', itens: partirItens(m), acabou: true };
  if (/^(acabei de chegar|cheguei|voltei) (do|da) (mercado|supermercado|feira|compras?)$/.test(t)) return { oque: 'voltei' };
  return null;
}
const VALOR = /(?:r\$ ?)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?: ?(?:reais|real|conto|contos|pila|pilas))?/i;
export function pedidoDeGasto(frase) {
  const cru = String(frase).replace(/[.!?]+$/, '').trim(), t = limpar(cru); if (/\b(luz|energia|kwh|api|ia|consumo)\b/.test(t)) return null; const valor = (s) => { const m = VALOR.exec(s); if (!m) return null; const v = Number(/,\d{1,2}$/.test(m[1]) ? m[1].replace(/\./g, '').replace(',', '.') : m[1].replace(/\.(?=\d{3})/g, '')); return v > 0 && v < 1e7 ? { v: Math.round(v * 100) / 100, achou: m[0] } : null; };
  if (/^(anota|registra|marca|lanca|coloca)( ai)? (um |o )?(gasto|despesa)\b|^(eu )?(gastei|paguei)\b.*\d/.test(t) && !/^(quanto|qual)/.test(t)) { const x = valor(cru); if (!x) return null; const onde = cru.replace(x.achou, ' ').replace(/^(anota|registra|marca|lan[cç]a|coloca)( a[ií])? (um |o )?(gasto|despesa)|^(eu )?(gastei|paguei)/i, ' ').replace(/\b(reais|real|hoje|agora)\b/gi, ' ').replace(/\s+/g, ' ').trim().replace(/^((de|do|da|no|na|em|com|o|a|um|uma|pelo|pela)\s+)+/i, '').slice(0, 60); return { oque: 'por', valor: x.v, onde: onde || null }; }
  if (/^(meu limite|o limite|meu teto)( d[eo] (gastos? )?mes| mensal)? (e|vai ser|agora e|passa a ser|sao?)( de)? .*\d|^(define|coloca|muda) (meu |o )?limite\b.*\d/.test(t)) { const x = valor(cru); return x && { oque: 'limite', valor: x.v }; }
  if (/\bquanto (eu )?(ainda )?(posso|da pra|consigo) gastar\b|\bquanto (ainda )?(resta|sobra|falta)\b.*\b(limite|orcamento|mes)\b/.test(t)) return { oque: 'resta' };
  if (/^(quanto|qual o total que) (eu |a gente )?(ja )?(gastei|gastou|gastamos)\b|^(meus gastos|quais (sao |foram )?(os )?meus gastos)/.test(t)) return { oque: 'ler', periodo: /\bhoje\b/.test(t) ? 'hoje' : /\bsemana\b/.test(t) ? 'semana' : 'mes' };
  return null;
}
