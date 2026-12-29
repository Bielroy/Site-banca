# Perguntas do dia a dia

`perguntas.json`: 344 respostas curtas (casa, limpeza, plantas, bichos, carro, ciência, "qual a diferença") para 1.036 jeitos de perguntar. `perguntas.bin` são os pontos de cada pergunta para o modelo de sentido; refaça com `node modelos/gerar-perguntas.mjs`.

## De onde veio

As perguntas e a escolha dos assuntos vieram de dois conjuntos de dados:

- **Canarim-Instruct-PTBR-Dataset**, de Maicon Domingues (`dominguesm/Canarim-Instruct-PTBR-Dataset`, Hugging Face). Licença **CC BY-NC 4.0**.
- **UltrachatBR**, de Garcia e outros, 2023 (`recogna-nlp/UltrachatBR`, Hugging Face, DOI 10.57967/hf/1433). Licença MIT. Tradução automática do UltraChat.

**As respostas foram reescritas.** Os originais foram traduzidos por máquina e trazem erros (trocam "vareta do óleo" por "tapete", dizem que a água ferve a mais graus na montanha). Cada assunto foi lido e refeito com palavras próprias, no jeito do Brasil. A revisão foi feita por uma IA, não por especialistas: pode haver erro.

**Esta pasta segue a CC BY-NC 4.0, não a licença do resto do projeto: não a use para fins comerciais.**

Ficaram de fora: remédio e diagnóstico, lei e dinheiro, política e religião, preços e tudo o que muda com o tempo.
