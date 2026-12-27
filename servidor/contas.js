// Pessoas, convites, passkeys e sessões. Sem senha: ninguém tem o que vazar.
import { novoDesafio, verificarCadastro, verificarEntrada, sha256 } from './passkey.js';
import { PAPEIS, valida, pode } from '../comum/politica.js';
import { id, segredo, hash, erro, texto } from './util.js';

const DIA = 86400000, ESQUECIDO = 30 * DIA;
export const REAUTENTICAR_MS = 5 * 60000;

export function criarContas({ db, cofre, origem }) {
  const rpId = new URL(origem).hostname, autorizadas = new Map(); // só na memória: reiniciou, a pessoa autoriza de novo
  const usarDesafio = (t) => { try { db.rodar('INSERT INTO desafios VALUES (?,?)', sha256(Buffer.from(t)).toString('hex'), Date.now()); } catch { throw erro(400, 'Esse pedido já foi usado. Tente de novo.'); } };
  const pessoa = (pid) => { const p = db.um('SELECT * FROM pessoas WHERE id=?', pid); return p && { ...p, removida: !!p.removida, camera: !!p.camera }; };
  const donos = () => db.todos("SELECT id FROM pessoas WHERE papel='dono' AND removida=0").length;

  const abrirSessao = (p, aparelho) => {
    const t = segredo(), agora = Date.now(), vence = Math.min(agora + (p.papel === 'visitante' ? 2 : 30) * DIA, p.vence || Infinity);
    db.rodar('INSERT INTO sessoes VALUES (?,?,?,?,?,?)', hash(t), p.id, agora, vence, agora, String(aparelho || '').slice(0, 60));
    return { token: t, vence };
  };
  const convite = (codigo) => {
    const c = db.um('SELECT * FROM convites WHERE hash=?', hash(String(codigo || '').trim()));
    if (!c || c.usado || c.vence < Date.now()) throw erro(400, 'Convite inválido, vencido ou já usado. Peça outro ao dono.');
    return c;
  };

  return {
    pessoa, rpId,
    convidar({ papel, dias = null, camera = false, por = null, pessoa: pid = null }) {
      if (!Object.hasOwn(PAPEIS, papel || '')) throw erro(400, 'Escolha um tipo de acesso.');
      if (papel === 'visitante') dias = Math.min(Math.max(Number(dias) || 2, 1), 30); else dias = null;
      const codigo = segredo();
      db.rodar('INSERT INTO convites VALUES (?,?,?,?,?,?,?,?)', hash(codigo), papel, camera && papel === 'morador' ? 1 : 0, dias, pid, Date.now() + DIA, null, por);
      return codigo;
    },
    desafioCadastro(codigo) { const c = convite(codigo); return { desafio: novoDesafio(cofre.segredoHmac, 'cadastro', c.hash.slice(0, 24)), rpId, usuario: c.hash.slice(0, 24), papel: PAPEIS[c.papel], nome: c.pessoa ? pessoa(c.pessoa)?.nome : null }; },
    cadastrar({ codigo, nome, resposta, aparelho }) {
      const c = convite(codigo);
      const novoNome = c.pessoa ? null : texto(nome, 40, 'O nome'); // antes de gastar o convite
      const k = verificarCadastro({ resposta, segredo: cofre.segredoHmac, uid: c.hash.slice(0, 24), origens: [origem], rpId });
      // Marca como usado ANTES de criar: dois toques ao mesmo tempo não viram duas pessoas. Se algo falhar, nada fica pela metade.
      return db.transacao(() => {
        if (!db.rodar('UPDATE convites SET usado=? WHERE hash=? AND usado IS NULL', Date.now(), c.hash).changes) throw erro(400, 'Convite já usado.');
        let p = c.pessoa ? pessoa(c.pessoa) : null;
        if (!p) {
          const pid = id();
          db.rodar('INSERT INTO pessoas (id,nome,papel,camera,vence,criada) VALUES (?,?,?,?,?,?)', pid, novoNome, c.papel, c.camera, c.dias ? Date.now() + c.dias * DIA : null, Date.now());
          p = pessoa(pid);
        } else for (const t of ['sessoes', 'passkeys', 'atalhos', 'conversas', 'tarefas']) db.rodar(`DELETE FROM ${t} WHERE pessoa=?`, p.id); // celular perdido: o acesso antigo cai
        db.rodar('INSERT INTO passkeys VALUES (?,?,?,?,?,?)', k.credId, p.id, JSON.stringify(k.jwk), k.alg, k.contador, Date.now());
        return { pessoa: p, ...abrirSessao(p, aparelho) };
      });
    },
    desafioEntrada: () => ({ desafio: novoDesafio(cofre.segredoHmac, 'entrada'), rpId }),
    entrar({ resposta, aparelho, sessao = null }) {
      const k = db.um('SELECT * FROM passkeys WHERE cred=?', String(resposta?.id || ''));
      const p = k && pessoa(k.pessoa);
      if (!k || !valida(p)) throw erro(401, 'Não reconheci esse acesso.');
      const r = verificarEntrada({ resposta, segredo: cofre.segredoHmac, chave: { jwk: JSON.parse(k.jwk), alg: k.alg, contador: k.contador }, origens: [origem], rpId });
      usarDesafio(r.desafio);
      db.rodar('UPDATE passkeys SET contador=? WHERE cred=?', r.contador, k.cred);
      if (sessao) { // reautenticação: tem que ser a MESMA pessoa
        if (sessao.pessoa.id !== p.id) throw erro(403, 'Essa digital é de outra pessoa.');
        db.rodar('UPDATE sessoes SET passkey_em=? WHERE hash=?', Date.now(), sessao.hash);
        return { pessoa: p };
      }
      return { pessoa: p, ...abrirSessao(p, aparelho) };
    },
    /** Conferida a CADA pedido: remover alguém vale na hora. */
    sessao(token) {
      if (!token) return null;
      const h = hash(token), s = db.um('SELECT * FROM sessoes WHERE hash=?', h);
      if (!s || s.vence < Date.now()) return null;
      const p = pessoa(s.pessoa);
      return valida(p) ? { hash: h, pessoa: p, recente: s.passkey_em > Date.now() - REAUTENTICAR_MS } : null;
    },
    sair: (s) => db.transacao(() => { db.rodar('DELETE FROM conversas WHERE sessao=?', s.hash); db.rodar('DELETE FROM tarefas WHERE pessoa=?', s.pessoa.id); db.rodar('DELETE FROM sessoes WHERE hash=?', s.hash); }),
    remover(pid) {
      const p = pessoa(pid); if (!p || p.removida) throw erro(404, 'Pessoa não encontrada.');
      if (p.papel === 'dono' && donos() < 2) throw erro(400, 'A casa precisa de pelo menos um dono.');
      db.transacao(() => {
        db.rodar('UPDATE pessoas SET removida=1 WHERE id=?', pid);
        for (const t of ['sessoes', 'passkeys', 'atalhos', 'conversas', 'tarefas', 'vozes']) db.rodar(`DELETE FROM ${t} WHERE pessoa=?`, pid);
        db.rodar('DELETE FROM convites WHERE usado IS NULL AND (criado_por=? OR pessoa=?)', pid, pid); // senão voltaria por um convite guardado
        db.rodar('UPDATE rotinas SET ativa=0 WHERE pessoa=?', pid); db.rodar('DELETE FROM agenda WHERE pessoa=?', pid);
      });
      return p;
    },
    listar: () => db.todos('SELECT id,nome,papel,camera,vence FROM pessoas WHERE removida=0 ORDER BY criada').map((p) => ({ ...p, camera: !!p.camera, vencida: !!p.vence && p.vence < Date.now() })),
    convitesAbertos: () => db.todos('SELECT papel,vence FROM convites WHERE usado IS NULL AND vence>?', Date.now()),
    cancelarConvites: () => db.rodar('DELETE FROM convites WHERE usado IS NULL'),
    criarAtalho(pid, nome, tipo = 'siri') { const t = segredo(), i = id(); db.rodar('INSERT INTO atalhos (hash,id,pessoa,nome,criado,tipo,usado) VALUES (?,?,?,?,?,?,?)', hash(t), i, pid, texto(nome, 30, 'O nome'), Date.now(), tipo, Date.now()); return { id: i, token: t }; },
    /** Cada acesso só vale na porta do seu tipo. O da escuta vence depois de 30 dias sem uso. */
    porAtalho(token, tipo = 'siri') {
      const a = token && db.um('SELECT * FROM atalhos WHERE hash=? AND tipo=?', hash(token), tipo), p = a && pessoa(a.pessoa); if (!valida(p) || (tipo === 'escuta' && a.usado < Date.now() - ESQUECIDO)) return null;
      if (a.usado < Date.now() - 3600000) db.rodar('UPDATE atalhos SET usado=? WHERE hash=?', Date.now(), a.hash); return p;
    },
    // Escuta em segundo plano. O app inventa um segredo e mostra só o desafio (sha256 dele); a pessoa aprova no navegador, com a digital, e o app troca o código
    // que recebeu por um acesso próprio. O código sozinho não serve para ninguém: falta o segredo, que nunca saiu do app.
    autorizarEscuta(pid, desafio) {
      if (!/^[\w-]{43}$/.test(String(desafio || ''))) throw erro(400, 'Comece pelo app Central da casa.'); if (db.um("SELECT COUNT(*) n FROM atalhos WHERE pessoa=? AND tipo='escuta'", pid).n >= 5) throw erro(400, 'Você já tem 5 aparelhos escutando. Apague um em Ajustes.');
      for (const [k, x] of autorizadas) if (x.vence < Date.now() || x.pessoa === pid) autorizadas.delete(k); const codigo = segredo(); autorizadas.set(hash(codigo), { pessoa: pid, desafio, vence: Date.now() + REAUTENTICAR_MS }); return codigo;
    },
    trocarEscuta({ codigo, verificador, aparelho }) {
      const k = hash(String(codigo || '')), x = autorizadas.get(k), p = x && pessoa(x.pessoa); autorizadas.delete(k); // uma tentativa por código
      if (!x || x.vence < Date.now() || sha256(Buffer.from(String(verificador || ''))).toString('base64url') !== x.desafio || !pode(p, 'atalhos')) throw erro(401, 'Essa autorização não vale mais. Comece de novo pelo app.');
      return { pessoa: p, token: this.criarAtalho(p.id, String(aparelho || '').slice(0, 30).trim() || 'Android', 'escuta').token };
    },
    escutas: (pid) => db.todos("SELECT id,nome,criado,usado FROM atalhos WHERE pessoa=? AND tipo='escuta' ORDER BY criado", pid),
    /** onde: { id } apaga um; { token }, o do próprio app; vazio, todos da pessoa. Devolve quantos caíram. */
    apagarEscuta: (pid, { id: i = null, token = null } = {}) => db.transacao(() => { const n = db.rodar("DELETE FROM atalhos WHERE pessoa=? AND tipo='escuta' AND (? IS NULL OR id=?) AND (? IS NULL OR hash=?)", pid, i, i, token && hash(token), token && hash(token)).changes; db.rodar('DELETE FROM conversas WHERE sessao=?', `escuta:${pid}`); return Number(n); }),
    limpar() { const a = Date.now(); db.rodar('DELETE FROM desafios WHERE em<?', a - DIA); db.rodar('DELETE FROM sessoes WHERE vence<?', a); db.rodar('DELETE FROM convites WHERE vence<?', a - 7 * DIA); db.rodar('DELETE FROM pendencias WHERE vence<?', a); db.rodar("DELETE FROM atalhos WHERE tipo='escuta' AND usado<?", a - ESQUECIDO); db.rodar('DELETE FROM auditoria WHERE em<?', a - 181 * DIA); },
  };
}
