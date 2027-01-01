# extras.sh: after the six tasks, on Qwen4, one request at a time: the run our guard had cut; two helpers at once; the lamp with Cline's own "--thinking low";
# the picture's page when the model is not declared (no size, no pictures). Then LOL Vibe's two rounds.
cd "$(dirname "$0")"; S="$(cd .. && pwd)"; export LOL_REPO="$(cd ../wm && pwd -W)"; unset ELECTRON_RUN_AS_NODE
bash $S/ten/lock.sh take spark cline $(( $(date -d 19:50 +%s) - $(date +%s) )) || { echo "no lock spark (extras)" >> logs/load.txt; exit 1; }
echo "$(date +%T) extras" >> logs/load.txt
node run2.js qwen4 t31-tween-bugs 3; node run2.js qwen4one sub 1 --opts sub.json; node run2.js qwen4 lampe 1 --opts low.json; node run2.js qwen4 t9-ui-signin 1 --opts nomodel.json
bash $S/ten/lock.sh free spark cline; echo "$(date +%T) done extras" >> logs/load.txt
bash vibe.sh qwen4 18513 spark
