// Refaz modelos/sentido-pt/pedidos.bin: os pontos das frases de treino do MASSIVE (Amazon, CC BY 4.0) em português.
// node modelos/gerar-pedidos.mjs caminho/para/1.1/data/pt-PT.jsonl
import fs from 'node:fs';
import { criarSentido } from '../servidor/sentido.js';
const arq = process.argv[2]; if (!arq) { console.error('Diga onde está o pt-PT.jsonl do MASSIVE.'); process.exit(1); }
const l = fs.readFileSync(arq, 'utf8').split('\n').filter(Boolean).map((x) => JSON.parse(x)).filter((x) => x.partition === 'train'), tipos = [...new Set(l.map((x) => x.intent))].sort();
const s = criarSentido({ env: {} }), v = []; for (let i = 0; i < l.length; i += 64) v.push(...await s.pontos(l.slice(i, i + 64).map((x) => x.utt), 600000));
fs.writeFileSync(new URL('./sentido-pt/pedidos.bin', import.meta.url), Buffer.concat(v.map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength)))); fs.writeFileSync(new URL('./sentido-pt/pedidos.json', import.meta.url), `${JSON.stringify({ tipos, de: l.map((x) => tipos.indexOf(x.intent)) })}\n`); console.log(`${l.length} frases, ${tipos.length} tipos`); s.fechar(); process.exit(0);
