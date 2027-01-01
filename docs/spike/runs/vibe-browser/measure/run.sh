#!/bin/bash
# The runs of the measure, as far as the time allows:   bash run.sh <HHMM: nothing of it runs after> [request …]
# One line per page and way in results/runs.jsonl, the page each way left in results/pages/<request>/<way>. A second start goes on where the first stopped.
# The file $TRIAL_WORK/lanes, read before each request, says which of the model's lanes may be taken ("spark", or "spark spark2").
# NEED=200: seconds that must be left to start a check (480 if not said). WINDOWS="window2": the only window lanes to take.
# WAYS=reads: only what needs no window (the pages made, and read again); the window's turn comes at the next start without it.
# Needs (README.md): LOL_REPO with its shell built, TRIAL_WORK, TRIAL_FARM, TRIAL_RUNTIME if the coding agent is not in LOL_REPO. LOCK and MEM: the night's scripts, if several agents work.
cd "$(dirname "$0")"; unset ELECTRON_RUN_AS_NODE
: "${LOL_REPO:?}" "${TRIAL_WORK:?}" "${TRIAL_FARM:?}"
export TRIAL_REQUESTS="${TRIAL_REQUESTS:-$PWD/requests.json}" TRIAL_ROWS="${TRIAL_ROWS:-$PWD/results}" TRIAL_CTX=131072; export TRIAL_PAGES="$TRIAL_ROWS/pages"; mkdir -p "$TRIAL_PAGES" "$TRIAL_WORK"
stop=$(date -d "today ${1:?the time to stop, like 0600}" +%s); [ "$stop" -gt "$(date +%s)" ] || stop=$((stop + 86400)); shift
LANE=; SPARK=
free() { [ -n "$SPARK" ] && bash "$LOCK" free $SPARK measure-pages >/dev/null; SPARK=; [ -n "$LANE" ] && bash "$LOCK" free "$LANE" measure-pages >/dev/null; LANE=; return 0; }
trap free EXIT
left() { echo $(( stop - $(date +%s) )); }
have() { grep -qs "\"page\":\"$1\",\"arm\":\"$2\",\"ok\":true" "$TRIAL_ROWS/runs.jsonl"; }
ready() {   # the model first (two lanes, one request of ours at a time), then a window at once; both given back while one is missing
  while [ "$(left)" -gt "$2" ]; do
    [ -z "$LOCK" ] && return 0
    SPARK=; for l in $(cat "$TRIAL_WORK/lanes" 2>/dev/null || echo spark spark2); do bash "$LOCK" take $l measure-pages 0 >/dev/null && { SPARK=$l; break; }; done; [ -n "$SPARK" ] || { sleep 4; continue; }
    [ "$1" = tries ] || return 0
    if [ "$(bash "$LOCK" who whole-harness)" = nobody ] && { [ -z "$MEM" ] || bash "$MEM" >/dev/null; }; then for l in ${WINDOWS:-window3 window window2}; do bash "$LOCK" take $l measure-pages 5 >/dev/null && { LANE=$l; return 0; }; done; fi
    free; sleep 30
  done; return 1
}
one() {   # <request> <way> <seconds that must be left>
  for try in 1 2 3; do have $1 $2 && return 0; ready $2 $3 || { echo "$(date +%H:%M) no time left for $1 $2"; exit 0; }; echo "$(date +%H:%M) $(node ../agent.cjs $2 $1 1 2>>"$TRIAL_WORK/errors.log")"; free; sleep 8; done; have $1 $2
}
i=0
for p in ${@:-$(node -p 'require(process.env.TRIAL_REQUESTS).requests.map((r) => r.id).join(" ")')}; do
  i=$((i + 1)); two="reads tries"; [ $((i % 2)) = 0 ] && two="tries reads"
  one $p make 240 || { echo "$p was not made in three tries: left"; continue; }
  for w in $two; do case " ${WAYS:-reads tries} " in *" $w "*) ;; *) continue;; esac; one $p $w ${NEED:-480} || echo "$p $w: not done in three tries"; done
done
echo "$(date +%H:%M) all that was asked is done"
