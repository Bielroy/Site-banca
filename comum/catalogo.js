// Cadastro por modelo: a pessoa digita o código da etiqueta e a central sugere tipo e forma de conectar.
// "jeitos" vem em ordem de preferência. "teste" = depende do aparelho, precisa experimentar.

export const CONEXOES = {
  'samsung-tv': { nome: 'TV Samsung pela rede de casa', campos: ['ip'] },
  'home-assistant': { nome: 'Home Assistant', campos: ['entidade'] },
  camera: { nome: 'Câmera pela rede de casa', campos: ['ip', 'usuario', 'senha'] },
  simulado: { nome: 'Simulado (para experimentar)', campos: [] },
};

const REGRAS = [
  { re: /^(QN|UN|LH|HG)\d{2}/, tipo: 'tv', marca: 'Samsung', nome: 'TV Samsung', jeitos: ['samsung-tv', 'home-assistant'],
    dica: 'Aceite o aviso que aparece na tela da TV na primeira vez. Para ligar pela central, ative "Ligar com dispositivo móvel" nos ajustes de rede da TV.' },
  { re: /^(AR|AJ|AC)\d{2}/, tipo: 'ar', marca: 'Samsung', nome: 'Ar Samsung', jeitos: ['home-assistant'], watts: 1085,
    dica: 'A Samsung passou a cobrar pela API. Teste grátis: integração LocalThings no Home Assistant. Se o seu modelo recusar, um emissor infravermelho resolve.' },
  { re: /^(RF|RS|RT|RL|RB|RH)\d{2}/, tipo: 'geladeira', marca: 'Samsung', nome: 'Geladeira Samsung', jeitos: ['home-assistant'], watts: 60,
    dica: 'Teste a integração LocalThings no Home Assistant. Infravermelho não serve para geladeira.' },
  { re: /(ICSEE|XMEYE|XM5\d\d|CAREPRO)/, tipo: 'camera', marca: 'iCSee', nome: 'Câmera iCSee', jeitos: ['camera'],
    dica: 'Usuário costuma ser "admin" e a senha é a que você definiu no app iCSee.' },
  { re: /^(MIBO|IM\d|IC\d)/, tipo: 'camera', marca: 'Intelbras', nome: 'Câmera Intelbras', jeitos: ['camera'],
    dica: 'Nas Mibo com RTSP, o usuário é "admin" e a senha é a chave da etiqueta.' },
];

export const POTENCIA_PADRAO = { tv: 110, ar: 1085, geladeira: 60, luz: 10, tomada: 100, som: 15, camera: 5 };

export function porModelo(texto) {
  const m = String(texto || '').toUpperCase().replace(/[\s-]/g, '');
  if (m.length < 3) return null;
  const r = REGRAS.find((x) => x.re.test(m));
  if (!r) return null;
  const { re, ...resto } = r;
  return { ...resto, watts: r.watts || POTENCIA_PADRAO[r.tipo] };
}
