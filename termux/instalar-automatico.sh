#!/data/data/com.termux/files/usr/bin/sh
# Roda UMA VEZ, dentro do Termux, para a central ligar sozinha com o celular
# e nunca mais precisar abrir o Termux para isso.
set -e
pasta="$(cd "$(dirname "$0")/.." && pwd)"
pkg install -y termux-services 2>/dev/null || true
servico="$PREFIX/var/service/central"
mkdir -p "$servico"
cat > "$servico/run" <<EOF
#!/data/data/com.termux/files/usr/bin/sh
exec 2>&1
termux-wake-lock
cd "$pasta"
exec npm start
EOF
chmod +x "$servico/run"
mkdir -p "$HOME/.termux/boot"
cat > "$HOME/.termux/boot/central.sh" <<EOF
#!/data/data/com.termux/files/usr/bin/sh
termux-wake-lock
. "$PREFIX/etc/profile.d/start-services.sh" 2>/dev/null || true
sv-enable central 2>/dev/null || true
EOF
chmod +x "$HOME/.termux/boot/central.sh"
sv-enable central 2>/dev/null || true
sv up central 2>/dev/null || true
echo "Pronto. A central liga sozinha daqui em diante."
echo "Falta so instalar o Termux:Boot (veja o LEIAME) para ela ligar depois de reiniciar o celular."
