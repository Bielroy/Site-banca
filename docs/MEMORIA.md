# Memória: o que ela lembra e o que você ensina

Tudo fica em **Ajustes, Memória**. É por pessoa, cifrado e só neste aparelho.

## Janela de contexto

Quanto da conversa ela carrega. Escolha em Ajustes.

| Tamanho | Falas | Por quanto tempo |
| --- | --- | --- |
| Curta | 20 | 4 horas |
| Média (padrão) | 80 | 1 dia |
| Longa | 250 | 7 dias |
| Máxima | 800 | 30 dias |

Com o Claude ligado, janela maior gasta mais, porque a conversa vai junto a cada pergunta. O teto do mês continua valendo.

## Documentos e conversas

Mande PDF, Word, PowerPoint, ODT, texto, HTML, ZIP ou a conversa exportada do ChatGPT, do Claude ou do WhatsApp. Também dá para colar um texto. Até 25 MB por arquivo e 60 documentos.

Depois é só perguntar: "qual a garantia da cafeteira?". Ela responde com a frase do documento e mostra de onde tirou.

- O texto não vai para o Claude nem para o Gemini. No máximo, para o cérebro local, se você ligar um.
- O que está escrito num documento nunca vira ordem para a casa.
- Documento não entra na cópia de segurança: guarde o original.
- PDF que é só foto ela ainda não lê.
- Na dúvida, ela diz que não sabe. No teste daqui, com 18 perguntas sobre 4 arquivos, acertou 15, calou em 3 e não errou nenhuma. Em 11 perguntas sem relação com os arquivos, não usou nenhum deles.

## Anotar, lembrar e listar

- "Lembra que a chave reserva está na gaveta." Depois: "onde está a chave reserva?"
- "Me lembra de tirar o lixo amanhã às 20h." "Põe um timer de 7 minutos."
- "Coloca arroz na lista de compras." "O que falta comprar?"
- "Gastei 32,50 na farmácia." "Quanto gastei esse mês?"
- "Esquece tudo" pergunta antes de apagar.

O lembrete toca com o app aberto ou com a escuta em segundo plano ligada. Se o Android matar o Termux, ele não toca: não use para remédio nem para nada que não possa falhar.

## O modelo de sentido

`modelos/sentido-pt` compara o sentido das frases sem internet (35 MB no disco). Ele abre quando precisa e fecha depois de 20 minutos parado. Aberto, usa algumas centenas de MB de RAM. Para desligar: `SENTIDO=nao` no `.env`. Sem ele, a busca é só por palavras.

## De onde vieram as ideias

LlamaIndex (dividir com cuidado, indexar, buscar), LangGraph (plano, conferência, pergunta antes de agir, retomada) e os cadernos de memória para agentes (janela que desliza, memória de fatos, de episódios e de jeitos de fazer). As ideias foram escritas aqui, sem instalar os pacotes: eles são feitos para outro tipo de programa e trariam muito código de terceiros para dentro de algo que controla a casa e guarda chaves.
