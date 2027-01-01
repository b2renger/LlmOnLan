# extras.sh: after the six tasks, on Qwen4: two helpers at once; the picture's page when the model is not declared (no size, no pictures)
cd "$(dirname "$0")"; S="$(cd .. && pwd)"; export LOL_REPO="$(cd ../wm && pwd -W)"; unset ELECTRON_RUN_AS_NODE
sleep 25; bash $S/ten/lock.sh take spark cline 9000 || { echo "no lock spark (extras)" >> logs/load.txt; exit 1; }
node run2.js qwen4 t31-tween-bugs 3; node run2.js qwen4one sub 1 --opts sub.json; node run2.js qwen4 t9-ui-signin 1 --opts nomodel.json
bash $S/ten/lock.sh free spark cline; echo "done extras" >> logs/load.txt
