# Central ligando sozinha no celular

Rode uma vez, dentro do Termux:

```
sh ~/Site-banca/termux/instalar-automatico.sh
```

Isso liga a central como um serviço: ela continua rodando mesmo depois de você fechar o Termux.

Para ela também ligar sozinha **depois de reiniciar o celular**, instale o app **Termux:Boot**
(só tem na F-Droid, não está na Play Store): https://f-droid.org/packages/com.termux.boot/
Abra o Termux:Boot uma vez depois de instalar — sem isso ele não ativa.

Nas configurações do Android, deixe o Termux sem otimização de bateria (Configurações > Apps >
Termux > Bateria > Sem restrição), senão o Android pode fechar a central sozinho.

Para parar a central: `sv down central`. Para ligar de novo: `sv up central`.
