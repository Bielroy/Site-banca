# Central ligando sozinha no celular

Pare a central com Ctrl+C se ela estiver aberta e rode uma vez no Termux:

```
bash ~/Site-banca/termux/instalar-automatico.sh
```

- Ela passa a rodar em segundo plano, religa se cair e liga ao abrir o Termux. Se cair várias vezes seguidas, espera cada vez mais (até 5 minutos); para não esperar, use `reiniciar`.
- Para ligar junto com o celular, instale o **Termux:Boot** e abra-o uma vez. Ele precisa vir da mesma loja que o Termux (F-Droid: https://f-droid.org/packages/com.termux.boot/), senão o Android recusa.
- Em Configurações > Apps > Termux > Bateria, escolha **Sem restrição**.

- Primeiro acesso ou celular perdido: `npm run convite-dono` mostra o link. Rodando em segundo plano, a central não escreve o link no registro.
- Algo estranho? Em Ajustes, o dono abre **Como a central está**. As falhas também ficam em `dados/central.log`, uma por linha, só com data, área e código.

Para atualizar: `bash termux/atualizar.sh` (pega a versão nova, instala o que falta e religa). Para a voz natural feita no próprio celular: `bash termux/extras.sh`. Para só religar: `bash termux/ligar.sh reiniciar`. Para parar: `bash termux/ligar.sh parar`. Pode levar alguns segundos: antes de sair, ela tenta guardar a gravação em andamento. O `reiniciar` termina dizendo "Central ligada." ou mostra o fim do registro, com o motivo.

Para abrir a central nos outros celulares da casa: [docs/OUTROS-CELULARES.md](../docs/OUTROS-CELULARES.md).
