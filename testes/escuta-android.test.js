// A escuta do app Android, sem celular: o código de verdade (Escuta.java e Conversa.java) roda contra um Android de mentira (android-de-mentira.txt).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { depoisDoNome } from '../comum/entender.js';
import { encerra } from '../comum/encerrar.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), JAVA = path.join(AQUI, '..', 'android', 'java', 'io', 'github', 'bielroy', 'central');
const semJava = spawnSync('javac', ['-version']).status === 0 ? false : 'precisa do javac';
let pasta; test.after(() => pasta && fs.rmSync(pasta, { recursive: true, force: true }));
const rodar = (args, input = '') => spawnSync('java', ['-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-cp', path.join(pasta, 'saida'), 'io.github.bielroy.central.Prova', ...args], { input, encoding: 'utf8', timeout: 60000 });

test('app Android: a escuta compila contra o Android de mentira', { skip: semJava }, () => {
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'escuta-')); const arqs = [];
  for (const p of fs.readFileSync(path.join(AQUI, 'android-de-mentira.txt'), 'utf8').split(/^\/\/\/\/ /m).filter(Boolean)) { const i = p.indexOf('\n'), a = path.join(pasta, p.slice(0, i).trim()); fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a, p.slice(i + 1)); arqs.push(a); }
  for (const n of ['Escuta', 'Conversa', 'Novo', 'Toca']) arqs.push(path.join(JAVA, `${n}.java`));
  const r = spawnSync('javac', ['-nowarn', '-encoding', 'UTF-8', '--release', '8', '-d', path.join(pasta, 'saida'), ...arqs], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
});
test('app Android: entende nome e despedida igual ao navegador', { skip: semJava }, () => {
  const nomes = ['Jarvis', 'Sexta-feira', 'Ana Clara', 'Lia'], frases = ['', 'Jarvis', 'jarvez', 'Ô Jarvis, liga a TV!', 'aumenta o volume, Jarvis', 'não liga a luz, Jarvis', 'a gente vai, Jarvis', 'Jarvis, põe em 23,5 graus', 'eu falei com o Jarvis ontem', 'jarbas liga', 'javes desliga tudo', 'chaves', 'jardins', 'Sexta feira, apaga a luz', 'sexta-feira', 'sextafeira que horas são', 'Ana Clara… toca música', 'ana, clara', 'Lia, tchau', 'lua liga', 'obrigado', 'Muito obrigada, Jarvis!', 'só', 'só isso', 'é só isso, obrigado', 'pode parar', 'pode parar a tv', 'valeu mesmo, tchau', 'não quero mais nada', 'nada mais', 'encerrar a conversa', 'até logo', 'obrigado agora apaga a luz', 'quanto gastei? jarvis', 'JARVIS: que "horas" são...', 'mostra a câmera jarvis', '   '];
  const l = nomes.flatMap((n) => frases.map((f) => [f, n])), r = rodar(['frases'], `${l.map((x) => x.join('\t')).join('\n')}\n`); assert.equal(r.status, 0, r.stderr);
  const saiu = r.stdout.trimEnd().split('\n'); assert.equal(saiu.length, l.length); l.forEach(([f, n], i) => assert.equal(saiu[i], `${depoisDoNome(f, n)}\t${encerra(f, n)}`, `"${f}" com ${n}`));
});
test('app Android: conversa contínua, silêncio, falhas, ligação, idioma, acesso apagado e parar', { skip: semJava }, () => {
  const r = rodar([]), l = r.stdout.trimEnd().split('\n'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.ok(l.length > 25, r.stdout); assert.deepEqual(l.filter((x) => !x.startsWith('ok ')), []);
});
test('app Android: o manifesto não abre a escuta para outros apps, e http só vale para a central deste celular', () => {
  const m = fs.readFileSync(path.join(JAVA, '../../../../../AndroidManifest.xml'), 'utf8'), rede = fs.readFileSync(path.join(JAVA, '../../../../../res/xml/rede.xml'), 'utf8'), tudo = fs.readdirSync(JAVA).map((f) => fs.readFileSync(path.join(JAVA, f), 'utf8')).join('\n');
  assert.match(m, /<service android:name="\.Escuta" android:exported="false" android:foregroundServiceType="0x80"/); assert.match(m, /allowBackup="false"/); assert.doesNotMatch(m, /BOOT_COMPLETED|SYSTEM_ALERT|IGNORE_BATTERY|usesCleartextTraffic/); assert.deepEqual([...rede.matchAll(/<domain [^>]*>([^<]*)/g)].map((x) => x[1]), ['localhost']); assert.doesNotMatch(tudo, /\bLog\.|System\.out|AudioRecord|MediaRecorder|printStackTrace/, 'nada de som guardado nem frase em registro');
});
