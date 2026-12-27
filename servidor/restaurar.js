// npm run restaurar -- caminho/casa-2026-12-25.enc   (com a central desligada e a chave-mestra em dados/)
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { abrirCofre } from './cofre.js';
import { conferirBanco, MIGRACOES } from './banco.js';
import { carregarEnv } from './index.js';
const LIGADA = 'A central está ligada. Desligue antes (no Termux: bash termux/ligar.sh parar) e tente de novo.';

/** Outro programa com o banco aberto? O SQLite só deixa sair do modo WAL quem está sozinho. De quebra, junta o diário (-wal) ao arquivo. */
function emUso(arquivo) {
  let db; try { db = new DatabaseSync(arquivo); db.exec('PRAGMA journal_mode=DELETE'); return false; } catch (e) { return [5, 6].includes(e.errcode); /* ocupado ou travado; banco danificado pode ser trocado */ } finally { try { db?.close(); } catch { /* nem abriu */ } }
}
export async function centralLigada(porta) { try { return (await (await fetch(`http://127.0.0.1:${porta}/api/saude`, { signal: AbortSignal.timeout(3000) })).json()).ok === true; } catch { return false; } }

export function restaurar(arquivo, pasta, env = process.env) {
  if (!env.CASA_CHAVE && !fs.existsSync(path.join(pasta, 'chave-mestra.txt'))) throw new Error('Ponha primeiro a chave-mestra.txt na pasta dados.');
  const alvo = path.join(pasta, 'casa.db'), novo = `${alvo}.restaurando`, antes = `${alvo}.antes-${Date.now()}`;
  try {
    // Primeiro prova que a cópia abre e está inteira; só depois encosta no banco atual, que fica guardado.
    fs.writeFileSync(novo, abrirCofre(pasta, env).abrirCopia(fs.readFileSync(arquivo)), { mode: 0o600 });
    if (conferirBanco(novo) > MIGRACOES.length) throw new Error('Essa cópia é de uma versão mais nova da central. Atualize o programa (git pull) antes.');
    if (fs.existsSync(alvo)) { if (emUso(alvo)) throw new Error(LIGADA); fs.renameSync(alvo, antes); }
    for (const x of ['-wal', '-shm']) if (fs.existsSync(alvo + x)) fs.renameSync(alvo + x, antes + x);
    fs.renameSync(novo, alvo);
  } finally { fs.rmSync(novo, { force: true }); }
}
export async function restaurarComCuidado(arquivo, pasta, env = process.env) { if (await centralLigada(Number(env.PORTA || 8787))) throw new Error(LIGADA); restaurar(arquivo, pasta, env); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  carregarEnv(); if (!process.argv[2]) { console.log('Uso: npm run restaurar -- dados/copias/casa-AAAA-MM-DD.enc'); process.exit(1); }
  try { await restaurarComCuidado(process.argv[2], path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dados')); } catch (e) { console.error(`Não restaurei: ${e.message}`); process.exit(1); }
  console.log('Restaurado. Ligue a central com npm start (no Termux: bash termux/ligar.sh).'); process.exit(0);
}
