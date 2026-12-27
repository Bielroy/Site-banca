// O que ficou pela metade: um pedido à IA que não terminou (queda, falta de internet, limite) ou uma receita aberta.
// Por pessoa, cifrado com o cofre, vale 24 horas e não vai para a cópia de segurança. "Continua de onde paramos" abre a mais nova.
import { id } from './util.js';
import { criarRegistro } from './registro.js';

const VALE = 24 * 3600000, POR_PESSOA = 5;
export function criarTarefas({ db, cofre, registro = criarRegistro() }) {
  const vivas = new Set(), rotulo = (l) => `tarefa:${l.id}:${l.pessoa}`; let relogio = 0; // vivas: andando AGORA neste processo; depois de uma queda, o que estava andando vira parado
  const ler = (l) => { try { return cofre.abrir(l.dados, rotulo(l)); } catch { return null; } }, seguro = (fn, padrao = null) => { try { return fn(); } catch (e) { registro.falha('tarefa', e); return padrao; } };
  const tique = (agora) => (relogio = Math.max(agora, relogio + 1));
  const minha = (pessoa, i) => db.um('SELECT * FROM tarefas WHERE id=? AND pessoa=?', String(i || ''), pessoa);
  return {
    /** dados: { tipo: 'ia', frase } ou { tipo: 'cena', cena, passo }. O mesmo pedido de novo toma o lugar do antigo. Devolve o id, ou null se não deu para guardar. */
    comecar(pessoa, agente, dados, agora = Date.now()) {
      return seguro(() => db.transacao(() => {
        const igual = (d) => d && d.tipo === dados.tipo && (d.tipo === 'ia' ? d.frase === dados.frase : d.cena?.titulo === dados.cena.titulo);
        for (const l of db.todos('SELECT * FROM tarefas WHERE pessoa=?', pessoa)) if (l.vence <= agora || (!vivas.has(l.id) && igual(ler(l)))) db.rodar('DELETE FROM tarefas WHERE id=?', l.id);
        db.rodar('DELETE FROM tarefas WHERE id IN (SELECT id FROM tarefas WHERE pessoa=? ORDER BY usada DESC LIMIT -1 OFFSET ?)', pessoa, POR_PESSOA - 1);
        const n = { id: id(), pessoa }; db.rodar('INSERT INTO tarefas (id,pessoa,agente,criada,usada,vence,dados) VALUES (?,?,?,?,?,?,?)', n.id, pessoa, agente, agora, tique(agora), agora + VALE, cofre.fechar(dados, rotulo(n))); if (dados.tipo === 'ia') vivas.add(n.id); return n.id;
      }));
    },
    /** Parou no meio: guarda o que já foi feito. Se foi apagada ("esquece tudo"), não volta. */
    parou(i, extra = {}, agora = Date.now()) { vivas.delete(i); if (i) seguro(() => { const l = db.um('SELECT * FROM tarefas WHERE id=?', i), d = l && ler(l); if (d) db.rodar('UPDATE tarefas SET dados=?,usada=?,vence=? WHERE id=?', cofre.fechar({ ...d, ...extra }, rotulo(l)), tique(agora), agora + VALE, i); }); },
    pronta(i) { vivas.delete(i); if (i) seguro(() => db.rodar('DELETE FROM tarefas WHERE id=?', i)); },
    /** A receita andou. Só a da própria pessoa. */
    passo(pessoa, i, passo, agora = Date.now()) { return seguro(() => { const l = minha(pessoa, i), d = l && ler(l), n = passo; if (d?.tipo !== 'cena' || !Number.isInteger(n) || n < 0 || n >= d.cena.passos.length) return false; db.rodar('UPDATE tarefas SET dados=?,usada=?,vence=? WHERE id=?', cofre.fechar({ ...d, passo: n }, rotulo(l)), tique(agora), agora + VALE, l.id); return true; }, false); },
    fim(pessoa, i) { return seguro(() => db.rodar('DELETE FROM tarefas WHERE id=? AND pessoa=?', String(i || ''), pessoa).changes > 0, false); },
    /** A mais nova que ficou parada: { id, agente, ...dados } ou null. */
    ultima(pessoa, agora = Date.now()) { return seguro(() => { for (const l of db.todos('SELECT * FROM tarefas WHERE pessoa=? AND vence>? ORDER BY usada DESC', pessoa, agora)) { const d = !vivas.has(l.id) && ler(l); if (d) return { ...d, id: l.id, agente: l.agente }; } return null; }); },
    retomar: (i) => vivas.add(i),
    esquecer: (pessoa) => db.rodar('DELETE FROM tarefas WHERE pessoa=?', pessoa),
    limpar: (agora = Date.now()) => db.rodar('DELETE FROM tarefas WHERE vence<?', agora),
  };
}
