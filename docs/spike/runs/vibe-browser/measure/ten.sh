#!/bin/bash
# Ten other pages (README): made once, then read again twice each way from copies: plainly (reads), and with the six questions of habits.txt (asks). No window.
#   bash ten.sh <HHMM: no run starts after>      the same names in the environment as run.sh, with LOCK; one request at a time to the model. Again with the same words: it goes on where it stopped. Then blind.cjs (TRIAL_ROWS=results/ten TRIAL_WAYS="make reads1 reads2 asks1 asks2"), and two judges.
cd "$(dirname "$0")"; unset ELECTRON_RUN_AS_NODE; : "${LOL_REPO:?}" "${TRIAL_WORK:?}" "${TRIAL_FARM:?}" "${LOCK:?}"
export TRIAL_REQUESTS="$PWD/ten/requests.json" TRIAL_CTX=131072; R="$PWD/results/ten"; W="$TRIAL_WORK/ten"; L=${LANE:-sparkb}; mkdir -p "$R/pages"
stop=$(date -d "today ${1:?the time to stop, like 0240}" +%s); held=; trap '[ -z "$held" ] || bash "$LOCK" free $L measure-pages >/dev/null' EXIT
ids=$(node -p 'require("./ten/requests.json").requests.map((r) => r.id).join(" ")')
ask() {   # <request> <way in the script> <run> <name in the results>
  [ -d "$R/pages/$1/$4" ] && return; export TRIAL_ROWS="$W/$3" TRIAL_PAGES="$W/$3/pages"; mkdir -p "$TRIAL_PAGES/$1"; [ "$2" = make ] || [ -d "$TRIAL_PAGES/$1/make" ] || cp -r "$R/pages/$1/make" "$TRIAL_PAGES/$1/"
  until [ -n "$held" ]; do [ "$(date +%s)" -lt "$stop" ] || { echo "$(date +%H:%M:%S) no time left"; exit 0; }; bash "$LOCK" take $L measure-pages 0 >/dev/null && held=1 || sleep 4; done
  echo "$(date +%H:%M:%S) $(node ../agent.cjs $2 $1 1 2>>"$TRIAL_WORK/errors.log") -> $4"; bash "$LOCK" free $L measure-pages >/dev/null; held=
  [ -d "$TRIAL_PAGES/$1/$2" ] && { mkdir -p "$R/pages/$1"; cp -r "$TRIAL_PAGES/$1/$2" "$R/pages/$1/$4"; node -e 'const fs = require("fs"), [f, to, way] = process.argv.slice(1), r = JSON.parse(fs.readFileSync(f, "utf8").trim().split("\n").pop()); fs.appendFileSync(to, JSON.stringify({ ...r, arm: way }) + "\n")' "$TRIAL_ROWS/runs.jsonl" "$R/runs.jsonl" $4; }; sleep 2; }
for p in $ids; do ask $p make make make; done
# The way that goes first changes from one page to the next, and from one run to the other.
n=0; for k in 1 2; do for p in $ids; do n=$((n + 1)); for w in $([ $(((n + k) % 2)) = 0 ] && echo "reads asks" || echo "asks reads"); do [ -d "$R/pages/$p/make" ] || continue
  if [ $w = reads ]; then ask $p reads run$k reads$k; else export TRIAL_CHECK="$(cat habits.txt)"; ask $p words6 run$k asks$k; fi; done; done; done; echo "$(date +%H:%M:%S) all that was asked is done"
