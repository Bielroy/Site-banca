// npm run restaurar -- caminho/casa-2026-12-25.enc   (com a central desligada e a chave-mestra em dados/)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirCofre } from './cofre.js';
import { carregarEnv } from './index.js';
export function restaurar(arquivo, pasta, env = process.env) {
  if (!env.CASA_CHAVE && !fs.existsSync(path.join(pasta, 'chave-mestra.txt'))) throw new Error('Ponha primeiro a chave-mestra.txt na pasta dados.');
  const banco = abrirCofre(pasta, env).abrirCopia(fs.readFileSync(arquivo)), alvo = path.join(pasta, 'casa.db');
  if (fs.existsSync(alvo)) fs.renameSync(alvo, `${alvo}.antes-${Date.now()}`);
  for (const x of ['-wal', '-shm']) fs.rmSync(alvo + x, { force: true });
  fs.writeFileSync(alvo, banco, { mode: 0o600 });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { carregarEnv(); restaurar(process.argv[2], path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dados')); console.log('Restaurado. Ligue a central com npm start.'); process.exit(0); }
