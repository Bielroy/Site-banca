// Gravações no Cloudflare R2, em bucket PRIVADO. Assinatura AWS SigV4.
// Aqui não existe link público de propósito: a central baixa, decifra e entrega depois de conferir a permissão.
import crypto from 'node:crypto';
const VAZIO = crypto.createHash('sha256').update('').digest('hex');
const sha256hex = (b) => crypto.createHash('sha256').update(b).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
/**
 * Cabeçalhos assinados de um pedido S3 (Signature V4).
 * caminho: já codificado (ex.: /meu-bucket/pasta/x.webp). Devolve os cabeçalhos a mandar (com authorization).
 */
function assinar({ metodo, host, caminho, consulta = '', cabecalhos = {}, corpoHash = VAZIO, chave, segredo, regiao = 'auto', servico = 's3', quando = new Date() }) {
  const amzData = quando.toISOString().replace(/[:-]|\.\d{3}/g, '');           // 20130524T000000Z
  const dia = amzData.slice(0, 8);
  const hs = {};
  for (const [k, v] of Object.entries(cabecalhos)) hs[k.toLowerCase()] = String(v);
  Object.assign(hs, { host, 'x-amz-content-sha256': corpoHash, 'x-amz-date': amzData });
  const nomes = Object.keys(hs).sort();
  const assinados = nomes.join(';');
  const pedidoCanonico = [metodo, caminho, consulta, nomes.map((n) => `${n}:${hs[n].trim().replace(/\s+/g, ' ')}\n`).join(''), assinados, corpoHash].join('\n');
  const escopo = `${dia}/${regiao}/${servico}/aws4_request`;
  const texto = ['AWS4-HMAC-SHA256', amzData, escopo, sha256hex(pedidoCanonico)].join('\n');
  const k = hmac(hmac(hmac(hmac('AWS4' + segredo, dia), regiao), servico), 'aws4_request');
  const assinatura = crypto.createHmac('sha256', k).update(texto).digest('hex');
  return { cabecalhos: { ...hs, authorization: `AWS4-HMAC-SHA256 Credential=${chave}/${escopo}, SignedHeaders=${assinados}, Signature=${assinatura}` }, assinatura };
}


export function criarR2(env) {
  const conta = env.R2_ACCOUNT_ID, chave = env.R2_ACCESS_KEY_ID, segredo = env.R2_SECRET_ACCESS_KEY, bucket = env.R2_BUCKET;
  if (!conta || !chave || !segredo || !bucket) return null;
  const base = env.R2_ENDPOINT || `https://${conta}.r2.cloudflarestorage.com`, host = new URL(base).host;
  const pedir = async (metodo, nome, corpo) => {
    if (!/^[a-z0-9/_.-]+$/i.test(nome)) throw new Error('Nome de arquivo inválido');
    const caminho = `/${bucket}/${nome}`;
    const { cabecalhos } = assinar({ metodo, host, caminho, corpoHash: corpo ? sha256hex(corpo) : VAZIO, chave, segredo });
    delete cabecalhos.host;
    const r = await fetch(base + caminho, { method: metodo, headers: cabecalhos, body: corpo, signal: AbortSignal.timeout(120000) });
    if (!r.ok && !(metodo === 'DELETE' && r.status === 404)) throw Object.assign(new Error(`Nuvem respondeu ${r.status}`), { code: `http_${r.status}` });
    return r;
  };
  return {
    enviar: (nome, corpo) => pedir('PUT', nome, corpo),
    baixar: async (nome) => Buffer.from(await (await pedir('GET', nome)).arrayBuffer()),
    existe: (nome) => pedir('HEAD', nome).then(() => true, (e) => { if (e.code === 'http_404') return false; throw e; }),
    apagar: (nome) => pedir('DELETE', nome),
  };
}
export { assinar };
