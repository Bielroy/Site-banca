// A janela de contexto: quanto da conversa a central carrega. A pessoa escolhe em Ajustes, Memória.
// falas: quantas ficam guardadas. horas: por quanto tempo sem conversar elas valem. letras: quanto disso vai junto para a IA a cada pergunta.
export const JANELAS = {
  curta: { nome: 'Curta', falas: 20, horas: 4, letras: 6000, diz: '20 falas, por 4 horas' },
  media: { nome: 'Média', falas: 80, horas: 24, letras: 24000, diz: '80 falas, por 1 dia' },
  longa: { nome: 'Longa', falas: 250, horas: 168, letras: 80000, diz: '250 falas, por 7 dias' },
  maxima: { nome: 'Máxima', falas: 800, horas: 720, letras: 240000, diz: '800 falas, por 30 dias' },
};
export const PADRAO_JANELA = 'media';
export const janelaDe = (v) => JANELAS[v] || JANELAS[PADRAO_JANELA];
