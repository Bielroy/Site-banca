# Quem está falando?

A central pode tentar reconhecer a sua voz para **chamar você pelo nome** e falar no ritmo que você escolheu, mesmo no aparelho de outra pessoa da casa. É só isso.

## O que ela nunca faz

- Não dá nem tira acesso. Vale sempre o acesso de quem entrou naquele aparelho.
- Não troca de pessoa, não vale como digital e não confirma nada.
- Não mostra dados seus a outra pessoa. O máximo que aparece é o nome ou apelido que você escolheu.
- Não anota quem pareceu falar. Em "Quem fez o quê" continua o nome de quem entrou.

Uma gravação da sua voz ou um imitador podem enganar. Por isso o resultado é tratado como palpite, nunca como prova.

## Como ligar

1. O dono liga em **Ajustes > Casa > Reconhecer quem fala**. Vem desligado.
2. Cada pessoa, no **próprio acesso**, abre **Ajustes > Quem está falando > Cadastrar minha voz**, lê o aviso, aceita, confirma com a digital e lê 6 frases curtas. Escolha um lugar quieto, sem TV.
3. Em cada aparelho, marque **Tentar reconhecer neste aparelho**.

Só dono e morador cadastram. Criança, visitante e "só ver" não. A central não sabe a idade de ninguém: não dê acesso de morador a uma criança se ela não deve cadastrar a voz.

## Funciona junto com a escuta?

| Onde | Tocar no microfone e falar | Chamar pelo nome, sem tocar |
|---|---|---|
| Android ou iPhone, com a transcrição ligada (`OPENAI_API_KEY`) | sim: o mesmo som serve para as duas coisas | use antes o botão "Quem está falando?" |
| Android ou iPhone, sem a transcrição | **não** | use antes o botão |
| Computador | sim, e desiste sozinho se atrapalhar | use antes o botão |

**Por que não no Android?** Quem transforma a fala em texto no Chrome do Android é outro programa. As [regras do Android](https://developer.android.com/media/platform/sharing-audio-input) não deixam dois aplicativos comuns usarem o microfone ao mesmo tempo: um deles pode receber só silêncio. E entregar ao reconhecimento um som já gravado [só existe no Chrome de computador](https://caniuse.com/mdn-api_speechrecognition_start_audiotrack). Tentar as duas coisas poderia deixar o Jarvis surdo, então o app nem tenta.

**A saída que funciona em qualquer aparelho:** o botão **Quem está falando?**. A escuta para por uns segundos, você fala uma frase, ela arrisca um nome e volta a escutar. O nome vale por 5 minutos naquele aparelho. Nesse tempo, se outra pessoa falar, ela ainda usa o seu nome. Com "Tentar reconhecer" marcado, também dá para dizer "Jarvis, quem está falando?" e, quando a tela pedir, falar uma frase.

No computador, se o reconhecimento de fala parar de ouvir por causa disso, o app percebe e deixa de tentar. Você pode perder um pedido nessa hora. Para tentar de novo, desmarque e marque a opção.

## O que é guardado

O aparelho calcula 30 números: a "cor" da voz, quanto ela varia e o tom. O som usado nesse cálculo é apagado da memória na hora e não vai para a central. (Se você usa a transcrição, o pedido falado continua indo para ela, como antes.)

- **De quem se cadastrou:** a média das 6 frases, o apelido, o ritmo e a data do aceite. Tudo cifrado, na central.
- **De quem não se cadastrou:** nada. Os números são comparados e jogados fora.
- **Fora da cópia de segurança, de propósito.** Assim, apagar vale de verdade, sem sobrar em cópias de 14 dias. Depois de restaurar uma cópia, é preciso cadastrar de novo.
- Os números nunca aparecem em respostas, registro de falhas ou diagnóstico.

Isso é dado biométrico, sensível pela LGPD. **Para apagar:** Ajustes > Quem está falando > Apagar, sem precisar da digital. Também some com "esquece tudo", quando a pessoa é removida e, para todos, quando o dono desliga. Trocar de celular não apaga.

## Quanto acerta

Teste com **vozes de computador**, sujas de propósito com barulho, eco e tom diferente: 34 vozes que não foram usadas para ajustar os números, 8 frases cada, 3 versões por frase.

| Vozes cadastradas | Acertou | Disse "não sei" (falsa rejeição) | Trocou o nome | Estranho aceito (falsa aceitação) |
|---|---|---|---|---|
| 1 | 65,2% | 34,8% | 0,00% | 1,9% |
| 2 | 63,2% | 36,6% | 0,20% | 4,3% |
| 3 | 61,1% | 38,7% | 0,21% | 5,0% |
| 5 | 58,5% | 41,2% | 0,26% | 6,8% |

Ela prefere dizer "não sei" a errar. **Estes números não valem para a sua família.** Voz de computador varia pouco; gente fica rouca, cansada, animada, e irmãos têm vozes parecidas. Em pessoas de verdade ainda não foi medido, e é provável que erre mais. Outro celular, TV ligada e frases curtas também pioram.

Para medir com gravações de verdade, com autorização de cada pessoa: uma pasta por pessoa, com 6 arquivos `.wav` para cadastrar e mais alguns para testar.

    node testes/medir-voz.js caminho/da/pasta

Sem a pasta, ele repete o teste acima (precisa do `espeak-ng`; com o `ffmpeg` que tem `flite`, usa mais 4 vozes). Apague as gravações depois.

## Peso no aparelho

Para 4 segundos de fala, no Chromium: 14 ms no computador, cerca de 60 ms com o processador 4 vezes mais lento e cerca de 90 ms com 6 vezes. A conta usa por volta de 1 MB por um instante, além do som gravado. Só roda quando você fala e nunca fica de fundo. Num celular antigo de verdade, não foi medido.
