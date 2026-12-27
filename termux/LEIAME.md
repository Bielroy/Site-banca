# Central ligando sozinha no celular

Pare a central com Ctrl+C se ela estiver aberta e rode uma vez no Termux:

```
bash ~/Site-banca/termux/instalar-automatico.sh
```

- Ela passa a rodar em segundo plano, religa se cair e liga ao abrir o Termux. Se cair várias vezes seguidas, espera cada vez mais (até 5 minutos); para não esperar, use `reiniciar`.
- Para ligar junto com o celular, instale o **Termux:Boot** e abra-o uma vez. Ele precisa vir da mesma loja que o Termux (F-Droid: https://f-droid.org/packages/com.termux.boot/), senão o Android recusa.
- Em Configurações > Apps > Termux > Bateria, escolha **Sem restrição**.

Depois de um `git pull`: `bash termux/ligar.sh reiniciar`. Para parar: `bash termux/ligar.sh parar`.
