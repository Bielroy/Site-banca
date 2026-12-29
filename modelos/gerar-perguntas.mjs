// Refaz modelos/sentido-pt/papo.bin (exemplos de comum/papo.js) e livros/conversas/perguntas.bin: os pontos de cada pergunta. Rode depois de mexer em perguntas.json: node modelos/gerar-perguntas.mjs
import fs from 'node:fs';
import { criarSentido } from '../servidor/sentido.js';
import { criarCotidiano } from '../servidor/cotidiano.js';
const s = criarSentido({ env: {} }), f = criarCotidiano({}).frases(), v = []; for (let i = 0; i < f.length; i += 32) v.push(...await s.pontos(f.slice(i, i + 32), 120000));
fs.writeFileSync(new URL('../livros/conversas/perguntas.bin', import.meta.url), Buffer.concat(v.map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength)))); const { EXEMPLOS } = await import('../comum/papo.js'), pp = []; for (let i = 0; i < EXEMPLOS.length; i += 32) pp.push(...await s.pontos(EXEMPLOS.slice(i, i + 32).map((x) => x.f), 120000));
fs.writeFileSync(new URL('./sentido-pt/papo.bin', import.meta.url), Buffer.concat(pp.map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength)))); console.log(`${f.length} perguntas, ${EXEMPLOS.length} de papo`); s.fechar(); process.exit(0);
