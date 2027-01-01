# extras2.sh: what extras.sh had left, one request at a time, the computer's memory read before each: two helpers at once; the lamp with "--thinking low";
# the picture's page when the model is not declared; then LOL Vibe's agent on the six tasks, one round, as far as the hour allows.
cd "$(dirname "$0")"; S="$(cd .. && pwd)"; export LOL_REPO="$(cd ../wm && pwd -W)"; unset ELECTRON_RUN_AS_NODE; L=""
may() { [ "$(date +%H%M)" -lt "$1" ] || { echo "$(date +%T) too late" >> logs/load.txt; return 1; }; bash $S/ten/mem.sh 14 >> logs/load.txt || { echo "$(date +%T) no memory: stopped" >> logs/load.txt; return 1; }; }
lane() { L=""; while [ "$(date +%H%M)" -lt 2005 ]; do for l in spark sparkb; do if bash $S/ten/lock.sh take $l $1 > /dev/null; then L=$l; echo "$(date +%T) $1 on $L" >> logs/load.txt; return 0; fi; done; sleep 4; done; echo "$(date +%T) no lane" >> logs/load.txt; return 1; }
lane cline || exit 1
may 2000 && node run2.js qwen4one sub 1 --opts sub.json
may 2003 && node run2.js qwen4 lampe 1 --opts low.json
may 2005 && node run2.js qwen4 t9-ui-signin 1 --opts nomodel.json
bash $S/ten/lock.sh free $L cline; echo "$(date +%T) done extras" >> logs/load.txt; sleep 20
lane cline-vibe || exit 1
export LOL_DSH_DIR="$LOL_REPO/shell/dsh/build/dsh-runtime" LOL_FARM_KEY=lol IDE_VISION=1
for t in question lampe t31-tween-bugs t9-ui-signin t17-three-solaire t2-p5; do may 2012 || break; echo "$(date +%T) vibe qwen4 $t 1" >> logs/load.txt; IDE_DATA="$(pwd -W)/vibe-qwen4-1" node vibe-run.js vibe http://127.0.0.1:18513/r/vibe-qwen4-$t-1/v1 65536 assistant 32768 $t 1 >> logs/vibe-qwen4.txt 2>&1 < /dev/null; done
bash $S/ten/lock.sh free $L cline-vibe; echo "$(date +%T) done vibe qwen4" >> logs/load.txt
