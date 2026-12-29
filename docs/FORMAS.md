# Formas que se moldam na hora

Além dos objetos prontos, o Jarvis monta objetos novos na hora, com as bolinhas.

## Como pedir

- "Mostra uma girafa." "Vira um dragão de três cabeças." "Faz um gato com asas."
- Depois, com a forma na tela: "mais alto", "pescoço maior", "sem asas", "com chapéu".
- "Ficou errado" pede para a IA tentar de outro jeito, se houver uma ligada.
- "Me fala da baleia": enquanto ele responde, as bolinhas viram a baleia.
- Explicações em fases, sem internet: vulcão, átomo, eclipse, DNA e ímã. Diga "como funciona um vulcão".

## De onde vem cada forma

1. **O que você guardou:** seus desenhos e o que a IA já montou.
2. **Moldes:** cerca de 300 formas, com mais de 500 nomes, saem de moldes gerais, com medidas que mudam. Roda sem internet e sem IA.
3. **IA:** se nada servir, ela escreve uma lista de peças simples com medidas. Vai só o nome do objeto (e as peças antigas, quando é para consertar). O que der certo fica guardado, e na próxima vez não gasta nada.
4. **Seu dedo:** em Ajustes, **Desenhar uma forma**. Traço que fecha ganha volume.

## Como ele escolhe a forma em cada momento

- Numa receita, cada passo mostra o gesto (cortar, refogar, peneirar) e, ao lado, o ingrediente. Os ingredientes aparecem até quatro juntos, e o último passo mostra o prato.
- A mesma forma serve para tudo que tem o mesmo propósito: "refogar", "dourar" e "saltear" usam a mesma frigideira; mangaba, umbu e araçá usam a mesma fruta.
- Fora da cozinha também: entupimento, limpeza, roupa, conta, compras, remédio, academia.
- Pediu algo que ele não tem? Ele usa o mais parecido e avisa. Se nada chegar perto, chama a IA ou oferece o desenho.

O mapa fica em `comum/combina.js`. Depois de criar ou renomear um molde, rode `node modelos/gerar-formas.mjs`.

## Limites

- São versões simplificadas, para reconhecer e explicar, não réplicas.
- Sem IA, ele só monta o que cabe nos moldes ou o que já guardou.
- O que a IA monta pode sair torto. Coisas simples ficam melhores.

## Para quem programa

`comum/pecas.js` define as peças e deixa passar só números e nomes conhecidos. `comum/moldes.js` tem os moldes e entende os ajustes. `web/montar.js` vira bolinha, sempre em número limitado. `servidor/formas.js` decide a ordem e guarda, cifrado e por pessoa. Para um molde novo, acrescente uma linha em `LISTA`.
