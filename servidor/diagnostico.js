// Como a central está, para o dono. Só números e códigos: sem nomes, frases, endereços ou chaves.
import { diaLocal } from './util.js';
export function criarDiagnostico({ db, cerebro, estudo, saber, ia, casa, cameras, copias, registro, livre }) {
  const inicio = Date.now(), cpu0 = process.cpuUsage(), n = (sql, ...p) => db.um(sql, ...p).n;
  return () => {
    const agora = Date.now(), cpu = process.cpuUsage(cpu0), sobra = livre(), aps = casa.todos();
    let inteiro = false; try { inteiro = db.um('PRAGMA quick_check(1)').quick_check === 'ok'; } catch (e) { registro.falha('banco', e); }
    return {
      ligadaHa: agora - inicio, memoria: process.memoryUsage.rss(), cpu: Math.round((cpu.user + cpu.system) / 10 / Math.max(1, agora - inicio)), discoLivre: Number.isFinite(sobra) ? sobra : null, videosAbertos: cameras.memoria(), gravacoes: n('SELECT COALESCE(SUM(bytes),0) n FROM gravacoes WHERE local=1'),
      banco: { versao: db.um('PRAGMA user_version').user_version, inteiro }, copia: copias.ultima(), sessoes: n('SELECT COUNT(*) n FROM sessoes WHERE vence>?', agora), conversas: n('SELECT COUNT(*) n FROM conversas WHERE vence>?', agora),
      aparelhos: { total: aps.length, semResposta: aps.filter((a) => { const s = casa.estados.get(a.id); return !!s?.erro || !!s?.estado?.semResposta; }).length },
      ia: { ...db.um('SELECT COALESCE(SUM(chamadas),0) chamadas,COALESCE(SUM(falhas),0) falhas,COALESCE(SUM(estimada),0) estimada,COALESCE(SUM(entrada),0) entrada,COALESCE(SUM(saida),0) saida FROM uso_ia_dia WHERE dia=?', diaLocal()) },
      cerebros: ia.diagnostico(), cerebro: cerebro.estado(), estudo: { artigos: saber.quantos(), hoje: estudo.usados() },
      tarefas: n('SELECT COUNT(*) n FROM tarefas WHERE vence>?', agora),
      ...registro.ver(),
    };
  };
}
