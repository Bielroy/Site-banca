// Cofre: tokens dos aparelhos, senha da câmera e gravações ficam cifrados (AES-256-GCM).
// Cofre: SEM CHAVE NADA É GRAVADO.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function abrirCofre(pasta, env = process.env) {
  const arq = path.join(pasta, 'chave-mestra.txt');
  let bruto = (env.CASA_CHAVE || '').trim(), nova = false;
  if (!bruto) {
    if (fs.existsSync(arq)) bruto = fs.readFileSync(arq, 'utf8').trim();
    else {
      if (fs.existsSync(path.join(pasta, 'casa.db'))) throw new Error('Há dados cifrados mas a chave-mestra sumiu. Devolva o arquivo chave-mestra.txt ou preencha CASA_CHAVE.');
      bruto = crypto.randomBytes(32).toString('base64'); nova = true;
      fs.writeFileSync(arq, bruto + '\n', { mode: 0o600 });
    }
  }
  const mestra = Buffer.from(bruto, 'base64');
  if (mestra.length !== 32) throw new Error('Chave-mestra inválida: precisa ter 32 bytes em base64.');
  const derivar = (uso) => Buffer.from(crypto.hkdfSync('sha256', mestra, Buffer.from('central-casa-v1'), Buffer.from(uso), 32));
  const kTexto = derivar('texto'), kArquivo = derivar('arquivo');

  const fechar = (buf, chave, rotulo) => {
    const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', chave, iv);
    c.setAAD(Buffer.from(rotulo));
    return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]);
  };
  const abrir = (b, chave, rotulo) => {
    if (b.length < 28) throw new Error('Arquivo cifrado incompleto');
    const d = crypto.createDecipheriv('aes-256-gcm', chave, b.subarray(0, 12));
    d.setAAD(Buffer.from(rotulo)); d.setAuthTag(b.subarray(b.length - 16));
    return Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]);
  };
  return {
    nova, arquivoDaChave: arq,
    segredoHmac: derivar('hmac').toString('hex'),
    impressao: crypto.createHmac('sha256', mestra).update('impressao').digest('hex').slice(0, 32),
    fechar: (obj, rotulo) => fechar(Buffer.from(JSON.stringify(obj)), kTexto, rotulo).toString('base64url'),
    abrir: (s, rotulo) => JSON.parse(abrir(Buffer.from(s, 'base64url'), kTexto, rotulo).toString('utf8')),
    fecharCopia: (b) => fechar(b, derivar('copia'), 'copia'), abrirCopia: (b) => abrir(b, derivar('copia'), 'copia'),
    // Cada gravação tem a própria chave; destruir a chave no banco inutiliza todas as cópias do arquivo.
    fecharArquivo(buf, id) { const k = crypto.randomBytes(32); return { dados: fechar(buf, k, id), chave: fechar(k, kArquivo, id).toString('base64url') }; },
    abrirArquivo: (dados, chave, id) => abrir(dados, abrir(Buffer.from(chave, 'base64url'), kArquivo, id), id),
  };
}
