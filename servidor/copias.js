// Cópia de segurança diária do banco (pessoas, aparelhos, chaves das gravações), cifrada com a chave-mestra.
import fs from 'node:fs';
import path from 'node:path';
import { diaLocal } from './util.js';
export function criarCopias({ db, cofre, pasta, r2, guardar = 14 }) {
  const dir = path.join(pasta, 'copias');
  return {
    async fazer(dia = diaLocal()) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); const alvo = path.join(dir, `casa-${dia}.enc`);
      if (!fs.existsSync(alvo)) {
        const tmp = path.join(dir, 'tmp.db'); fs.rmSync(tmp, { force: true }); db.rodar('VACUUM INTO ?', tmp);
        try { fs.writeFileSync(alvo, cofre.fecharCopia(fs.readFileSync(tmp)), { mode: 0o600 }); } finally { fs.rmSync(tmp, { force: true }); }
        for (const f of fs.readdirSync(dir).filter((x) => /^casa-.*\.enc$/.test(x)).sort().slice(0, -guardar)) { fs.rmSync(path.join(dir, f)); if (r2) await r2.apagar(`copias/${f}`).catch(() => {}); }
      }
      if (r2 && db.ajuste('copia_na_nuvem') !== dia) { await r2.enviar(`copias/casa-${dia}.enc`, fs.readFileSync(alvo)); db.ajustar('copia_na_nuvem', dia); }
      return alvo;
    },
  };
}
