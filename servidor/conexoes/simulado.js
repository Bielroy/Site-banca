// Aparelhos de mentira para experimentar a central sem mexer na casa.
const mem = new Map();
const INICIAL = { tv: { ligado: false, volume: 12 }, ar: { ligado: false, temperatura: 23, modo: 'frio', vento: 'auto' }, geladeira: { ligado: true, temperatura: 3, porta: 'fechada' }, luz: { ligado: false }, tomada: { ligado: false }, som: { ligado: false, volume: 8 } };
export default {
  async estado(ap) { if (!mem.has(ap.id)) mem.set(ap.id, { ...INICIAL[ap.tipo], ...(ap.config.inicial || {}) }); if (ap.config.fora) throw new Error('sem resposta'); return { ...mem.get(ap.id) }; },
  async comandar(ap, acao, valor) {
    await this.estado(ap); const e = mem.get(ap.id);
    if (acao === 'ligar') e.ligado = true; else if (acao === 'desligar') e.ligado = false;
    else if (acao === 'temperatura') { e.temperatura = valor; e.ligado = true; } else if (acao === 'modo') { e.modo = valor; e.ligado = true; }
    else if (acao === 'vento') { e.vento = valor; e.ligado = true; } else if (acao === 'sem_vento') { e.vento = 'sem vento'; e.ligado = true; }
    else if (acao === 'volume_mais') e.volume = Math.min(100, e.volume + valor); else if (acao === 'volume_menos') e.volume = Math.max(0, e.volume - valor);
    else if (acao === 'mudo') e.mudo = !e.mudo; else if (acao === 'app') { e.app = valor; e.ligado = true; }
    else if (acao === 'mostrar') e.ligado = true;
    else if (acao === 'tocar' || acao === 'pausar') e.tocando = acao === 'tocar';
  },
};
