// "Desenha uma girafa", "faz um dragão de três cabeças", "mais alto", "ficou errado".
// Ordem: o que você já montou ou desenhou, os moldes (na hora, sem internet) e, só então, a IA, que devolve uma lista de peças com medidas.
// O que ela devolve passa por validarObjeto: vira bolinha, nunca código. O que deu certo fica guardado para a próxima vez.
import fs from 'node:fs';
import { limpar } from '../comum/entender.js';
import { FORMAS, formaDaFala } from '../comum/cenas.js';
import { moldeDaFala, ajustar, artigo, escreve, pelaChave, APELIDOS } from '../comum/moldes.js';
import { perto } from './sentido.js';
import { validarObjeto, COMO_MONTAR, ESQUEMA_PECA } from '../comum/pecas.js';

const ESCREVE_FORMA = { cafe: 'café', aviao: 'avião', onibus: 'ônibus', violao: 'violão', balao: 'balão', coracao: 'coração', passaro: 'pássaro', pao: 'pão', maca: 'maçã', limao: 'limão', relogio: 'relógio', termometro: 'termômetro', lampada: 'lâmpada', camera: 'câmera', sofa: 'sofá', arcoiris: 'arco-íris', guardachuva: 'guarda-chuva', airfryer: 'fritadeira sem óleo', microondas: 'micro-ondas', ar: 'ar-condicionado', nota: 'nota musical', taca: 'troféu', chave: 'chave inglesa', chavefenda: 'chave de fenda', tabua: 'tábua de cortar', forma: 'assadeira', barra: 'barra de chocolate', cubos: 'cubos de açúcar', bolinhas: 'brigadeiros', saco: 'saco de farinha', tv: 'televisão', globo: 'globo terrestre' };
/** Outros nomes para a mesma ideia. */
const OUTROS = Object.entries({ notebook: 'computador laptop', chaleira: 'bule', mala: 'mochila bolsa', violao: 'violino cavaquinho guitarra ukulele', foguete: 'espaconave', flor: 'buque rosa', gato: 'felino', cachorro: 'canino', aviao: 'aeronave jato', carro: 'fusca taxi', lampada: 'lustre abajur luminaria', sol: 'ensolarado', copo: 'caneca', casa: 'casinha cabana', bola: 'futebol', celular: 'smartphone telefone', livro: 'caderno revista', 'm:barco': 'catamara canoa caiaque lancha', 'm:tenis': 'sapatilha bota chuteira sandalia chinelo', 'm:pinheiro': 'pinheirinho', 'm:tesoura': 'tesourinha', 'm:predio': 'arranhaceu', 'm:camiseta': 'blusa casaco moletom vestido uniforme', 'm:poltrona': 'trono', 'm:coroa': 'tiara', 'm:taca de vinho': 'champanhe', 'm:moeda': 'grana tesouro', 'm:robo': 'ciborgue', 'm:navio': 'embarcacao', 'm:pessoa': 'menino menina crianca bebe', 'm:carta': 'correspondencia', 'm:drinque': 'martini' }).flatMap(([f, l]) => l.split(' ').map((d) => [d, f]));
/** Todos os nomes que levam a uma forma: [dito, 'forma' ou 'm:molde']. Os gestos da cozinha não entram: ninguém pede "desenha um escorrer". */
export const CATALOGO = [...FORMAS.map((n) => [ESCREVE_FORMA[n] || escreve(n), n]), ...APELIDOS.filter(([d, , g]) => g !== 'acao' && !FORMAS.includes(d)).map(([d, n]) => [escreve(d), `m:${n}`])];
const COMIDA = new Set(APELIDOS.filter(([, , g]) => ['comida', 'fruta', 'legume', 'folha', 'acao'].includes(g)).flatMap(([d, n]) => [d, n]));
const PARECE = 0.92, FOLGA = 0.03, DIM = 384;
const FORTE = /^(?:me |se )?(?:desenha|desenhe|desenhar|molda|molde|modela|modele|transforma|transforme|vira|vire|forma|forme)(?: ai| pra mim| para mim| pra gente)?(?: em| num| numa| a forma d[eoa]| o desenho d[eoa])? (?:(?:um|uma|o|a|uns|umas|os|as) )?(.{2,60})$/;
const FRACA = /^(?:me |quero |voce |pode |consegue |sabe )*(?:mostra|mostre|mostrar|faz|faca|fazer|monta|monte|montar|cria|crie|criar|ver|imita|imite)(?: ai| pra mim| para mim| pra gente)?(?: a forma d[eoa]| o desenho d[eoa])? (?:(?:um|uma|o|a|uns|umas|meu|minha) )?(.{2,60})$/;
const RUIM = /^(?:nao |isso |ta |esta |ficou )*(?:ficou |ta |esta )?(?:errad[oa]|fei[oa]|horrivel|nada a ver|estranh[oa]|tort[oa]|ruim)(?: isso| assim)?$|^(?:tenta|faz|desenha|monta)(?: outra vez| de novo)$|^nao (?:e|parece)(?: com)? (?:assim|isso|um|uma)\b.*$/;
const FORA = /\b(na tv|na tela da tv|camera|receita|lista|rotina|conta|lembrete|timer|alarme|cafe|almoco|jantar|foto|video|musica|para|pra|menu|ajustes|tempo|previsao|grafico|consumo)\b/, MAX = 150;
export const FERRAMENTA_FORMA = { name: 'montar_forma', description: `Monta na tela um objeto feito de bolinhas. ${COMO_MONTAR}`, input_schema: { type: 'object', properties: { nome: { type: 'string', description: 'O nome do objeto, em português' }, pecas: { type: 'array', maxItems: 30, items: ESQUEMA_PECA } }, required: ['nome', 'pecas'] } };
const chave = (t) => limpar(t).replace(/^(um|uma|o|a|os|as|meu|minha) /, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function criarFormas({ guardados, registro, sentido = null }) {
  let mapa; const pontos = () => { if (mapa === undefined) try { const p = new URL('../modelos/sentido-pt/', import.meta.url), nomes = JSON.parse(fs.readFileSync(new URL('formas.json', p), 'utf8')), v = fs.readFileSync(new URL('formas.bin', p)); mapa = nomes.length === CATALOGO.length && v.length === nomes.length * DIM ? new Int8Array(v.buffer, v.byteOffset, v.length) : null; } catch { mapa = null; } return mapa; };
  /** Não tenho "automóvel", mas tenho carro. Só vale se for bem parecido e sem empate entre formas diferentes. */
  async function parecida(p, nome) {
    const w = chave(nome).split(' '); if (!/-/.test(nome)) { const cab = CATALOGO.find(([d, f]) => chave(d) === w[0]) || OUTROS.find(([d]) => d === w[0]); if (cab && w[0].length > 2) return { dito: cab[0], f: cab[1], n: 1 }; } // "relógio de parede" é um relógio
    if (!sentido?.ligado()) return null; const v = await sentido.ponto(nome, 4000), m = pontos(); if (!v) return null; const l = m ? CATALOGO.map(([dito, f], i) => ({ dito, f, n: perto(v, m.subarray(i * DIM, (i + 1) * DIM)) })) : [];
    const minhas = guardados.listar(p, 'forma').slice(-40); if (minhas.length) { const q = await sentido.pontos(minhas.map((x) => x.o.nome), 4000); q?.forEach((x, i) => l.push({ dito: minhas[i].o.nome, g: minhas[i], f: minhas[i].id, n: perto(v, x) })); }
    l.sort((a, b) => b.n - a.n); const a = l[0], b = l.find((x) => x.f !== a?.f); return a && a.n >= PARECE && (!b || a.n - b.n >= FOLGA || a.n >= 0.93) ? a : null;
  }
  const tela = new Map(); // pessoa -> { o, em, pedido }: o que está na tela, para "mais alto" saber do que se fala
  const achar = (p, nome) => { const k = chave(nome); return k ? guardados.listar(p, 'forma').findLast((x) => x.chave === k) || null : null; };
  function guardar(p, nome, o, de) { const k = chave(nome); if (!k || k.length > 60) return; const velho = achar(p, nome); if (velho) guardados.tirar(p, 'forma', velho.id); const l = guardados.listar(p, 'forma'); if (l.length >= MAX) guardados.tirar(p, 'forma', l[0].id); guardados.por(p, 'forma', { chave: k, de, o }); }
  const mostrar = (p, o, texto, { alt, ...extra } = {}) => { tela.set(p, { o: alt || o, em: Date.now(), pedido: extra.pedido }); return { texto, forma: o, fica: true, humor: 'feliz', passageiro: true, ...extra }; };
  /** Pelo nome, sem IA: guardada, pronta ou de molde. */
  function conhecida(p, nome) {
    const g = achar(p, nome); if (g) { const o = validarObjeto(g.o); if (o) return { o: { ...o, ...(g.o.base ? { base: g.o.base } : {}) }, texto: g.de === 'mao' ? `Seu desenho: ${o.nome}.` : null }; }
    const m = moldeDaFala(nome), exato = FORMAS.includes(chave(nome)) ? chave(nome) : ''; if (exato) return { o: exato, alt: m, texto: null }; if (m) return { o: m, texto: null }; const f = chave(nome).split(' ').length <= 2 ? formaDaFala(nome) : ''; return f ? { o: f, texto: null } : null;
  }
  return {
    conhecida, parecida, guardar, achar, listar: (p) => guardados.listar(p, 'forma').map((x) => ({ id: x.id, nome: x.o.nome, de: x.de, o: x.o })), tirar: (p, i) => guardados.tirar(p, 'forma', i), sair: (p) => tela.delete(p),
    /** null = não é sobre formas. pedirIA(pedido, antes) devolve { nome, pecas }, ou { falta } se não há IA para isso. */
    async falar(p, frase, { aparelhos = [], pedirIA }) {
      const t = limpar(frase).replace(/^(ei |ok )?(jarvis|central)[ ,]+/, '').replace(/[?!.]+$/, '').replace(/,? (por favor|agora)$/, '').trim(), agora = tela.get(p), perto = agora && Date.now() - agora.em < 90000;
      const forte = FORTE.exec(t), x = forte || FRACA.exec(t), serve = x && !FORA.test(x[1]) && x[1].split(' ').length <= 9 && !(perto && RUIM.test(t)), nome = serve ? x[1].replace(/ (de bolinhas?|em 3d|3d|na tela|ai|aqui)$/, '').trim() : ''; if (aparelhos.some((a) => nome && (chave(a.nome) === chave(nome) || a.tipo === chave(nome)))) return null; // "mostra a TV" é o aparelho
      const c = nome ? conhecida(p, nome) : null; if (c) { if (!forte && !/^(?:me |quero |pode )*(?:mostra|mostre|mostrar|ver)\b/.test(t) && (COMIDA.has(chave(nome)) || (typeof c.o === 'object' ? COMIDA.has(chave(c.o.base?.nome || '')) : !c.alt))) return null; /* "faz um bolo" é a receita */ const d = c.alt || (typeof c.o === 'object' ? c.o : null), igual = d && chave(d.nome) === chave(nome); const art = d ? artigo(d) : ''; return mostrar(p, c.o, c.texto || (igual ? `${art}${d.nome}`.replace(/^./, (y) => y.toUpperCase()) + '.' : 'Pronto.'), { pedido: nome, alt: c.alt }); }
      if (perto) { // ajuste do que está na tela
        const novo = typeof agora.o === 'object' ? ajustar(agora.o, t) : null; if (novo) { return mostrar(p, novo, 'Assim?', { pedido: agora.pedido }); }
        const muda = /^(deixa|deixe|bota|poe|coloca|tira|tire|aumenta|diminui|faz|muda|agora|com|sem|mais|menos)\b/.test(t) && !FORA.test(t) && !aparelhos.some((a) => t.includes(limpar(a.nome)));
        if (RUIM.test(t) || (muda && typeof agora.o === 'object' && /\b(mais|menos|com|sem|maior|menor|perna|cabeca|asa|rabo|olho|redond|quadrad|orelha|braco|roda|telhado|porta|janela)/.test(t) && !/\b(volume|luz|temperatura|grau|som|frio|quente|brilho)/.test(t))) {
          const nome = agora.pedido || agora.o.nome || agora.o, r = await pedirIA(`${nome}. Mudança pedida: ${t}`, typeof agora.o === 'object' ? agora.o.pecas : null); const o = r && validarObjeto(r);
          if (o) { o.nome = agora.o.nome || o.nome; guardar(p, nome, o, 'ia'); return mostrar(p, o, 'Tentei de outro jeito. E agora?', { pedido: nome }); }
          tela.set(p, { ...agora, em: Date.now() }); return { texto: r?.falta ? 'Para refazer isso eu preciso da IA, que não está disponível agora. Sozinho eu mudo tamanho e partes: diga, por exemplo, "mais alto" ou "mais gordo".' : 'Não consegui refazer agora.', forma: agora.o, fica: true, humor: 'duvida', passageiro: true };
        }
      }
      if (!nome) return null;
      if (!forte && !/ (de bolinhas?|em 3d|3d)$/.test(x[1])) return null;
      const par = await parecida(p, nome).catch(() => null); if (par) { const o = par.g ? validarObjeto(par.g.o) : par.f.startsWith('m:') ? pelaChave(par.f.slice(2)) : par.f, alt = typeof o === 'string' ? moldeDaFala(o) : null; if (o) return mostrar(p, o, `Fiz ${typeof o === 'object' ? o.nome : par.dito}, que é o mais parecido que eu tenho. Se não for isso, diga "ficou errado".`, { pedido: nome, alt }); }
      const r = await pedirIA(nome, null), o = r && validarObjeto(r); if (o && o.pecas.length > 1) { o.nome = nome.slice(0, 40); guardar(p, nome, o, 'ia'); return mostrar(p, o, `Montei: ${o.nome}. Se quiser, diga o que mudar.`, { pedido: nome }); }
      return { texto: r?.falta ? `Ainda não sei montar "${nome}" sozinho, e a IA não está disponível agora. Se você desenhar com o dedo, eu dou volume e guardo.` : `Não consegui montar "${nome}" agora. Tente de novo ou desenhe com o dedo.`, esboco: nome.slice(0, 40), humor: 'duvida', passageiro: true };
    },
    /** Os objetos que a IA criou para uma explicação também ficam guardados. */
    daCena(p, cena) { try { for (const s of cena?.passos || []) if (typeof s.forma === 'object' && !s.forma.base && s.forma.pecas?.length > 2) guardar(p, s.forma.nome, s.forma, 'ia'); } catch (e) { registro.falha('formas', e); } },
  };
}
