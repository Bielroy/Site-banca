# Segurança

## Como protege

- **Sem senha.** Entrada com Face ID, digital ou bloqueio de tela (passkey). O link de convite vale 24 horas, uma vez só.
- **Sem porta aberta para a internet.** A central só escuta no próprio computador. O Tailscale leva até os celulares autorizados. No Termux, se você ligar o [acesso pelos outros celulares](OUTROS-CELULARES.md), abre também uma porta com HTTPS só no endereço do Tailscale; vem desligada.
- **Exceção curta para a TV.** Enquanto algo está sendo mostrado (até 10 minutos), abre uma porta só na rede de casa, que atende apenas o IP da TV e entrega apenas aquela tela. Esse trecho não é criptografado: alguém já dentro do seu Wi-Fi, com conhecimento técnico, poderia tentar ver. Quem não pode ver a câmera no celular também não consegue pôr na TV. Numa receita, cada passo novo renova os 10 minutos, se a pessoa ainda puder usar a TV; só o celular que abriu a receita muda o passo, e a TV só recebe texto e desenho, sem nenhum botão.
- **[Escuta pelo nome](ESCUTA.md)** é opcional e vem desligada. Depois do nome, a conversa segue por alguns segundos sem repeti-lo, e o silêncio a encerra. Voz nunca confirma ação sensível: isso exige toque na tela.
- **[Escuta em segundo plano](ESCUTA.md)** vem desligada, só existe no app Android e mostra uma notificação enquanto o microfone está aberto. O acesso dela nasce com a digital no navegador, só abre a conversa, não faz ação sensível, aparece como "segundo plano" em quem fez o quê, e cai ao apagar, ao remover a pessoa ou com 30 dias sem uso. Quem estiver perto do celular, mesmo bloqueado, pode pedir com o acesso de quem ligou.
- **Um caminho só.** Botão, voz, IA, rotina e Siri passam pela mesma regra no servidor (`comum/politica.js`). O que não está liberado é negado.
- **A IA só propõe.** Não vê senhas, não confirma nada e não acessa gravação, convite nem ajuste. Mudar mais de 3 aparelhos de uma vez pede confirmação na tela.
- **Digital de novo** (feita há menos de 5 minutos) para ver ou apagar gravação, pausar a câmera, convidar, cadastrar e mudar ajustes.
- **Costumes da casa ficam em casa.** São guardados por 90 dias, sem nome de pessoa, e só dono e morador veem. Mesmo assim mostram quando a casa costuma estar vazia: trate como segredo. O dono desliga ou apaga tudo em Ajustes (as cópias de segurança antigas ainda guardam por até 14 dias, e o registro de quem fez o quê é separado).
- **Conversas** ficam no banco por 4 horas depois da última fala, cifradas e separadas por pessoa e por celular. Não vão para a cópia de segurança. Somem quando a pessoa sai, é removida ou diz "esquece tudo".
- **Pedidos pela metade** (uma pergunta que falhou, uma receita aberta) ficam 24 horas, cifrados e só da própria pessoa. Não vão para a cópia de segurança e somem junto com as conversas; ao sair de um celular, somem os da pessoa em todos. Retomar um pedido nunca mexe em aparelho sem toque na tela.
- **Agentes não têm acesso próprio.** Cada um usa menos ferramentas que a central, nunca mais, e vale sempre o acesso da pessoa que está falando.
- **Previsão do tempo** manda ao Open-Meteo a cidade dos Ajustes e as coordenadas do centro dela. Não vão nome, frase nem aparelho; como em qualquer site, eles veem o endereço de internet da casa e dizem guardar os registros por 90 dias. Segue o mesmo ajuste e a mesma permissão da pesquisa na internet.
- **Pesquisa na Wikipédia** manda só o termo ("fotossíntese"), nunca a frase inteira nem nomes de aparelhos. Nome de quem mora na casa não é pesquisado. Eles veem o endereço de internet da casa, o nome do programa e o contato do `.env`, se você preencher. Segue o mesmo ajuste e a mesma permissão da internet. O texto que volta só é lido: não vira comando nem botão. O botão "Pesquisar na internet" abre o DuckDuckGo no seu celular, e só se você tocar.
- **"Você quis dizer?" nunca age sozinho.** Um palpite sobre aparelho sempre pergunta antes. Se você confirmar, aquela frase, igualzinha, passa a valer direto para você; uma parecida ainda pergunta. Frase com "não", "nunca", "evita", "para de" e parecidas não vira comando.
- **Jeitos de falar que você ensinou** (até 200 por pessoa) ficam cifrados e só valem para quem ensinou. Vão na cópia de segurança, que também é cifrada. Somem com "esquece os jeitos que aprendeu", "esquece tudo" ou quando a pessoa é removida.
- **[Quem está falando](VOZ-DE-QUEM.md)** vem desligado e é só um palpite para chamar pelo nome: não troca a sessão, não dá acesso, não vale como digital nem confirma ação. Cada adulto cadastra a própria voz, com aceite e digital. O som não sai do aparelho para isso; a central guarda 30 números por pessoa, cifrados, fora da cópia de segurança, do registro de falhas e das respostas. Um dono ou morador pode ficar sabendo o nome ou apelido que outro cadastrado escolheu mostrar, e nada mais. Some quando a pessoa apaga, diz "esquece tudo" ou é removida, e quando o dono desliga.
- **Análise da IA** envia à Anthropic só o resumo: aparelhos, cômodos, costumes, rotinas, gasto e cidade, se preenchida. Não vão pessoas, câmera, IP nem senha. A semanal vem desligada.
- **Gemini** vem desligado e só recebe pergunta geral: sem nome, aparelho, consumo, costume, anotação, conversa da casa ou ferramenta da casa. Só dono e morador usam, e ele fica fora enquanto houver acesso de criança. Na cota grátis o Google pode usar e revisar o que recebe. O filtro é por palavras e pode falhar: veja [IA.md](IA.md).
- **Teto do Claude.** O gasto do mês é contado antes de cada chamada, e a central para ao chegar no limite do `.env`.
- **Cotas da IA e da voz paga** são divididas por pessoa, com uma parte só do dono. Fica anotado, por 90 dias, quantas chamadas e tokens cada um usou, nunca o que foi dito.
- **Internet não manda na casa.** Se a IA leu uma página, qualquer comando que ela peça naquela resposta, e nas seguintes enquanto a página estiver na conversa, só sai com toque na tela. Visitante e criança não têm a pesquisa.
- **Espaço das gravações.** Sem limite nos Ajustes, a central só avisa quando faltar espaço. Com limite, tira do celular as que já estão na nuvem; se não bastar, para de guardar novas e avisa. Nunca apaga antes do prazo uma gravação que só existe ali. Se o aparelho for lento e a análise de movimento não terminar, o pedaço é guardado, não descartado.
- **Gravação cifrada antes de subir.** Quem invadir a nuvem vê lixo. Apagar destrói a chave.
- **Remover alguém** vale no pedido seguinte e cancela os convites que a pessoa criou.
- **Registro de falhas** guarda só data, área e código, nunca frase, nome, endereço ou chave. O diagnóstico em Ajustes é só do dono.
- **Registro de quem fez o quê** por 180 dias. Nem o dono edita pelo app.

## Quem pode o quê

| | Dono | Morador | Visitante | Criança | Só ver |
|---|---|---|---|---|---|
| TV, luz | sim | sim | sim | 7h às 21h | vê |
| Ar | sim | sim | 18 a 28 °C | não | vê |
| Geladeira | confirma | confirma | não | não | vê |
| Energia | sim | sim | não | não | sim |
| Câmera e gravações | sim | se o dono liberar | não | não | não |
| Rotinas, costumes e sugestões | sim | sim | não | não | não |
| Cadastrar a própria voz e ser chamado pelo nome | sim | sim | não | não | não |
| Voz natural e transcrição pagas | sim | sim | sim | sim | não |
| Mandar a IA analisar a casa | sim | não | não | não | não |
| Convidar, cadastrar, ajustes | sim | não | não | não | não |

## O que depende de você

1. Guardar `dados/chave-mestra.txt` fora do computador.
2. Ter senha e disco cifrado no computador da central. Quem invade o computador ligado consegue abrir tudo.
3. Pôr a câmera numa rede separada, se o roteador permitir, deixando só a central falar com ela. Câmeras dessa plataforma já tiveram falhas graves, sem correção do fabricante.
4. Nunca abrir porta no roteador para a câmera ou para o Home Assistant.
5. Filmar só a sua casa, nunca o vizinho, e avisar moradores e visitas.

## Cópia de segurança

Uma por dia, cifrada, em `dados/copias` (14 dias) e na nuvem, se ligada. A cópia só vale depois de reaberta e conferida; uma que ficou pela metade é refeita.

Para restaurar:

1. Desligue a central. No Termux: `bash termux/ligar.sh parar`. Com ela ligada, a restauração é recusada.
2. `npm run restaurar -- dados/copias/casa-AAAA-MM-DD.enc`
3. Ligue de novo: `npm start` ou `bash termux/ligar.sh`.

O banco que estava em uso não é apagado: fica em `dados/casa.db.antes-...`. Quando uma atualização muda o formato do banco, a central também guarda antes uma cópia em `dados/casa.db.antes-vN`. Esses arquivos não são cifrados e contêm os dados daquele momento: apague-os quando tiver certeza de que está tudo certo.

## Revisão

A v1 passou por uma revisão que tentou furar o código. Achou 14 falhas, todas corrigidas; as principais têm teste em `testes/revisao.test.js`.

## Documentos importados

São lidos em um processo à parte, com limite de memória e de tempo, e guardados cifrados por pessoa. O conteúdo é tratado como informação, nunca como ordem, e não vai para IA de fora. A voz local e os modelos são conferidos por soma antes de instalar.
