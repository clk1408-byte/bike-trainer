#!/usr/bin/env bash
# Builds apk/BikeTrainer.apk with the plain Android SDK tools (no Gradle).
# Runs on GitHub Actions (the Ubuntu runner has the SDK); see .github/workflows/build-app.yml.
set -euo pipefail
cd "$(dirname "$0")"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
BT="$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)"
# Newest stable platform (skip previews like android-38.0-beta1)
JAR="$(ls -d "$SDK"/platforms/android-* | grep -E '/android-[0-9]+$' | sort -V | tail -1)/android.jar"
VERSION_CODE="${GITHUB_RUN_NUMBER:-1}"
echo "build-tools: $BT"; echo "platform: $JAR"; echo "version: $VERSION_CODE"

rm -rf build && mkdir -p build/classes build/dex build/gen ../apk

# test/update.sh builds an app that looks for its update on the computer it is tested on
MANIFEST=AndroidManifest.xml; RES=res
if [ -n "${UPDATE_FROM:-}" ]; then
  cp -r res build/res; RES=build/res; MANIFEST=build/AndroidManifest.xml
  sed -i "s#https://raw[^<]*#$UPDATE_FROM#" build/res/values/update.xml
  sed 's#<application#<application android:usesCleartextTraffic="true"#' AndroidManifest.xml > $MANIFEST
fi
"$BT/aapt2" compile --dir $RES -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest $MANIFEST -A assets build/res.zip \
  --java build/gen --auto-add-overlay \
  --min-sdk-version 33 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "1.$VERSION_CODE"

javac -source 8 -target 8 -nowarn -Xlint:-options -encoding UTF-8 -classpath "$JAR" -d build/classes \
  $(find src build/gen -name '*.java')
"$BT/d8" --min-api 33 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')

cp build/base.apk build/unaligned.apk
(cd build/dex && zip -q ../unaligned.apk classes.dex)
"$BT/zipalign" -f -p 4 build/unaligned.apk build/aligned.apk

# Personal sideloading key. Keeping the same key lets new versions install over old ones
# (keeping your rides and settings). Set a BIKETRAINER_KEYSTORE_B64 secret to use a private key instead.
KS=bike-trainer-sideload.p12; PASS=bike-trainer-sideload
if [ -n "${BIKETRAINER_KEYSTORE_B64:-}" ]; then echo "$BIKETRAINER_KEYSTORE_B64" | base64 -d > build/private.p12; KS=build/private.p12; PASS="${BIKETRAINER_KEYSTORE_PASS}"; fi
"$BT/apksigner" sign --ks "$KS" --ks-pass "pass:$PASS" --out ../apk/BikeTrainer.apk build/aligned.apk
"$BT/apksigner" verify ../apk/BikeTrainer.apk
# What the Update button in the app reads
printf '{"code": %s, "name": "1.%s", "size": %s, "sha256": "%s"}\n' "$VERSION_CODE" "$VERSION_CODE" \
  "$(stat -c %s ../apk/BikeTrainer.apk)" "$(sha256sum ../apk/BikeTrainer.apk | cut -d' ' -f1)" > ../apk/version.json
cat ../apk/version.json
ls -l ../apk/BikeTrainer.apk
