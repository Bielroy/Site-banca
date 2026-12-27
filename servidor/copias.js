// Cópia de segurança diária do banco (pessoas, aparelhos, chaves das gravações), cifrada com a chave-mestra.
// Só vale depois de reaberta e conferida: uma queda no meio não deixa arquivo pela metade no lugar da cópia.
import fs from 'node:fs';
import path from 'node:path';
import { conferirBanco, semConversas } from './banco.js';
import { diaLocal } from './util.js';
import { criarRegistro } from './registro.js';
export function criarCopias({ db, cofre, pasta, r2, guardar = 14, registro = criarRegistro() }) {
  const dir = path.join(pasta, 'copias'), tmp = path.join(dir, 'tmp.db'), prova = path.join(dir, 'conferir.db');
  let conferida = null; // a que já foi conferida, para não reabrir a cada meia hora
  const marca = (arq) => { const s = fs.statSync(arq); return `${arq} ${s.size} ${s.mtimeMs}`; };
  function conferir(arq) { try { fs.writeFileSync(prova, cofre.abrirCopia(fs.readFileSync(arq)), { mode: 0o600 }); conferirBanco(prova); } finally { fs.rmSync(prova, { force: true }); } }
  function boa(arq) { if (!fs.existsSync(arq)) return false; if (conferida === marca(arq)) return true; try { conferir(arq); conferida = marca(arq); return true; } catch (e) { registro.falha('copia_refeita', e); return false; } }
  function gravar(arq, dados) { const f = fs.openSync(arq, 'w', 0o600); try { fs.writeFileSync(f, dados); fs.fsyncSync(f); } finally { fs.closeSync(f); } }
  return {
    ultima() { try { return Math.max(0, ...fs.readdirSync(dir).filter((x) => /^casa-.*\.enc$/.test(x)).map((x) => Math.round(fs.statSync(path.join(dir, x)).mtimeMs))) || null; } catch { return null; } },
    async fazer(dia = diaLocal()) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); const alvo = path.join(dir, `casa-${dia}.enc`), novo = `${alvo}.tmp`;
      for (const f of fs.readdirSync(dir).filter((x) => /^(tmp|conferir)\.db|^casa-.*\.enc\.tmp$/.test(x))) fs.rmSync(path.join(dir, f), { force: true }); // sobras de uma queda (o banco aberto não pode ficar ali)
      if (!boa(alvo)) {
        try { db.rodar('VACUUM INTO ?', tmp); semConversas(tmp); gravar(novo, cofre.fecharCopia(fs.readFileSync(tmp))); conferir(novo); fs.renameSync(novo, alvo); conferida = marca(alvo); } finally { for (const f of [tmp, novo]) fs.rmSync(f, { force: true }); }
        if (db.ajuste('copia_na_nuvem') === dia) db.ajustar('copia_na_nuvem', null); // a que subiu antes pode ser a ruim
        for (const f of fs.readdirSync(dir).filter((x) => /^casa-.*\.enc$/.test(x)).sort().slice(0, -guardar)) { fs.rmSync(path.join(dir, f)); if (r2) await r2.apagar(`copias/${f}`).catch(() => {}); }
      }
      if (r2 && db.ajuste('copia_na_nuvem') !== dia) { await r2.enviar(`copias/casa-${dia}.enc`, fs.readFileSync(alvo)); db.ajustar('copia_na_nuvem', dia); }
      return alvo;
    },
  };
}
