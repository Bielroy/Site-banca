# Central da casa

Seu Jarvis de casa, que aprende os costumes e sugere rotinas: aparelhos, conversa em português, gasto de energia, câmera e níveis de acesso, num app que abre no celular. Roda num computador **dentro de casa**; a nuvem só guarda as gravações, já cifradas.

- Experimentar sem mexer em nada: `npm install` e `npm run demo`
- Instalar de verdade: [docs/INSTALAR.md](docs/INSTALAR.md)
- Como foi pensado: [docs/ARQUITETURA.md](docs/ARQUITETURA.md)
- Agentes (Cozinha, Meteorologista, Tradutor...): [docs/AGENTES.md](docs/AGENTES.md)
- Como ela entende o que você fala, e a pesquisa: [docs/ENTENDER.md](docs/ENTENDER.md)
- As duas IAs, o teto de gasto e as chaves: [docs/IA.md](docs/IA.md)
- Conversar sem tocar no botão, com o app aberto ou a tela apagada: [docs/ESCUTA.md](docs/ESCUTA.md)
- Reconhecer quem está falando: [docs/VOZ-DE-QUEM.md](docs/VOZ-DE-QUEM.md)
- Segurança: [docs/SEGURANCA.md](docs/SEGURANCA.md)
- Testes: `npm test` (o da câmera precisa do ffmpeg)

| Pasta | O que tem |
|---|---|
| `comum/` | Regras de permissão, catálogo de modelos e entendimento das frases |
| `comum/exemplos.js` | O que a central reconhece por semelhança. É aqui que se ensina um jeito novo de falar |
| `servidor/` | Login, cofre, aparelhos, câmera, IA e nuvem |
| `servidor/conexoes/` | Um arquivo por tipo de conexão. Marca nova entra aqui |
| `web/` | O app do celular |
| `android/` | App Android: escuta em segundo plano e demonstração. `montar.sh` gera o APK |
| `demonstracao/` | Versão de brinquedo, só no navegador |

Memória, documentos, lembretes e janela de contexto: [docs/MEMORIA.md](docs/MEMORIA.md).

Formas moldadas na hora: [docs/FORMAS.md](docs/FORMAS.md).

Receitas: [docs/RECEITAS.md](docs/RECEITAS.md). As de `livros/brasil.json` têm condição própria: só uso sem fins lucrativos, com a fonte ([livros/LEIAME.md](livros/LEIAME.md)).
- [Perguntas do dia a dia, sem IA](docs/CONVERSAS.md)
- [Papo e como ensinar](docs/PAPO.md)

## Código aberto

Licença MIT (arquivo `LICENSE`). Contribuições são bem-vindas. Nunca envie o seu `.env`, a pasta `dados/` nem fotos ou gravações da sua casa. Achou uma falha de segurança? Avise em particular (Security → Report a vulnerability) antes de abrir uma issue.
