# Arquitetura

```
celular ──(Tailscale, criptografado)──> central no computador de casa
                                          ├─ TV Samsung (rede local)
                                          ├─ Home Assistant ─> ar, geladeira, tomadas, medidores
                                          ├─ câmera ─> corta, vê movimento, CIFRA ─> nuvem R2
                                          ├─ costumes (conta local) ─> sugestões
                                          └─ IA (só propõe) ─> pesquisa na internet
```

## Decisões

| Decisão | Por quê |
|---|---|
| Sem API da SmartThings | Virou paga (US$ 4,99/mês) em 15/12/2026, e a lista de países divulgada pela imprensa não inclui o Brasil |
| Central dentro de casa | A nuvem não alcança TV nem câmera atrás do roteador |
| Semelhança por conta (TF-IDF), não modelo de IA | Cabe num celular antigo, não baixa nada e dá para explicar cada palpite |
| Home Assistant por baixo, não por cima | Ele fala com centenas de marcas; pessoas, permissões e conversa ficam aqui |
| Regras locais antes da IA | Rápido, grátis e funciona sem internet para o que é da rede de casa |
| Escuta em segundo plano num app Android à parte | O navegador perde o microfone com a tela apagada. O app usa um serviço com notificação e o reconhecimento do próprio Android, sem pagar nem baixar modelo |
| Microsoft JARVIS não serviu | É da Microsoft, liga modelos de IA entre si e não controla casa |

## Como ela aprende

1. **Anota** (`servidor/habitos.js`): a cada leitura, se um aparelho ligou, desligou ou a porta da geladeira abriu, guarda o aparelho e a hora. Vale também para o controle remoto. Não guarda quem foi. Câmera fica de fora.
2. **Faz a conta** (`comum/aprender.js`): procura horários que se repetem, um aparelho que puxa o outro e rotinas que a família desfaz. Precisa de pelo menos 5 dias (3, no fim de semana). O que é antigo pesa metade a cada 14 dias. Hora com a central desligada não conta contra.
3. **Avisa** de aparelho esquecido ligado, porta aberta e gasto fora do normal.
4. **Sugere, nunca age.** "Criar rotina" abre o rascunho para revisar. "Não quero" esconde por 60 dias e deixa a régua mais exigente para aquele tipo.
5. **IA, se o dono pedir** (`Analisar com a IA`, ou uma vez por semana): recebe o resumo e pode pesquisar na internet.

É estatística simples, não um modelo de IA treinado do zero: uma casa gera dados de menos para isso, e assim roda até num Raspberry e dá para explicar cada sugestão.

## Banco

As tabelas mudam por uma lista de migrações em `servidor/banco.js`, cada uma numa transação e com cópia antes. Para mudar uma tabela, acrescente uma migração no fim; nunca edite as que já saíram. Vários passos que só fazem sentido juntos vão em `db.transacao`.

## Próximos passos

1. Testar com os aparelhos de verdade.
2. Spotify tocando direto na TV (precisa de conta Premium e de um app no painel do Spotify).
3. Medidor de energia nos ares, para trocar estimativa por número real.
4. Conferir a [escuta com a tela apagada](ESCUTA.md) num celular de verdade.
5. Microfone fixo na sala, para chamar sem depender do celular.
