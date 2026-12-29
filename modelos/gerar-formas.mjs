// Refaz modelos/sentido-pt/formas.bin: os pontos de cada nome de forma. Rode depois de criar ou renomear um molde: node modelos/gerar-formas.mjs
import fs from 'node:fs';
import { criarSentido } from '../servidor/sentido.js';
import { CATALOGO } from '../servidor/formas.js';
const s = criarSentido({ env: {} }), v = []; for (let i = 0; i < CATALOGO.length; i += 32) v.push(...await s.pontos(CATALOGO.slice(i, i + 32).map(([dito]) => dito), 120000));
fs.writeFileSync(new URL('./sentido-pt/formas.bin', import.meta.url), Buffer.concat(v.map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength)))); fs.writeFileSync(new URL('./sentido-pt/formas.json', import.meta.url), `${JSON.stringify(CATALOGO.map(([dito]) => dito))}\n`); console.log(`${CATALOGO.length} nomes`); s.fechar(); process.exit(0);
