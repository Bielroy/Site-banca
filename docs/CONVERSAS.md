# Perguntas do dia a dia, sem IA

A central traz 344 respostas prontas em `livros/conversas/`. Respondem na hora, sem internet e sem gastar IA.

**Não é treino.** Nenhum modelo aprendeu com os dados: a central procura a pergunta parecida e lê a resposta dela.

## A ordem

1. Ordens da casa, contas, tempo e receitas.
2. O que você ensinou. Vale mais que qualquer resposta pronta.
3. As perguntas do dia a dia.
4. O que já leu, a Wikipédia e, por último, a IA.

## Como acha

- A pergunta vira um jeito curto: "qual é a melhor maneira de remover" e "como eu faço pra tirar" ficam iguais.
- Toda palavra que importa tem de existir no assunto: "pneu de moto" não cai em "pneu do carro".
- O modelo de sentido escolhe a mais próxima. Sem ele, só responde quando um único assunto serve.
- Na dúvida, não responde, e a pergunta segue adiante.

Se estiver errada, diga "tá errado": ela não repete para você. Para ensinar a certa, use Ajustes, "O que aprendi". Para desligar tudo: `PERGUNTAS_PRONTAS=nao` no `.env`.

Para acrescentar: edite `perguntas.json` (`p` são os jeitos de perguntar, `r` a resposta, `x` palavras extras) e rode `node modelos/gerar-perguntas.mjs`.

De onde vieram e a licença: `livros/conversas/LEIAME.md`.
