// Quem pode fazer o quê. Botão, voz, IA, rotina e Siri passam TODOS por aqui, no servidor.
// Regra de ouro: o que não está escrito é negado.

export const PAPEIS = {
  dono: 'Dono', morador: 'Morador', visitante: 'Visitante', crianca: 'Criança', leitura: 'Só ver',
};

export const MODOS_AR = ['frio', 'quente', 'seco', 'vento', 'auto'];
export const VENTOS = ['auto', 'baixo', 'medio', 'alto'];
export const APPS_TV = ['youtube', 'netflix', 'spotify', 'prime', 'disney'];
export const MOSTRAR = ['camera', 'energia', 'casa'];

const num = (min, max, un = '') => ({ tipo: 'num', min, max, un });
const lista = (v) => ({ tipo: 'lista', valores: v });

// valor: null = a ação não leva valor. sensivel: 'confirmar' | 'reautenticar'
export const ACOES = {
  tv: {
    ligar: {}, desligar: {}, volume_mais: { valor: num(1, 10), padrao: 2 }, volume_menos: { valor: num(1, 10), padrao: 2 },
    mudo: {}, tocar: {}, pausar: {}, app: { valor: lista(APPS_TV) },
    mostrar: { valor: lista([...MOSTRAR, 'cena']) /* cena: a receita aberta no celular de quem pede */ }, tirar_da_tela: {},
  },
  ar: {
    ligar: {}, desligar: {}, temperatura: { valor: num(16, 30, ' °C') }, modo: { valor: lista(MODOS_AR) },
    vento: { valor: lista(VENTOS) }, sem_vento: {},
  },
  geladeira: { temperatura: { valor: num(1, 7, ' °C'), sensivel: 'confirmar' } },
  camera: { gravar: {}, pausar_gravacao: { sensivel: 'reautenticar' } },
  luz: { ligar: {}, desligar: {} },
  tomada: { ligar: {}, desligar: {} },
  som: { ligar: {}, desligar: {}, tocar: {}, pausar: {}, volume_mais: { valor: num(1, 10), padrao: 2 }, volume_menos: { valor: num(1, 10), padrao: 2 } },
};

export const TIPOS = {
  tv: 'TV', ar: 'Ar-condicionado', geladeira: 'Geladeira', camera: 'Câmera', luz: 'Luz', tomada: 'Tomada', som: 'Caixa de som',
};

const PODE_TIPO = {
  dono: Object.keys(ACOES), morador: Object.keys(ACOES).filter((t) => t !== 'camera'),
  visitante: ['tv', 'ar', 'luz', 'som'], crianca: ['tv', 'luz'], leitura: [],
};

// Direitos que não são comando de aparelho.
const DIREITOS = {
  ver_energia: ['dono', 'morador', 'leitura'], ver_geladeira: ['dono', 'morador', 'leitura'], ver_camera: ['dono'], ver_gravacoes: ['dono'],
  apagar_gravacao: ['dono'], convidar: ['dono'], cadastrar: ['dono'], ajustes: ['dono'], auditoria: ['dono'], diagnostico: ['dono'],
  rotinas: ['dono', 'morador'], habitos: ['dono', 'morador'], analisar: ['dono'], internet: ['dono', 'morador'], atalhos: ['dono', 'morador'],
  quem_fala: ['dono', 'morador'], cadastrar_voz: ['dono', 'morador'], // ser chamado pelo nome; não abre mais nada
  voz_paga: ['dono', 'morador', 'visitante', 'crianca'], // voz natural e transcrição custam dinheiro
};
// Exigem Face ID/digital feito há poucos minutos.
export const PEDE_PASSKEY = new Set(['ver_gravacoes', 'apagar_gravacao', 'convidar', 'cadastrar', 'ajustes', 'atalhos', 'cadastrar_voz']);

export function pode(pessoa, direito) {
  if (!pessoa || !valida(pessoa)) return false;
  if ((DIREITOS[direito] || []).includes(pessoa.papel)) return true;
  // O dono pode liberar a câmera para um morador específico.
  return pessoa.papel === 'morador' && !!pessoa.camera && (direito === 'ver_camera' || direito === 'ver_gravacoes');
}

export function valida(pessoa, agora = Date.now()) {
  return !!(pessoa && Object.hasOwn(PAPEIS, pessoa.papel || '') && !pessoa.removida && (!pessoa.vence || pessoa.vence > agora));
}

export function podeVerAparelho(pessoa, ap) {
  if (!valida(pessoa)) return false;
  if (ap.tipo === 'camera') return pode(pessoa, 'ver_camera');
  if (ap.tipo === 'geladeira') return pode(pessoa, 'ver_geladeira');
  return pessoa.papel === 'leitura' || PODE_TIPO[pessoa.papel].includes(ap.tipo);
}

const nao = (motivo) => ({ decisao: 'nao', motivo });

/** Decide um comando. Devolve { decisao: 'sim'|'confirmar'|'reautenticar'|'nao', valor, motivo }. */
export function decidir({ pessoa, aparelho, acao, valor, hora = new Date().getHours() }) {
  if (!valida(pessoa)) return nao('Seu acesso não está mais valendo.');
  if (!aparelho || !podeVerAparelho(pessoa, aparelho)) return nao('Você não tem acesso a esse aparelho.');
  const doTipo = ACOES[aparelho.tipo];
  const regra = doTipo && Object.hasOwn(doTipo, acao) ? doTipo[acao] : null;
  if (!regra) return nao(aparelho.tipo === 'geladeira' && acao === 'desligar' ? 'Geladeira eu não desligo: a comida estraga.' : 'Esse aparelho não faz isso.');
  if (!PODE_TIPO[pessoa.papel].includes(aparelho.tipo)) return nao('Seu acesso não permite mexer nesse aparelho.');
  if (pessoa.papel === 'crianca' && acao !== 'desligar' && (hora < 7 || hora >= 21)) return nao('Fora do horário liberado (7h às 21h).');

  let v = null;
  if (regra.valor) {
    v = valor ?? regra.padrao;
    if (regra.valor.tipo === 'num') {
      if (typeof v !== 'number' || !Number.isFinite(v)) return nao('Faltou dizer o número.');
      let { min, max } = regra.valor;
      if (pessoa.papel === 'visitante' && aparelho.tipo === 'ar') { min = 18; max = 28; }
      if (v < min || v > max) return nao(`Só vai de ${min} a ${max}${regra.valor.un}.`);
      v = Math.round(v * 2) / 2;
    } else if (!regra.valor.valores.includes(v)) return nao('Não conheço essa opção.');
  }
  // Pôr na TV não pode mostrar a alguém o que ele não veria no celular.
  if (acao === 'mostrar' && v !== 'casa' && v !== 'cena' && !pode(pessoa, v === 'camera' ? 'ver_camera' : 'ver_energia')) return nao(v === 'camera' ? 'Seu acesso não inclui a câmera.' : 'Seu acesso não mostra o consumo.');
  return { decisao: regra.sensivel || 'sim', valor: v };
}
