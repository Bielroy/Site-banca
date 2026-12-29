// Os livros de receitas da pasta livros/. Sem internet e sem IA: acha pelo nome, pelo ingrediente ou pela região e vira passo a passo.
// O arquivo só é lido quando alguém pergunta de comida. A receita sempre diz de que livro veio.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { limpar } from '../comum/entender.js';
import { validarCena } from '../comum/cenas.js';
import { formaDoPrato, formaDosIngredientes, formaDoPreparo } from '../comum/combina.js';

const PASTA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'livros');
const VAZIA = new Set('a o as os um uma de do da dos das em no na nos nas com e ao aos para pra por sem que receita receitas'.split(' '));
const PEDE = /\b(receitas?|como (?:e que |que )?(?:se )?(?:eu )?(?:faz|faco|fazer|prepara|preparar|preparo)|(?:me )?ensina (?:a |como )?(?:fazer|faz|preparar)?|(?:quero|vou|vamos|bora|me ajuda a) (?:fazer|preparar)|passo a passo)\b/;
const COM = /\b(?:receitas?|o que (?:eu )?(?:faco|fazer|da pra fazer|posso fazer|preparo)|(?:algo|alguma coisa|prato|pratos) (?:pra fazer )?)\s?(?:para fazer |pra fazer )?(?:com|de quem tem|usando) (.{3,60})$/;
const ONDE = { 'Japão': /\b(japones(?:a|as|es)?|japao)\b/, 'Centro-Oeste': /\b(centro[- ]oeste|goian[oa]s?|cerrado|pantanal)\b/, Nordeste: /\b(nordeste|nordestin[oa]s?)\b/, Norte: /\b(norte|amazonic[oa]s?|amazonia|paraense)\b/, Sudeste: /\b(sudeste|mineir[oa]s?)\b/, Sul: /\b(sul|sulistas?|gauch[oa]s?)\b/ }, BRASIL = /\b(brasileir[oa]s?|do brasil|nativ[oa]s?)\b/;
const raiz = (w) => (w.length > 4 ? w.replace(/oes$/, 'ao').replace(/([aeiou])s$/, '$1') : w), fortes = (t) => limpar(t).replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter((w) => w.length > 1 && !VAZIA.has(w)).map(raiz);
const SOLTO = /^(?:(?:me )?(?:faz|faca|fazer|quero|queria|ensina|manda)(?: fazer)? (?:um |o )?|(?:um |o )?)(bolo (?:de )?[a-z]+)(?: pra mim| pra nos| por favor| ai)?$/;
const NUM = { um: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, dez: 10, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, uma: 1 };
/** O tempo de espera do passo, quando é um só e claro. */
function minutos(t) { const x = [...limpar(t).matchAll(/\b(?:por|cerca de|durante|uns)(?: (?:cerca de|aproximadamente|uns|umas|mais))? (\d+|[a-z]+)(?: a \d+)? (minutos?|horas?)\b/g)].map((m) => (Number(m[1]) || NUM[m[1]] || 0) * (/^h/.test(m[2]) ? 60 : 1)).filter(Boolean); return x.length === 1 && x[0] <= 720 ? x[0] : 0; }
/** Passo comprido vira mais de um, sem cortar frase. */
function partir(t, max = 300) { const l = []; for (const f of t.match(/[^.;]+[.;]*\s*/g) || [t]) { if (l.length && (l.at(-1) + f).length <= max) l[l.length - 1] += f; else for (let i = 0; i < f.length; i += max) l.push(f.slice(i, i + max)); } return l.map((x) => x.trim()).filter(Boolean); }

export function criarReceitas({ pasta = PASTA, registro } = {}) {
  let base = null, solta;
  function abrir() {
    clearTimeout(solta); solta = setTimeout(() => { base = null; }, 1200000); solta.unref?.(); if (base) return base; base = [];
    for (const f of ['caseiras.json', 'brasil.json', 'japao.json']) try { const { livro, receitas } = JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8')); for (const r of receitas) base.push({ ...r, livro, w: fortes(r.n), nomes: [r.n, ...(r.o ? r.o.split(';') : [])].map((n) => fortes(n)), tudo: new Set(fortes(`${r.n} ${r.d} ${r.i.filter((x) => !x.startsWith('## ')).join(' ')}`)) }); } catch (e) { registro?.falha('receitas', e); }
    return base;
  }
  const embaralha = (l) => { const x = [...l]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  function cena(r) {
    const prato = formaDoPrato(r.n) || 'prato', passos = [{ fala: `${r.n}. ${r.d ? `${r.d}. ` : ''}Rende ${r.p === '1' ? 'uma porção' : `${r.p} porções`}. Receita ${r.livro.fala}.`, texto: `Rende ${r.p}`, forma: prato, segue: true }]; let grupo = [], titulo = 'Ingredientes';
    const fecha = () => { for (let i = 0; i < grupo.length;) { const l = [grupo[i++]]; while (i < grupo.length && l.length < 4 && l.join('; ').length + grupo[i].length < 250) l.push(grupo[i++]); passos.push({ fala: `${titulo === 'Ingredientes' ? 'Separe' : `${titulo}`}: ${l.join('; ')}.`.slice(0, 318), texto: l.length === 1 ? l[0].slice(0, 58) : titulo.slice(0, 58), forma: formaDosIngredientes(l) || 'm:medir', segue: true }); } grupo = []; };
    for (const x of r.i) if (x.startsWith('## ')) { fecha(); titulo = x.slice(3); } else grupo.push(x.replace(/^([2-9]|\d\d+) (ovo|gema|clara|limão|banana|maçã|cenoura|batata|tomate|cebola)(?=$|[ ,])/, (_, q, w) => `${q} ${w === 'limão' ? 'limões' : `${w}s`}`)); fecha(); const n = passos.length; passos[n - 1].segue = false;
    r.m.forEach((m, k) => partir(m).forEach((t) => { const min = minutos(t); passos.push({ fala: t, texto: `Preparo, parte ${k + 1} de ${r.m.length}`, forma: formaDoPreparo(t) || 'panela', ...(min ? { minutos: min } : {}) }); }));
    const c = validarCena({ titulo: r.n, passos }); const u = c.passos.at(-1); if (/\b(sirva|servir|servindo|finaliz|decor)/i.test(u.fala)) u.forma = prato; // termina com o prato pronto
    return { ...c, fonte: `${r.livro.nome} (${r.livro.de})` };
  }
  /** Nome pedido -> receitas, da mais certa para a menos. Todas as palavras pedidas têm que estar no nome. */
  function achar(nome) { const w = fortes(nome); if (!w.length) return []; const l = []; for (const r of abrir()) for (const n of r.nomes) if (w.every((x) => n.includes(x))) { l.push({ r, sobra: n.length - w.length }); break; } const q = limpar(nome), nota = (x) => (limpar(x.r.n) === q ? -100 : 0) + x.sobra + (x.r.nomes.some((n) => n[0] === w[0]) ? 0 : 3); return l.sort((a, b) => nota(a) - nota(b)); }
  const lista = (l, texto) => ({ texto, opcoes: l.slice(0, 4).map((r) => `Receita de ${r.n}`), sugere: true });
  return {
    achar, cena, total: () => abrir().length,
    /** null = não é daqui. { cena } ou { texto, opcoes }. */
    falar(frase) {
      const t = limpar(frase).replace(/[?!.,]+/g, ' ').replace(/\s+/g, ' ').trim();
      // bolo da casa pedido sem a palavra "receita": "bolo de limão", "faz um bolo de laranja"
      const solto = SOLTO.exec(t)?.[1], meu = solto && abrir().find((r) => r.r === 'Caseira' && [r.n, ...(r.o ? r.o.split(';') : [])].some((n) => limpar(n) === solto)); if (meu) return { cena: cena(meu) };
      if (t.length > 160 || !(PEDE.test(t) || COM.test(t) || /\b(comida|prato|cozinha|culinaria|bebida|sobremesa) (japones|brasileir|tipic|do norte|do nordeste|do sul|do sudeste|do centro)/.test(t)) || /\b(nao quero|sem receita|remedio|medic|imposto|irpf|federal|ganhei|guarda|salva)\b/.test(t)) return null;
      const inteiro = /\breceita (?:de |do |da )?(.+)$/.exec(t)?.[1], mesma = inteiro && abrir().find((r) => limpar(r.n).replace(/[?!.,]+/g, ' ').replace(/\s+/g, ' ').trim() === inteiro); if (mesma) return { cena: cena(mesma) };
      const com = COM.exec(t); if (com) {
        const w = [...new Set(fortes(com[1].replace(/\b(e|ou|em casa|aqui|hoje|agora|que tenho|sobrando)\b/g, ' ')))]; if (!w.length) return null; const l = abrir().filter((r) => w.every((x) => r.tudo.has(x))).sort((a, b) => w.filter((x) => b.w.includes(x)).length - w.filter((x) => a.w.includes(x)).length || a.i.length - b.i.length);
        return l.length === 1 ? { cena: cena(l[0]) } : l.length ? lista(l, `Com ${com[1].trim()} eu tenho ${l.length} receitas. Algumas:`) : null;
      }
      const onde = Object.entries(ONDE).find(([, x]) => x.test(t))?.[0], br = BRASIL.test(t), resto = t.replace(PEDE, ' ').replace(/^.*?\breceitas? (de |do |da )?/, '').replace(/\b(me|voce|sabe|tem|quais|qual|outra|alguma|algum|uma|um|sugere|indica|diz|fala|manda|quero|jarvis|por favor|hoje|pra mim|boa|bom|facil|simples|livro|do livro|comida|prato|cozinha|culinaria|tipic[oa]s?|regiao|fazer|preparar|se|a|o|de|da|do)\b/g, ' ').replace(/\s+/g, ' ').trim();
      // longe: o nome só aparece no meio de um prato mais elaborado ("lasanha" x "lasanha de abobrinha com ora-pro-nóbis"). Havendo IA, a comum entra como opção.
      const nome = [BRASIL, ...Object.values(ONDE)].reduce((s, x) => s.replace(x, ' '), resto).trim(); const exato = nome ? achar(resto) : [], l = exato.length ? exato : nome ? achar(nome).filter(({ r }) => (!onde || r.r === onde) && (!br || r.r !== 'Japão')) : [];
      if (l.length && (l.length === 1 || limpar(l[0].r.n) === limpar(resto) || (l[0].sobra === 0 && l[1].sobra > 0))) return { cena: cena(l[0].r), longe: l[0].sobra > 1, nome, opcoes: [`Receita de ${l[0].r.n}`] }; if (l.length) return { ...lista(l.map((x) => x.r), `Tenho ${l.length} receitas assim. Qual delas?`), longe: true, nome };
      if (!nome && (onde || br)) { const x = embaralha(abrir().filter((r) => (onde ? r.r === onde : r.r !== 'Japão'))); return lista(x, `${onde === 'Japão' ? 'Da cozinha japonesa' : onde ? `Da região ${onde}` : 'Brasileiras'} eu tenho ${x.length} receitas. Que tal uma destas?`); }
      return nome && /\breceitas? d[eoa]\b/.test(t) ? { nao: nome } : null;
    },
  };
}
