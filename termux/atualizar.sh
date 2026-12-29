#!/data/data/com.termux/files/usr/bin/bash
# Pega a versão nova, instala o que ela pede e religa a central.
set -e
cd "$(dirname "${BASH_SOURCE[0]}")/.."
git pull --ff-only
npm ci --no-audit --no-fund --loglevel=error
bash termux/ligar.sh reiniciar
