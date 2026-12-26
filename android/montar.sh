#!/bin/sh
# Gera o APK sem Android Studio. Precisa de aapt, apksigner, zipalign, javac e do d8 (r8.jar).
# Uso: CHAVE=minha.jks SENHA=... R8=r8.jar ANDROID_JAR=android.jar sh android/montar.sh
set -e
cd "$(dirname "$0")"
: "${CHAVE:?}" "${SENHA:?}" "${R8:?}"
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
rm -rf saida && mkdir -p saida/classes saida/dex saida/assets
sh ../demonstracao/montar.sh
cp -r ../demonstracao/pronta saida/assets/demo
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d saida/classes java/io/github/bielroy/central/*.java
java -cp "$R8" com.android.tools.r8.D8 --release --min-api 24 --lib "$ANDROID_JAR" --output saida/dex $(find saida/classes -name '*.class')
aapt package -f -M AndroidManifest.xml -S res -A saida/assets -I "$ANDROID_JAR" --min-sdk-version 24 --target-sdk-version 34 -F saida/sem.apk
(cd saida/dex && zip -q ../sem.apk classes.dex)
zipalign -f 4 saida/sem.apk saida/alinhado.apk
apksigner sign --ks "$CHAVE" --ks-pass "pass:$SENHA" --out saida/central-da-casa.apk saida/alinhado.apk
