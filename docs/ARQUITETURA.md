# Arquitetura

```
celular ──(Tailscale, criptografado)──> central no computador de casa
                                          ├─ TV Samsung (rede local)
                                          ├─ Home Assistant ─> ar, geladeira, tomadas, medidores
                                          ├─ câmera ─> corta, vê movimento, CIFRA ─> nuvem R2
                                          └─ IA (só recebe texto e só propõe)
```

## Decisões

| Decisão | Por quê |
|---|---|
| Sem API da SmartThings | Virou paga (US$ 4,99/mês) em 15/12/2026, e a lista de países divulgada pela imprensa não inclui o Brasil |
| Central dentro de casa | A nuvem não alcança TV nem câmera atrás do roteador |
| Home Assistant por baixo, não por cima | Ele fala com centenas de marcas; pessoas, permissões e conversa ficam aqui |
| Regras locais antes da IA | Rápido, grátis e funciona sem internet para o que é da rede de casa |
| Microsoft JARVIS não serviu | É da Microsoft, liga modelos de IA entre si e não controla casa |

## Próximos passos

1. Testar com os aparelhos de verdade.
2. Spotify tocando direto na TV (precisa de conta Premium e de um app no painel do Spotify).
3. Medidor de energia nos ares, para trocar estimativa por número real.
4. Microfone fixo na sala, para chamar sem pegar o celular. Um app de celular não ouve com a tela bloqueada.
