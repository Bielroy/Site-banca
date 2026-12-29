#!/data/data/com.termux/files/usr/bin/bash
# Instala a voz natural feita no próprio aparelho: sem internet, sem chave, sem cota. Ocupa uns 95 MB com uma voz.
# Uso: bash termux/extras.sh            (voz faber)
#      bash termux/extras.sh cadu jeff  (outras; "todas" pega as três)
# Fica em extras/, fora do projeto. Para tirar tudo: rm -rf extras
# O programa de fala (sherpa-onnx, com o espeak-ng dentro) é GPL-3; por isso ele não vem junto no repositório.
set -e
pasta="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"; extras="${EXTRAS:-$pasta/extras}"
versao=1.13.8; confere="sha512-bsZ7K55hNakFbCVIrCsuwEFLLiWa/1/KI6dXEK3CwtI6N/j/Zc1LMheo1syMJhG0e4gu7MXPwbtKfbm44BQYIg=="
site=https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models
soma() { case "$1" in
  faber) echo 7add3f923ad6bc25ca8a192805fd1a64d1b3893e4611c4a9719545a825039a83 ;;
  cadu) echo aba78157d4b89acc17ddef15a70f4b2474f4c189d4de6035002ac7fec9d5d303 ;;
  jeff) echo da4c870fc7b20600c74261b3e1dd1c816da2ce063e18c46e1f2cd86dea88f3f0 ;;
esac; }
[ $# -gt 0 ] || set -- faber; [ "$1" = todas ] && set -- faber cadu jeff
for v in "$@"; do [ -n "$(soma "$v")" ] || { echo "Não conheço a voz \"$v\". Tenho: faber, cadu, jeff."; exit 1; }; done
if [ -n "$PREFIX" ] && command -v pkg >/dev/null; then command -v curl >/dev/null && command -v bzip2 >/dev/null || pkg install -y curl bzip2 tar; fi
mkdir -p "$extras/vozes"; tmp="$(mktemp -d "$extras/baixando.XXXXXX")"; trap 'rm -rf "$tmp"' EXIT

if [ "$(node -p "require('$extras/node_modules/sherpa-onnx/package.json').version" 2>/dev/null)" != "$versao" ]; then
  echo "Baixando o programa de fala"
  (cd "$tmp" && npm pack "sherpa-onnx@$versao" --silent >/dev/null)
  tem="sha512-$(node -e 'console.log(require("crypto").createHash("sha512").update(require("fs").readFileSync(process.argv[1])).digest("base64"))' "$tmp/sherpa-onnx-$versao.tgz")"
  [ "$tem" = "$confere" ] || { echo "O arquivo baixado não é o esperado. Não instalei."; exit 1; }
  tar -xzf "$tmp/sherpa-onnx-$versao.tgz" -C "$tmp"; rm -rf "$extras/node_modules/sherpa-onnx"; mkdir -p "$extras/node_modules"; mv "$tmp/package" "$extras/node_modules/sherpa-onnx"
fi
for v in "$@"; do
  [ -f "$extras/vozes/$v/tokens.txt" ] && { echo "A voz $v já está aqui."; continue; }
  echo "Baixando a voz $v (65 MB)"; nome="vits-piper-pt_BR-$v-medium"
  curl -fL --retry 3 -# -o "$tmp/$v.tar.bz2" "$site/$nome.tar.bz2"
  echo "$(soma "$v")  $tmp/$v.tar.bz2" | sha256sum -c --status || { echo "O arquivo da voz $v não é o esperado. Não instalei."; exit 1; }
  tar -xjf "$tmp/$v.tar.bz2" -C "$tmp"; rm -f "$tmp/$v.tar.bz2"; rm -rf "$extras/vozes/$v"; mv "$tmp/$nome" "$extras/vozes/$v"
done
echo "Pronto. Em até um minuto a voz aparece em Ajustes, Voz."
