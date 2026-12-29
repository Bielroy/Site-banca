// Abre um arquivo que a pessoa mandou e devolve só o texto. Roda num fio à parte, com memória e tempo contados: arquivo estragado ou malicioso não derruba a casa.
import zlib from 'node:zlib';
import { parentPort, workerData } from 'node:worker_threads';

const LIMITE = 6e6, ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const semEntidade = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m; const c = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)); try { return String.fromCodePoint(c); } catch { return ''; } });
/** Os arquivos de dentro de um ZIP (docx, pptx e odt são ZIP), só os que interessam. */
function zip(b, quer) {
  let fim = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (b.readUInt32LE(i) === 0x06054b50) { fim = i; break; } if (fim < 0) throw new Error('Arquivo incompleto.');
  const n = b.readUInt16LE(fim + 10), l = []; let o = b.readUInt32LE(fim + 16), soma = 0;
  for (let i = 0; i < n && i < 5000; i++) {
    if (b.readUInt32LE(o) !== 0x02014b50) throw new Error('Arquivo estragado.'); const jeito = b.readUInt16LE(o + 10), tam = b.readUInt32LE(o + 20), nl = b.readUInt16LE(o + 28), xl = b.readUInt16LE(o + 30), cl = b.readUInt16LE(o + 32), loc = b.readUInt32LE(o + 42), nome = b.toString('utf8', o + 46, o + 46 + nl); o += 46 + nl + xl + cl; if (!quer.test(nome)) continue;
    const de = loc + 30 + b.readUInt16LE(loc + 26) + b.readUInt16LE(loc + 28), cru = b.subarray(de, de + tam), x = jeito === 8 ? zlib.inflateRawSync(cru, { maxOutputLength: 4e7 }) : jeito === 0 ? cru : null; if (!x) continue; soma += x.length; if (soma > 8e7) throw new Error('Arquivo grande demais por dentro.'); l.push({ nome, texto: x.toString('utf8') });
  } return l;
}
const doXml = (x) => semEntidade(x.replace(/<w:tab\/>|<text:tab\/>/g, ' ').replace(/<(w:br|text:line-break)[^>]*>/g, '\n').replace(/<w:pStyle w:val="(?:Heading|Ttulo|Título|Title)[^"]*"\/>/g, '\u0001').replace(/<\/(w:p|a:p|text:p|text:h)>/g, '\n').replace(/<text:h[^>]*>/g, '\u0001').replace(/<[^>]+>/g, '')).split('\n').map((p) => (p.includes('\u0001') ? `# ${p.replace(/\u0001/g, '').trim()}` : p)).join('\n\n');
const doHtml = (h) => semEntidade(h.replace(/<(script|style|head|svg|nav)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi, '\n\n# $1\n\n').replace(/<\/(p|div|li|tr|section|article|blockquote)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));

/** Conversa exportada (ChatGPT, Claude, Gemini, WhatsApp, ou texto colado): lista de { titulo, falas: [{ de: 'eu'|'ia'|nome, texto }] } ou null. */
export function conversasDe(texto, json) {
  if (json) {
    const lista = Array.isArray(json) ? json : json.conversations || json.chats || [json], l = [];
    for (const c of lista.slice(0, 2000)) {
      if (!c || typeof c !== 'object') continue; const falas = [], por = (de, t) => { const s = typeof t === 'string' ? t.trim() : ''; if (s) falas.push({ de: /^(user|human|eu|você|voce)$/i.test(de) ? 'eu' : 'ia', texto: s.slice(0, 20000) }); };
      if (c.mapping && typeof c.mapping === 'object') { // ChatGPT: uma árvore; segue da folha atual até a raiz
        let no = c.mapping[c.current_node], volta = []; const vistos = new Set(); if (!no) volta = Object.values(c.mapping).sort((a, b) => (a?.message?.create_time || 0) - (b?.message?.create_time || 0)); else while (no && !vistos.has(no.id) && volta.length < 5000) { vistos.add(no.id); volta.unshift(no); no = c.mapping[no.parent]; }
        for (const x of volta) { const m = x?.message, r = m?.author?.role; if (r === 'user' || r === 'assistant') por(r, (m.content?.parts || []).filter((p) => typeof p === 'string').join('\n')); }
      } else for (const m of c.chat_messages || c.messages || c.conversation || []) por(m?.sender || m?.role || m?.author || m?.from || '', m?.text || (Array.isArray(m?.content) ? m.content.map((p) => p?.text || '').join('\n') : m?.content) || m?.message);
      if (falas.length > 1) l.push({ titulo: String(c.title || c.name || 'Conversa').slice(0, 100), falas });
    } return l.length ? l : null;
  }
  const zap = [...texto.matchAll(/^\[?(\d{1,2}\/\d{1,2}\/\d{2,4}),? (\d{1,2}:\d{2})(?::\d{2})?\]?(?: -)? ([^:\n]{1,40}): (.*(?:\n(?!\[?\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}).*)*)/gm)]; if (zap.length > 3) return [{ titulo: 'Conversa do WhatsApp', zap: true, falas: zap.map((m) => ({ de: m[3].trim(), quando: m[1], texto: m[4].trim() })).filter((f) => !/<m[ií]dia oculta>|mensagem apagada/i.test(f.texto)) }];
  const re = /^(?:#+ |\*\*)?(você|voce|you|eu|user|usu[aá]rio|human|humano|chatgpt|assistant|assistente|claude|gemini|jarvis|ia|copilot)(?: disse| said)?(?:\*\*)?\s*:(?:\*\*)?[ \t]*/gim, cortes = [...texto.matchAll(re)]; if (cortes.length < 2 || cortes.length < texto.length / 20000) return null;
  const falas = cortes.map((m, i) => ({ de: /^(voc|you|eu|us|hum)/i.test(m[1]) ? 'eu' : 'ia', texto: texto.slice(m.index + m[0].length, cortes[i + 1]?.index).trim() })).filter((f) => f.texto); return falas.some((f) => f.de === 'eu') && falas.some((f) => f.de === 'ia') ? [{ titulo: 'Conversa importada', falas }] : null;
}
async function ler({ nome, dados }) {
  const b = Buffer.from(dados), ext = (/\.([a-z0-9]{1,5})$/i.exec(nome)?.[1] || '').toLowerCase(), eZip = b.subarray(0, 2).toString() === 'PK';
  if (b.subarray(0, 5).toString() === '%PDF-') { const { extractText, getDocumentProxy } = await import('unpdf'), pdf = await getDocumentProxy(new Uint8Array(b), { isEvalSupported: false, disableFontFace: true, useSystemFonts: false }), { text, totalPages } = await extractText(pdf, { mergePages: false }), l = text.slice(0, 1500); if (l.join('').replace(/\s/g, '').length < 20) throw new Error('foto'); return { texto: l.map((p, i) => `\u0002${i + 1}\n${p}`).join('\n\n'), paginas: totalPages }; }
  if (eZip && (ext === 'docx' || ext === 'odt' || ext === 'pptx' || ext === 'zip')) { if (ext === 'zip') { const j = zip(b, /(^|\/)conversations(-\d+)?\.json$/); if (!j.length) throw new Error('tipo'); const c = j.flatMap((x) => { const y = JSON.parse(x.texto); return Array.isArray(y) ? y : [y]; }); return { conversas: conversasDe('', c) }; } const l = zip(b, ext === 'docx' ? /^word\/document\.xml$/ : ext === 'odt' ? /^content\.xml$/ : /^ppt\/slides\/slide\d+\.xml$/).sort((x, y) => (/\d+/.exec(x.nome)?.[0] || 0) - (/\d+/.exec(y.nome)?.[0] || 0)); if (!l.length) throw new Error('tipo'); return { texto: l.map((x, i) => (ext === 'pptx' ? `\u0002${i + 1}\n` : '') + doXml(x.texto)).join('\n\n') }; }
  if (eZip || b.subarray(0, 4000).includes(0)) throw new Error('tipo'); let t = b.toString('utf8'); if ((t.match(/\ufffd/g) || []).length > t.length / 200) t = b.toString('latin1'); t = t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  if (ext === 'json' || /^\s*[[{]/.test(t)) { let j = null; try { j = JSON.parse(t); } catch { /* é texto comum */ } if (j) { const c = conversasDe('', j); return c ? { conversas: c } : { texto: JSON.stringify(j, null, 1).replace(/["{}[\],]/g, ' ') }; } }
  if (/^html?$/.test(ext) || /^\s*<(!doctype html|html)/i.test(t)) return { texto: doHtml(t) }; const c = conversasDe(t, null); return c ? { conversas: c } : { texto: t };
}
if (parentPort) ler(workerData).then((r) => { if (r.texto) r.texto = r.texto.slice(0, LIMITE); parentPort.postMessage({ r }); }, (e) => parentPort.postMessage({ erro: /^(foto|tipo)$/.test(e?.message) ? e.message : /password/i.test(e?.name + e?.message) ? 'senha' : 'estragado' }));
