// Conta falada ou escrita: "quanto é 15% de 230", "vinte e cinco vezes quatro". Lê pedaço por pedaço, sem eval: só entra número e operação conhecida.
const UNI = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, meia: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
const MULT = { mil: 1e3, milhao: 1e6, milhoes: 1e6, bilhao: 1e9, bilhoes: 1e9 };
const ABRE = /^(?:(?:me )?(?:diz|diga|fala|calcula|calcule|calcular|faz a conta|resolve|sabe)(?: ai)?(?: |$))?(?:de )?(?:quanto|quantos|qual)?(?: ?(?:e|eh|da|sao|fica|que da|que e|vale|seria|o resultado de))? ?(?:o |a )?/;
const TROCA = [[/\b(?:a )?divid(?:id[oa]|e|ir) (?:por|em)\b|\bsobre\b/g, ' / '], [/\b(?:(?:a )?multiplic(?:ad[oa]|ar) por|vezes)\b/g, ' * '], [/\b(?:elevad[oa] (?:a|ao)|a potencia de)\b/g, ' ^ '], [/\bao quadrado\b/g, ' ^ 2 '], [/\bao cubo\b/g, ' ^ 3 '], [/\braiz(?: quadrada)? de\b/g, ' R '], [/\b(?:metade de|metade do|meio)\b/g, ' 0.5 * '], [/\b(?:o )?dobro de\b/g, ' 2 * '], [/\b(?:o )?triplo de\b/g, ' 3 * '], [/\bpor cento\b/g, ' % '], [/\bmais\b/g, ' + '], [/\bmenos\b/g, ' - '], [/(\d) ?x ?(?=\d|\()/g, '$1 * '], [/\bx\b/g, ' * '], [/[×·]/g, ' * '], [/[÷:]/g, ' / '], [/[−–]/g, ' - '], [/%\s*(?:de|do|da)\b/g, ' % D ']];

/** Texto -> pedaços. null = tem alguma coisa que não é conta. */
function separar(t) {
  const l = [], w = t.match(/\d+(?:[.,]\d+)*|[a-zA-Z]+|[-+*/^%()]/g) || []; if (t.replace(/\d+(?:[.,]\d+)*|[a-zA-Z]+|[-+*/^%()]|\s/g, '')) return null;
  for (let i = 0; i < w.length; i++) {
    const x = w[i];
    if (/^\d/.test(x)) { const v = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x) ? x.replace(/\./g, '').replace(',', '.') : x.replace(',', '.'); if (!/^\d+(\.\d+)?$/.test(v)) return null; let n = Number(v); while (Object.hasOwn(MULT, w[i + 1] || '')) n *= MULT[w[++i]]; l.push(n); continue; }
    if (/^[-+*/^%()RD]$/.test(x)) { l.push(x); continue; }
    if (!Object.hasOwn(UNI, x) && x !== 'mil') return null;
    let total = 0, parte = 0, teto = Infinity; // "dois mil trezentos e vinte e cinco"
    for (; i < w.length; i++) { const y = w[i]; if (y === 'e' && (Object.hasOwn(UNI, w[i + 1] || '') || w[i + 1] === 'mil')) continue; if (Object.hasOwn(UNI, y)) { const u = UNI[y], ordem = u >= 100 ? 100 : u >= 20 ? 10 : 1; if (ordem >= teto) return null; parte += u; teto = u < 20 ? 0 : ordem; } else if (Object.hasOwn(MULT, y)) { total += (parte || 1) * MULT[y]; parte = 0; teto = Infinity; } else break; }
    if (w[i] === 'virgula') { const f = w[i + 1]; if (!Object.hasOwn(UNI, f || '')) return null; parte += UNI[f] / (UNI[f] < 10 ? 10 : 100); i += 2; } i--; l.push(total + parte);
  }
  return l;
}
function calcular(l) {
  let i = 0, fundo = 0; const porCento = Symbol('%');
  const atomo = () => { if (++fundo > 60) throw 0; const x = l[i++]; let v; if (typeof x === 'number') v = x; else if (x === '-') { v = -pot(); fundo--; return v; } else if (x === 'R') { v = Math.sqrt(pot()); } else if (x === '(') { v = valor(soma()); if (l[i++] !== ')') throw 0; } else throw 0; fundo--; return v; };
  const pot = () => { const b = atomo(); if (l[i] !== '^') return b; i++; return b ** pot(); };
  const termo = () => { let v = pot(); if (l[i] === '%') { i++; if (l[i] === 'D') { i++; v = v / 100 * valor(termo()); } else if (!['*', '/'].includes(l[i])) return { [porCento]: v / 100 }; else v /= 100; } while (l[i] === '*' || l[i] === '/') { const o = l[i++]; let y = pot(); if (l[i] === '%') { i++; y /= 100; if (l[i] === 'D') { i++; y *= valor(termo()); } } if (o === '/' && y === 0) throw 'zero'; v = o === '*' ? v * y : v / y; } return v; };
  const valor = (v) => (typeof v === 'object' ? v[porCento] : v);
  const soma = () => { let v = termo(); while (l[i] === '+' || l[i] === '-') { const s = l[i++] === '+' ? 1 : -1, y = termo(); v = typeof y === 'object' ? valor(v) * (1 + s * y[porCento]) : valor(v) + s * y; } return v; }; // 200 + 10% = 220, como na calculadora
  const r = valor(soma()); if (i !== l.length) throw 0; return r;
}
/** A frase inteira é uma conta? Devolve { texto, valor } ou null. */
export function conta(frase) {
  let t = String(frase || ''); if (t.length > 160) return null; t = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[?!=]/g, ' ').replace(/[.,;](?!\d)/g, ' ').replace(/\s+/g, ' ').trim(); if (!/\d|\b(um|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|quinze|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|mil|\w+entos)\b/.test(t)) return null;
  const pediu = /^(divid|multiplic|soma)|\b(quanto|quantos|calcula\w*|resultado|conta|raiz|metade|dobro|triplo)\b/.test(t); t = t.replace(ABRE, '').replace(/^(divid(?:e|ir)|multiplic(?:a|ar)) (.+?) por (.+)$/, (_, o, a, b) => `${a} ${o[0] === 'd' ? 'dividido por' : 'vezes'} ${b}`).replace(/^soma(?:r)? (?:de )?(\S+) (?:e|com|mais) (\S+)$/, '$1 mais $2').replace(/ (?:e|da|igual a)$/, ''); for (const [r, p] of TROCA) t = t.replace(r, p);
  const l = separar(t); if (!l || l.length > 60 || !l.some((x) => typeof x === 'string' && !'()'.includes(x)) || (!pediu && !/^\s*[-(R\d]/.test(t) && l.length < 3)) return null;
  let v; try { v = calcular(l); } catch (e) { return e === 'zero' ? { texto: 'Não dá para dividir por zero.', valor: null } : null; }
  if (Number.isNaN(v)) return { texto: 'Essa conta não tem resultado entre os números reais.', valor: null }; if (!Number.isFinite(v) || Math.abs(v) >= 1e15) return { texto: 'O resultado é grande demais para eu falar direito.', valor: null };
  const limpo = Number(v.toPrecision(13)), curto = Math.abs(limpo) >= 1 || limpo === 0 ? Math.round(limpo * 1e4) / 1e4 : Number(limpo.toPrecision(4)), exato = Math.abs(curto - limpo) <= Math.abs(limpo) * 1e-12;
  return { texto: `${exato ? 'Dá' : 'Dá aproximadamente'} ${curto.toLocaleString('pt-BR', { maximumFractionDigits: 12 })}.`, valor: curto };
}
