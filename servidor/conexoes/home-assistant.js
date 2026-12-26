// Home Assistant como "tradutor" de marcas: ar e geladeira (LocalThings), infravermelho, tomadas, medidores.
const MODOS = { frio: 'cool', quente: 'heat', seco: 'dry', vento: 'fan_only', auto: 'auto' };
const VENTOS = { auto: 'auto', baixo: 'low', medio: 'medium', alto: 'high' };
const inv = (o, v) => Object.keys(o).find((k) => o[k] === v) || v;
const semVento = (l) => (l || []).find((x) => /wind.?free|sem.?vento/i.test(x));

async function ha(ap, caminho, corpo) {
  const c = ap.casa?.homeAssistant;
  if (!c?.url || !c?.token) throw new Error('Falta ligar o Home Assistant em Ajustes.');
  const r = await fetch(new URL(`/api/${caminho}`, c.url), { method: corpo ? 'POST' : 'GET', headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!r.ok) throw new Error(r.status === 401 ? 'O Home Assistant recusou o token.' : r.status === 404 ? 'O Home Assistant não conhece esse aparelho.' : `Home Assistant respondeu ${r.status}.`);
  return r.json();
}
const ler = (ap, e) => ha(ap, `states/${encodeURIComponent(e)}`);
export default {
  async estado(ap) {
    const s = await ler(ap, ap.config.entidade), a = s.attributes || {};
    if (s.state === 'unavailable' || s.state === 'unknown') throw new Error('sem resposta');
    const e = { ligado: ap.tipo === 'geladeira' ? true : !['off', 'standby'].includes(s.state) };
    if (ap.tipo === 'ar') { e.temperatura = a.temperature; e.ambiente = a.current_temperature; if (e.ligado) e.modo = inv(MODOS, s.state); e.vento = semVento([a.preset_mode]) ? 'sem vento' : inv(VENTOS, a.fan_mode); }
    if (ap.tipo === 'geladeira') { const t = Number(a.temperature ?? s.state); if (Number.isFinite(t)) e.temperatura = t; }
    if (a.volume_level !== undefined) e.volume = Math.round(a.volume_level * 100);
    if (ap.config.entidadePotencia) { const p = await ler(ap, ap.config.entidadePotencia).catch(() => null); const w = Number(p?.state); if (Number.isFinite(w)) e.watts = /kw/i.test(p.attributes?.unit_of_measurement || '') ? w * 1000 : w; }
    if (ap.config.entidadePorta) { const p = await ler(ap, ap.config.entidadePorta).catch(() => null); if (p) e.porta = p.state === 'on' ? 'aberta' : 'fechada'; }
    return e;
  },
  async comandar(ap, acao, valor) {
    const ent = ap.config.entidade, dom = ent.split('.')[0], chama = (d, s, x = {}) => ha(ap, `services/${d}/${s}`, { entity_id: ent, ...x });
    if (acao === 'ligar') return chama(dom, 'turn_on');
    if (acao === 'desligar') return chama(dom, 'turn_off');
    if (acao === 'temperatura') return dom === 'number' ? chama('number', 'set_value', { value: valor }) : (ap.tipo === 'ar' && !(await this.estado(ap)).ligado && await chama('climate', 'turn_on'), chama(dom, 'set_temperature', { temperature: valor }));
    if (acao === 'modo') return chama('climate', 'set_hvac_mode', { hvac_mode: MODOS[valor] });
    if (acao === 'vento') return chama('climate', 'set_fan_mode', { fan_mode: VENTOS[valor] });
    if (acao === 'sem_vento') { const p = semVento((await ler(ap, ent)).attributes?.preset_modes); if (!p) throw new Error('Esse ar não mostra o modo WindFree.'); return chama('climate', 'set_preset_mode', { preset_mode: p }); }
    const M = { volume_mais: 'volume_up', volume_menos: 'volume_down', tocar: 'media_play', pausar: 'media_pause' };
    if (M[acao]) { for (let i = 0; i < (valor || 1); i++) await chama('media_player', M[acao]); return; }
    if (acao === 'mudo') { const s = await ler(ap, ent); return chama('media_player', 'volume_mute', { is_volume_muted: !s.attributes?.is_volume_muted }); }
    if (acao === 'app') return chama('media_player', 'select_source', { source: { youtube: 'YouTube', netflix: 'Netflix', spotify: 'Spotify', prime: 'Prime Video', disney: 'Disney+' }[valor] });
    throw new Error('Não sei fazer isso nesse aparelho.');
  },
};
