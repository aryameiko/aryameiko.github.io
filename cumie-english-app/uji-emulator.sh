#!/bin/bash
# Memasang APK uji di emulator, membuka aplikasi, dan mengambil tangkapan layar.
set -x
mkdir -p hasil
adb root; sleep 3; adb wait-for-device
# Chrome tanpa layar perkenalan; verifikasi tautan dilewati karena APK uji memakai kunci debug
adb shell "echo '_ --disable-fre --no-default-browser-check --no-first-run --disable-digital-asset-link-verification-for-url=\"https://aryameiko.github.io\"' > /data/local/tmp/chrome-command-line"
adb shell am set-debug-app --persistent com.android.chrome
adb shell pm grant com.android.chrome android.permission.POST_NOTIFICATIONS
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell dumpsys package com.android.chrome | grep versionName > hasil/info.txt
adb logcat -c
adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.cumie.english/com.google.androidbrowserhelper.trusted.LauncherActivity
for t in 2 20 20; do sleep $t; n=$((n+1)); adb exec-out screencap -p > hasil/layar-$n.png; done
adb shell dumpsys activity activities | grep -E "ResumedActivity|topResumed" >> hasil/info.txt
adb shell am start -W -a android.intent.action.VIEW -d "https://aryameiko.github.io/cumie-english/#harian" com.cumie.english >> hasil/info.txt
sleep 10; adb exec-out screencap -p > hasil/layar-tautan.png
adb shell input keyevent HOME; sleep 2; adb shell input swipe 540 1800 540 500; sleep 3; adb exec-out screencap -p > hasil/layar-ikon.png
adb logcat -d | grep -iE "cumie|TWA|TrustedWeb|AndroidRuntime" | tail -80 > hasil/log.txt
cat hasil/info.txt
if adb logcat -d | grep -q "FATAL EXCEPTION"; then adb logcat -d | grep -A30 "FATAL EXCEPTION" > hasil/crash.txt; fi
exit 0
