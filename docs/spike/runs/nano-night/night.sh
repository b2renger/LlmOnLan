#!/bin/bash
# night.sh forms <label> <arms> | unreal | vibe | folder     step 2 of the Nano night, each against spark-2cb5 while it serves Nano. UNTIL=0530: no new try from that hour on.
# It starts nothing unless spark2 and spark2b are mine and /lol/self names Nano, and looks at the model again at the end.
S=${S:?the folder that holds the benches}; N=$S/nano; GATE=http://10.10.16.218:4000/v1; export UNTIL=${UNTIL:-0530}
PY=${PY:?a Python 3.12}; export PYTHONIOENCODING=utf-8 PYTHONDONTWRITEBYTECODE=1
model() { curl -s -m 10 http://10.10.16.218:41997/lol/self | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);console.log(j.backend.model,"healthy",j.healthy,"clients",j.usage.clients)}catch{console.log("no answer")}})'; }
ready() { for l in spark2 spark2b; do case "$(bash $S/ten/lock.sh who $l)" in "apps-models "*) ;; *) echo "$l is not mine: $(bash $S/ten/lock.sh who $l)"; exit 1;; esac; done; m=$(model); echo "$(date +%H:%M:%S) $m"; case "$m" in *Nano*"healthy true"*) ;; *) echo "not Nano: nothing started"; exit 1;; esac; }
late() { local h=$((10#$(date +%H%M))); [ $h -ge $((10#$UNTIL)) ] && [ $h -lt 1200 ]; }
place() { while [ "$(bash $S/ten/lock.sh who whole-harness)" != nobody ]; do sleep 5; done; bash $S/ten/mem.sh 25 >/dev/null 2>&1 || bash $S/ten/memwait.sh 25 20 >/dev/null 2>&1; }
ready
case "$1" in
  forms) cd $N/forms || exit 1; node $S/wk/docs/spike/runs/forced-forms/ask.mjs 10.10.16.218 "${2:?a label}" "${3:?arms}";;
  unreal) ROUND=$S/wk/docs/spike/runs/mcp-round LANES=$S/ten KEY=lol $PY -u $N/nano_round.py $N/unreal;;
  vibe) export LOL_DSH_DIR=${LOL_DSH_DIR:?the folder dsh-runtime of a build} LOL_FARM_KEY=lol IDE_VISION=1 LOL_REPO=$S/wv; unset ELECTRON_RUN_AS_NODE; cd $S/names || exit 1
    for n in 1 2 3 4 5 6; do for t in t2-p5 lampe; do [ -s "$N/vibe/$t-$n/results.jsonl" ] && continue; late && { echo "no new try from $UNTIL on"; break 2; }; place
      echo "$(date +%H:%M:%S) $t $n $(IDE_DATA="$N/vibe/$t-$n" node vibe-run.js nano $GATE 65536 assistant 32768 $t $n 2>&1 < /dev/null | tail -1 | cut -c1-420)"; done; done;;
  folder) cd $N/box || exit 1; FARM=$GATE UNDER="Mistral 5 Nano" WORK=$N/box node bench.mjs ${CHAT:-chat-snap} main-snap/documents.js $S/wb/docs/spike/runs/doc-bench texts.json nano-20.json W01,W02,W03,W04,W05,W06,W07,W08,M01,M02,M03,M04,M05,M06,N01,N02,N03,N04,N05,N06;;
  *) sed -n 2,3p "$0"; exit 2;;
esac
echo "$(date +%H:%M:%S) at the end: $(model)"
