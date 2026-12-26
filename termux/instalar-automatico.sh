#!/data/data/com.termux/files/usr/bin/bash
# Rode uma vez. Depois disso a central liga ao abrir o Termux e, com o Termux:Boot, ao ligar o celular.
pasta="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
linha="bash \"$pasta/termux/ligar.sh\" # central da casa"
touch "$HOME/.bashrc"; grep -qF "$linha" "$HOME/.bashrc" || echo "$linha" >> "$HOME/.bashrc"
mkdir -p "$HOME/.termux/boot"
printf '#!/data/data/com.termux/files/usr/bin/sh\nbash "%s/termux/ligar.sh"\n' "$pasta" > "$HOME/.termux/boot/central"
chmod +x "$HOME/.termux/boot/central"
bash "$pasta/termux/ligar.sh"
porta="$(sed -n 's/^PORTA=\([0-9]*\).*/\1/p' "$pasta/.env" 2>/dev/null | tail -1)"; porta="${porta:-8787}"
for _ in $(seq 20); do
  if (exec 3<>"/dev/tcp/127.0.0.1/$porta") 2>/dev/null; then echo "Pronto: a central esta ligada em segundo plano."; exit 0; fi
  sleep 1
done
echo "A central NAO ligou. Ultimas linhas:"; tail -15 "$pasta/dados/central.log"; exit 1
