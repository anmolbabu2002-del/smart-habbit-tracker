#!/bin/sh
# Render the notification art to PNGs with Chrome: cd here, then sh render.sh
out=../../res/drawable-nodpi
for f in *.svg; do
  n=${f%.svg}
  "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --window-size=320,328 --screenshot="$(cygpath -w "$PWD")\\$n.png" "file:///$(cygpath -m "$PWD")/$f" >/dev/null 2>&1
  mv "$n.png" "$out/$n.png"
done
ls $out | grep -E "noto_|notif_|alarm_"
