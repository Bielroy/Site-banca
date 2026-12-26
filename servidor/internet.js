// Pesquisa na internet pela própria API da Claude: quem abre as páginas é a Anthropic, não a central de casa.
import { diaLocal } from './util.js';
const POR_DIA = 20;
const usadas = (db) => { const u = db.ajuste('uso_busca', {}); return u.dia === diaLocal() ? u.n : 0; };
export function buscaWeb({ db, max = 2 }) {
  const sobra = POR_DIA - usadas(db); if (!db.ajuste('internet', true) || sobra <= 0) return [];
  const cidade = db.ajuste('cidade', '');
  return [{ type: 'web_search_20250305', name: 'web_search', max_uses: Math.min(max, sobra), user_location: { type: 'approximate', country: 'BR', timezone: 'America/Sao_Paulo', ...(cidade ? { city: cidade } : {}) } }];
}
export function contarBuscas(db, resposta) { const n = resposta?.usage?.server_tool_use?.web_search_requests || 0; if (n) db.ajustar('uso_busca', { dia: diaLocal(), n: usadas(db) + n }); return n; }
/** Só as páginas que a resposta citou, e só https. */
export function fontesDe(content = []) {
  const m = new Map();
  for (const b of content || []) for (const c of b.citations || []) { let u; try { u = new URL(c.url); } catch { continue; } if (u.protocol === 'https:') m.set(u.href, { url: u.href, nome: u.hostname.replace(/^www\./, '') }); }
  return [...m.values()].slice(0, 4);
}
