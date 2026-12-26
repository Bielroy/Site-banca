import { diaLocal } from './util.js';
export const APARELHOS = [
  { nome: 'TV da sala', tipo: 'tv', comodo: 'Sala', watts: 110, inicial: { ligado: true, volume: 14, app: 'spotify' } },
  { nome: 'Ar da sala', tipo: 'ar', comodo: 'Sala', watts: 1085 },
  { nome: 'Ar do quarto', tipo: 'ar', comodo: 'Quarto', watts: 1085, inicial: { ligado: true, temperatura: 23, modo: 'frio', vento: 'sem vento' } },
  { nome: 'Geladeira', tipo: 'geladeira', comodo: 'Cozinha', watts: 60 },
];
export function encher(c) {
  const ids = APARELHOS.map((a) => c.casa.salvarAparelho({ ...a, conexao: 'simulado', config: { inicial: a.inicial } }));
  const medias = [0.5, 3.1, 5.4, 1.4];
  for (let d = 0; d < 25; d++) { const dt = new Date(); dt.setDate(dt.getDate() - d); ids.forEach((a, i) => c.db.rodar('INSERT INTO consumo VALUES (?,?,?,0)', a.id, diaLocal(dt), medias[i] * 1000 * (0.7 + ((d * 7 + i * 3) % 10) / 16))); }
}
