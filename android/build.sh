#!/usr/bin/env bash
# Builds apk/BikeTrainer.apk with the plain Android SDK tools (no Gradle).
# Runs on GitHub Actions (the Ubuntu runner has the SDK); see .github/workflows/build-app.yml.
set -euo pipefail
cd "$(dirname "$0")"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
BT="$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)"
# Newest stable platform (skip previews like android-38.0-beta1)
JAR="$(ls -d "$SDK"/platforms/android-* | grep -E '/android-[0-9]+$' | sort -V | tail -1)/android.jar"
VERSION_CODE="${GITHUB_RUN_NUMBER:-1}"  # the build number: counts every build, never resets, and is what phones compare
VERSION_NAME="$(tr -d '[:space:]' < version.txt) (build $VERSION_CODE)"  # what people see; version.txt holds 2.0, 2.1, ...
echo "build-tools: $BT"; echo "platform: $JAR"; echo "version: $VERSION_NAME"

rm -rf build && mkdir -p build/classes build/dex build/gen ../apk

# test/update.sh builds an app that looks for its update on the computer it is tested on
MANIFEST=AndroidManifest.xml; RES=res
if [ -n "${UPDATE_FROM:-}" ]; then
  cp -r res build/res; RES=build/res; MANIFEST=build/AndroidManifest.xml
  sed -i "s#https://raw[^<]*#$UPDATE_FROM#" build/res/values/update.xml
  sed 's#<application#<application android:usesCleartextTraffic="true"#' AndroidManifest.xml > $MANIFEST
fi
"$BT/aapt2" compile --dir $RES -o build/res.zip
# The app carries one ride. The others are downloaded when they are chosen: take them out of a copy of the assets.
cp -r assets build/assets
python3 pack_rides.py build/assets "${GITHUB_SHA:-$(git rev-parse HEAD)}" ${RIDES_FROM:-}
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest $MANIFEST -A build/assets build/res.zip \
  --java build/gen --auto-add-overlay \
  --min-sdk-version 33 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME"

javac -source 8 -target 8 -nowarn -Xlint:-options -encoding UTF-8 -classpath "$JAR" -d build/classes \
  $(find src build/gen -name '*.java')
"$BT/d8" --min-api 33 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')

cp build/base.apk build/unaligned.apk
(cd build/dex && zip -q ../unaligned.apk classes.dex)
"$BT/zipalign" -f -p 4 build/unaligned.apk build/aligned.apk

# Signing. The private key exists only as two GitHub secrets (and in the owner's backup), never in this repository;
# without it the build stops. bike-trainer-sideload.p12 is the retired key: it is public, and it is used only to say
# "the app signed by me is now signed by the new key" (Android key rotation), so that phones with an older app
# update without reinstalling. After that update a phone refuses anything signed with the retired key alone.
OLD=(--ks bike-trainer-sideload.p12 --ks-pass pass:bike-trainer-sideload)
if [ -z "${BIKETRAINER_KEYSTORE_B64:-}" ] || [ -z "${BIKETRAINER_KEYSTORE_PASS:-}" ]; then
  echo "No signing key: set BIKETRAINER_KEYSTORE_B64 and BIKETRAINER_KEYSTORE_PASS (tests: test/throwaway_key.sh)" >&2; exit 1
fi
export BIKETRAINER_KEYSTORE_PASS="${BIKETRAINER_KEYSTORE_PASS%$'\r'}"
trap 'rm -f "$PWD/build/private.p12"' EXIT
(umask 077; printf '%s' "$BIKETRAINER_KEYSTORE_B64" | base64 -d -i > build/private.p12)
NEW=(--ks build/private.p12 --ks-pass env:BIKETRAINER_KEYSTORE_PASS)
"$BT/apksigner" rotate --out build/lineage --old-signer "${OLD[@]}" \
  --set-shared-uid false --set-permission false --set-auth false --set-rollback false --new-signer "${NEW[@]}"
"$BT/apksigner" sign "${OLD[@]}" --next-signer "${NEW[@]}" --lineage build/lineage --v4-signing-enabled false \
  --out ../apk/BikeTrainer.apk build/aligned.apk
"$BT/apksigner" verify ../apk/BikeTrainer.apk
# Phones from Android 13 on (all this app supports) must see the new key as the signer, not the retired one.
signer() { "$BT/apksigner" verify --print-certs --min-sdk-version 33 ../apk/BikeTrainer.apk | grep -m1 'certificate SHA-256' | awk '{print $NF}'; }
RETIRED=$(keytool -list -v -keystore bike-trainer-sideload.p12 -storepass bike-trainer-sideload | grep -m1 'SHA256:' | awk '{print $2}' | tr -d ':' | tr 'A-F' 'a-f')
NOW=$(signer)
[ -n "$NOW" ] && [ -n "$RETIRED" ] && [ "$NOW" != "$RETIRED" ] || { echo "the app is not signed with a new key" >&2; rm ../apk/BikeTrainer.apk; exit 1; }
echo "signer: $NOW"
# What the Update button in the app reads
printf '{"code": %s, "name": "%s", "size": %s, "sha256": "%s"}\n' "$VERSION_CODE" "$VERSION_NAME" \
  "$(stat -c %s ../apk/BikeTrainer.apk)" "$(sha256sum ../apk/BikeTrainer.apk | cut -d' ' -f1)" > ../apk/version.json
cat ../apk/version.json
ls -l ../apk/BikeTrainer.apk
