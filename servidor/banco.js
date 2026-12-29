import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

/**
 * Migrações em ordem: a posição na lista é a versão do banco (PRAGMA user_version).
 * Para mudar uma tabela, ACRESCENTE uma função no fim; nunca edite nem reordene as que já saíram. Só some coisas (tabela ou coluna nova).
 */
export const MIGRACOES = [
  // 1: o banco de antes de existir versão. Só cria o que falta, então serve para casa nova e para casa antiga.
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS pessoas (id TEXT PRIMARY KEY, nome TEXT NOT NULL, papel TEXT NOT NULL, camera INTEGER DEFAULT 0, vence INTEGER, removida INTEGER DEFAULT 0, criada INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS passkeys (cred TEXT PRIMARY KEY, pessoa TEXT NOT NULL REFERENCES pessoas(id), jwk TEXT NOT NULL, alg INTEGER NOT NULL, contador INTEGER NOT NULL, criada INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS desafios (hash TEXT PRIMARY KEY, em INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessoes (hash TEXT PRIMARY KEY, pessoa TEXT NOT NULL REFERENCES pessoas(id), criada INTEGER NOT NULL, vence INTEGER NOT NULL, passkey_em INTEGER NOT NULL, aparelho TEXT);
  CREATE TABLE IF NOT EXISTS convites (hash TEXT PRIMARY KEY, papel TEXT NOT NULL, camera INTEGER DEFAULT 0, dias INTEGER, pessoa TEXT, vence INTEGER NOT NULL, usado INTEGER, criado_por TEXT);
  CREATE TABLE IF NOT EXISTS atalhos (hash TEXT PRIMARY KEY, id TEXT NOT NULL, pessoa TEXT NOT NULL REFERENCES pessoas(id), nome TEXT, criado INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS aparelhos (id TEXT PRIMARY KEY, nome TEXT NOT NULL, tipo TEXT NOT NULL, comodo TEXT, modelo TEXT, conexao TEXT NOT NULL, config TEXT NOT NULL, watts REAL, estado TEXT, criado INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS consumo (aparelho TEXT NOT NULL REFERENCES aparelhos(id) ON DELETE CASCADE, dia TEXT NOT NULL, wh REAL NOT NULL, medido INTEGER NOT NULL, PRIMARY KEY (aparelho, dia, medido));
  CREATE TABLE IF NOT EXISTS auditoria (id INTEGER PRIMARY KEY, em INTEGER NOT NULL, pessoa TEXT, nome TEXT, origem TEXT, oque TEXT NOT NULL, resultado TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS pendencias (id TEXT PRIMARY KEY, sessao TEXT NOT NULL, dados TEXT NOT NULL, reautenticar INTEGER NOT NULL, vence INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS rotinas (id TEXT PRIMARY KEY, nome TEXT NOT NULL, frase TEXT, hora TEXT, dias TEXT, acoes TEXT NOT NULL, pessoa TEXT NOT NULL, ativa INTEGER DEFAULT 1, ultima TEXT);
  CREATE TABLE IF NOT EXISTS agenda (id TEXT PRIMARY KEY, em INTEGER NOT NULL, acoes TEXT NOT NULL, pessoa TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS gravacoes (id TEXT PRIMARY KEY, aparelho TEXT NOT NULL, inicio INTEGER NOT NULL, segundos REAL, bytes INTEGER, movimento INTEGER, chave TEXT, na_nuvem INTEGER DEFAULT 0, local INTEGER DEFAULT 1);
  -- Costumes da casa: qual aparelho mudou e quando. De propósito, sem quem mexeu.
  CREATE TABLE IF NOT EXISTS eventos (id INTEGER PRIMARY KEY, em INTEGER NOT NULL, aparelho TEXT NOT NULL REFERENCES aparelhos(id) ON DELETE CASCADE, acao TEXT NOT NULL, valor REAL, auto INTEGER DEFAULT 0);
  CREATE INDEX IF NOT EXISTS i_ev ON eventos(em);
  CREATE TABLE IF NOT EXISTS observado (dia TEXT NOT NULL, hora INTEGER NOT NULL, PRIMARY KEY (dia, hora));
  CREATE TABLE IF NOT EXISTS habitos_respostas (id INTEGER PRIMARY KEY, base TEXT NOT NULL, min INTEGER NOT NULL, tipo TEXT NOT NULL, resposta TEXT NOT NULL, em INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS dicas (id TEXT PRIMARY KEY, em INTEGER NOT NULL, titulo TEXT NOT NULL, texto TEXT NOT NULL, dados TEXT NOT NULL, resposta TEXT);
  CREATE INDEX IF NOT EXISTS i_grav ON gravacoes(aparelho, inicio);
  -- A trilha só cresce: nem a própria central edita. Só a limpeza por idade apaga.
  CREATE TRIGGER IF NOT EXISTS aud_sem_editar BEFORE UPDATE ON auditoria BEGIN SELECT RAISE(ABORT,'auditoria não se edita'); END;
  CREATE TRIGGER IF NOT EXISTS aud_sem_apagar BEFORE DELETE ON auditoria WHEN old.em > (CAST(strftime('%s','now') AS INTEGER)-180*86400)*1000 BEGIN SELECT RAISE(ABORT,'auditoria recente não se apaga'); END;`),
  // 2: conversas por pessoa e sessão. "dados" vai cifrado; a cópia de segurança não leva esta tabela.
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS conversas (id TEXT PRIMARY KEY, pessoa TEXT NOT NULL REFERENCES pessoas(id), sessao TEXT NOT NULL, agente TEXT NOT NULL DEFAULT 'jarvis', criada INTEGER NOT NULL, usada INTEGER NOT NULL, vence INTEGER NOT NULL, dados TEXT NOT NULL, UNIQUE (pessoa, sessao, agente));`),
  // 3: uso da IA por dia, sem o que foi dito. "estimada" é a entrada calculada pelo tamanho; entrada e saida vêm da resposta.
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS uso_ia_dia (dia TEXT NOT NULL, pessoa TEXT NOT NULL, agente TEXT NOT NULL, modelo TEXT NOT NULL, chamadas INTEGER NOT NULL DEFAULT 0, falhas INTEGER NOT NULL DEFAULT 0, estimada INTEGER NOT NULL DEFAULT 0, entrada INTEGER NOT NULL DEFAULT 0, saida INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (dia, pessoa, agente, modelo));`),
  // 4: tarefas que ficaram pela metade. "dados" vai cifrado; também não vai para a cópia de segurança.
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS tarefas (id TEXT PRIMARY KEY, pessoa TEXT NOT NULL REFERENCES pessoas(id), agente TEXT NOT NULL, criada INTEGER NOT NULL, usada INTEGER NOT NULL, vence INTEGER NOT NULL, dados TEXT NOT NULL); CREATE INDEX IF NOT EXISTS i_tar ON tarefas(pessoa, usada);`),
  // 5: gasto e resultado de cada empresa de IA por mês, em nanodólares. Só números.
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS gasto_ia_mes (mes TEXT NOT NULL, provedor TEXT NOT NULL, chamadas INTEGER NOT NULL DEFAULT 0, respostas INTEGER NOT NULL DEFAULT 0, falhas INTEGER NOT NULL DEFAULT 0, nano INTEGER NOT NULL DEFAULT 0, incerto INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (mes, provedor));`),
  // 6: resumo da voz de quem quis se cadastrar, para chamar pelo nome. Cifrado; não vai para a cópia de segurança.
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS vozes (pessoa TEXT PRIMARY KEY REFERENCES pessoas(id), criada INTEGER NOT NULL, dados TEXT NOT NULL);`),
  // 7: o acesso da escuta em segundo plano mora junto com o da Siri, mas cada um só abre a própria porta. "usado" faz vencer o que foi esquecido.
  (db) => { const tem = db.prepare('PRAGMA table_info(atalhos)').all().map((c) => c.name); for (const [n, t] of [['tipo', "TEXT NOT NULL DEFAULT 'siri'"], ['usado', 'INTEGER']]) if (!tem.includes(n)) db.exec(`ALTER TABLE atalhos ADD COLUMN ${n} ${t}`); },
  // 8: o que a central aprendeu a responder ('sabe') e o que ficou sem resposta ('falta'), por pessoa. Pergunta e resposta vão cifradas em "dados"; não vai para a cópia de segurança.
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS aprendidos (id TEXT PRIMARY KEY, pessoa TEXT NOT NULL REFERENCES pessoas(id), tipo TEXT NOT NULL, em INTEGER NOT NULL, usado INTEGER NOT NULL, vezes INTEGER NOT NULL DEFAULT 0, dados TEXT NOT NULL); CREATE INDEX IF NOT EXISTS i_apr ON aprendidos(pessoa, tipo);`),
  // 9: artigos que a central leu, por pessoa. "pontos" é o mapa para achar e "dados" o texto, os dois cifrados; não vai para a cópia de segurança (é só ler de novo).
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS estudos (id TEXT PRIMARY KEY, pessoa TEXT NOT NULL REFERENCES pessoas(id), em INTEGER NOT NULL, usado INTEGER NOT NULL, pontos TEXT NOT NULL, dados TEXT NOT NULL); CREATE INDEX IF NOT EXISTS i_est ON estudos(pessoa, usado);`),
  // 10: lembretes, lista de compras, gastos e documentos importados. "dono" é a pessoa, ou 'casa' para a lista de compras. Tudo cifrado em "dados"; os documentos não vão para a cópia de segurança.
  (db) => db.exec(`CREATE TABLE IF NOT EXISTS guardados (id TEXT PRIMARY KEY, dono TEXT NOT NULL, tipo TEXT NOT NULL, em INTEGER NOT NULL, dados TEXT NOT NULL); CREATE INDEX IF NOT EXISTS i_gua ON guardados(dono, tipo, em);`),
];

/** Abre só para ler, confere por dentro e devolve a versão. Lança erro se o arquivo não for um banco inteiro da central. */
export function conferirBanco(arquivo) {
  const db = new DatabaseSync(arquivo, { readOnly: true });
  try {
    const r = db.prepare('PRAGMA quick_check(1)').get(); if (r?.quick_check !== 'ok') throw new Error('O banco está danificado.');
    if (db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name IN ('ajustes','pessoas','aparelhos')").get().n !== 3) throw new Error('Esse arquivo não é o banco da central.');
    return db.prepare('PRAGMA user_version').get().user_version;
  } finally { db.close(); }
}

/** Tira as conversas, as tarefas, as vozes e o que foi aprendido de uma CÓPIA do banco, sem deixar resto nas páginas livres. Nunca chame com o banco em uso. */
export function semConversas(copia) {
  const db = new DatabaseSync(copia);
  try { const l = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('conversas','tarefas','vozes','aprendidos','estudos')").all(); if (l.length) db.exec(`PRAGMA journal_mode=DELETE; ${l.map((x) => `DELETE FROM ${x.name};`).join(' ')} VACUUM`); if (db.prepare("SELECT 1 x FROM sqlite_master WHERE name='guardados'").get()) db.exec("DELETE FROM guardados WHERE tipo LIKE 'doc%'; VACUUM"); } finally { db.close(); }
}

/** Falhou no meio: volta tudo. O próprio SQLite pode já ter voltado. (db.isTransaction não serve: só existe a partir do Node 22.16.) */
const desfazer = (db) => { try { db.exec('ROLLBACK'); } catch { /* já tinha voltado */ } };

function migrar(db, arquivo, migracoes) {
  const versao = () => db.prepare('PRAGMA user_version').get().user_version, soltas = () => db.prepare('PRAGMA foreign_key_check').all().length, alvo = migracoes.length;
  if (versao() > alvo) throw new Error('O banco é de uma versão mais nova da central. Atualize o programa (git pull) antes de ligar.');
  if (versao() === alvo) return;
  if (db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table'").get().n) { // casa que já existe: cópia conferida antes de mexer
    const copia = `${arquivo}.antes-v${alvo}`, tmp = `${copia}.tmp`; fs.rmSync(tmp, { force: true });
    try { db.prepare('VACUUM INTO ?').run(tmp); fs.chmodSync(tmp, 0o600); semConversas(tmp); conferirBanco(tmp); fs.renameSync(tmp, copia); } finally { fs.rmSync(tmp, { force: true }); }
  }
  db.exec('PRAGMA foreign_keys=OFF'); // refazer uma tabela com isto ligado apagaria em cascata o que depende dela
  try {
    for (let v = versao(); v < alvo; v++) {
      db.exec('BEGIN IMMEDIATE');
      try {
        if (versao() === v) { // outro processo pode ter migrado enquanto este esperava
          const antes = soltas(); migracoes[v](db); if (soltas() > antes) throw new Error(`A migração ${v + 1} deixaria referência quebrada.`);
          db.exec(`PRAGMA user_version=${v + 1}`);
        }
        db.exec('COMMIT');
      } catch (e) { desfazer(db); throw e; }
    }
  } finally { db.exec('PRAGMA foreign_keys=ON'); }
}

export function abrirBanco(arquivo, { migracoes = MIGRACOES, Banco = DatabaseSync } = {}) {
  const db = new Banco(arquivo);
  try { db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON'); migrar(db, arquivo, migracoes); } catch (e) { db.close(); throw e; }
  const cache = new Map(); let dentro = false;
  const st = (sql) => { if (!cache.has(sql)) cache.set(sql, db.prepare(sql)); return cache.get(sql); };
  return {
    um: (sql, ...p) => st(sql).get(...p), todos: (sql, ...p) => st(sql).all(...p), rodar: (sql, ...p) => st(sql).run(...p),
    ajuste: (k, padrao = null) => { const r = st('SELECT valor FROM ajustes WHERE chave=?').get(k); return r ? JSON.parse(r.valor) : padrao; },
    ajustar: (k, v) => st('INSERT INTO ajustes VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor').run(k, JSON.stringify(v)),
    /** Tudo ou nada. Só para passos síncronos: esperar algo aqui dentro misturaria pedidos de outras pessoas na mesma transação. */
    transacao(fn) {
      if (dentro) return fn(); // já está dentro de uma
      db.exec('BEGIN IMMEDIATE'); dentro = true;
      try { const r = fn(); if (typeof r?.then === 'function') throw new Error('Transação não pode esperar.'); db.exec('COMMIT'); return r; } catch (e) { desfazer(db); throw e; } finally { dentro = false; }
    },
    fechar: () => db.close(),
  };
}
