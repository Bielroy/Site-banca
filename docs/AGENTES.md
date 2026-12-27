# Agentes

A central tem um cérebro só. Os agentes são **fichas**: cada uma diz o papel, o jeito de falar e as ferramentas que pode usar. Quando a IA é chamada, só a ficha do agente da vez vai junto. Isso gasta menos e não ocupa memória do celular.

| Agente | Para que serve | Sem a IA ligada |
|---|---|---|
| Casa | Aparelhos, consumo, rotinas, perguntas gerais | Funciona |
| Cozinha | Receitas passo a passo, trocas, quantidades | Bolo de cenoura, brigadeiro e omelete |
| Entretenimento | Filmes, séries, músicas e jogos | Abre apps na TV e acha músicas pelo nome |
| Guia turístico | Destinos, passeios e experiências | Avisa que falta a IA |
| Meteorologista | Tempo e previsão da sua cidade | Funciona |
| Tradutor | Tradução e prática de idiomas | Avisa que falta a IA |

## Como usar

- **Só fale.** "Vai chover hoje?" vai para o Meteorologista, "me indica um filme" vai para o Entretenimento. A escolha é feita aqui mesmo, sem gastar IA.
- **Chame pelo nome.** "Chama o tradutor", "quero falar com o guia turístico". Ele fica na conversa até você dizer "volta para a casa" ou "tchau", ou passar 15 minutos sem falar. "Liga a TV" continua funcionando enquanto isso.
- **"Quais agentes você tem?"** mostra a lista.
- **"Continua de onde paramos"** retoma o que ficou pela metade: um pedido que falhou por falta de internet ou de cota, ou uma receita que você fechou. Vale por 24 horas. Pedido retomado não liga nem desliga nada sem um toque seu.

Conversa simples não precisa de IA: "oi", "bom dia", "tudo bem?", "obrigado", "tchau", "quem é você", "o que você sabe fazer", "que horas são", "que dia é hoje". Se você tiver uma rotina com a frase "boa noite", a rotina vence. Falando de outro jeito, a central tenta adivinhar e pergunta: veja [ENTENDER.md](ENTENDER.md).

## Previsão do tempo

1. Em Ajustes, preencha a **Cidade**. Se existir mais de uma com o mesmo nome, ponha o estado: "Santos SP". Sem o estado, vale a maior. Só cidades do Brasil.
2. Deixe ligado "Pode usar a internet".

Perguntas que funcionam: "vai chover hoje?", "como está o tempo?", "e amanhã?", "previsão da semana", "vai chover no sábado?", "preciso levar guarda-chuva?". Só dono e morador têm esse acesso.

Os dados vêm do [Open-Meteo](https://open-meteo.com/), com licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); a central arredonda e resume. Não precisa de chave, mas é só para uso **não comercial** (automação de casa pode). A resposta mostra o link deles, e essa é uma exigência: não tire. A previsão fica guardada por 30 minutos. Se o serviço falhar, a central usa a última, de até 3 horas, dizendo de que horas ela é; sem isso, diz que não conseguiu.

Não use para alerta de desastre: quem avisa é a Defesa Civil (199).

## Ligar a IA

Ponha `ANTHROPIC_API_KEY` no `.env` e ligue a central de novo. Para usar outro modelo só num agente, preencha por exemplo `MODELO_IA_TRADUTOR`; vazio usa o `MODELO_IA`. Todos dividem a mesma cota diária (`IA_PEDIDOS_POR_DIA`).

O gasto do Claude tem um teto por mês, e perguntas gerais podem ir ao Gemini, que tem cota grátis e vem desligado. Leia [IA.md](IA.md): lá estão as chaves, o teto e o que vai para cada empresa.

## Um agente passa a vez para outro

Se o pedido é de outro, o agente passa a vez. São no máximo 2 trocas por pedido, e ninguém volta para quem já passou. Cada troca é mais uma chamada à IA. Quem recebe não repete o que já foi feito na casa.

Agente nenhum aumenta o acesso de ninguém: criança falando com a Casa ou com o Entretenimento continua com o acesso de criança.

## Se algo der errado

Ajustes > **Como a central está** mostra, por agente, quantos pedidos, ações, trocas e falhas houve desde que ela ligou. Só números e códigos, nunca o que foi dito.

## Para quem programa

- `comum/agentes.js`: as fichas, só dados. `comum/escolha.js`: quem responde. `comum/social.js`: conversa sem IA. `comum/clima.js` e `servidor/clima.js`: tempo. `servidor/tarefas.js`: o que ficou pela metade.
- Toda resposta de `POST /api/conversa` traz:

```json
{ "texto": "...", "agente": { "id": "cozinha", "nome": "Cozinha", "cor": "#c2700a", "objeto": "panela" }, "humor": "feliz" }
```

- `id`: `casa`, `cozinha`, `entretenimento`, `guia`, `meteorologista` ou `tradutor`. `objeto` é um dos objetos pequenos (`MIUDOS`) de `web/formas.js`.
- `humor`: `feliz` (cumprimento, comando confirmado, receita), `duvida` (perguntou ou não entendeu), `atento` (espera confirmação, falhou ou falta algo) ou `neutro`.
- Com receita vêm também `tarefa` e, ao retomar, `passo` (começa em 0). O app avisa em `POST /api/tarefa/passo`, com `{ id, passo }` ou `{ id, fim: true }`.
