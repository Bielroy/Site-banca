#!/data/data/com.termux/files/usr/bin/bash
# Liga a central em segundo plano e religa se ela cair. Pode chamar várias vezes: só uma fica rodando.
pasta="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pid="$pasta/dados/ligar.pid"; log="$pasta/dados/central.log"
mkdir -p "$pasta/dados"
if [ "$1" = "--vigiar" ]; then
  echo $$ > "$pid"; cd "$pasta" || exit 1
  # Acesso pelos outros celulares: só se o .env pedir (docs/OUTROS-CELULARES.md). Se ele cair, a central segue.
  acesso() { trap 'kill $n 2>/dev/null; exit 0' TERM INT; while :; do node termux/acesso.js >> "$log" 2>&1 & n=$!; wait $n; sleep 60 & n=$!; wait $n; done; }
  porta=; grep -q '^ACESSO_IP=[0-9]' .env 2>/dev/null && { acesso & porta=$!; }
  trap 'kill $filho $porta 2>/dev/null; wait $filho 2>/dev/null; rm -f "$pid"; exit 0' TERM INT
  espera=5 # dobra a cada queda seguida, até 5 minutos; volta a 5 s se a central ficou de pé por 1 minuto
  while :; do
    [ "$(wc -c < "$log" 2>/dev/null || echo 0)" -gt 1000000 ] && : > "$log"
    node --disable-warning=ExperimentalWarning servidor/index.js >> "$log" 2>&1 & filho=$!; desde=$SECONDS
    wait $filho; [ $((SECONDS - desde)) -ge 60 ] && espera=5
    sleep $espera & filho=$!; wait $filho
    espera=$((espera * 2)); [ $espera -gt 300 ] && espera=300
  done
fi

# Quem desta central está rodando? Olha os processos, não um arquivo: o Android pode matar só o vigia e deixar a central sozinha.
# Vigia: roda o ligar.sh DESTA pasta. Central e acesso: são o node, com o nosso arquivo, e com esta pasta como pasta de trabalho.
procurar() {
  vigias=(); nos=(); acessos=(); local d a n
  for d in /proc/[0-9]*; do
    a=(); { mapfile -d '' -t a < "$d/cmdline"; } 2>/dev/null; n=${#a[@]}; [ "$n" -ge 2 ] || continue
    if [ "${a[n-1]}" = "--vigiar" ]; then [[ "${a[n-2]}" = /* ]] && [ "${a[n-2]}" -ef "$pasta/termux/ligar.sh" ] && vigias+=("${d#/proc/}"); continue; fi
    [ "${a[0]##*/}" = node ] && [ "$d/cwd" -ef "$pasta" ] || continue
    case "${a[n-1]}" in servidor/index.js|"$pasta/servidor/index.js") nos+=("${d#/proc/}") ;; termux/acesso.js) acessos+=("${d#/proc/}") ;; esac # com --demo ou "certificado" no fim, não é com a gente
  done
}
# Pede para parar e espera: ela guarda a gravação em andamento antes de sair (até uns 6 segundos). Primeiro o vigia, que para a central dele; depois, quem ficou sem vigia.
# Cada um recebe um pedido só: repetir atrapalharia a gravação.
encerrar() {
  local pedidos=" " p alvo; procurar; [ $((${#vigias[@]} + ${#nos[@]} + ${#acessos[@]})) -gt 0 ] || return 1
  for _ in $(seq 60); do
    alvo=("${vigias[@]}"); [ ${#alvo[@]} -gt 0 ] || alvo=("${nos[@]}" "${acessos[@]}"); [ ${#alvo[@]} -gt 0 ] || return 0
    for p in "${alvo[@]}"; do case "$pedidos" in *" $p "*) ;; *) pedidos="$pedidos$p "; kill "$p" 2>/dev/null ;; esac; done
    sleep 0.5; procurar
  done
  echo "A central está demorando para parar. Tente de novo daqui a pouco."; exit 1
}
# A central responde? Sem depender do curl. O "timeout" é para o caso de ela aceitar a conexão e ficar muda.
responde() { timeout 3 bash -c 'exec 3<>"/dev/tcp/127.0.0.1/$0" && printf "GET /api/saude HTTP/1.0\r\nHost: localhost\r\n\r\n" >&3 && grep -q "\"ok\":true" <&3' "$1" 2>/dev/null; }
conferir() {
  local porta i antes
  porta="$(sed -n "s/^PORTA=[\"' ]*\([0-9][0-9]*\).*/\1/p" "$pasta/.env" 2>/dev/null | tail -1)"; porta="${porta:-8787}"
  for i in $(seq 60); do
    procurar; antes="${nos[*]}"
    if [ -n "$antes" ]; then responde "$porta" && { sleep 1; procurar; [ "${nos[*]}" = "$antes" ] && { echo "Central ligada."; return 0; }; }
    elif [ "$i" -gt 5 ]; then break; fi # subiu e caiu
    sleep 1
  done
  echo "A central NÃO ligou. Fim do registro:"; [ "$(wc -c < "$log" 2>/dev/null || echo 0)" -ge "$1" ] || set -- 0
  tail -c "+$(($1 + 1))" "$log" 2>/dev/null | tail -n 15; return 1
}

# Um comando por vez (o Termux:Boot e o .bashrc chamam juntos). A trava é do sistema, presa a este processo: se ele morrer ou o celular reiniciar, ela se solta.
# Tudo o que nasce daqui fecha o 9; senão a central seguraria a trava.
exec 9> "$pasta/dados/ligar.trava"
if command -v flock >/dev/null; then flock -w 60 9 || { echo "Outro comando da central ainda está rodando. Tente de novo daqui a pouco."; exit 1; }; fi
case "$1" in
  parar) if encerrar; then echo "Central parada."; else echo "A central já estava parada."; fi; exit 0 ;;
  reiniciar) encerrar ;;
  *) procurar; [ ${#vigias[@]} -gt 0 ] && exit 0; encerrar ;; # central sem vigia: ninguém a religaria, e a nova não teria a porta
esac
touch "$log"; tinha="$(wc -c < "$log")"
command -v termux-wake-lock >/dev/null && termux-wake-lock 9>&-
nohup setsid bash "$pasta/termux/ligar.sh" --vigiar >/dev/null 2>&1 9>&- &
for _ in $(seq 50); do procurar; [ ${#vigias[@]} -gt 0 ] && break; sleep 0.1; done # só solta a trava quando o próximo já consegue ver este vigia
exec 9>&-
if [ "$1" = reiniciar ]; then conferir "$tinha"; exit; fi
exit 0
