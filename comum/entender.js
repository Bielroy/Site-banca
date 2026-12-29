// Entende os comandos comuns em português sem usar IA: na hora, de graça e sem internet.
// Só age quando a frase é clara. Na dúvida, pergunta. O que não entende, devolve para a IA.
import { TIPOS } from './politica.js';

export const limpar = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[!?;:"“”]/g, ' ').replace(/\.{2,}|…/g, ', ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();

const PALAVRAS_TIPO = {
  tv: ['tv', 'teve', 'tevê', 'televisao', 'televisor', 'smart tv', 'telinha', 'telona', 'tela'],
  ar: ['ar condicionado', 'ar-condicionado', 'arcondicionado', 'split', 'ar', 'ares'],
  geladeira: ['geladeira', 'refrigerador'], camera: ['camera', 'cameras', 'gravacao'],
  luz: ['luz', 'luzes', 'lampada', 'abajur'], tomada: ['tomada'], som: ['caixa de som', 'caixinha', 'som', 'alexa'],
};
const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50 };
const tem = (t, p) => new RegExp(`(^|[^a-z0-9])${p.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}(?![a-z0-9])`).test(t);

/** Começa como ordem? (rotina não pode usar frase assim) */
export const pareceOrdem = (t) => new RegExp(`^(nao )?(${VERBO.source}|para |parar |grava|desativa|informa|quanto|quando|cancela)`).test(limpar(t));

/** Primeiro número da frase. NaN = ouvi algo parecido com número, mas não deu para ter certeza. */
export function numero(t) {
  const d = t.match(/(^|[^a-z\d])(\d{1,3}(?:[.,]\d)?)(?![\d])/);
  if (d) return Number(d[2].replace(',', '.'));
  const w = t.split(/[\s,]+/);
  for (let i = 0; i < w.length; i++) {
    const n = NUMEROS[w[i]];
    if (!n || w[i] === 'um' || w[i] === 'uma') continue;
    if (n >= 20 && w[i + 1] === 'e') { const u = NUMEROS[w[i + 2]]; return u && u < 10 ? n + u : NaN; }
    return n;
  }
  return null;
}

const DESLIGAR = /\b(desliga|desligar|desligue|desligando|apaga|apagar|apague)\b/;
const LIGAR = /\b(liga|ligar|ligue|acende|acender|acenda)\b/;
const VERBO = /\b(desliga\w*|desligue|liga|ligar|ligue|apaga\w*|apague|acend\w+|bota\w*|bote|coloca\w*|coloque|poe|ponha|aumenta\w*|aumente|abaixa\w*|abaixe|diminu\w+|sobe|baixa|abre|abrir|abra|toca|tocar|toque|pausa\w*|pause|muda\w*|mude|deixa|mostra\w*|mostre|silencia\w*|projet\w+|exib\w+|tira|tirar|tire)\b/;
// Tudo o que transforma ordem em "não faça". "sem vento" e "para de gravar" são pedidos de verdade e ficam de fora.
export const NEGACAO = /\b(nao|nunca|nem|jamais|evita|evite|evitar|de jeito nenhum|de forma alguma|de modo algum|nada de|par[ae] (?:de|com) (?!grava|mostra)|num (?=(?:e|eh|quer\w*|precis\w+|pode|lig\w+|deslig\w+|apag\w+|acend\w+|mex\w+|abr\w+|bot\w+|coloc\w+|aument\w+|abaix\w+|abaixe|tir\w+|faz)\b)|sem (?=(?:lig|deslig|apag|acend|mex|abr|aument|abaix)\w*\b)|deixa (?:o|a|os|as) [a-z ]+? (?:quiet[oa]s?|em paz|como esta|como ta))\b/;
// O que pode acompanhar "desliga ele", "aumenta mais um pouco". Sobrou outra palavra ("liga pra minha mãe")? Então não é sobre o último aparelho.
const JUNTO = /\b(el[ea]s?|dele|dela|nele|nela|iss?o|esse|essa|aquel[ea]|aquilo|mais|menos|um|uma|pouco|pouquinho|tantinho|bem|de|novo|outra|vez|agora|ja|logo|la|aqui|tambem|o|a|os|as|em|no|na|do|da|pra|para|por|favor|ate|e|volume|som|mudo|temperatura|graus?|vento|modo|frio|gelar|quente|aquecer|seco|desumidificar|automatico|auto|baix\w+|alt[oa]|fraco|forte|medio|minimo|maximo|wind ?free|sem|you ?tube|netflix|spotify|prime|video|amazon|disney|plus|continua|despausa|play|pode|quero|queria|voce|eu|rapido|entao|\d+|um|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta)\b/g;
const sobra = (t) => t.replace(new RegExp(VERBO.source, 'g'), ' ').replace(JUNTO, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
/** Tira o nome da frase ouvida: "ô Jarvis, liga a TV" vira "liga a tv". null = não chamaram. */
const OUVIDO = { jarvis: ['jarvez', 'djarves', 'jarvas', 'charvis', 'jarbis', 'jarvys', 'javes'] };
const dist1 = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false; let i = 0; while (a[i] === b[i]) i++; const [x, y] = [a.slice(i), b.slice(i)]; return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1); };
export function depoisDoNome(frase, nome, soNoInicio = false) {
  const w = limpar(frase).replace(/,(?!\d)/g, ' ').split(/\s+/).filter(Boolean), n = limpar(nome).split(/[\s-]+/), alvo = n.join('');
  for (let i = 0; i < (soNoInicio ? Math.min(2, w.length) : w.length); i++) for (let k = 1; k <= n.length && i + k <= w.length; k++) {
    const x = w.slice(i, i + k).join('').replace(/-/g, ''); if (!dist1(x, alvo) && !(OUVIDO[alvo] || []).includes(x)) continue;
    const antes = w.slice(0, i).join(' '), resto = w.slice(i + k).join(' '); return resto || (pareceOrdem(antes) ? antes : ''); // "aumenta o volume, Jarvis" também vale
  }
  return null;
}
/** Resposta curta a "Qual deles?": "o da sala" escolhe a única opção que combina. */
export function escolher(frase, opcoes = []) {
  const w = limpar(frase).replace(/,/g, ' ').split(' ').filter((x) => x && !/^(o|a|os|as|no|na|do|da|de|em|esse|quero|e)$/.test(x)); if (!w.length || w.length > 5 || w.includes('nao')) return null;
  const l = (opcoes || []).filter((o) => { const p = limpar(o).split(/[\s,:]+/); return w.every((x) => p.includes(x)); }); return l.length === 1 ? l[0] : null;
}
const pergunta = (texto, opcoes = []) => ({ tipo: 'pergunta', texto, opcoes });

const porVolume = (t) => /\b(volume|mudo)\b/.test(t) || /\b(aumenta\w*|abaixa\w*|diminu\w+|sobe|baixa) o som\b/.test(t);
function acharAparelhos(t, aparelhos, ctx) {
  const porApelido = aparelhos.filter((a) => { const n = limpar(a.nome); return n.length > 3 && tem(t, n); });
  if (porApelido.length) return { achados: porApelido, tipo: porApelido[0].tipo };
  const tipo = Object.keys(PALAVRAS_TIPO).find((k) => PALAVRAS_TIPO[k].some((p) => tem(t, p)));
  if (!porVolume(t) || !aparelhos.some((a) => a.tipo === 'tv' || a.tipo === 'som')) { /* segue */ } else if (!tipo || (tipo === 'som' && !aparelhos.some((a) => a.tipo === 'som'))) {
    const l = aparelhos.filter((a) => a.tipo === 'tv' || a.tipo === 'som'), u = l.find((a) => a.id === ctx.ultimo), c = l.filter((a) => a.comodo && tem(t, limpar(a.comodo)));
    const f = c.length ? c : u ? [u] : l; return { achados: f, tipo: f[0].tipo };
  }
  const comodos = [...new Set(aparelhos.map((a) => limpar(a.comodo)).filter(Boolean))].filter((c) => tem(t, c)).sort((a, b) => b.length - a.length);
  const comodo = comodos[0];
  if (!tipo) {
    if (/\b(ele|ela|isso|esse|essa|mais um pouco|de novo)\b/.test(t) || !comodo) {
      const u = aparelhos.find((a) => a.id === ctx.ultimo);
      if (u && !comodo) return { achados: [u], tipo: u.tipo, peloContexto: true };
    }
    return { achados: [], comodo };
  }
  let l = aparelhos.filter((a) => a.tipo === tipo);
  if (comodo) { const f = l.filter((a) => limpar(a.comodo) === comodo); if (f.length) l = f; }
  return { achados: l, tipo, comodo };
}

function acaoDaFrase(t, tipo) {
  const n = numero(t);
  const mais = /\b(aumenta\w*|aumente|sobe|mais alt[oa]|mais volume)\b/.test(t), menos = /\b(abaixa\w*|abaixe|diminu\w+|baixa|mais baix[oa]|menos volume)\b/.test(t);
  if (tipo === 'tv' || tipo === 'som') {
    if (tipo === 'tv') {
      const app = [['youtube', /you ?tube/], ['netflix', /netflix/], ['spotify', /spotify/], ['prime', /\b(prime|amazon)\b/], ['disney', /disney/]].find(([, re]) => re.test(t));
      if (app) return { acao: 'app', valor: app[0] };
      if (/\b(mudo|muta|sem som|silencia\w*)\b/.test(t)) return { acao: 'mudo' };
    }
    if ((mais || menos) && n > 10) return { duvida: 'Eu mexo de 1 a 10 pontos por vez. Quantos?' };
    if (mais) return { acao: 'volume_mais', valor: n > 0 && n <= 10 ? n : undefined };
    if (menos) return { acao: 'volume_menos', valor: n > 0 && n <= 10 ? n : undefined };
    if (/\b(pausa\w*|pause)\b/.test(t)) return { acao: 'pausar' };
    if (/\b(continua|despausa|play)\b/.test(t)) return { acao: 'tocar' };
  }
  if (tipo === 'ar') {
    if (/\b(sem vento|wind ?free|uindi? ?fri)\b/.test(t)) return { acao: 'sem_vento' };
    if (Number.isNaN(n)) return { duvida: 'Não peguei a temperatura. Quantos graus?' };
    if (n !== null && !DESLIGAR.test(t)) return { acao: 'temperatura', valor: n };
    if (/\bvento\b/.test(t)) { const v = [['baixo', /baixo|fraco|minimo/], ['medio', /medio/], ['alto', /alto|forte|maximo/], ['auto', /auto/]].find(([, r]) => r.test(t)); if (v) return { acao: 'vento', valor: v[0] }; }
    const m = [['frio', /\b(modo frio|no frio|gelar)\b/], ['quente', /\b(quente|aquecer)\b/], ['seco', /\b(seco|desumidificar)\b/], ['auto', /automatico/]].find(([, r]) => r.test(t));
    if (m && !DESLIGAR.test(t)) return { acao: 'modo', valor: m[0] };
    if (mais || menos) return { relativo: mais ? 1 : -1 };
  }
  if (tipo === 'geladeira' && n !== null && !DESLIGAR.test(t)) return Number.isNaN(n) ? { duvida: 'Quantos graus na geladeira?' } : { acao: 'temperatura', valor: n };
  if (tipo === 'camera') {
    if (/\b(para|parar|pausa|pausar|desliga|desligar)\b/.test(t)) return { acao: 'pausar_gravacao' };
    if (/\b(grava|gravar|liga|ligar|volta)\b/.test(t)) return { acao: 'gravar' };
  }
  if (DESLIGAR.test(t)) return { acao: 'desligar' };
  if (LIGAR.test(t)) return { acao: 'ligar' };
  return null;
}

/** A rotina que esta frase INTEIRA chama. Vem antes de tudo: "boa noite" pode ser rotina. */
export function rotinaDaFrase(frase, rotinas = []) { const t = limpar(frase); return rotinas.find((r) => { const f = limpar(r.frase || r.nome); return t === f || t.replace(/^(ativa|ativar|inicia|faz|liga|bota|coloca) (o |a )?/, '') === f; }); }

/**
 * ctx: { ultimo: id do último aparelho, ultimaAcao, estados: {id: estado}, rotinas: [{id,nome,frase}], pendente: frase sugerida }
 * Devolve { tipo: 'comando'|'pergunta'|'consulta'|'rotina'|'agendar'|'midia'|'nada'|'nao_entendi', ... }
 */
// Energia que não é a da conta de luz daqui.
const ENERGIA_DO_MUNDO = /\benergia (escura|cinetica|potencial|eolica|solar|nuclear|termica|mecanica|quimica|geotermica|limpa|renovavel|do sol|do vento)\b|^(o que (e|sao)|como (funcionam?|(e|sao) (gerad|produzid|feit)\w*|a|as|uma?)|(qual|quais) (e )?as? diferencas?) (?!.*\b(gast\w+|consum\w+|kwh|conta|aqui|casa|meu|minha)\b).*\benergias?\b/;
export function entender(frase, aparelhos, ctx = {}) {
  let t = limpar(frase).replace(/^(ei |oi |ola |ok |hey )?(jarvis|central|casa)\b[ ,]*/, '').replace(/\b(por favor|pra mim|para mim|ai)\b/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return { tipo: 'nao_entendi' };
  if (/^(sim|isso|pode|pode ser|claro|quero|bora|beleza)$/.test(t)) {
    if (!ctx.pendente) return { tipo: 'nada', texto: 'Sim para quê? Não tinha nada esperando.' };
    t = limpar(ctx.pendente);
  }
  if (/^(nao|deixa|deixa pra la|cancela|esquece)$/.test(t)) return { tipo: 'nada', texto: 'Certo, deixei como estava.' };

  const rot = rotinaDaFrase(t, ctx.rotinas);
  if (rot) return { tipo: 'rotina', id: rot.id };

  // "desliga o ar... não, a TV": troca o alvo e mantém o verbo
  const corr = t.match(/^(.*?\b[a-z]+\b)\b.*?,? nao,? (?:e )?((?:o|a|os|as) .+)$/);
  if (corr && VERBO.test(corr[1]) && !VERBO.test(corr[2]) && !/^nao\b/.test(t)) t = `${t.match(VERBO)[0]} ${corr[2]}`;
  else if (NEGACAO.test(t = t.replace(/\bpar[ae] de tocar\b/, 'pausa'))) {
    return VERBO.test(t) ? { tipo: 'nada', texto: 'Certo, não mexi em nada.' } : { tipo: 'nao_entendi' };
  }

  const depois = /\b(daqui|quando|toda vez|sempre que|se eu|em (\d+|meia|uma) (minutos?|horas?))\b/.test(t);
  // Na TV: "mostra a câmera na televisão", "projeta o gasto de energia", "tira da tela"
  const tvs = () => { const l = aparelhos.filter((a) => a.tipo === 'tv'), c = l.filter((a) => (a.comodo && tem(t, limpar(a.comodo))) || tem(t, limpar(a.nome))); return c.length ? c : l; };
  const naTv = /\b(n[ao]|pr[ao]|para [ao]|em|d[ao]) (tv|teve|televisao|televisor|tela|telinha|telona|telao)\b/.test(t), projeta = /\bprojet\w+/.test(t);
  if (!depois && /\b(tira|tirar|tire|fecha|fechar|feche|some com)\b/.test(t) && (naTv || /\bcamera\b/.test(t))) { const l = tvs(); return l.length ? { tipo: 'comando', itens: [{ aparelhoId: (l.find((a) => ctx.estados?.[a.id]?.tela) || l[0]).id, acao: 'tirar_da_tela' }] } : { tipo: 'nao_entendi' }; }
  if (!depois && (projeta || (naTv && /\b(mostra\w*|mostre|exib\w+|bota\w*|bote|coloca\w*|coloque|poe|ponha|joga|manda|passa|abre|abrir|ver|informa\w*)\b/.test(t)))) {
    const oq = /\b(camera|cameras|garagem|portao)\b/.test(t) ? 'camera' : /\b(energia|luz|gasto|gastos|consumo|conta)\b/.test(t) ? 'energia' : /\b(painel|resumo|aparelhos|relogio|casa)\b/.test(t) ? 'casa' : null;
    if (oq) { const l = tvs(); if (!l.length) return { tipo: 'nada', texto: 'Não tem TV que você possa usar por aqui.' }; return l.length > 1 ? pergunta('Em qual TV?', l.map((a) => `Mostra ${{ camera: 'a câmera', energia: 'a energia', casa: 'o painel' }[oq]} na tela: ${a.nome}`)) : { tipo: 'comando', itens: [{ aparelhoId: l[0].id, acao: 'mostrar', valor: oq }] }; }
    if (projeta) return pergunta('O que eu mostro na TV?', ['Mostra a câmera na TV', 'Mostra a energia na TV', 'Mostra o painel na TV']);
  }

  // Consultas
  if (!depois && /\b(aprendeu|aprendendo|percebeu|habitos?|costumes?|sugestao|sugestoes|padrao da casa|padroes)\b/.test(t)) return { tipo: 'consulta', sobre: 'habitos' };
  if (/\b(luz|energia|conta|gast\w+|consum\w+|kwh)\b/.test(t) && /\b(gast\w+|consum\w+|energia|kwh|quanto)\b/.test(t) && !ENERGIA_DO_MUNDO.test(t)) {
    const { tipo } = acharAparelhos(t.replace(/\b(de|a|com) (luz|energia)\b/g, ''), aparelhos, {});
    return { tipo: 'consulta', sobre: 'energia', filtro: tipo || null, periodo: /\bhoje\b/.test(t) ? 'hoje' : /semana/.test(t) ? 'semana' : 'mes' };
  }
  if (/\b(apaga|apagar|exclui|excluir|deleta)\b.*\b(grava\w+|video\w*)\b/.test(t)) return { tipo: 'nada', texto: 'Gravação só se apaga pela tela da câmera, com Face ID ou digital.' };
  if (!depois && /\b(mostra|ver|abre|abrir|cade|quero ver)\b.*\b(camera|gravac\w+)\b/.test(t)) return { tipo: 'consulta', sobre: 'camera' };
  if (/\b(quando|toda vez|sempre que|se eu)\b/.test(t)) return { tipo: 'nao_entendi', motivo: 'rotina' };
  if (/\b(ta|esta|estao|tao|ficou|sera que)\b/.test(t) && !/\b(liga|desliga|ligue|desligue)\b/.test(t)) {
    const a = acharAparelhos(t, aparelhos, ctx);
    const solto = a.peloContexto && !/\b(ele|ela|isso|esse|essa|ligad[oa]|desligad[oa]|funcionando|graus)\b/.test(t); // "a pia tá vazando" não é sobre o último aparelho
    if (a.achados.length && a.tipo && !solto) return { tipo: 'consulta', sobre: 'estado', ids: a.achados.map((x) => x.id) };
    const ar = aparelhos.filter((x) => x.tipo === 'ar');
    if (/\b(calor|quente|abafado)\b/.test(t) && ar.length) return pergunta('Quer que eu ligue o ar?', ar.map((x) => `Liga ${x.nome}`));
  }

  // "daqui a meia hora desliga a TV"
  const ag = t.match(/\b(?:daqui a|daqui|em) (meia hora|uma hora|(\d+|[a-z]+) (minutos?|horas?))\b/);
  if (ag) {
    const q = ag[1] === 'meia hora' ? 30 : ag[1] === 'uma hora' ? 60 : (Number(ag[2]) || NUMEROS[ag[2]]) * (/^hora/.test(ag[3]) ? 60 : 1);
    const r = q > 0 && q <= 1440 ? entender(t.replace(ag[0], ' '), aparelhos, { ...ctx, pendente: null }) : null;
    if (r?.tipo === 'comando') return { tipo: 'agendar', minutos: q, itens: r.itens, emGrupo: r.emGrupo };
    return r?.tipo === 'pergunta' ? pergunta(r.texto, r.opcoes.map((o) => `Daqui a ${q} minutos ${o.toLowerCase()}`)) : { tipo: 'nao_entendi' };
  }

  // Música: "toca Djavan na sala"
  const mus = t.match(/^(?:toca|tocar|toque|bota|coloca|poe)\s+(?:uma |um |a |o )?(?:musica |som |playlist )?(?:do |da |de |dos |das )?(.+)$/);
  if (mus && (/^(toca|tocar|toque)\b/.test(t) || /\b(musica|playlist)\b/.test(t)) && !Object.keys(PALAVRAS_TIPO).some((k) => k !== 'som' && PALAVRAS_TIPO[k].some((p) => tem(mus[1].replace(/\bn[ao] (tv|televisao|sala)\b/g, ''), p)))) {
    const busca = mus[1].replace(/\bn[oa]s? (tv|televisao|teve|sala|quarto|cozinha|som|caixa de som|spotify|youtube)\b/g, '').replace(/^(musica|som|playlist)$/, '').trim();
    return { tipo: 'midia', busca, servico: /youtube/.test(t) ? 'youtube' : 'spotify' };
  }

  // "desliga tudo, menos o ar"
  if (/\b(tudo|todos|todas)\b/.test(t) && DESLIGAR.test(t)) {
    const ex = (t.split(/\b(?:menos|exceto|so nao|(?:e |mas )?deixa(?: so)?)\b/)[1] || '');
    const achou = ex ? acharAparelhos(ex, aparelhos, {}) : null, fora = achou ? (achou.achados.length ? achou.achados : aparelhos.filter((a) => a.comodo && tem(ex, limpar(a.comodo)))).map((a) => a.id) : []; // "menos o quarto": tudo o que fica no quarto
    if (ex && !fora.length) return pergunta('Não entendi o que é para deixar ligado. Pode repetir?');
    const alvo = /\b(todos|todas)\b/.test(t) && !/\btudo\b/.test(t) ? acharAparelhos(t.split(/menos|exceto/)[0], aparelhos, {}).tipo : null;
    const itens = aparelhos.filter((a) => ['tv', 'ar', 'luz', 'tomada', 'som'].includes(a.tipo) && (!alvo || a.tipo === alvo) && !fora.includes(a.id)).map((a) => ({ aparelhoId: a.id, acao: 'desligar' }));
    return itens.length ? { tipo: 'comando', itens, emGrupo: true } : { tipo: 'nada', texto: 'Não achei nada para desligar.' };
  }

  // Dois pedidos na mesma frase: a IA separa melhor
  if ((t.match(new RegExp(VERBO.source, 'g')) || []).length > 1) {
    const partes = t.split(/\s*(?:,| e (?=\w*(?:lig|apag|acend|bot|coloc|aument|abaix|abr|toc)))\s*/).filter(Boolean), feitas = partes.length > 1 ? partes.map((p) => entender(p, aparelhos, { ...ctx, pendente: null })) : []; // uma parte só seria a mesma frase de novo, sem fim
    if (feitas.length > 1 && feitas.every((p) => p.tipo === 'comando')) return { tipo: 'comando', itens: feitas.flatMap((p) => p.itens) };
    return { tipo: 'nao_entendi' };
  }

  const { achados, tipo, comodo, peloContexto } = acharAparelhos(t, aparelhos, ctx);
  if (peloContexto && sobra(t)) return { tipo: 'nao_entendi' };
  const temVerbo = VERBO.test(t) || /^mais um pouco$/.test(t);
  if (!achados.length) {
    if (temVerbo && comodo) {
      const no = aparelhos.filter((a) => limpar(a.comodo) === comodo && a.tipo !== 'camera');
      const v = DESLIGAR.test(t) ? 'Desliga' : LIGAR.test(t) ? 'Liga' : null;
      if (v && no.length) return pergunta('Não peguei qual aparelho. É um destes?', no.map((a) => `${v} ${a.nome}`));
    }
    return tipo && temVerbo ? { tipo: 'nada', texto: `Não tem ${TIPOS[tipo].toLowerCase()} que você possa usar por aqui.` } : { tipo: 'nao_entendi' };
  }
  if (!temVerbo && !(tipo === 'ar' && numero(t) !== null) && tipo !== 'camera') return { tipo: 'nao_entendi' };
  const ac = acaoDaFrase(t, tipo);
  if (!ac) return { tipo: 'nao_entendi' };
  if (ac.duvida) return pergunta(ac.duvida);

  if (ac.relativo) {
    if (ctx.ultimaAcao !== 'temperatura' || achados.length > 1) {
      const a = achados.length === 1 ? achados[0] : null;
      if (a) { const at = ctx.estados?.[a.id]?.temperatura; const op = at ? [`${a.nome} em ${at + ac.relativo} graus`] : []; return pergunta('É a temperatura ou o vento?', [...op, `${a.nome} com vento ${ac.relativo > 0 ? 'alto' : 'baixo'}`]); }
      return pergunta('Qual ar, e é a temperatura ou o vento?');
    }
    const at = ctx.estados?.[achados[0].id]?.temperatura;
    if (!at) return pergunta('Não sei em quantos graus ele está. Quer em quantos?');
    return { tipo: 'comando', itens: [{ aparelhoId: achados[0].id, acao: 'temperatura', valor: at + ac.relativo }] };
  }
  if (achados.length > 1) {
    const ambos = /\b(os dois|ambos|todos|os ares|as luzes|todas)\b/.test(t);
    if (!ambos) return pergunta('Qual deles?', achados.map((a) => montarFrase(a, ac)));
  }
  return { tipo: 'comando', itens: achados.map((a) => ({ aparelhoId: a.id, acao: ac.acao, ...(ac.valor !== undefined ? { valor: ac.valor } : {}) })) };
}

function montarFrase(a, ac) {
  const n = a.nome;
  return { ligar: `Liga ${n}`, desligar: `Desliga ${n}`, temperatura: `Bota ${n} em ${ac.valor} graus`, modo: `Bota ${n} no modo ${ac.valor}`, vento: `Bota ${n} com vento ${ac.valor}`, sem_vento: `Bota ${n} sem vento`, volume_mais: `Aumenta ${n}`, volume_menos: `Abaixa ${n}`, app: `Abre ${ac.valor} em ${n}`, pausar: `Pausa ${n}`, mudo: `Bota ${n} no mudo` }[ac.acao] || `${ac.acao} ${n}`;
}

const ROTULO = { ligar: 'ligado', desligar: 'desligado', gravar: 'gravando', pausar_gravacao: 'com a gravação pausada', sem_vento: 'no WindFree', mudo: 'com o mudo alternado', tirar_da_tela: 'tela liberada', tocar: 'tocando', pausar: 'pausado' };
/** Frase falada. Vem sempre do resultado real, nunca da IA: não diz que ligou sem ter confirmado. */
export function falar(ap, r) {
  const n = ap?.nome || 'Aparelho';
  if (r.aviso) return r.aviso;
  const oq = r.acao === 'temperatura' ? `em ${String(r.valor).replace('.', ',')} graus` : r.acao === 'modo' ? `no modo ${r.valor}` : r.acao === 'vento' ? `com vento ${r.valor}` : r.acao === 'app' ? `abrindo ${{ youtube: 'YouTube', netflix: 'Netflix', spotify: 'Spotify', prime: 'Prime Video', disney: 'Disney+' }[r.valor] || r.valor}` : r.acao === 'mostrar' ? `mostrando ${{ camera: 'a câmera', energia: 'o gasto de energia', casa: 'o painel da casa', cena: 'o passo a passo' }[r.valor]}` : r.acao === 'volume_mais' ? 'com o volume mais alto' : r.acao === 'volume_menos' ? 'com o volume mais baixo' : ROTULO[r.acao] || r.acao;
  if (r.status === 'confirmado') return `${n}: ${oq}.`;
  if (r.status === 'enviado') return `Mandei o comando para ${n}, mas não consegui confirmar se funcionou.`;
  if (r.status === 'precisa_confirmar') return `${n} vai ficar ${oq}. Confirma na tela?`;
  if (r.status === 'negado') return `${n}: ${r.motivo}`;
  return r.motivo ? `${n}: ${r.motivo}` : `${n} não respondeu. Pode estar fora da tomada ou do Wi-Fi.`;
}
