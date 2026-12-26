// Perdeu o celular? Quem está na frente deste computador gera um acesso de dono novo.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarCentral, carregarEnv } from './index.js';
carregarEnv();
const c = criarCentral({ pasta: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dados') });
const donos = c.contas.listar().filter((p) => p.papel === 'dono');
console.log(`\nAcesso de dono (vale 24 horas, uma vez só):\n${c.conviteDeDono(donos.length === 1 ? donos[0].id : null)}\n`);
if (donos.length === 1) console.log(`Ao usar o link, os acessos antigos de ${donos[0].nome} caem na hora.`);
c.db.fechar(); process.exit(0);
