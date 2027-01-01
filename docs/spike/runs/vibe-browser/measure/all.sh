#!/bin/bash
# The whole measure, one command, as far as the time allows:   bash all.sh <HHMM: nothing of it runs after>
# 1. the window proves what it must be able to do; 2. the runs that are missing; 3. the complete pages under random names; 4. each one tried by its judge.
# What it leaves for a person or an agent: the pictures, and the things marked "look" or "not tried". It never opens the key and never counts (count.cjs does).
cd "$(dirname "$0")"; unset ELECTRON_RUN_AS_NODE; : "${LOL_REPO:?}" "${TRIAL_WORK:?}" "${TRIAL_FARM:?}" "${1:?the time to stop, like 0600}"
stop=$(date -d "today $1" +%s); [ "$stop" -gt "$(date +%s)" ] || stop=$((stop + 86400)); L=; trap '[ -n "$L" ] && bash "$LOCK" free "$L" measure-pages >/dev/null' EXIT
window() {   # a command with the one hidden window of the measure
  while [ -n "$LOCK" ] && [ -z "$L" ]; do
    [ "$(date +%s)" -lt $((stop - 240)) ] || { echo "$(date +%H:%M) no time left for a window"; exit 0; }
    [ "$(bash "$LOCK" who whole-harness)" = nobody ] && { [ -z "$MEM" ] || bash "$MEM" >/dev/null; } && for l in ${WINDOWS:-window3 window window2}; do bash "$LOCK" take $l measure-pages 0 >/dev/null && { L=$l; break; }; done; [ -n "$L" ] || sleep 15
  done
  "$@"; local r=$?; [ -n "$L" ] && bash "$LOCK" free "$L" measure-pages >/dev/null; L=; return $r
}
window node window-test.cjs || { echo "THE WINDOW FAILS ITS OWN CHECK: nothing is run with it"; exit 1; }
bash run.sh "$1"
for p in $(node -p 'require("./requests.json").requests.map((r) => r.id).join(" ")'); do
  [ -f "judges/$p.cjs" ] || { echo "$p: no judge written yet"; continue; }
  node blind.cjs "$p" | grep -v "already there"; ls results/blind 2>/dev/null | grep -q "^$p-" || continue
  # A judge that was cut is done again: "errors" is the last thing each copy is asked.
  [ "$(grep -s "\"copy\":\"$p-....\",\"item\":\"errors\"" results/judged.jsonl | cut -c1-40 | sort -u | wc -l)" -ge "$(ls results/blind | grep -c "^$p-")" ] || window node judge.cjs "$p"
done
echo "$(date +%H:%M) what is left by hand:"; node -e 'const l=require("fs").readFileSync("results/judged.jsonl","utf8").trim().split("\n").map(JSON.parse),m=new Map();for(const v of l)m.set(v.copy+" "+v.item,v);for(const v of m.values())if(!["pass","fail"].includes(v.verdict)||v.verdict==="fail")console.log(v.verdict,"|",v.copy,v.item,"|",v.evidence)' 2>/dev/null
