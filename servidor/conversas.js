// Conversas guardadas por poucas horas, cifradas com o cofre e separadas por pessoa, sessão e agente.
// O "ele", o "sim" e a confirmação pendente ficam só na memória: não podem valer depois de reiniciar.
import { id } from './util.js';
import { criarRegistro } from './registro.js';
import { janelaDe } from '../comum/janela.js';

const CURTA = 900000, POR_PESSOA = 10;
export function criarConversas({ db, cofre, agente = 'jarvis', registro = criarRegistro() }) {
  const janela = (pessoa) => janelaDe(db.ajuste(`janela:${pessoa}`)), vale = (pessoa) => janela(pessoa).horas * 3600000;
  const curtas = new Map(); // conversa -> { em, mem, ultimo... }
  const rotulo = (l) => `conversa:${l.id}:${l.pessoa}`; let ultimoTurno = 0;
  const ler = (l) => { try { const d = cofre.abrir(l.dados, rotulo(l)); return Array.isArray(d) ? d : []; } catch { return []; } }; // ilegível vale como vazia
  const linha = (pessoa, sessao) => db.um('SELECT * FROM conversas WHERE pessoa=? AND sessao=? AND agente=?', pessoa, sessao, agente);

  /** Acha ou começa a conversa. Devolve { id, turno, turnos, curta }. Sem conseguir guardar, a conversa segue só neste pedido. */
  function abrir(pessoa, sessao, agora = Date.now()) {
    const turno = ultimoTurno = Math.max(agora, ultimoTurno + 1); let l = null;
    try {
      l = db.transacao(() => {
        const a = linha(pessoa, sessao); if (a?.vence > agora) return a; if (a) db.rodar('DELETE FROM conversas WHERE id=?', a.id);
        // Teto por pessoa: sai só a mais antiga dela, nunca a dos outros.
        db.rodar('DELETE FROM conversas WHERE id IN (SELECT id FROM conversas WHERE pessoa=? ORDER BY usada DESC,criada DESC LIMIT -1 OFFSET ?)', pessoa, POR_PESSOA - 1);
        const n = { id: id(), pessoa }; db.rodar('INSERT INTO conversas (id,pessoa,sessao,agente,criada,usada,vence,dados) VALUES (?,?,?,?,?,?,?,?)', n.id, pessoa, sessao, agente, agora, agora, agora + vale(pessoa), cofre.fechar([], rotulo(n))); return linha(pessoa, sessao);
      });
    } catch (e) { registro.falha('conversa', e); }
    const turnos = l ? ler(l) : []; let c = l && curtas.get(l.id); if (!c) { c = { em: agora, mem: {} }; if (l) curtas.set(l.id, c); }
    if (c.em < agora - CURTA) Object.assign(c, { ultimo: null, ultimaAcao: null, opcoes: null, pendente: null }); c.em = agora;
    return { id: l?.id ?? null, turno, turnos, curta: c };
  }
  /** Junta o turno ao que está guardado AGORA: outra fala pode ter terminado antes. Se a conversa foi apagada no meio, não volta. */
  function guardar(c, turno, agora = Date.now()) {
    if (!c.id) return;
    try {
      db.transacao(() => {
        const l = db.um('SELECT * FROM conversas WHERE id=?', c.id); if (!l) return;
        const t = [...ler(l), { em: c.turno, ...turno, ela: turno.ela.slice(0, 3000) }].sort((a, b) => a.em - b.em).slice(-janela(l.pessoa).falas);
        db.rodar('UPDATE conversas SET dados=?,usada=?,vence=? WHERE id=?', cofre.fechar(t, rotulo(l)), agora, agora + vale(l.pessoa), l.id);
      });
    } catch (e) { registro.falha('conversa', e); }
  }
  return {
    abrir, guardar, janela,
    /** Todas as falas guardadas da pessoa, de qualquer tela dela, da mais velha para a mais nova. */
    todas: (pessoa, agora = Date.now()) => db.todos('SELECT * FROM conversas WHERE pessoa=? AND agente=? AND vence>?', pessoa, agente, agora).flatMap(ler).sort((a, b) => a.em - b.em),
    existe: (c) => !c.id || !!db.um('SELECT 1 FROM conversas WHERE id=?', c.id),
    esquecer(pessoa) { for (const l of db.todos('SELECT id FROM conversas WHERE pessoa=?', pessoa)) curtas.delete(l.id); db.rodar('DELETE FROM conversas WHERE pessoa=?', pessoa); },
    /** Só as vencidas, aos poucos. */
    limpar(agora = Date.now()) { db.rodar('DELETE FROM conversas WHERE id IN (SELECT id FROM conversas WHERE vence<? LIMIT 200)', agora); for (const [i, c] of curtas) if (c.em < agora - 4 * 3600000) curtas.delete(i); },
  };
}
