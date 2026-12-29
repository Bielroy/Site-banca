// Roda à parte, num fio só dela: fazer a voz ocupa o processador, e a casa não pode esperar por isso.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';

const { pasta } = workerData, sherpa = createRequire(path.join(pasta, 'package.json'))('sherpa-onnx'), abertas = new Map();
function abrir(voz) {
  if (abertas.has(voz)) return abertas.get(voz); for (const [k, x] of abertas) { x.free?.(); abertas.delete(k); } // uma por vez: cada voz pesa perto de 70 MB
  const d = path.join(pasta, 'vozes', voz), on = fs.readdirSync(d).find((x) => x.endsWith('.onnx'));
  const x = sherpa.createOfflineTts({ offlineTtsModelConfig: { offlineTtsVitsModelConfig: { model: path.join(d, on), lexicon: '', tokens: path.join(d, 'tokens.txt'), dataDir: path.join(d, 'espeak-ng-data'), dictDir: '', noiseScale: 0.667, noiseScaleW: 0.8, lengthScale: 1 }, numThreads: 1, debug: 0, provider: 'cpu' }, ruleFsts: '', ruleFars: '', maxNumSentences: 1 });
  abertas.set(voz, x); return x;
}
/** Som em 16 bits, com o cabeçalho WAV: o navegador e o Android tocam direto. */
function wav(a) {
  const n = a.samples.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(a.sampleRate, 24); b.writeUInt32LE(a.sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, a.samples[i])) * 32767), 44 + i * 2); return b;
}
parentPort.on('message', ({ id, texto, voz }) => { try { const b = wav(abrir(voz).generate({ text: texto, sid: 0, speed: 1 })), u = new Uint8Array(b); parentPort.postMessage({ id, som: u }, [u.buffer]); } catch (e) { parentPort.postMessage({ id, erro: String(e?.message || e).slice(0, 80) }); } });
