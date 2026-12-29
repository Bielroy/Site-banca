# Conversar sem tocar no botão

## Com o app aberto

1. Toque no ícone de ondas, ao lado do campo de texto, e em **Começar a escutar**.
2. Diga "Jarvis" e o pedido. Depois da resposta, continue falando: não precisa repetir o nome.
3. Ficou em silêncio por 8 segundos? Ela dá um sinal baixinho, encerra e volta a esperar só o nome. "Obrigado", "só isso" e "pode parar" encerram na hora.

Tocar no microfone também começa uma conversa. Aí, quando ela acaba, o microfone fecha.

O tempo de silêncio (5 a 20 segundos) e a opção de repetir o nome a cada pedido ficam em **Ajustes > Voz**.

**O aviso em cima da barra diz o que o microfone está fazendo:**

| Aviso | O que é |
|---|---|
| Esperando "Jarvis" | Escuta, mas só reage ao nome |
| Ouvindo você | A próxima frase vale como pedido |
| Microfone em pausa | Ela está falando, e não se escuta |
| Toque para eu poder falar | Já escuta. O navegador só libera a voz dela depois de um toque |
| Toque aqui para eu voltar a escutar | O navegador não deixou abrir o microfone sozinho |

**Para desligar:** toque no ícone de ondas. Se você não desligar, ela volta sozinha ao abrir o app. O X do balão fecha a resposta e a conversa, não a espera pelo nome.

Com a tela apagada ou o app escondido, o navegador corta o microfone. Ela volta quando a tela acende.

## O que pode atrapalhar

- **Outras vozes.** Durante a conversa, o que a TV ou outra pessoa disser pode virar pedido. Diminua o tempo de silêncio ou desligue a opção em Ajustes. Fora da conversa, só o nome abre o microfone para um pedido, venha de quem vier.
- **Bipes.** O Chrome do Android pode tocar um bipe cada vez que recomeça a ouvir. O app não consegue desligar isso.
- **Privacidade.** O navegador pode mandar o que ouve à empresa dele (no Chrome, o Google) para virar texto. A central recebe só o texto do pedido e não guarda áudio.
- **Bateria.** Escutar gasta mais, e a tela fica acesa enquanto a escuta está ligada. Deixe na tomada.

---

# Com a tela apagada ou em outro app

Só no **Android**, com o app **Central da casa** (o APK). O navegador não consegue fazer isso.

> **Ainda não testado num celular de verdade.** O código passou em testes de computador, com um Android de mentira. O reconhecimento, os bipes, a bateria e a tela bloqueada precisam ser conferidos no aparelho.

## Como ligar

1. Abra o app e toque em **Escutar em segundo plano > Começar a escutar**.
2. Libere o microfone e as notificações. Sem a notificação à vista, ela não escuta.
3. A central abre no navegador. Toque em **Autorizar com a digital** e em **Voltar para o app**.

Vem desligada. Só dono e morador podem usar.

## Como parar

- Na notificação "Microfone ligado", toque em **Parar de escutar** ou arraste-a para o lado. Funciona com a tela bloqueada.
- Ou abra o app, na mesma tela onde você ligou.

Para o celular não poder mais pedir nada, toque em **Apagar o acesso deste celular** no app. Se o perdeu, apague em **Ajustes > Escuta em segundo plano**, na central. Vale no pedido seguinte.

## O que esperar

- "Jarvis" e o pedido, e a conversa segue sem repetir o nome, igual ao app aberto. O tempo de silêncio se escolhe na tela da escuta.
- **Só conversa.** Geladeira, mais de 3 aparelhos de uma vez, câmera, receita passo a passo e rotina nova continuam pedindo a tela.
- A central precisa estar ligada. Se ela roda neste celular, deixe também o Termux sem restrição de bateria.

## O que o Android pode impedir

- **Depois de reiniciar o celular, ou se o Android encerrar o app, ela não volta sozinha.** O microfone em segundo plano [só pode começar com o app na tela](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start). Abra o app e ela volta.
- **Economia de bateria.** Alguns fabricantes encerram o app mesmo com a notificação. Em "Ajustes do celular", deixe a bateria **sem restrição**.
- **Um microfone por vez.** Numa ligação, ela solta o microfone e espera. Se outro app estiver gravando, um dos dois [pode receber só silêncio](https://developer.android.com/media/platform/sharing-audio-input). Não use junto com a escuta da tela da central: os dois podem atender o mesmo pedido.
- **Reconhecimento que não foi feito para ficar ligado.** O próprio Android [avisa disso](https://developer.android.com/reference/android/speech/SpeechRecognizer). O app reabre a escuta a cada frase ou silêncio. Entre uma e outra há um instante surdo, e alguns celulares tocam um bipe toda vez. O app não consegue desligar esse bipe.

## Bateria

O microfone, o reconhecimento e o processador ficam acordados o tempo todo. Vai gastar bem mais que um celular parado; quanto, ainda não foi medido. O melhor é um celular que fica na tomada.

## Privacidade

- **Reconhecimento no aparelho primeiro** (Android 12 ou mais novo, se ele tiver português). Se não houver, o app pergunta antes de usar o comum, que pode mandar o que ouve para a empresa dele, em geral o Google, **o tempo todo, inclusive conversa que não é com a central**. Sem o seu "Aceito", não liga.
- O app não guarda áudio nem anota o que ouviu. Para a central vai só o que vem depois do nome, ou durante a conversa aberta.
- A notificação nunca mostra o que foi dito, mas a **resposta sai em voz alta** mesmo com a tela bloqueada. Quem estiver perto pode perguntar da casa e ligar aparelhos com o seu acesso. Avise quem mora ou visita. Num celular que fica na sala, prefira um acesso de Morador.

## Como o acesso funciona

O app nunca vê a sua digital nem a sua sessão. Ele inventa um segredo, mostra à central só um resumo dele, você aprova no navegador com a digital e volta com um código de 5 minutos, que vale uma vez. O código só serve junto com o segredo, que não saiu do app. Em troca, o app recebe um acesso próprio, guardado cifrado com o cofre do Android. Esse acesso só abre a conversa, não vale como o da Siri, e vence com 30 dias sem uso.

"Sair deste celular", na central, não desliga a escuta: pare pela notificação ou apague o acesso.

## A voz da resposta

- Com a chave da ElevenLabs e um acesso que possa usar a voz natural, o app fala com **a voz escolhida em Ajustes > Voz**. A central faz o áudio e entrega; a chave nunca vai para o app. Precisa do app 0.3.0 ou mais novo; o antigo continua com a voz do celular.
- O app só consegue pedir o áudio do que a central **acabou de responder para ele**, por 3 minutos. Não dá para mandar um texto e pedir para falar.
- O áudio toca da memória, sem virar arquivo no app, e o microfone fica fechado enquanto toca.
- Demorou demais, falhou ou a cota acabou: usa a voz local, se instalada. Sem ela, dá um sinal curto e mostra o motivo no aviso. A voz do Google só fala se você escolher isso em Ajustes > Voz, "Se a voz natural falhar".
- A central guarda em disco, cifrado e no máximo 5 MB, o áudio de frases prontas ("TV da sala: ligado."), para não gastar cota de novo. Frase com nome de pessoa ou resposta da IA nunca fica.

## App aberto e escuta ligada ao mesmo tempo

Responde um só. Se a central está aberta na tela deste celular, a escuta de fora passa a frase para ela e fica quieta. Se a tela congelou ou fechou, em até 1,5 segundo a escuta de fora responde sozinha.

## Se só sai a voz do Google

Em Ajustes, Voz, toque em **Testar a ElevenLabs**: ela diz o motivo. O mais comum na conta grátis é a voz ser da biblioteca, que a API recusa nesse plano. Crie uma voz em Voice Design no site deles e salve em My Voices. Para não depender deles, `bash termux/extras.sh` instala uma voz feita no próprio celular; ela entra quando a ElevenLabs falha.
