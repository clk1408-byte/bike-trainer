# A signing key that lives only as long as one test run: `. test/throwaway_key.sh` before android/build.sh.
# The real key is never used outside the build of main. A test app can't install over the real one.
_k=$(mktemp -d)
BIKETRAINER_KEYSTORE_PASS=throwaway-$RANDOM$RANDOM
keytool -genkeypair -keystore "$_k/k.p12" -storetype PKCS12 -storepass "$BIKETRAINER_KEYSTORE_PASS" -alias t \
  -keyalg RSA -keysize 2048 -validity 30 -dname CN=throwaway > /dev/null 2>&1
BIKETRAINER_KEYSTORE_B64=$(base64 -w0 "$_k/k.p12")
rm -rf "$_k"; unset _k
export BIKETRAINER_KEYSTORE_B64 BIKETRAINER_KEYSTORE_PASS
