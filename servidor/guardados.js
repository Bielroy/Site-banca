// Gaveta comum para o que a pessoa manda guardar: lembrete, lista de compras, gasto e documento. Cifrado com o cofre, um registro por linha.
import { id as novoId } from './util.js';
import { criarRegistro } from './registro.js';

export function criarGuardados({ db, cofre, registro = criarRegistro() }) {
  const rotulo = (l) => `guardado:${l.id}:${l.dono}:${l.tipo}`, abrir = (l) => { try { return { ...cofre.abrir(l.dados, rotulo(l)), id: l.id, dono: l.dono, em: l.em }; } catch (e) { registro.falha('guardados', e); return null; } };
  return {
    por(dono, tipo, dados, em = Date.now()) { const l = { id: novoId(), dono, tipo }; db.rodar('INSERT INTO guardados (id,dono,tipo,em,dados) VALUES (?,?,?,?,?)', l.id, dono, tipo, em, cofre.fechar(dados, rotulo(l))); return l.id; },
    listar: (dono, tipo) => db.todos('SELECT * FROM guardados WHERE dono=? AND tipo=? ORDER BY em,rowid', dono, tipo).map(abrir).filter(Boolean),
    todos: (tipo) => db.todos('SELECT * FROM guardados WHERE tipo=? ORDER BY em', tipo).map(abrir).filter(Boolean),
    ver(dono, tipo, i) { const l = db.um('SELECT * FROM guardados WHERE id=? AND dono=? AND tipo=?', String(i || ''), dono, tipo); return l ? abrir(l) : null; },
    mudar(i, dados, em = null) { const l = db.um('SELECT * FROM guardados WHERE id=?', String(i || '')); if (!l) return false; const { id: _, dono: __, em: ___, ...d } = dados; db.rodar('UPDATE guardados SET dados=?,em=? WHERE id=?', cofre.fechar(d, rotulo(l)), em ?? l.em, l.id); return true; },
    tirar: (dono, tipo, i) => db.rodar('DELETE FROM guardados WHERE id=? AND dono=? AND tipo=?', String(i || ''), dono, tipo).changes > 0,
    limpar: (dono, tipo) => db.rodar('DELETE FROM guardados WHERE dono=? AND tipo=?', dono, tipo).changes,
    quantos: (dono, tipo) => db.um('SELECT COUNT(*) n FROM guardados WHERE dono=? AND tipo=?', dono, tipo).n,
    /** "Esquece tudo": some com o que é da pessoa. A lista de compras é da casa e fica. */
    esquecer: (dono) => db.rodar('DELETE FROM guardados WHERE dono=?', dono),
  };
}
