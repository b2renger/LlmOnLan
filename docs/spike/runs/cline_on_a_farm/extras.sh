# extras.sh: after the six tasks, on Qwen4, one request at a time, in whichever of the Spark's two lanes frees first: the run our guard had cut; two helpers at once;
# the lamp with Cline's own "--thinking low"; the picture's page when the model is not declared (no size, no pictures).
cd "$(dirname "$0")"; S="$(cd .. && pwd)"; export LOL_REPO="$(cd ../wm && pwd -W)"; unset ELECTRON_RUN_AS_NODE; L=""
while [ "$(date +%H%M)" -lt 1955 ]; do for l in spark sparkb; do if bash $S/ten/lock.sh take $l cline > /dev/null; then L=$l; break 2; fi; done; sleep 4; done
[ -n "$L" ] || { echo "no lane on spark-59f9 (extras)" >> logs/load.txt; exit 1; }
echo "$(date +%T) extras $L" >> logs/load.txt
node run2.js qwen4 t31-tween-bugs 3; node run2.js qwen4one sub 1 --opts sub.json; node run2.js qwen4 lampe 1 --opts low.json; [ "$(date +%H%M)" -lt 2008 ] && node run2.js qwen4 t9-ui-signin 1 --opts nomodel.json
bash $S/ten/lock.sh free $L cline; echo "$(date +%T) done extras" >> logs/load.txt
