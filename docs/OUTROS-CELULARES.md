# Abrir nos outros celulares, com a central no Termux

> **Ainda não testado num celular de verdade.** O programa foi testado num computador, com um certificado de teste, uma central de verdade e uma digital simulada. Faltam os itens da lista "O que falta conferir". Se algo não fechar, o caminho seguro que já existe é rodar a central num computador ([INSTALAR.md](INSTALAR.md)).

## Por que não é só ligar o Tailscale

A digital (passkey) só funciona em endereço `https` com nome. Num computador, o `tailscale serve` cria esse endereço. No Android ele não existe: o Tailscale [não tem linha de comando no Android](https://tailscale.com/docs/reference/tailscale-cli), e o serve [só repassa para a própria máquina](https://tailscale.com/docs/reference/tailscale-cli/serve), então outro computador também não resolve.

## Como fica

```
outro celular ──(Tailscale)──> 100.x.y.z:8443, termux/acesso.js ──> 127.0.0.1:8787, central
```

- O nome (ex.: `meu-nome.duckdns.org`) é público, mas aponta para um endereço `100.x`, que só existe dentro do seu Tailscale. Nada é aberto no roteador.
- O certificado vem do Let's Encrypt pelo DNS, um jeito feito também para [servidor que não está na internet](https://letsencrypt.org/docs/challenge-types/).
- `termux/acesso.js` só escuta no endereço `100.x`, recusa quem não vem dessa faixa e não muda nenhuma permissão: a entrada continua sendo a digital.

## Passo a passo

**1. Tailscale.** Instale o app oficial neste celular e nos outros. Neste, anote o endereço `100.x.y.z`. Em Configurações do Android, deixe o Tailscale sem restrição de bateria.

**2. Um nome.** Crie uma conta em [duckdns.org](https://www.duckdns.org), só para isto, e um nome que não diga quem você é nem onde mora: ele [fica numa lista pública de certificados](https://tailscale.com/docs/how-to/set-up-https-certificates). No campo do IP, ponha o `100.x.y.z` e salve.

Tem domínio próprio? Também serve, com `ACESSO_DNS` e as variáveis do seu provedor ([lista](https://go-acme.github.io/lego/dns/)). Não use o domínio de uma loja ou empresa: a chave guardada no celular poderia mexer no DNS dela.

**3. A chave do DuckDNS**, num arquivo fora do projeto. Cole a chave, aperte Enter e depois Ctrl+D:

```
pkg install lego
(umask 077; cat > ~/.duckdns)
```

O `lego` vem do repositório oficial do Termux. Precisa ser a versão 5 ou mais nova (`lego --version`).

**4. O `.env`:**

```
ORIGEM=https://meu-nome.duckdns.org:8443
ACESSO_IP=100.x.y.z
DUCKDNS_TOKEN_FILE=/data/data/com.termux/files/home/.duckdns
```

O `:8443` é obrigatório: o Android não deixa um app comum usar portas abaixo de 1024.

**5. Certificado e central:**

```
node termux/acesso.js certificado
bash termux/ligar.sh reiniciar
npm run convite-dono
```

O primeiro comando pode perguntar se você aceita os termos do Let's Encrypt. Leva até uns minutos.

**6. Entrar de novo.** Mudar `ORIGEM` invalida as digitais antigas. Abra o link do `convite-dono` neste celular. Depois, em Ajustes, remova as outras pessoas e convide cada uma outra vez.

Daqui em diante, neste celular também se usa o endereço novo, nunca `localhost`, e com o Tailscale ligado. Para voltar atrás: `ORIGEM=http://localhost:8787`, `ACESSO_IP=` vazio, reiniciar e `npm run convite-dono`.

## Quem mais entra

Cada pessoa precisa do Tailscale. Convide para a sua rede ou, melhor, [compartilhe só este celular](https://tailscale.com/docs/features/sharing): a pessoa não vê os outros aparelhos. Se o endereço que aparecer para ela não for o mesmo `100.x.y.z`, o compartilhamento não serve para ela; convide para a rede.

A regra padrão do Tailscale libera todas as portas. Para liberar só a da central, em Access controls, troque a regra que permite tudo por esta (se você usa o Tailscale para outras coisas, acrescente as regras delas, senão param):

```json
{ "src": ["autogroup:member", "autogroup:shared"], "dst": ["100.x.y.z"], "ip": ["tcp:8443"] }
```

## Se não abrir

| O que aparece | O que é |
|---|---|
| `esperando o Tailscale ligar` em `dados/central.log` | Tailscale desligado neste celular, ou `ACESSO_IP` errado |
| `sem certificado` no registro | Refaça o passo 5 |
| O nome não é encontrado | O roteador ou a operadora pode [bloquear nomes que apontam para `100.x`](https://tailscale.com/docs/reference/faq/dns-rebinding). No painel do Tailscale, em DNS, ponha um servidor público e ligue "Override DNS servers" |
| "A central está desligada" | O acesso funciona; a central não. Veja `dados/central.log` |
| Certificado vencido | A central tenta renovar todo dia. Rode `node termux/acesso.js certificado` para ver o erro |

## O que falta conferir em aparelho real

1. O Android entregar ao Termux as conexões que chegam pelo Tailscale, com a tela apagada e depois de horas parado.
2. A porta voltar sozinha quando o Tailscale desliga e liga.
3. O DuckDNS aceitar o endereço `100.x`.
4. O `lego` do Termux pedir e renovar o certificado.
5. A digital com o endereço novo no Chrome do Android e no Safari do iPhone, e este celular abrindo o próprio endereço.

## O que foi descartado

- **`tailscale funnel`, Cloudflare Tunnel e porta no roteador:** põem a central na internet aberta.
- **Tailscale dentro do Termux e apps que fazem o serve no Android** (como o [TailSocks](https://f-droid.org/packages/io.github.bropines.tailscaled/)): não são oficiais. O Termux não tem o pacote.
- **Certificado feito em casa:** cada celular teria que confiar numa autoridade criada por você. Se a chave dela vazar, dá para imitar qualquer site naquele celular.
- **Aceitar `http` na rede de casa:** a digital não funciona, e o acesso passaria sem proteção.
