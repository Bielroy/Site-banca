#!/bin/sh
# Gera o APK sem Android Studio. Precisa de aapt, apksigner, zipalign, javac e do d8 (r8.jar).
# Uso: CHAVE=minha.jks SENHA=... R8=r8.jar ANDROID_JAR=android.jar sh android/montar.sh
set -e
cd "$(dirname "$0")"
: "${CHAVE:?}" "${SENHA:?}" "${R8:?}"
export SENHA # a senha vai pelo ambiente, não na linha de comando
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
rm -rf saida && mkdir -p saida/classes saida/dex saida/assets
sh ../demonstracao/montar.sh
cp -r ../demonstracao/pronta saida/assets/demo
# Pacote só com dois atributos públicos mais novos que o android.jar; não vai para o APK.
aapt package -f -x -M plataforma/AndroidManifest.xml -S plataforma/res -F saida/plataforma.apk
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d saida/classes java/io/github/bielroy/central/*.java
java -cp "$R8" com.android.tools.r8.D8 --release --min-api 24 --lib "$ANDROID_JAR" --output saida/dex $(find saida/classes -name '*.class')
aapt package -f -M AndroidManifest.xml -S res -A saida/assets -I "$ANDROID_JAR" -I saida/plataforma.apk --min-sdk-version 24 --target-sdk-version 34 -F saida/sem.apk 2>saida/aapt.txt || { cat saida/aapt.txt; exit 1; } # ele reclama do pacote acima, sem efeito no APK
aapt dump xmltree saida/sem.apk AndroidManifest.xml 2>/dev/null | grep -q 'foregroundServiceType(0x01010599)=(type 0x11)0x80' || { echo "O serviço saiu sem o tipo microfone."; exit 1; }
(cd saida/dex && zip -q ../sem.apk classes.dex)
zipalign -f 4 saida/sem.apk saida/alinhado.apk
apksigner sign --ks "$CHAVE" --ks-pass env:SENHA --out saida/central-da-casa.apk saida/alinhado.apk
