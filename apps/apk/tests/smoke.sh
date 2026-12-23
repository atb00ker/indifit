#!/usr/bin/env bash
# Installs an APK on the running emulator, opens it and connects it to a small server.
# Usage: smoke.sh <apk> <folder for screenshots>
set -euo pipefail

apk=$1
shots=$2
mkdir -p "$shots"

node "$(dirname "$0")/server.mjs" &
server=$!
finish() {
  kill "$server"
  adb exec-out screencap -p > "$shots/end.png"
  adb logcat -d > "$shots/logcat.txt"
}
trap finish EXIT

# The middle of the first element whose text or hint has $1.
find_on_screen() {
  adb exec-out uiautomator dump /dev/tty 2>/dev/null | python3 -c '
import re, sys
for node in re.findall(r"<node [^>]*>", sys.stdin.read()):
    if sys.argv[1] in node:
        x1, y1, x2, y2 = map(int, re.search(r"bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node).groups())
        print((x1 + x2) // 2, (y1 + y2) // 2)
        break
else:
    sys.exit(1)
' "$1"
}

wait_for() {
  for _ in $(seq 30); do
    if find_on_screen "$1"; then return; fi
    sleep 2
  done
  echo "\"$1\" did not appear." >&2
  return 1
}

adb reverse tcp:3000 tcp:3000
adb install "$apk"
adb shell am start -W -n app.indifit/.MainActivity

wait_for "Connect To A Server"
adb exec-out screencap -p > "$shots/connect.png"
# shellcheck disable=SC2046 # two numbers
adb shell input tap $(wait_for "android.widget.EditText")
adb shell input text "http://localhost:3000"
adb shell input keyevent KEYCODE_ENTER
wait_for "Find A Food"
echo "The app connected."
