import { DatabaseSync } from 'node:sqlite';

export function abrirBanco(arquivo) {
  const db = new DatabaseSync(arquivo);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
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
  CREATE TRIGGER IF NOT EXISTS aud_sem_apagar BEFORE DELETE ON auditoria WHEN old.em > (CAST(strftime('%s','now') AS INTEGER)-180*86400)*1000 BEGIN SELECT RAISE(ABORT,'auditoria recente não se apaga'); END;`);
  const cache = new Map();
  const st = (sql) => { if (!cache.has(sql)) cache.set(sql, db.prepare(sql)); return cache.get(sql); };
  return {
    um: (sql, ...p) => st(sql).get(...p), todos: (sql, ...p) => st(sql).all(...p), rodar: (sql, ...p) => st(sql).run(...p),
    ajuste: (k, padrao = null) => { const r = st('SELECT valor FROM ajustes WHERE chave=?').get(k); return r ? JSON.parse(r.valor) : padrao; },
    ajustar: (k, v) => st('INSERT INTO ajustes VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor').run(k, JSON.stringify(v)),
    fechar: () => db.close(),
  };
}
