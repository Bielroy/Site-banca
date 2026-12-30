# Modelos que vêm com a central

## sentido-pt

Transforma uma frase num ponto entre 384 direções. Frases com o mesmo sentido caem perto, mesmo com outras palavras.
Serve para reconhecer a mesma pergunta dita de outro jeito e para achar o trecho certo nos seus documentos. Não escreve nada e não fala com a internet.

- Base: `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`, na versão ONNX de 8 bits de `Xenova/paraphrase-multilingual-MiniLM-L12-v2`. Licença Apache 2.0.
- O que mudei: o vocabulário caiu de 250 mil para 32 mil pedaços, só os que aparecem em português (contados em 153 mil textos da Wikipédia). O arquivo foi de 118 MB para 35 MB. Nas frases de teste, as notas ficaram iguais às do original.
- Para desligar: `SENTIDO=nao` no arquivo `.env`.

## pedidos.bin e pedidos.json

Os pontos das frases de treino do **MASSIVE** em português de Portugal, com o tipo de cada pedido (ligar luz, ver a lista, previsão do tempo...).
Quando as regras não entendem, a central procura as frases mais parecidas e pergunta "você quis dizer...?". Ela não age sozinha.

- Fonte: MASSIVE 1.1, da Amazon, https://github.com/alexa/massive, licença CC BY 4.0. Vai só a parte de treino, já em pontos, sem o texto.
- Para refazer: `node modelos/gerar-pedidos.mjs caminho/para/pt-PT.jsonl`.
