#!/data/data/com.termux/files/usr/bin/bash
# Liga a central em segundo plano e religa se ela cair. Pode chamar várias vezes: só uma fica rodando.
pasta="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pid="$pasta/dados/ligar.pid"; log="$pasta/dados/central.log"
mkdir -p "$pasta/dados"
if [ "$1" = "--vigiar" ]; then
  echo $$ > "$pid"; cd "$pasta" || exit 1
  trap 'kill $filho 2>/dev/null; wait $filho 2>/dev/null; rm -f "$pid"; exit 0' TERM INT
  while :; do
    [ "$(wc -c < "$log" 2>/dev/null || echo 0)" -gt 1000000 ] && : > "$log"
    node --disable-warning=ExperimentalWarning servidor/index.js >> "$log" 2>&1 & filho=$!
    wait $filho; sleep 5 & filho=$!; wait $filho
  done
fi
vivo() { p="$(cat "$pid" 2>/dev/null)"; [ -n "$p" ] && tr '\0' ' ' < "/proc/$p/cmdline" 2>/dev/null | grep -q -- "ligar.sh --vigiar"; }
case "$1" in
  parar) vivo && kill "$p" && echo "Central parada."; exit 0 ;;
  reiniciar) if vivo; then kill "$p"; for _ in 1 2 3 4 5 6 7 8 9 10; do vivo || break; sleep 1; done; fi ;;
esac
vivo && exit 0
command -v termux-wake-lock >/dev/null && termux-wake-lock
nohup setsid bash "$pasta/termux/ligar.sh" --vigiar >/dev/null 2>&1 &
