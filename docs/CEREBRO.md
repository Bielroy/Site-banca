# Aprender sozinho e o cérebro local

O Jarvis não treina um modelo novo. Ele **lê, guarda e consulta**, e assim passa a saber o que não sabia.

1. Você pergunta algo que ele não sabe.
2. Ele procura na Wikipédia e lê o artigo inteiro.
3. Se a resposta está escrita com clareza, ele responde. Com o cérebro local ligado, um modelo de linguagem lê os trechos e entende o que a conta simples não pega.
4. Guarda a resposta, com a fonte. Da próxima vez sai na hora, sem internet, sem Gemini e com o computador desligado.

A cada meia hora ele estuda até 4 coisas da lista "Não soube responder" e dos assuntos em volta. No máximo 60 pedidos à Wikipédia por dia. Também dá para pedir: "estuda sobre Marte". "Isso está errado" apaga a resposta, e ele não repete.

Tudo fica em Ajustes > **O que aprendi**: ver, corrigir, apagar e desligar.

## O que sai de casa

Só o assunto ("luas Marte"), para a Wikipédia. O cérebro local roda na sua rede: a pergunta e os trechos não vão para empresa nenhuma.

O filtro segura o que parece ser da casa ou de alguém, pela palavra e pela forma ("quando o encanador vem"). **Ele não é perfeito.** Numa leva de 20 perguntas inventadas só para furá-lo, 9 passaram, como "quantos ovos sobraram". O mesmo filtro vale para o Gemini, que receberia a frase inteira. Quem não quer esse risco deixa `GEMINI_LIGADO=nao`.

## Ligar o cérebro local no notebook (Windows)

1. No PowerShell: `winget install llama.cpp`. Feche e abra o PowerShell.
2. Rode, trocando `SUA-CHAVE` por uma senha inventada só para isto, com 12 letras e números ou mais. Na primeira vez ele baixa uns 3 GB:

   ```
   llama-server -hf unsloth/gemma-4-E2B-it-GGUF:Q4_K_M --no-mmproj --host 0.0.0.0 --port 8791 --api-key SUA-CHAVE -c 4096 -np 1 -fa on -ctk q8_0 -ctv q8_0 -cram 0 --no-repack --sleep-idle-seconds 300
   ```

3. Se o Windows perguntar, libere só em **Redes privadas**.
4. Descubra o endereço do notebook: `ipconfig`, linha **Endereço IPv4** (algo como 192.168.0.15).
5. No `.env` da central, no Termux: `CEREBRO_URL=http://192.168.0.15:8791` e `CEREBRO_CHAVE=SUA-CHAVE`. Religue: `bash termux/ligar.sh reiniciar`.

Só funciona com os dois no mesmo Wi-Fi. A chave viaja sem cifra dentro dessa rede: não use uma senha sua de outro lugar. Fechou a janela, o cérebro desliga e a central segue com o que já aprendeu.

## Por que gasta pouca memória

Medido num computador de 2 núcleos, em 28/12/2026:

| Gemma 3 4B | Memória |
|---|---|
| Do jeito padrão, com 32 mil de contexto | 6,2 GB |
| Contexto de 4 mil e conversa em 8 bits | 5,1 GB |
| E sem a segunda cópia dos pesos (`--no-repack`) | 2,7 GB, escrevendo uns 10% mais devagar |

O Gemma 4 E2B com as mesmas opções usa 3,2 GB acordado e 0,15 GB dormindo (`--sleep-idle-seconds`), e acorda em menos de 2 segundos. Em 2 núcleos ele lê 100 tokens por segundo e escreve 8. O Gemma 3 4B lê só 27 e quase sempre demorou demais.

O contexto pode ser curto porque o modelo não recebe o artigo inteiro: o mapa de pontos entrega só os 5 melhores trechos. O próprio mapa também encolheu, com 3 bytes por traço: mil perguntas foram de 8,2 MB para 1,1 MB. O texto dos artigos fica no disco.

## O quanto ele acerta

Artigos reais da Wikipédia em português. As perguntas foram escritas por quem programou.

| 28 perguntas nunca vistas (23 com resposta, 5 armadilhas) | Com o Gemma 4 E2B |
|---|---|
| Certas | 10 |
| Disse que não sabe | 10 |
| Erradas | 3 |
| Armadilhas em que caiu | 0 de 5 |

Sem o cérebro local, as regras sozinhas responderam entre 2 e 10 de 28 em três outras listas, sem erro. Nessas listas as regras já tinham sido ajustadas, então o acerto de verdade pode ser menor. A primeira resposta levou uns 5 segundos; a segunda, 4 milésimos.

## Para quem programa

- `comum/compacto.js`: o mapa de pontos. `comum/leitor.js`: acha a frase que responde e confere o tipo da resposta.
- `servidor/saber.js`: artigos por pessoa, cifrados, fora da cópia de segurança. `servidor/estudo.js`: o que ler e quando. `servidor/cerebro.js`: fala com qualquer servidor no formato `/v1/chat/completions`, só em endereço da rede de casa.
- O modelo não recebe ferramenta nenhuma. Número ou nome que não esteja nos trechos derruba a resposta.
