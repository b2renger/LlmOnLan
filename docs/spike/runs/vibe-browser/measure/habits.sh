#!/bin/bash
# Apart from the rule (README, "Apart: reading with six questions"): reading again once more, with six questions to ask the code, and the page check's errors where it names some. No window.
#   bash habits.sh <HHMM: no run starts after>      the same names in the environment as run.sh, with LOCK; one request at a time to the model. Results in results/habits. Then TRIAL_ROWS=results/habits TRIAL_WAYS=words4 node blind.cjs <pages>, and judge.cjs.
cd "$(dirname "$0")"; unset ELECTRON_RUN_AS_NODE; : "${LOL_REPO:?}" "${TRIAL_WORK:?}" "${TRIAL_FARM:?}" "${LOCK:?}"
export TRIAL_REQUESTS="$PWD/requests.json" TRIAL_ROWS="$PWD/results/habits" TRIAL_CTX=131072; export TRIAL_PAGES="$TRIAL_ROWS/pages"
stop=$(date -d "today ${1:?the time to stop, like 0240}" +%s); SP=; trap '[ -z "$SP" ] || bash "$LOCK" free $SP measure-pages >/dev/null' EXIT
for p in $(node -p 'require("./requests.json").requests.map((r) => r.id).join(" ")'); do
  mkdir -p "$TRIAL_PAGES/$p"; [ -d "$TRIAL_PAGES/$p/make" ] || cp -r "results/pages/$p/make" "$TRIAL_PAGES/$p/"; [ -d "$TRIAL_PAGES/$p/words4" ] && continue
  SP=; while [ -z "$SP" ]; do [ "$(date +%s)" -lt "$stop" ] || { echo "$(date +%H:%M:%S) no time left"; exit 0; }; for l in ${LANES:-spark sparkb}; do bash "$LOCK" take $l measure-pages 0 >/dev/null && { SP=$l; break; }; done; [ -n "$SP" ] || sleep 4; done
  export TRIAL_CHECK="$(node -e 'const e = require("./results/second/page-check.json")[process.argv[1]], t = require("fs").readFileSync("habits.txt", "utf8").trim(); process.stdout.write(t + (e ? "\n\n" + e.replace(" Fix them, and change nothing else:", "") : ""))' $p)"
  echo "$(date +%H:%M:%S) $(node ../agent.cjs words4 $p 1 2>>"$TRIAL_WORK/errors.log")"; bash "$LOCK" free $SP measure-pages >/dev/null; SP=; sleep 2
done; echo "$(date +%H:%M:%S) all that was asked is done"
