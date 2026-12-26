// npm run testar-camera -- 192.168.0.30 admin  (a senha ele pergunta) → descobre qual jeito a sua câmera aceita.
import net from 'node:net';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { enderecos, entrada } from './camera.js';
import { ipDeCasa } from './util.js';
const [ip, usuario = 'admin'] = process.argv.slice(2);
if (!ipDeCasa(ip)) { console.log('Uso: npm run testar-camera -- IP usuario   (o IP aparece no app iCSee ou no roteador)'); process.exit(1); }
const rl = readline.createInterface({ input: process.stdin, output: process.stdout }), senha = await rl.question('Senha da câmera: '); rl.close();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cam-')); process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const porta = (p) => new Promise((ok) => { const s = net.connect({ host: ip, port: p, timeout: 2500 }); s.on('connect', () => { s.destroy(); ok(true); }); s.on('error', () => ok(false)); s.on('timeout', () => { s.destroy(); ok(false); }); });
const [rtsp, dvrip] = await Promise.all([porta(554), porta(34567)]);
console.log(`Vídeo padrão (554): ${rtsp ? 'aberta' : 'fechada'}\nProtocolo iCSee (34567): ${dvrip ? 'aberta' : 'fechada'}`);
if (rtsp) for (const jeito of ['icsee', 'icsee2', 'intelbras']) {
  const ok = await new Promise((r) => execFile(process.env.FFMPEG || 'ffmpeg', ['-loglevel', 'error', ...entrada(enderecos({ ip, usuario, senha, jeito })[0], path.join(dir, 'e.txt')), '-frames:v', '1', '-f', 'null', '-'], { timeout: 15000 }, (e) => { if (e?.code === 'ENOENT') { console.log('Instale o ffmpeg primeiro.'); process.exit(1); } r(!e); }));
  console.log(`${ok ? 'FUNCIONOU' : 'não abriu'}: ${jeito}`); if (ok) process.exit(0);
}
console.log(dvrip ? 'Use o go2rtc (veja docs/INSTALAR.md, parte da câmera).' : 'Confira o IP, a senha do app iCSee e se este computador está no mesmo Wi-Fi.');
