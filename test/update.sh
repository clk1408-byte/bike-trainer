#!/usr/bin/env bash
# The Update button from start to finish in a running emulator: an old app finds a newer one on this computer, downloads it,
# Android asks, and afterwards the new version is there with the old settings. Pictures go to shots/.
set -uo pipefail
cd "$(dirname "$0")/.."; mkdir -p shots; A=ca.clk.biketrainer; W=$(mktemp -d); bad=0
say() { if [ "$1" = 0 ]; then echo "  ok    $2"; else echo "  WRONG $2"; bad=1; fi | tee -a shots/update.txt; [ "$1" = 0 ] || bad=1; }
shot() { adb exec-out screencap -p > "shots/$1.png"; }
see() { timeout 20 adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1; adb shell cat /sdcard/u.xml; }
tap() { # a pattern for the whole text; waits up to a minute for it
  for i in $(seq 20); do
    P=$(see | T="$1" python3 -c '
import os,re,sys
m=re.search(r"text=\"(?:%s)\"[^>]*?bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"" % os.environ["T"], sys.stdin.read())
if m:
    a=list(map(int,m.groups())); print((a[0]+a[2])//2,(a[1]+a[3])//2)')
    [ -n "$P" ] && { adb shell input tap $P; sleep 2; return 0; }; sleep 2
  done; say 1 "found: $1"; shot "update-missing"; what; exit 1 # nothing after this would mean anything
}
what() { # what is on the screen, for the log
  adb shell dumpsys window | grep -m1 mCurrentFocus; see | grep -o ' text="[^"]\+"' | head -40; adb logcat -d -b crash | tail -30; adb logcat -d | grep -E 'ActivityTaskManager: START|PackageInstaller|ActivityManager: Killing' | tail -15
}
down() { for i in 1 2 3 4 5; do adb shell input swipe 500 1700 500 700 200; done; sleep 1; }
reach() { # scrolls down until it is there: one round of swipes can stop halfway on a slow emulator
  for i in $(seq 8); do see | grep -qE "text=\"($1)\"" && return 0; down; done
}
version() { adb shell dumpsys package $A | grep -m1 -o 'versionCode=[0-9]*'; }  # the build number
cp apk/BikeTrainer.apk "$W/keep.apk"; [ -f apk/version.json ] && cp apk/version.json "$W/keep.json"
build() { UPDATE_FROM=http://localhost:8099/ GITHUB_RUN_NUMBER=$1 bash android/build.sh > "$W/build.txt" 2>&1 || { cat "$W/build.txt"; exit 1; }; }
# One key for every version built here, and the old app signed as the phones out there have it: with the retired key only.
. test/throwaway_key.sh
BT=$(ls -d "${ANDROID_HOME:-$ANDROID_SDK_ROOT}"/build-tools/* | sort -V | tail -1)
retired() { "$BT/apksigner" sign --ks android/bike-trainer-sideload.p12 --ks-pass pass:bike-trainer-sideload --out "$1" android/build/aligned.apk; }
offer() { build $1; cp apk/BikeTrainer.apk apk/version.json "$W/web/"; }
mkdir "$W/web"; build 1; retired apk/BikeTrainer.apk; cp apk/BikeTrainer.apk "$W/old.apk"
offer 2; cp "$W/old.apk" apk/BikeTrainer.apk
(cd "$W/web" && exec python3 -m http.server 8099 > "$W/http.txt" 2>&1) & S=$!; trap 'kill $S' EXIT
adb reverse tcp:8099 tcp:8099; adb uninstall $A > /dev/null; adb install apk/BikeTrainer.apk; cp "$W/keep.apk" apk/BikeTrainer.apk; [ -f "$W/keep.json" ] && cp "$W/keep.json" apk/version.json
for p in BLUETOOTH_SCAN BLUETOOTH_CONNECT POST_NOTIFICATIONS; do adb shell pm grant $A android.permission.$p; done
[ "$(version)" = versionCode=1 ]; say $? "the old version is installed"
adb shell am start -n $A/.MainActivity > /dev/null; sleep 6
see | grep -q "A new version is ready"; say $? "the app asks about the new version when it opens"; shot 29-update-popup; tap Later
reach Settings; tap Settings; tap Change; adb shell input keyevent 123 67 67 67; adb shell input text 243; tap Save; sleep 2; shot 30-update-home; adb shell input keyevent BACK; sleep 2
# a download that is not what was promised is refused
mv "$W/web/BikeTrainer.apk" "$W/good"; head -c 1000000 "$W/good" > "$W/web/BikeTrainer.apk"
tap 'Update [(][^"]*'; shot 31-update-allow; tap Continue; sleep 3; what; shot 32-update-android; tap 'Allow from this source'; sleep 1; adb shell input keyevent BACK; sleep 5
see | grep -q "Try again"; say $? "a damaged download is refused"; shot 33-update-damaged; [ "$(version)" = versionCode=1 ]; say $? "and the old version is still there"
mv "$W/good" "$W/web/BikeTrainer.apk"; tap "Try again"; tap 'Update [(][^"]*'; sleep 4; what; shot 34-update-question
# Cancel, then again
tap Cancel; sleep 2; tap 'Update [(][^"]*'; sleep 4; tap Update; sleep 15
[ "$(version)" = versionCode=2 ]; say $? "the new version is installed"
adb shell cmd statusbar expand-notifications; sleep 2; shot 35-update-done; tap 'GPX Ride World is updated[^"]*'; sleep 5; shot 36-update-opened
reach Settings; tap Settings; sleep 1; see | grep -q "243 W"; say $? "the settings are still there, and the notification opens the app"
reach 'Check for updates|Looking…'; tap 'Check for updates|Looking…'; sleep 4
see | grep -q "You have the newest version, $(cat android/version.txt) (build 2)"; say $? "nothing newer: it says so"; shot 37-update-newest
# and the version after that, again with the button: the app is now on the new key
offer 3; tap 'Check for updates'; sleep 4; tap 'Update [(][^"]*'; sleep 4; what; tap Update; sleep 15
[ "$(version)" = versionCode=3 ]; say $? "the version after that installs too"
# a fake signed with the retired key alone, the one anybody can download, is now refused
build 4; retired "$W/fake.apk"; R=$(adb install -r "$W/fake.apk" 2>&1); echo "$R"
echo "$R" | grep -q INSTALL_FAILED_UPDATE_INCOMPATIBLE; say $? "an app signed only with the retired key is refused"
[ "$(version)" = versionCode=3 ]; say $? "and the good version is still there"
adb shell am start -n $A/.MainActivity > /dev/null; sleep 6
reach Settings; tap Settings; sleep 1; reach 'Check for updates'; kill $S; tap 'Check for updates'; sleep 3; see | grep -q "phone is online"; say $? "without internet: it says so"; shot 38-update-offline
adb logcat -d -b crash | grep -q $A && { adb logcat -d -b crash | tail -40; say 1 "no crash"; }
adb uninstall $A > /dev/null
# the app exactly as published, while that is still signed with the retired key: the new way installs over it
git show HEAD:apk/BikeTrainer.apk > "$W/published.apk"
cert() { "$BT/apksigner" verify --print-certs --min-sdk-version 33 "$1" | grep -m1 'certificate SHA-256' | awk '{print $NF}'; }
if [ "$(cert "$W/published.apk")" = "$(cert "$W/old.apk")" ]; then
  N=$(( $("$BT/aapt2" dump badging "$W/published.apk" | grep -o "versionCode='[0-9]*'" | tr -dc 0-9) + 1 ))
  GITHUB_RUN_NUMBER=$N bash android/build.sh > "$W/build.txt" 2>&1 || { cat "$W/build.txt"; exit 1; }
  adb install "$W/published.apk" && adb install -r apk/BikeTrainer.apk; say $? "the published app updates to one signed with a new key"
  cp "$W/keep.apk" apk/BikeTrainer.apk; [ -f "$W/keep.json" ] && cp "$W/keep.json" apk/version.json
fi
adb uninstall $A > /dev/null
exit $bad
