// Galeria dos objetos de bolinhas. Só é baixada quando alguém abre em Ajustes.
import { forma, carregar, projetar } from '/formas.js';
import { SECOES } from '/comum/moldes.js';

export const GRUPOS = {
  Cozinha: { panela: 'Panela', frigideira: 'Frigideira', tigela: 'Tigela', forma: 'Assadeira', forno: 'Forno', fogo: 'Fogo', microondas: 'Micro-ondas', airfryer: 'Airfryer', liquidificador: 'Liquidificador', batedeira: 'Batedeira', chaleira: 'Chaleira', geladeira: 'Geladeira', tabua: 'Tábua e faca', faca: 'Faca', colher: 'Colher', batedor: 'Batedor', copo: 'Copo', prato: 'Prato', garrafa: 'Garrafa', lata: 'Lata', saco: 'Saco', caixa: 'Caixa de leite', sal: 'Sal' },
  Comida: { pizza: 'Pizza', hamburguer: 'Hambúrguer', pao: 'Pão', cafe: 'Café', macarrao: 'Macarrão', arroz: 'Arroz', frango: 'Frango', carne: 'Carne', ovo: 'Ovo quebrando', ovos: 'Ovos', queijo: 'Queijo', barra: 'Barra', cubos: 'Açúcar em cubos', pipoca: 'Pipoca', milho: 'Milho', cenouras: 'Cenouras', tomate: 'Tomate', maca: 'Maçã', banana: 'Banana', limao: 'Limão', bolo: 'Bolo', bolinhas: 'Brigadeiros', sorvete: 'Sorvete' },
  Casa: { casa: 'Casa', porta: 'Porta', janela: 'Janela', sofa: 'Sofá', cama: 'Cama', chuveiro: 'Chuveiro', torneira: 'Torneira', lavadora: 'Lavadora', ventilador: 'Ventilador', ar: 'Ar-condicionado', tv: 'TV', controle: 'Controle', celular: 'Celular', notebook: 'Notebook', roteador: 'Roteador', camera: 'Câmera', lampada: 'Lâmpada', tomada: 'Tomada', relogio: 'Relógio', termometro: 'Termômetro', vassoura: 'Vassoura', lixeira: 'Lixeira', cadeado: 'Cadeado' },
  'Tempo e natureza': { sol: 'Sol', nuvem: 'Nuvem', chuva: 'Chuva', raio: 'Raio', neve: 'Neve', arcoiris: 'Arco-íris', lua: 'Lua', guardachuva: 'Guarda-chuva', gota: 'Gota', arvore: 'Árvore', flor: 'Flor', montanha: 'Montanha', praia: 'Praia', globo: 'Mundo', planeta: 'Planeta' },
  Passeio: { aviao: 'Avião', carro: 'Carro', onibus: 'Ônibus', bicicleta: 'Bicicleta', mala: 'Mala', foguete: 'Foguete' },
  'Lazer e bichos': { violao: 'Violão', nota: 'Música', bola: 'Bola', livro: 'Livro', presente: 'Presente', balao: 'Balões', taca: 'Troféu', coracao: 'Coração', gato: 'Gato', cachorro: 'Cachorro', passaro: 'Pássaro', peixe: 'Peixe' },
  Ferramentas: { martelo: 'Martelo', chavefenda: 'Chave de fenda', furadeira: 'Furadeira', chave: 'Chave inglesa', parafuso: 'Parafuso', escada: 'Escada', balde: 'Balde', alerta: 'Atenção' },
};
/** Desenha uma forma sozinha. R = tamanho em px, tam = raio da bolinha, max = quantas bolinhas no máximo. */
export function pintar(c, f, { x, y, R, tam, cores, claro, t = f.foto, s = 3, giro = 0.35, max = 2900 }) {
  const N = 6, lotes = Array.from({ length: N * 2 }, () => []);
  projetar(f.length > max ? Object.assign(f.slice(0, max), { partes: f.partes, corpo: f.corpo, foto: f.foto, tomba: f.tomba, contas: f.contas }) : f, { t, s, giro }, (X, Y, k, luz, q, a, j) => { const b = (j ? luz : claro ? 0.22 + 0.72 * (1 - luz) : 0.16 + 0.84 * luz ** 1.5) * a; if (b > 0.04) lotes[(q ? N : 0) + Math.min(N - 1, Math.floor(b * N))].push(x + X * R, y + Y * R, tam * k * (0.7 + 0.5 * b)); });
  lotes.forEach((l, i) => { if (!l.length) return; const b = (i % N + 0.9) / N; c.fillStyle = cores[i < N ? 0 : 1]; c.globalAlpha = i < N ? b : Math.min(1, 0.3 + b * 0.7); c.beginPath(); for (let n = 0; n < l.length; n += 3) { c.moveTo(l[n] + l[n + 2], l[n + 1]); c.arc(l[n], l[n + 1], l[n + 2], 0, 6.29); } c.fill(); }); c.globalAlpha = 1;
}
/** Monta a galeria dentro de el. O palco no alto se mexe; os quadrinhos ficam parados e só são desenhados quando aparecem. */
export async function abrirGaleria(el) {
  await carregar(); if (!el.isConnected) return; const D = Math.min(devicePixelRatio || 1, 2), quieto = matchMedia('(prefers-reduced-motion:reduce)'), nome = Object.assign({}, ...Object.values(GRUPOS), ...Object.values(SECOES)), quadros = (l) => `<div class="mostra">${Object.entries(l).map(([k, n]) => `<button type="button" data-f="${k}" aria-pressed="false"><canvas width="${72 * D}" height="${72 * D}" aria-hidden="true"></canvas>${n}</button>`).join('')}</div>`, d = Math.min(devicePixelRatio || 1, 2);
  el.innerHTML = `<div class="palquinho"><canvas role="img"></canvas><b aria-live="polite"></b></div>${Object.entries(GRUPOS).map(([g, l]) => `<h4>${g}</h4>${quadros(l)}`).join('')}<h4>Moldadas na hora</h4>${Object.entries(SECOES).map(([g, l]) => `<details><summary>${g} (${Object.keys(l).length})</summary>${quadros(l)}</details>`).join('')}`;
  const estilo = getComputedStyle(el), cores = ['--ponto', '--luz'].map((n) => estilo.getPropertyValue(n).trim()), claro = estilo.colorScheme === 'light', tela = el.querySelector('canvas'), c = tela.getContext('2d'); let atual = '', desde = 0, quadro = 0, L = 0, H = 0;
  function passo(agora) {
    quadro = 0; if (!el.isConnected || !el.closest('dialog')?.open) return; if (document.hidden) return void document.addEventListener('visibilitychange', anda, { once: true });
    if (!L) { const r = tela.getBoundingClientRect(); L = r.width; H = r.height; tela.width = L * d; tela.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); } const t = (agora - desde) / 1000, f = forma(atual), p = quieto.matches, k = p ? 1 : 1 - (1 - Math.min(1, t / 0.5)) ** 3;
    c.clearRect(0, 0, L, H); pintar(c, f, { x: L / 2, y: H * 0.51, R: H * 0.4 * k, tam: 1.35, cores, claro, ...(p ? {} : { t: Math.max(0, t - 0.5), s: agora / 1000, giro: 0.5 * Math.sin(t * 0.55 + 0.6) }) }); if (!p) anda();
  }
  const anda = () => { quadro ||= requestAnimationFrame(passo); };
  const escolhe = (k) => { el.querySelector(`[data-f="${atual}"]`)?.setAttribute('aria-pressed', 'false'); atual = k; desde = performance.now(); el.querySelector(`[data-f="${k}"]`).setAttribute('aria-pressed', 'true'); el.querySelector('.palquinho b').textContent = nome[k]; tela.setAttribute('aria-label', nome[k]); anda(); };
  el.onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) escolhe(b.dataset.f); };
  const olha = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) { olha.unobserve(x.target); const q = x.target.querySelector('canvas').getContext('2d'); q.setTransform(d, 0, 0, d, 0, 0); pintar(q, forma(x.target.dataset.f), { x: 36, y: 37, R: 29, tam: 0.62, cores, claro, max: 1100 }); } }, { rootMargin: '120px' });
  for (const b of el.querySelectorAll('[data-f]')) olha.observe(b); escolhe('foguete');
}
