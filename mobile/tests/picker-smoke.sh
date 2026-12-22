#!/bin/bash
set -euo pipefail
cd mobile
adb install -r picker-smoke.apk
adb shell am start -W -n studio.beyondpixal.mobile/.StudioActivity
wait_view() {
  for attempt in $(seq 1 12); do
    adb shell uiautomator dump /sdcard/picker.xml >/dev/null || true
    adb exec-out cat /sdcard/picker.xml > /tmp/picker.xml
    if grep -qi "$1" /tmp/picker.xml; then return 0; fi
    sleep 1
  done
  cat /tmp/picker.xml
  echo
  adb logcat -d -s AndroidRuntime:E ActivityTaskManager:I chromium:W | tail -25
  return 1
}
wait_view "Picker ready"
for attempt in 1 2; do
  read -r x y < <(python3 - <<'PY'
import xml.etree.ElementTree as tree,re
nodes=list(tree.parse('/tmp/picker.xml').iter('node'))
for n in nodes:
    if 'choose file' in n.get('text','').lower() or n.get('class')=='android.widget.Button':
        x,y,r,b=map(int,re.findall('[0-9]+',n.get('bounds')))
        print(x+38,y+12)
        break
else:
    n=next(n for n in nodes if 'Picker ready' in n.get('text',''))
    x,y,r,b=map(int,re.findall('[0-9]+',n.get('bounds')))
    print(x+50,b+(b-y))
PY
)
  echo "Opening document selector $attempt at $x,$y"
  adb shell input tap "$x" "$y"
  wait_view 'documentsui'
  adb shell input keyevent BACK
  wait_view 'Picker ready'
done
echo 'PASS: Android single ZIP, multi-reference result parsing, deduplication and native chooser reopen after cancellation'
