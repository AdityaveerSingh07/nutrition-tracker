#!/bin/sh
# Builds nutrilog-steps.apk with the Android SDK tools alone (no Gradle, no libraries).
# Needs JAVA_HOME, ANDROID_HOME (platform 36, build-tools 36), and KEYSTORE + KEYPASS for signing.
# The same keystore must be used for every release, or phones refuse the update.
set -e
cd "$(dirname "$0")"
T="$ANDROID_HOME/build-tools/36.0.0"; J="$ANDROID_HOME/platforms/android-36/android.jar"; B="${BUILD_DIR:-build}"; RES="${RES_DIR:-res}"
rm -rf "$B"; mkdir -p "$B/gen" "$B/classes" "$B/dex"
"$T/aapt2" compile --dir "$RES" -o "$B/res.zip"
"$T/aapt2" link -I "$J" --manifest AndroidManifest.xml --java "$B/gen" --custom-package nutrilog.steps -o "$B/base.apk" "$B/res.zip"
"$JAVA_HOME/bin/javac" -Xlint:-options --release 17 -cp "$J" -d "$B/classes" $(find src "$B/gen" -name '*.java')
"$JAVA_HOME/bin/java" -cp "$T/lib/d8.jar" com.android.tools.r8.D8 --release --lib "$J" --min-api 29 --output "$B/dex" $(find "$B/classes" -name '*.class')
(cd "$B/dex" && "$JAVA_HOME/bin/jar" uf ../base.apk classes.dex)
"$T/zipalign" -f 4 "$B/base.apk" "$B/aligned.apk"
"$JAVA_HOME/bin/java" -jar "$T/lib/apksigner.jar" sign --ks "$KEYSTORE" --ks-pass "env:KEYPASS" --out "${OUT:-nutrilog-steps.apk}" "$B/aligned.apk"
rm -f "${OUT:-nutrilog-steps.apk}.idsig"
