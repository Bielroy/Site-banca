# As duas IAs: Claude e Gemini

Tudo aqui é opcional. Sem chave nenhuma, os comandos da casa, o tempo, as contas e a Wikipédia continuam funcionando.

| | Claude Haiku 5.5 | Gemini |
|---|---|---|
| Custa | Pago por uso, sem cota grátis | Tem cota grátis, com limite por minuto e por dia |
| Serve para | Pedidos da casa e coisas complexas | Perguntas gerais e simples |
| Vê a casa | O que o pedido precisar | Nunca |
| Vem | Ligado quando há chave | **Desligado**, mesmo com chave |

## Quem responde

1. **Regras da central**, sempre primeiro. De graça e na hora.
2. **Simples e geral** ("quantos planetas existem?") → Gemini, se nem a base, nem o que ela aprendeu, nem a Wikipédia souberem. Se ele falhar ou a cota acabar → Claude, se ainda houver teto.
3. **Complexo** (receita nova, roteiro, comparação, vários passos, texto longo, notícia) → Claude. Se o teto acabar ou ele falhar → Gemini, se a pergunta for geral.
4. **Da casa ou de alguém** → só o Claude. Sem teto, a central responde o que souber sozinha e avisa.

A central escolhe sozinha, sem gastar IA. Cada uma tenta uma vez só. Se algo já foi feito na casa, a outra não entra: nada se repete.

Com uma chave só, ela usa só essa.

## O teto do Claude

`TETO_HAIKU_USD=1` quer dizer no máximo 1 dólar por mês. Zero desliga o Claude. Se a conta da Anthropic ficar sem saldo, a central espera uma hora antes de tentar de novo; até lá, a pergunta geral vai ao Gemini, se ele estiver ligado, e a casa segue nos comandos.

- A conta usa os números que a Anthropic manda em cada resposta. Antes de cada chamada, a central separa o máximo que ela pode custar. Se não couber, não chama. Por isso ela pode parar um pouquinho antes do teto.
- Se a resposta não chegar, o máximo continua contado, porque pode ter sido cobrado.
- Preços usados, conferidos em 27/12/2026: US$ 0,10 por milhão de tokens de entrada e US$ 0,50 de saída (5 vezes mais se um pedido passar de 100 mil tokens), e US$ 0,01 por pesquisa na internet. Os preços ficam em `servidor/gasto.js`; se a [tabela oficial](https://platform.claude.com/docs/en/about-claude/pricing) mudar, é preciso atualizar lá.
- Vale para tudo que usa o Claude, inclusive a análise dos costumes e outro modelo que você escolher. Modelo que a central não conhece conta como o mais caro.
- Conta a partir desta versão, pelo mês do relógio do celular. Uma pesquisa que traga páginas enormes ainda pode passar um pouco do previsto.

**Ponha também um limite na conta da Anthropic.** É a trava que vale mesmo se a central errar: [Spend limits](https://platform.claude.com/spending/spend-limits).

## Antes de ligar o Gemini, leia

Na cota grátis, os [termos do Google](https://ai.google.dev/gemini-api/terms) (de 23/03/2026) dizem que:

- o Google usa o que você manda, e o que ele responde, para melhorar os produtos dele. **Pessoas podem ler.** Eles pedem para não mandar nada pessoal ou confidencial;
- quem usa precisa ter **18 anos ou mais**, e o serviço não pode ser voltado para menores nem provavelmente usado por eles;
- o uso é para quem desenvolve, com fim profissional ou de negócio, e **não para consumo**. Uma assistente de casa pode não se encaixar. Quem decide se aceita é você.

O que a central faz:

- Vem desligado. Só liga com `GEMINI_LIGADO=sim`. Ao escrever isso, você está dizendo que leu os termos e que só adultos usam.
- Só atende **dono e morador**. Nunca criança, visitante ou "Só ver".
- Se existir um acesso de **criança** valendo, o Gemini fica fora para todo mundo.
- Só manda a pergunta, o papel do agente (cozinha, tradutor...) e o que o próprio Gemini já respondeu antes. Não manda nome, aparelho, consumo, costume, anotação, cidade nem conversa da casa, e ele não recebe ferramenta da casa.
- Pergunta com nome de quem tem acesso, nome de aparelho ou cômodo, "minha mãe", "tô gripado", dívida, senha, código do alarme, onde fica a chave, telefone ou e-mail não vai. Afirmação solta ("a empregada vem na quarta") também não: só sai o que parece pergunta ou pedido. Na dúvida, segura. O preço é barrar pergunta inocente, como "qual a velocidade da luz".
- Pede para o Google não guardar a conversa. Isso não muda o uso descrito acima.

**O filtro não é perfeito.** Ele reconhece palavras, não o sentido. Um apelido que não está cadastrado, por exemplo, pode passar. Não conte segredo.

Se você ligar o faturamento no projeto do Google, os termos passam a ser os do serviço pago (não usam as conversas para melhorar produtos), mas o Gemini **passa a cobrar**, e o teto daqui não conta o gasto dele.

## Criar as chaves

Chave é como senha. **Nunca mande no chat, em foto ou por mensagem.** Ela vai direto do site para o arquivo `.env`.

**Claude**

1. Entre em [platform.claude.com](https://platform.claude.com/) e crie a conta. Ela precisa de forma de pagamento.
2. Ponha um limite de gasto em [Spend limits](https://platform.claude.com/spending/spend-limits).
3. Em [API keys](https://platform.claude.com/keys/api-keys), toque em **Create key** e copie. Se escolher uma validade, a chave para de funcionar nessa data.

**Gemini**

1. Entre em [aistudio.google.com/apikey](https://aistudio.google.com/apikey) com uma conta Google de adulto e leia os termos.
2. Crie a chave e copie. Não ligue o faturamento se quiser só a cota grátis.
3. Se aparecer **Verification needed**, siga o link: o Google pede para confirmar pelo celular.

Os seus limites grátis aparecem em [aistudio.google.com/rate-limit](https://aistudio.google.com/rate-limit). O Google não publica o número para este modelo.

## Pôr no Termux

1. Abra o Termux, entre na pasta da central e abra o arquivo: `nano .env` (se faltar o nano: `pkg install nano`).
2. Preencha as linhas. Para colar, segure o dedo na tela:

   ```
   ANTHROPIC_API_KEY=
   TETO_HAIKU_USD=1
   GEMINI_API_KEY=
   GEMINI_LIGADO=sim
   ```

3. Salve com Ctrl+O e Enter, e saia com Ctrl+X.
4. Deixe o arquivo só para você: `chmod 600 .env`
5. Ligue de novo: `bash termux/ligar.sh reiniciar`

Se uma chave vazar, apague no site e crie outra.

## Conferir

Ajustes > **Como a central está** > **IA neste mês** (só o dono vê): quantas vezes cada uma respondeu e falhou, quem respondeu por último, quanto o Claude gastou e quanto falta. Só números, nunca o que foi dito.

| Aparece | O que fazer |
|---|---|
| desligado no .env | Falta `GEMINI_LIGADO=sim` |
| fora: há acesso de criança | É de propósito, pelos termos do Google |
| cota grátis acabou por enquanto | A central espera de 1 a 30 minutos e tenta de novo |
| chave recusada | Confira `GEMINI_API_KEY`. Ela tenta de novo em uma hora, ou quando você reiniciar |
| projeto recusado pelo Google | Entre em [aistudio.google.com](https://aistudio.google.com/) e veja se ele pede verificação |
| demorando demais, serviço com problema, sem internet | Ela descansa alguns segundos ou minutos e volta sozinha |
| `http_401` ou `http_403` em Falhas | Chave errada, vencida ou projeto sem verificação |
| `http_404` no Gemini | O modelo mudou de nome. Veja [os modelos](https://ai.google.dev/gemini-api/docs/pricing) e ponha em `MODELO_GEMINI` um com entrada e saída grátis |

## Qual modelo do Gemini

Conferido em 28/12/2026 na documentação do Google. Os dois têm entrada e saída grátis e cada um tem a própria cota:

- `gemini-3.5-flash-lite`, o mais rápido deles, para pergunta curta. Espera no máximo 6 segundos.
- `gemini-helium`, que pensa melhor, para receita e comparação. Espera no máximo 12 segundos.

Se um recusar (sumiu, sem cota ou com defeito), o outro tenta. Outro modelo em `MODELO_GEMINI`, no `.env`, passa na frente dos dois. `gemini-helium` ali vale como vazio, porque vinha escrito no arquivo de exemplo.

## Para quem programa

- `comum/roteador.js` classifica a frase; `ia.rota()` dá a ordem; `servidor/gasto.js` cuida do teto; `servidor/provedores.js` fala com cada empresa.
- `ia.chamar()` é só do Claude. `ia.geral()` é só do Gemini e confere a frase de novo com os nomes do banco antes de sair. `MODELO_IA=gemini:...` é recusado.
- O Gemini usa a [API Interactions](https://ai.google.dev/gemini-api/docs/interactions-overview) com `store: false`. O erro do Google pode vir como objeto ou como lista; só o código é guardado, nunca a mensagem.
- **Resposta aos poucos (streaming):** a API oferece (`stream: true`), mas não foi usada. A resposta tem uma ou duas frases, e falar antes do fim exigiria conferir pela metade o que hoje é conferido inteiro (resposta cortada, receita, nome de alguém). O mesmo vale para o áudio em fluxo da ElevenLabs: hoje a fala vai por frases, e a primeira sai enquanto a segunda é feita.
