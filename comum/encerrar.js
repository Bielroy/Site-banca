// "Obrigado", "só isso", "pode parar": a pessoa não quer mais nada. Só vale se a frase inteira for isso.
// O app Android tem a mesma lista em android/java/.../Conversa.java; testes/escuta.test.js confere se as duas concordam.
import { limpar } from './entender.js';

const FIM = '(?:(?:muito |ok |ta bom |ta |nao |mas )?(?:obrigad[oa]|obrigadinh[oa]|brigad[oa]|valeu)(?: mesmo| por tudo| viu)?|(?:e |era |por enquanto e |por hoje e |ta bom e )?(?:so isso|isso e tudo|so)(?: mesmo)?(?: por (?:hoje|agora|enquanto))?|(?:ja |agora )?pode parar(?: de (?:ouvir|escutar))?|para de (?:me )?(?:ouvir|escutar)|(?:nao )?(?:quero |preciso de |precisa de )?mais nada|nada mais|pode (?:ir|descansar|dispensar)|encerra(?:r)?(?: a)? conversa|tchau|ate (?:mais|logo|depois))';
const TUDO = new RegExp(`^(?:${FIM}(?: e | )?)+$`);
/** nome: "obrigado, Jarvis" também vale. */
export function encerra(frase, nome = '') {
  const n = limpar(nome).replace(/[^a-z0-9 ]/g, ''); let t = limpar(frase).replace(/[,.!]/g, ' ').replace(/\s+/g, ' ').trim();
  if (n) t = t.replace(new RegExp(`^${n} | ${n}$`, 'g'), '').trim();
  return !!t && t !== 'so' && TUDO.test(t);
}
