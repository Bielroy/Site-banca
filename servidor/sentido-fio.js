// O modelo de sentido, num fio à parte. Entra texto, sai um ponto com 384 números de 8 bits.
import fs from 'node:fs';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';

const { pasta } = workerData, ort = await import('onnxruntime-web/wasm'), { Tokenizer } = await import('@huggingface/tokenizers'), ler = (f) => fs.readFileSync(path.join(pasta, f));
ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
const tk = new Tokenizer(JSON.parse(ler('tokenizer.json')), JSON.parse(ler('tokenizer_config.json'))), s = await ort.InferenceSession.create(ler('sentido.onnx'), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false });
async function ponto(frase) {
  let ids = tk.encode(frase).ids; if (ids.length > 128) ids = [...ids.slice(0, 127), ids.at(-1)]; const n = ids.length, T = (a) => new ort.Tensor('int64', BigInt64Array.from(a, BigInt), [1, n]), r = await s.run({ input_ids: T(ids), attention_mask: T(ids.map(() => 1)), token_type_ids: T(ids.map(() => 0)) }), o = r[s.outputNames[0]], d = o.dims[2], v = new Float32Array(d);
  for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) v[k] += o.data[i * d + k]; let z = 0; for (const x of v) z += x * x; z = Math.sqrt(z) || 1; const q = new Int8Array(d); let maior = 0; for (const x of v) maior = Math.max(maior, Math.abs(x)); for (let k = 0; k < d; k++) q[k] = Math.round(v[k] / (maior || 1) * 127); o.dispose?.(); return q;
}
parentPort.postMessage({ pronto: true });
let fila = Promise.resolve(); parentPort.on('message', ({ id, frases }) => { fila = fila.then(async () => { try { const l = []; for (const f of frases) l.push(await ponto(f)); parentPort.postMessage({ id, l }); } catch (e) { parentPort.postMessage({ id, erro: String(e?.message || e).slice(0, 80) }); } }); });
