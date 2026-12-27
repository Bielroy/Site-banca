#!/data/data/com.termux/files/usr/bin/bash
# Liga a central em segundo plano e religa se ela cair. Pode chamar várias vezes: só uma fica rodando.
pasta="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pid="$pasta/dados/ligar.pid"; log="$pasta/dados/central.log"
mkdir -p "$pasta/dados"
if [ "$1" = "--vigiar" ]; then
  echo $$ > "$pid"; cd "$pasta" || exit 1
  trap 'kill $filho 2>/dev/null; wait $filho 2>/dev/null; rm -f "$pid"; exit 0' TERM INT
  espera=5 # dobra a cada queda seguida, até 5 minutos; volta a 5 s se a central ficou de pé por 1 minuto
  while :; do
    [ "$(wc -c < "$log" 2>/dev/null || echo 0)" -gt 1000000 ] && : > "$log"
    node --disable-warning=ExperimentalWarning servidor/index.js >> "$log" 2>&1 & filho=$!; desde=$SECONDS
    wait $filho; [ $((SECONDS - desde)) -ge 60 ] && espera=5
    sleep $espera & filho=$!; wait $filho
    espera=$((espera * 2)); [ $espera -gt 300 ] && espera=300
  done
fi
vivo() { p="$(cat "$pid" 2>/dev/null)"; [ -n "$p" ] && tr '\0' ' ' < "/proc/$p/cmdline" 2>/dev/null | grep -q -- "ligar.sh --vigiar"; }
# Pede para parar e espera: ela guarda a gravação em andamento antes de sair (até uns 6 segundos).
encerrar() { vivo || return 1; kill "$p"; for _ in $(seq 1 20); do vivo || return 0; sleep 1; done; echo "A central está demorando para parar. Tente de novo daqui a pouco."; exit 1; }
case "$1" in
  parar) encerrar && echo "Central parada."; exit 0 ;;
  reiniciar) encerrar ;;
esac
vivo && exit 0
command -v termux-wake-lock >/dev/null && termux-wake-lock
nohup setsid bash "$pasta/termux/ligar.sh" --vigiar >/dev/null 2>&1 &
