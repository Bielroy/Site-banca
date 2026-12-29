// Previsão do tempo pelo Open-Meteo (sem chave; grátis para uso não comercial; dados CC BY 4.0, por isso a resposta leva a fonte).
// Para fora vai só a cidade dos Ajustes e, depois, as coordenadas do centro dela. Nada de pessoa, frase ou aparelho.
import { limpar } from '../comum/entender.js';
import { erro } from './util.js';
import { criarRegistro } from './registro.js';

const VALE = 30 * 60000, VELHA = 3 * 3600000, CASTIGO = 60000, PRAZO = 6000;
const UF = { ac: 'Acre', al: 'Alagoas', ap: 'Amapá', am: 'Amazonas', ba: 'Bahia', ce: 'Ceará', df: 'Distrito Federal', es: 'Espírito Santo', go: 'Goiás', ma: 'Maranhão', mt: 'Mato Grosso', ms: 'Mato Grosso do Sul', mg: 'Minas Gerais', pa: 'Pará', pb: 'Paraíba', pr: 'Paraná', pe: 'Pernambuco', pi: 'Piauí', rj: 'Rio de Janeiro', rn: 'Rio Grande do Norte', rs: 'Rio Grande do Sul', ro: 'Rondônia', rr: 'Roraima', sc: 'Santa Catarina', sp: 'São Paulo', se: 'Sergipe', to: 'Tocantins' };
export const FONTE = { url: 'https://open-meteo.com/', nome: 'Open-Meteo' };
/** "Santos SP", "Natal - RN" e "Santos" -> { nome, uf } */
export function partirCidade(c) { const m = /^(.+?)[\s,-]+([a-z]{2})$/i.exec(String(c || '').trim()), uf = m && UF[m[2].toLowerCase()]; return uf ? { nome: m[1].trim(), uf } : { nome: String(c || '').trim(), uf: null }; }

export function criarClima({ db, urlLugar = 'https://geocoding-api.open-meteo.com/v1/search', urlTempo = 'https://api.open-meteo.com/v1/forecast', prazo = PRAZO, registro = criarRegistro() } = {}) {
  let guardada = null, indo = null, castigo = null; // guardada: { cidade, em, d }
  const cidade = () => db.ajuste('cidade', '');
  async function pegar(url, q, ate) {
    const u = new URL(url); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    const r = await fetch(u, { signal: AbortSignal.any([AbortSignal.timeout(prazo), ate]), redirect: 'error', headers: { accept: 'application/json' } });
    const d = await r.json().catch(() => null); if (!r.ok || !d || d.error) throw Object.assign(new Error('O serviço de previsão recusou.'), { status: r.ok ? 502 : r.status }); return d;
  }
  /** Coordenadas do centro da cidade: pergunta uma vez e guarda. */
  async function lugar(c, ate) {
    const g = db.ajuste('clima_lugar'); if (g?.cidade === c) return g;
    const { nome, uf } = partirCidade(c), d = await pegar(urlLugar, { name: nome, count: 20, language: 'pt', countryCode: 'BR', format: 'json' }, ate), igual = (x) => limpar(x.name).replace(/-/g, ' ') === limpar(nome).replace(/-/g, ' ');
    const l = (Array.isArray(d.results) ? d.results : []).filter((x) => x?.name && Number.isFinite(x.latitude) && Number.isFinite(x.longitude) && x.country_code === 'BR' && igual(x) && (!uf || limpar(x.admin1) === limpar(uf))).sort((a, b) => (b.population || 0) - (a.population || 0));
    if (!l.length) throw erro(404, `Não achei "${c}" na previsão do tempo. Confira a cidade em Ajustes, por exemplo "Santos SP".`);
    const x = { cidade: c, nome: String(l[0].name).slice(0, 60), uf: String(l[0].admin1 || '').slice(0, 40), lat: Math.round(l[0].latitude * 100) / 100, lon: Math.round(l[0].longitude * 100) / 100 }; db.ajustar('clima_lugar', x); return x;
  }
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  async function buscar(c) {
    const ate = AbortSignal.timeout(prazo * 1.5), t0 = Date.now(), p = await lugar(c, ate);
    const d = await pegar(urlTempo, { latitude: p.lat, longitude: p.lon, current: 'temperature_2m,apparent_temperature,weather_code,precipitation,relative_humidity_2m,wind_speed_10m', hourly: 'precipitation_probability', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max', timezone: 'auto', forecast_days: 8 }, ate);
    if (!Array.isArray(d.daily?.time) || !d.daily.time.length || !d.current) throw Object.assign(new Error('Previsão incompleta.'), { code: 'clima_incompleto' });
    const y = d.daily, h = new Map((d.hourly?.time || []).map((t, i) => [t, num(d.hourly.precipitation_probability?.[i])]));
    registro.ok('clima', Date.now() - t0);
    return { nome: p.nome, uf: p.uf, fuso: num(d.utc_offset_seconds) ?? -10800, agora: { temperatura: num(d.current.temperature_2m), sensacao: num(d.current.apparent_temperature), codigo: num(d.current.weather_code), chuva: num(d.current.precipitation), umidade: num(d.current.relative_humidity_2m), vento: num(d.current.wind_speed_10m) }, dias: y.time.map((dia, i) => ({ dia: String(dia), codigo: num(y.weather_code?.[i]), max: num(y.temperature_2m_max?.[i]), min: num(y.temperature_2m_min?.[i]), chance: num(y.precipitation_probability_max?.[i]), mm: num(y.precipitation_sum?.[i]), nasce: /T(\d\d:\d\d)/.exec(y.sunrise?.[i])?.[1] || null, poe: /T(\d\d:\d\d)/.exec(y.sunset?.[i])?.[1] || null, uv: num(y.uv_index_max?.[i]) })), h };
  }
  /** Passa para o formato de comum/clima.js, com a hora de lá. */
  function vestir({ d, em }, agora, velha) {
    const la = new Date(agora + d.fuso * 1000), hoje = la.toISOString().slice(0, 10), z = new Date(em + d.fuso * 1000).toISOString().slice(11, 16);
    return { cidade: d.nome, uf: d.uf, hoje, hora: la.getUTCHours(), agora: d.agora, dias: d.dias, horas: Array.from({ length: 24 }, (_, i) => d.h.get(`${hoje}T${String(i).padStart(2, '0')}:00`) ?? null), velha: velha ? z : null };
  }
  return {
    cidade,
    /** Lança erro público, em português, quando não dá. */
    async prever(agora = Date.now()) {
      if (!db.ajuste('internet', true)) throw erro(403, 'A pesquisa na internet está desligada nos Ajustes, então não consigo ver o tempo.');
      const c = cidade(); if (!c) throw erro(400, 'Ainda não sei em que cidade a casa fica. O dono preenche em Ajustes, no campo Cidade.');
      if (guardada?.cidade !== c) guardada = null;
      if (guardada && agora - guardada.em < VALE) return vestir(guardada, agora, false);
      try {
        if (castigo?.cidade === c && agora < castigo.ate) throw Object.assign(new Error('Falhou há pouco.'), { repetida: true });
        if (indo?.cidade !== c) { const x = { cidade: c }; x.p = buscar(c).finally(() => { if (indo === x) indo = null; }); indo = x; } // perguntas juntas, uma busca só
        const g = { cidade: c, em: agora, d: await indo.p }; if (cidade() === c) guardada = g; return vestir(g, agora, false);
      } catch (e) {
        if (e.publico) throw e; if (!e.repetida) { registro.falha('clima', e); castigo = { cidade: c, ate: agora + CASTIGO }; }
        if (guardada && agora - guardada.em < VELHA) return vestir(guardada, agora, true);
        throw erro(502, 'Não consegui falar com o serviço de previsão agora. Tente de novo daqui a pouco.');
      }
    },
  };
}
