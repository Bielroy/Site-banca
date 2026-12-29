// "Você quis dizer": acerto medido com frases fora da base, nenhuma ação sozinha, negação que não vira comando, frases ensinadas e contas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montar } from './ajuda.js';
import { PROVA, AJUSTE } from './frases.js';
import { INTENCOES, exemplosDaBase } from '../comum/exemplos.js';
import { indice, adivinhar, palavras } from '../comum/semelhanca.js';
import { entender } from '../comum/entender.js';
import { conta } from '../comum/conta.js';
import { cruzamento, cruzar, pedeOpiniao } from '../comum/cruzar.js';

const diz = async (x, frase) => (await x.post('/api/conversa', { frase })).d;
const base = new Set([...exemplosDaBase()].map(([f]) => palavras(f).join(' ')));
/** Só conta frase que a base não tem, nem depois de trocar gíria e sinônimo. */
export function medir(l) {
  const r = { dentro: 0, certo: 0, lista: 0, errado: 0, calado: 0, fora: 0, falso: 0, negado: 0, furou: 0, repetidas: 0 };
  for (const [f, id] of l) {
    if (base.has(palavras(f).join(' '))) { r.repetidas++; continue; } const p = adivinhar(f), mexe = p.nivel !== 'nada' && INTENCOES[p.id].mexe;
    if (id === 'negado') { r.negado++; if (mexe) r.furou++; } else if (id === 'fora') { r.fora++; if (p.nivel !== 'nada' && !INTENCOES[p.id].naoFaz) r.falso++; } else { r.dentro++; r[p.nivel === 'nada' ? 'calado' : p.id === id ? 'certo' : p.perto.includes(id) ? 'lista' : 'errado']++; }
  } return r;
}
test('base grande, toda intenção com dono, molde bem fechado', () => {
  const l = [...exemplosDaBase()]; assert.ok(l.length > 5000, String(l.length)); assert.ok(!l.some(([f]) => /[()[\]{}|]|undefined/.test(f))); for (const [id, x] of Object.entries(INTENCOES)) assert.ok(x.diz || x.respostas || x.naoFaz || id === 'fora', id); assert.ok(indice().bytes < 3e6, `${indice().bytes} bytes`);
});
test('acerto com frases que não estão na base', () => {
  const p = medir(PROVA), a = medir(AJUSTE); console.log('PROVA', JSON.stringify(p), 'AJUSTE', JSON.stringify(a));
  assert.ok(p.certo / p.dentro >= 0.78, 'acerto'); assert.ok(p.errado / p.dentro <= 0.06, 'erro'); assert.ok(p.falso / p.fora <= 0.05, 'falso positivo'); assert.equal(p.furou, 0); assert.equal(a.furou, 0);
});
test('ação nunca sai como certeza, nem com frase igual à da base', () => { let n = 0; for (const [f, id] of exemplosDaBase()) if (INTENCOES[id].mexe && n++ % 7 === 0) { const p = adivinhar(f); assert.ok(p.nivel !== 'certo' || !INTENCOES[p.id].mexe, f); } assert.ok(n > 1000); });
test('negação: nem as regras nem a semelhança viram comando', () => {
  const aps = [['tv', 'TV da sala', 'tv', 'Sala'], ['ar', 'Ar', 'ar', 'Quarto'], ['luz', 'Luz', 'luz', 'Sala']].map(([id, nome, tipo, comodo]) => ({ id, nome, tipo, comodo, estado: { ligado: true } }));
  for (const [f] of [...PROVA, ...AJUSTE].filter(([, id]) => id === 'negado')) { const e = entender(f, aps, { ultimo: 'tv' }); assert.ok(!['comando', 'pergunta', 'agendar'].includes(e.tipo), `${f}: ${e.tipo}`); const p = adivinhar(f); assert.ok(p.nivel === 'nada' || !INTENCOES[p.id].mexe, f); }
  for (const [f] of exemplosDaBase(6)) for (const x of [`não ${f}`, `${f} não`, `nunca ${f}`]) { const p = adivinhar(x); assert.ok(p.nivel === 'nada' || !INTENCOES[p.id].mexe || /ouv|escut|enxerg|vendo|gela|esfria|da conta/.test(x), `${x} -> ${p.id}`); }
  assert.equal(entender('bota o ar sem vento', aps).tipo, 'comando'); assert.equal(entender('para de gravar a câmera', [{ id: 'c', nome: 'Câmera', tipo: 'camera' }]).itens[0].acao, 'pausar_gravacao');
});
test('"liga pra minha mãe" não liga o último aparelho; "desliga ele" continua', () => {
  const aps = [{ id: 'tv', nome: 'TV da sala', tipo: 'tv', comodo: 'Sala' }], c = { ultimo: 'tv' }; for (const f of ['liga pra minha mãe', 'apaga a lousa', 'abre a porta', 'vou sair, apaga a casa inteira']) assert.notEqual(entender(f, aps, c).tipo, 'comando', f);
  for (const f of ['desliga', 'desliga ele', 'aumenta mais um pouco', 'abre o youtube', 'liga de novo por favor']) assert.equal(entender(f, aps, c).tipo, 'comando', f); assert.equal(entender('a pia tá vazando', aps, c).tipo, 'nao_entendi'); assert.equal(entender('ela tá ligada?', aps, c).sobre, 'estado');
});
test('na central: pergunta antes, aceita "sim", aprende, desaprende e esquece', async (t) => {
  const m = await montar(); t.after(m.fim); const { c, dono } = m, luz = m.ap('Luz da cozinha', 'luz', 'Cozinha'); m.ap('Ar do quarto', 'ar', 'Quarto'); m.ap('Ar da sala', 'ar', 'Sala'); await c.casa.lerTudo(); const on = () => c.casa.estados.get(luz).estado.ligado, eu = (await dono.get('/api/inicio')).d.eu.id;
  let r = await diz(dono, 'tá um breu na cozinha'); assert.equal(r.texto, 'Você quis dizer "Liga Luz da cozinha"?'); assert.deepEqual(r.opcoes, ['Liga Luz da cozinha']); assert.equal(r.humor, 'duvida'); assert.equal(on(), false, 'só perguntou');
  r = await diz(dono, 'sim'); assert.equal(r.resultados[0].status, 'confirmado'); assert.equal(on(), true); const cru = c.db.ajuste(`frases:${eu}`); assert.equal(typeof cru, 'string'); assert.ok(!/breu|cozinha/i.test(cru), 'cifrado');
  await diz(dono, 'desliga a luz da cozinha'); r = await diz(dono, 'Tá um breu na cozinha!'); assert.equal(r.resultados?.[0].acao, 'ligar', 'a mesma frase agora vai direto'); assert.match((await diz(dono, 'que frases você aprendeu comigo')).texto, /um breu/);
  await diz(dono, 'desliga a luz da cozinha'); const v = await m.gente('morador'); assert.ok((await diz(v, 'tá um breu na cozinha')).opcoes, 'só vale para quem ensinou'); assert.match((await diz(v, 'não')).texto, /deixei como estava/); assert.equal(on(), false);
  await diz(dono, 'tá um breu na cozinha'); assert.match((await diz(dono, 'não era isso')).texto, /Esqueci/); assert.ok((await diz(dono, 'tá um breu na cozinha')).opcoes); await diz(dono, 'isso mesmo'); assert.match((await diz(dono, 'esquece os jeitos que aprendeu')).texto, /Esqueci/); assert.equal(c.db.ajuste(`frases:${eu}`), null);
  r = await diz(dono, 'tô suando em bicas'); assert.deepEqual(r.opcoes, ['Liga Ar do quarto', 'Liga Ar da sala']); assert.equal((await diz(dono, 'sim')).texto, 'Qual delas?', 'com duas, "sim" não escolhe'); r = await diz(dono, 'a segunda'); assert.match(r.texto, /Ar da sala/);
  await diz(dono, 'tá um breu na cozinha'); await diz(dono, 'que horas são'); r = await diz(dono, 'sim'); assert.ok(!r.resultados, 'mudou de assunto: o "sim" velho não vale'); await diz(dono, 'tá um breu na cozinha'); await diz(dono, 'sim'); await diz(dono, 'esquece tudo'); await diz(dono, 'sim'); assert.equal(c.db.ajuste(`frases:${eu}`), null);
});
test('ponta a ponta: frase negada ou de outro assunto não mexe em nada, mesmo logo depois de um comando', async (t) => {
  const m = await montar(); t.after(m.fim); for (const [n, x, s] of [['TV da sala', 'tv', 'Sala'], ['Ar do quarto', 'ar', 'Quarto'], ['Luz da sala', 'luz', 'Sala']]) m.ap(n, x, s); await m.c.casa.lerTudo(); const eu = m.c.contas.pessoa(m.c.contas.listar()[0].id), fala = (frase) => m.c.assistente.conversar({ pessoa: eu, frase }); m.c.db.ajustar('internet', false);
  await fala('liga a tv'); for (const [f, id] of [...PROVA, ...AJUSTE]) if (['fora', 'negado'].includes(id)) { const r = await fala(f); assert.ok(!r.resultados, `${f}: ${r.texto}`); if (r.opcoes) await fala('não'); }
});
test('só oferece o que a pessoa pode, e a política ainda manda', async (t) => {
  const m = await montar(); t.after(m.fim); m.ap('Ar', 'ar', 'Quarto'); m.ap('TV', 'tv', 'Sala'); await m.c.casa.lerTudo(); const k = await m.gente('crianca'), l = await m.gente('leitura'); for (const x of [k, l]) for (const f of ['tô suando em bicas', 'quero espiar a garagem', 'joga o consumo na telona agora']) { const r = await diz(x, f); assert.ok(!(r.opcoes || []).some((o) => /Ar\b|câmera|energia/.test(o)), `${f}: ${r.opcoes}`); assert.ok(!r.resultados?.some((y) => y.status === 'confirmado'), f); }
  assert.ok(!(await diz(l, 'acorda a tevê aí')).opcoes, 'quem só vê não recebe botão de ligar');
});
test('frases ensinadas: limite, nada de senha nem negação, e saem com a pessoa', async (t) => {
  const m = await montar(); t.after(m.fim); const { criarFrases } = await import('../servidor/frases.js'), f = criarFrases({ db: m.c.db, cofre: m.c.cofre }); for (let i = 0; i < 210; i++) f.guardar('p', { f: `jeito ${'abcdefghij'[i % 10]}${'abcdefghijklmnopqrstu'[Math.floor(i / 10)]} de falar`, id: 'hora', diz: 'Que horas são?' }); assert.equal(f.ler('p').length, 200);
  for (const x of ['minha senha é gato', 'não liga a luz', 'conta 1234567', 'ab']) assert.equal(f.guardar('p', { f: x, id: 'hora', diz: 'Que horas são?' }), false, x); assert.equal(f.ler('q').length, 0); m.c.db.ajustar('frases:q', m.c.db.ajuste('frases:p')); assert.equal(f.ler('q').length, 0, 'dado de uma pessoa não abre como de outra');
  await m.gente('morador'); await m.dono.digital(); const p = m.c.contas.listar().find((x) => x.papel === 'morador'); f.guardar(p.id, { f: 'me ve o relogio', id: 'hora', diz: 'Que horas são?' }); await m.dono.post('/api/pessoas/remover', { id: p.id }); assert.equal(m.c.db.ajuste(`frases:${p.id}`), null);
});
test('contas: certas, em português, e nada que não seja conta', () => {
  for (const [f, v] of [['quanto é 15% de 230', 34.5], ['vinte e cinco vezes quatro', 100], ['200 + 10%', 220], ['raiz quadrada de 144', 12], ['quanto dá 1.234,56 x 3', 3703.68], ['(2+3)*4', 20], ['2 + 3 * 4', 14], ['10 - 4 - 3', 3], ['quanto é 2 elevado a 10', 1024], ['0,1+0,2', 0.3], ['metade de 90', 45], ['quanto é dois mil trezentos e vinte e cinco dividido por 5', 465], ['quanto é três vírgula cinco vezes dois', 7]]) assert.equal(conta(f)?.valor, v, f);
  assert.match(conta('10 dividido por zero').texto, /Não dá/); assert.match(conta('10/3').texto, /aproximadamente 3,3333/); assert.match(conta('quanto é 9^999').texto, /grande demais/); for (const f of ['process.exit()', 'constructor + 1', '2**3', 'mais 2', 'aumenta 5', '23', 'bota o ar em 23', 'quanto é o dólar', 'quanto gastei hoje', 'liga 2 luzes', `${'('.repeat(80)}1`, '1+'.repeat(79)]) assert.equal(conta(f), null, f);
});
test('cruza o que sabe, diz o que não sabe e nunca vira ordem', () => {
  for (const [f, id] of [['vale a pena ligar o ar agora?', 'ar'], ['quanto custa deixar o ar ligado 8 horas?', 'custo'], ['dá pra estender roupa hoje?', 'roupa'], ['posso sair?', 'casa'], ['quanto vai dar a conta de luz?', 'conta'], ['liga o ar', null], ['pode ligar o ar', null], ['quanto gastei de energia', null], ['conta uma piada', null]]) assert.equal(cruzamento(f), id, f); assert.ok(pedeOpiniao('devo desligar a tv?')); assert.ok(!pedeOpiniao('desliga a tv'));
  const tempo = (x = {}) => ({ cidade: 'Santos', hoje: '2026-12-27', hora: 10, agora: { temperatura: 31, sensacao: 35, codigo: 0, chuva: 0 }, dias: [{ dia: '2026-12-27', max: 33, min: 24, chance: 10 }, { dia: '2026-12-28', chance: 80 }], horas: Array(24).fill(10), ...x }), ar = { id: 'a', nome: 'Ar', tipo: 'ar', comodo: 'Quarto', acoes: ['ligar', 'desligar'], estado: { ligado: false, temperatura: 23 } }, r = (id, f, x = {}) => cruzar(id, f, { aps: [ar], tempo: tempo(), energia: null, watts: { a: 1000 }, tarifa: 1, rotinas: [], agenda: [], agora: new Date(2026, 11, 27, 10).getTime(), ...x });
  let x = r('ar', 'vale a pena ligar o ar'); assert.match(x.texto, /acho que vale.*31 graus.*sensação de 35.*Não tenho termômetro.*R\$\s1,00 por hora/); assert.deepEqual(x.sugestoes, ['Liga Ar']); assert.match(r('ar', '', { tempo: tempo({ agora: { temperatura: 19, codigo: 0 } }) }).texto, /não precisa/); x = r('ar', '', { tempo: null, semTempo: 'Sem cidade.', watts: null }); assert.match(x.texto, /Não sei como está lá fora/); assert.doesNotMatch(x.texto, /\d|null|undefined|NaN/); assert.match(r('ar', '', { aps: [{ ...ar, estado: { ligado: true, temperatura: 20, ambiente: 29 } }] }).texto, /já está ligado em 20 graus.*Aqui dentro está em 29.*Subir/);
  assert.match(r('roupa', '').texto, /Pode estender/); assert.match(r('roupa', '', { tempo: tempo({ horas: Array(24).fill(75) }) }).texto, /Melhor não: 75%/); assert.match(r('roupa', '', { tempo: tempo({ hora: 19 }) }).texto, /tarde.*80%/); assert.match(r('roupa', '', { tempo: tempo({ horas: [] }) }).texto, /não tenho a chance/); assert.match(r('janela', '', { aps: [{ ...ar, estado: { ligado: true } }] }).texto, /à toa/); assert.match(r('custo', 'quanto custa deixar o ar ligado 8 horas').texto, /8 horas gasta perto de 8 kWh, uns R\$\s8,00/); assert.match(r('custo', 'quanto gasta o ar por hora', { watts: null }).texto, /acesso não mostra/);
  const dias = (n) => Array.from({ length: n }, (_, i) => ({ dia: `2026-12-${String(i + 1).padStart(2, '0')}`, kwh: 2 })); assert.match(r('conta', '', { energia: { mes: { dias: dias(2) } } }).texto, /poucos dias/); assert.match(r('conta', '', { energia: { mes: { dias: dias(26) } } }).texto, /R\$\s62,00, uns 62 kWh.*média de 26 dias/); assert.match(r('casa', '', { aps: [{ ...ar, fora: true }] }).texto, /Não consegui ler: Ar/);
});
