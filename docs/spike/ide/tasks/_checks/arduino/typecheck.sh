#!/usr/bin/env bash
# The devices bench's type check (RESULTS ▸ LOL Vibe's devices skill, 2026-12-14): a sketch against this folder's stub of
# the Arduino, WiFi and PubSubClient APIs, with g++ -fsyntax-only in WSL (Ubuntu). It is not a board compile. The stub
# refuses what the real cores refuse (a String where PubSubClient wants const char*, const char* + const char*); our
# docs/examples/arduino sketches pass it. A sketch that needs a library the stub lacks fails on its #include: not judged.
#   typecheck.sh <file.ino> [ESP32]   -> prints the errors, nothing when it passes; the exit code is grep's
set -u
INO="$1"; DEF=""; [ "${2:-}" = ESP32 ] && DEF="-DESP32"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$(mktemp -d)/sketch.cpp"
{ echo '#include "Arduino.h"'; echo 'SerialT Serial;'; [ "${2:-}" = ESP32 ] && echo 'EspT ESP;'; echo '#include "WiFi.h"'; echo 'WiFiT WiFi;'
  echo '#line 1 "sketch.ino"'; cat "$INO"; echo; echo 'int main() { setup(); loop(); return 0; }'; } > "$OUT"
W() { cygpath -m "$1" | sed -E 's|^([A-Za-z]):|/mnt/\L\1|'; }
# wsl.exe reads stdin: keep it off a caller's while-read loop.
MSYS_NO_PATHCONV=1 wsl.exe -d Ubuntu --exec g++ -std=gnu++17 -fsyntax-only -fpermissive -w $DEF -I "$(W "$HERE")" "$(W "$OUT")" < /dev/null 2>&1 | grep -E "error"
RC=$?
rm -rf "$(dirname "$OUT")"
exit $RC
