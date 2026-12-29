# Instalar

Precisa de um computador ligado, no mesmo Wi-Fi dos aparelhos. O notebook serve para testar. Com ele desligado, fechado ou fora de casa, a central para e a câmera não grava.

## 1. Programas

1. [Node.js](https://nodejs.org) 22.13 ou mais novo.
2. [ffmpeg](https://ffmpeg.org/download.html), para a câmera.
3. [Tailscale](https://tailscale.com/download), no computador e nos celulares. É o que deixa abrir a central de fora de casa sem abrir porta no roteador.

## 2. Endereço seguro

No computador, com o Tailscale ligado:

```
tailscale serve --bg 8787
```

Ele mostra um endereço assim: `https://notebook.alguma-coisa.ts.net`. Não use o `tailscale funnel`: ele abre para a internet inteira.

## 3. Ligar a central

1. Copie `.env.exemplo` para `.env` e ponha o endereço do passo 2 em `ORIGEM`. Escolha bem: o Face ID fica preso a ele.
2. Rode `npm install` e depois `npm start`.
3. Guarde o arquivo `dados/chave-mestra.txt` fora do computador (pendrive ou gerenciador de senhas). Sem ele, as gravações não abrem.
4. Abra no celular o link de primeiro acesso que apareceu na tela. Crie o seu acesso e adicione o app à Tela de Início.

Perdeu o celular? No computador, rode `npm run convite-dono`. O link novo derruba o acesso antigo.

## 4. Aparelhos

**TV Samsung.** Descubra o IP na TV (Rede > Status da rede), cadastre e aumente o volume pela central. Aceite o aviso que aparece na tela da TV.

**Mostrar coisas na TV.** Diga "mostra a câmera na televisão", "mostra o gasto de energia na TV" ou "tira da tela". Precisa da TV cadastrada pela conexão direta.

- Na primeira vez, o computador pode perguntar se o Node.js pode usar a rede: permita só em redes privadas.
- Algumas TVs, principalmente as de 2025 em diante, não deixam abrir o navegador por fora. Nesse caso a central mostra um endereço (ex.: `192.168.0.10:8788`). Abra uma vez no navegador da TV e deixe aberto: a página volta a mostrar o que você pedir.

**Ar e geladeira.** Passam pelo [Home Assistant](https://www.home-assistant.io/installation/), gratuito, no mesmo computador (use a versão 2026.12.2 ou mais nova: antes dela há uma falha grave).

1. Instale a integração [LocalThings](https://github.com/mbillow/localthings) e tente achar o ar e a geladeira pelo IP. Nem todo modelo aceita.
2. Se funcionar: crie um token no seu perfil do Home Assistant, ligue em Ajustes > Ligações e cadastre cada aparelho pelo nome dele lá (ex.: `climate.ar_do_quarto`).
3. Se o ar recusar: um emissor infravermelho por cômodo, também pelo Home Assistant. Ele manda, mas não sabe se o ar obedeceu.
4. Se a geladeira recusar: ela continua no app SmartThings. Infravermelho não serve.

**Câmera iCSee.** Teste antes de cadastrar:

```
npm run testar-camera -- 192.168.0.30 admin
```

- Disse FUNCIONOU: cadastre com o jeito que apareceu.
- Só a porta 34567 abriu: instale o [go2rtc](https://github.com/AlexxIT/go2rtc) no computador da central, com um fluxo chamado `camera` apontando para `dvrip://admin:SENHA@IP:34567?channel=0&subtype=0`. No cadastro, ponha o IP do computador e escolha go2rtc.
- Nada abriu: essa câmera não deixa gravar por fora. Só trocando por uma com RTSP.

## 5. Chamar pelo nome

Toque no botão de ondas, ao lado do campo de texto, e em Começar a escutar. Diga "Jarvis", espere o sinal e fale. O nome muda em Ajustes.

- Só funciona com a central aberta na tela. O ideal é o Chrome num notebook ou tablet na sala, com um acesso de **Morador**, porque qualquer pessoa por perto consegue mandar.
- No notebook da central, abra `ORIGEM` no Chrome, nunca `localhost`: o acesso fica preso ao endereço.
- No iPhone a escuta contínua costuma parar. Use a Siri (Ajustes > Siri).

## 6. Nuvem das gravações (opcional)

1. No Cloudflare, crie um bucket R2 **privado**, usado só pela central.
2. Crie um token que só leia e grave nesse bucket e preencha os `R2_` no `.env`.

Custo estimado, gravando só movimento (uns 10% do tempo) e guardando 30 dias: menos de US$ 1 por mês. Contínuo: de US$ 5 a US$ 10. Os primeiros 10 GB são grátis.

## 7. IA e voz (opcional)

- `ANTHROPIC_API_KEY`: entende frases difíceis. Estimativa de US$ 1 a 2 por mês com 40 pedidos por dia. Ponha um teto de gasto na conta; a central também tem o dela (`TETO_HAIKU_USD`).
- `GEMINI_API_KEY`: responde perguntas gerais pela cota grátis do Google. Vem desligado e tem regras de idade e de privacidade: leia [IA.md](IA.md) antes.
- `OPENAI_API_KEY`: transcreve a fala. É o que deixa a voz confiável no iPhone, onde o reconhecimento do navegador falha. Sem ela, use o microfone do teclado.

- `ELEVENLABS_API_KEY`: voz natural nas respostas. O plano grátis da ElevenLabs dá poucos minutos por mês; sem cota, fala a voz local (`bash termux/extras.sh faber`) ou só aparece o texto.

Com essas chaves, o texto do pedido (e o áudio, na transcrição) e o texto das respostas faladas vão para essas empresas. Avise quem mora na casa.

## Rodando no celular (Termux)

Para a central ligar sozinha, veja [termux/LEIAME.md](../termux/LEIAME.md).

Para abrir a central nos outros celulares, o passo 2 não serve (o app do Tailscale para Android não tem o `serve`). Veja [OUTROS-CELULARES.md](OUTROS-CELULARES.md).

Se a TV Samsung pedir permissão toda vez: Configurações > Geral > Gerenciador de dispositivos externos > Gerenciador de conexão de dispositivos > Notificação de acesso > **Somente na primeira vez**.

## Receitas e explicações em bolinhas

Diga "me ensina a fazer um bolo de cenoura". O rosto se divide e as bolinhas montam cada passo. Durante a receita: "próximo", "volta", "repete", "passo 8", "quanto de açúcar?", "marca o tempo", "fecha".

Para ver também na TV, toque em **Ver na TV** ou diga "mostra na TV". Ela acompanha o passo e o cronômetro do celular; "tira da TV" ou "fecha" encerram. Precisa da TV cadastrada pela conexão direta. Se você ficar 10 minutos no mesmo passo, a imagem sai da TV: a receita e o tempo continuam no celular, e um toque em **Ver na TV** traz de volta.

Bolo de cenoura, brigadeiro e omelete funcionam sem internet. Qualquer outra receita, conserto ou explicação precisa da `ANTHROPIC_API_KEY`.

Com a IA ligada, a central guarda o seu jeito de falar: a frase nova que deu certo passa a funcionar na hora, sem IA. Se ela errar, diga "não" logo depois e ela esquece. "Lembra que..." guarda uma anotação sua, e "esquece tudo" apaga as anotações, os jeitos de falar e as conversas guardadas (elas duram 4 horas).
