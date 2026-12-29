// Refaz livros/conversas/perguntas.bin: os pontos de cada pergunta. Rode depois de mexer em perguntas.json: node modelos/gerar-perguntas.mjs
import fs from 'node:fs';
import { criarSentido } from '../servidor/sentido.js';
import { criarCotidiano } from '../servidor/cotidiano.js';
const s = criarSentido({ env: {} }), f = criarCotidiano({}).frases(), v = []; for (let i = 0; i < f.length; i += 32) v.push(...await s.pontos(f.slice(i, i + 32), 120000));
fs.writeFileSync(new URL('../livros/conversas/perguntas.bin', import.meta.url), Buffer.concat(v.map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength)))); console.log(`${f.length} perguntas`); s.fechar(); process.exit(0);
