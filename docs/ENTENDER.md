# Como a central entende o que você fala

Tudo aqui funciona **sem chave de IA**. A ordem é esta:

1. **Regras.** "Liga a TV", "vai chover hoje?". Certeiras e na hora.
2. **Semelhança.** Se as regras não entendem, ela compara a sua frase com umas 7 mil frases de exemplo e pega a mais perto. É como um mapa: cada frase é um ponto, e as que querem dizer a mesma coisa ficam próximas. Aguenta gíria, sinônimo e letra trocada.
3. **IA**, se você tiver ligado uma chave. Qual delas responde está em [IA.md](IA.md).

## "Você quis dizer?"

- "Tá um breu na cozinha" → *Você quis dizer "Liga Luz da cozinha"?* Toque no botão ou diga "sim". Com mais de uma opção, diga "a primeira", "a do quarto" ou toque.
- **Aparelho nunca liga por palpite.** Ela sempre pergunta. Perguntas ("cai água hoje?") ela responde direto quando tem certeza.
- **Ela aprende com o seu "sim".** Da próxima vez, a mesma frase vai direto. Vale só para você. Pedido que muda conforme o dia, como esfriar mais um grau, continua perguntando.
- Errou? Diga "não era isso" logo em seguida e ela desaprende.
- "Que frases você aprendeu comigo?", "esquece essa frase", "esquece os jeitos que aprendeu".

## Perguntas que juntam o que ela sabe

"Vale a pena ligar o ar agora?", "quanto custa deixar o ar ligado 8 horas?", "posso estender roupa?", "abro a janela?", "esqueci algo ligado?", "o que está gastando energia agora?", "quanto vai dar a conta?", "me dá um resumo do dia".

Ela usa o tempo da sua cidade, os aparelhos, o consumo e as rotinas. O que não souber, ela diz. Gasto é **estimativa** pela potência cadastrada, e a previsão da conta cobre só os aparelhos cadastrados.

## Contas e pesquisa

- **Contas** são feitas aqui dentro: "quanto é 15% de 230?", "raiz de 144".
- **"Quem foi", "o que é", "onde fica", "quando nasceu"**: ela procura na Wikipédia em português e lê o começo do artigo, com o link. Só dono e morador, e só com "Pode usar a internet" ligado. Se não achar um artigo que case com o que você pediu, ela diz e oferece um botão de busca.
- Ela **não** diz quem ocupa um cargo hoje (presidente, técnico), porque isso muda, nem cotação ou notícia.

A Wikipédia é gratuita, mas pede educação: a central faz uma pesquisa por vez, no máximo 200 por dia, guarda a resposta por 24 horas e para quando eles pedem. Eles também pedem um contato no nome do programa: preencha `CONTATO_WIKIPEDIA` no `.env` com um e-mail ou site seu. O texto é [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br); a resposta mostra o artigo e a licença. Não tire.

## O quanto ela acerta

Medido com 259 frases escritas para o teste. 118 delas, depois de trocar gíria e sinônimo, já eram iguais a algum exemplo e ficaram fora da conta. Nas outras 141:

| | Resultado |
|---|---|
| Pedidos que ela faz (98) | 82 na primeira medida e 83 agora: entendeu. 4 apareceram como segunda opção, 3 errou, 8 disse que não entendeu |
| Assunto que não é com ela (28) | nenhum virou pedido errado |
| Frases com "não" (15) | nenhuma virou comando |

Leia com cuidado: as frases foram inventadas por quem programou, imitando fala e erro de voz. **Não são gravações da sua casa**, então o acerto de verdade pode ser menor. O teste roda de novo com `node --test testes/semelhanca.test.js`.

Custo: uns 2 MB de memória depois de pronto e bem menos de 1 milésimo de segundo por frase, num computador. A montagem leva cerca de 0,15 segundo no computador e acontece uma vez, 5 segundos depois de ligar. No celular antigo será mais lento; ainda não foi medido.

## Para quem programa

- `comum/exemplos.js`: os moldes, só texto. `(a|b)` escolhe um, `[a|b]` pode faltar. Para ensinar um jeito novo, acrescente um molde e rode o teste. **Não copie frases da lista PROVA** de `testes/frases.js` para a base, senão a medida perde o valor.
- `comum/semelhanca.js`: o índice (TF-IDF de palavras, pares e pedaços de 3 letras, com cosseno) e os limiares. `comum/palpite.js`: do palpite à frase pronta; só oferece o que as regras executam e a pessoa pode pedir.
- `comum/cruzar.js`, `comum/conta.js` (sem `eval`), `comum/pergunta.js`, `servidor/pesquisa.js`, `servidor/frases.js`.
