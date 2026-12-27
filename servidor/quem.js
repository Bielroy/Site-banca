// Quem está falando? Um PALPITE para chamar pelo nome, só entre quem cadastrou a própria voz.
// Este módulo não conhece sessão, permissão nem aparelho, e ninguém que decide essas coisas o consulta.
import { valida } from '../comum/politica.js';
import { AMOSTRAS, VERSAO, valido, juntar, comparar } from '../comum/timbre.js';
import { erro, texto } from './util.js';
import { criarRegistro } from './registro.js';

export const RITMOS = ['normal', 'devagar', 'rapido'], PODE = ['dono', 'morador'];
export function criarQuem({ db, cofre, pessoaDe, registro = criarRegistro() }) {
  const rotulo = (p) => `voz:${p}`, ligado = () => db.ajuste('quem_fala', false) === true, serve = (p) => valida(p) && PODE.includes(p.papel);
  const ler = (l) => { try { const d = cofre.abrir(l.dados, rotulo(l.pessoa)); return d.versao === VERSAO && valido(d.m) ? d : null; } catch (e) { registro.falha('quem', e); return null; } };
  const linha = (p) => db.um('SELECT * FROM vozes WHERE pessoa=?', p);
  /** Apagar também zera o espaço no arquivo e no diário do banco, na medida do possível. */
  function limpar(sql, ...p) { db.rodar('PRAGMA secure_delete=ON'); const n = db.rodar(sql, ...p).changes; if (n) try { db.um('PRAGMA wal_checkpoint(TRUNCATE)'); } catch { /* outro leitor no meio: sai no próximo */ } return n; }
  return {
    ligado,
    /** O que a própria pessoa vê: nunca os números. */
    meu(p) { if (!serve(p)) return null; const d = ligado() ? linha(p.id) : null, v = d && ler(d); return { ligado: ligado(), cadastrada: !!d, apelido: v?.apelido || null, ritmo: v?.ritmo || 'normal' }; },
    cadastrar(p, { aceite, amostras, apelido, ritmo = 'normal' } = {}) {
      if (!ligado()) throw erro(403, 'O dono da casa ainda não ligou o reconhecimento de quem fala.'); if (!serve(p)) throw erro(403, 'Seu acesso não cadastra voz.');
      if (aceite !== true) throw erro(400, 'Para cadastrar a voz, é preciso aceitar o aviso.'); if (!RITMOS.includes(ritmo)) throw erro(400, 'Escolha uma velocidade.');
      if (!Array.isArray(amostras) || amostras.length !== AMOSTRAS || !amostras.every(valido)) throw erro(400, 'As gravações não serviram. Grave de novo.');
      const m = juntar(amostras); if (!m) throw erro(400, 'As gravações ficaram muito diferentes entre si. Grave de novo num lugar mais quieto, só você falando.');
      const agora = Date.now(); db.rodar('INSERT INTO vozes VALUES (?,?,?) ON CONFLICT(pessoa) DO UPDATE SET criada=excluded.criada,dados=excluded.dados', p.id, agora, cofre.fechar({ versao: VERSAO, m, apelido: texto(apelido || p.nome, 40, 'O apelido'), ritmo, aceite: agora }, rotulo(p.id)));
    },
    apagar: (p) => limpar('DELETE FROM vozes WHERE pessoa=?', p) > 0,
    apagarTodas: () => limpar('DELETE FROM vozes'),
    /** { nome, ritmo, eu } de quem parece ser, ou null: "não sei". Só o que a pessoa escolheu mostrar ao se cadastrar; nada é guardado. */
    palpite(p, amostra) {
      if (!ligado() || !serve(p)) return null; if (!valido(amostra)) throw erro(400, 'Som não reconhecido.');
      const l = db.todos('SELECT * FROM vozes').filter((x) => serve(pessoaDe(x.pessoa))).map((x) => ({ pessoa: x.pessoa, ...ler(x) })).filter((x) => x.m), q = comparar(amostra, l);
      return q && { nome: q.apelido, ritmo: q.ritmo, eu: q.pessoa === p.id };
    },
  };
}
