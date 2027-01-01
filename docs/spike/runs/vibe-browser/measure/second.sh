#!/bin/bash
# The second run (README, "A second run"): reads and tries once more from the same pages as made, and reading with the page check's words for two of them.
#   bash second.sh <HHMM: no run starts after> [HHMM: no judge starts after]      the same names in the environment as run.sh, with LOCK and MEM
# The file $TRIAL_WORK/no-window keeps it from opening any. One request at a time to the model, one window at a time (window2): while a judge has it, a way that needs none is asked. Results in results/second.
cd "$(dirname "$0")"; unset ELECTRON_RUN_AS_NODE; : "${LOL_REPO:?}" "${TRIAL_WORK:?}" "${TRIAL_FARM:?}" "${LOCK:?}" "${MEM:?}"
export TRIAL_REQUESTS="$PWD/requests.json" TRIAL_ROWS="$PWD/results/second" TRIAL_FIRST="$PWD/results" TRIAL_CTX=131072; export TRIAL_PAGES="$TRIAL_ROWS/pages"
stop=$(date -d "today ${1:?the time to stop, like 1035}" +%s); late=$([ -n "$2" ] && date -d "today $2" +%s || echo $((stop + 540))); J=; W=window2; say() { echo "$(date +%H:%M:%S) $*"; }
pages="portes pad budget atelier pendu folio quiz affiche frise pixel moyenne bricks kanban photos palette points month serpent memory crit"
mkdir -p "$TRIAL_ROWS/blind"; for p in $pages; do [ -d "$TRIAL_PAGES/$p/make" ] || { mkdir -p "$TRIAL_PAGES/$p"; cp -r "results/pages/$p/make" "$TRIAL_PAGES/$p/"; }; done
have() { [ -d "$TRIAL_PAGES/$1/$2" ]; }
ways() { case $1 in folio|portes) echo "reads tries words1 words2 words3";; *) echo "reads tries";; esac; }
free() { bash "$LOCK" free $1 measure-pages >/dev/null; }
trap 'free spark; [ -z "$J" ] || kill $J 2>/dev/null; free $W' EXIT
window() { [ ! -f "$TRIAL_WORK/no-window" ] && [ "$(bash "$LOCK" who whole-harness)" = nobody ] && bash "$MEM" >/dev/null && bash "$LOCK" take $W measure-pages 0 >/dev/null; }
ask() {   # <request> <way>, once; the model's turn is held for this one only
  bash "$LOCK" take spark measure-pages 20 >/dev/null || { say "the model is held: $(bash "$LOCK" who spark)"; return 1; }
  case $2 in words*) export TRIAL_CHECK="$(node -p "require('./results/second/page-check.json')['$1']")";; esac
  say "$(node ../agent.cjs $2 $1 1 2>>"$TRIAL_WORK/errors.log")"; free spark; sleep 2; }
judge() { say "judge $1"; node judge.cjs $1 >> "$TRIAL_WORK/second-$1.log" 2>&1; free $W; say "judged $1"; }
ready() { for p in $pages; do [ -f "$TRIAL_WORK/judging-$p" ] && continue; ok=1; for w in $(ways $p); do have $p $w || ok=; done; [ -n "$ok" ] && { echo $p; return; }; done; }
next() {   # the next of the ways given that is missing, in the pages' order; reads goes at most three pages ahead of tries, or to the end while nobody may open a window
  n=0; for p in $pages; do for w in $1; do case " $(ways $p) " in *" $w "*) have $p $w || { echo "$p $w"; return; };; esac; done; have $p tries || n=$((n + 1)); [ "$1" = reads ] && [ $n -ge 3 ] && [ "$(bash "$LOCK" who whole-harness)" = nobody ] && return; done; }
judging() { [ -n "$J" ] && kill -0 $J 2>/dev/null; }
while :; do now=$(date +%s); [ $now -lt $late ] || break
  # A judge starts when a page is complete and the window is free.
  if ! judging; then J=; p=$(ready); if [ -n "$p" ] && [ $now -lt $((late - 90)) ] && { [ -n "$(next reads)" ] || [ -n "$(next "words1 words2 words3")" ] || [ $now -ge $stop ] || [ -z "$(next tries)" ]; } && window; then touch "$TRIAL_WORK/judging-$p"; TRIAL_WAYS="$(ways $p)" node blind.cjs $p >/dev/null; judge $p & J=$!; fi; fi
  if [ $now -ge $stop ]; then judging || [ -n "$(ready)" ] || break; sleep 5; continue; fi
  job=$(next tries); p=${job% *}
  if [ -n "$job" ] && have $p reads && ! judging && window; then ask $job; free $W; continue; fi
  # No window: a way that needs none. The page check's words come as soon as the portfolio has its two ways.
  job=; have folio tries && job=$(next "words1 words2 words3"); [ -n "$job" ] || job=$(next reads); [ -n "$job" ] || job=$(next "words1 words2 words3")
  if [ -n "$job" ]; then ask $job; elif judging || [ -n "$(ready)" ] || [ -n "$(next tries)" ]; then sleep 3; else break; fi
done; judging && wait $J; say "the second run ends"
