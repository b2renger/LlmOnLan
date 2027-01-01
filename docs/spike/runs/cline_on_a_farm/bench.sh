# bench.sh <farm> <ip> <lock> <rep> <task...>: one run after the other; the farm's own load is written before each
cd "$(dirname "$0")"; S="$(cd .. && pwd)"; export LOL_REPO="$(cd ../wm && pwd -W)"; f=$1; ip=$2; lock=$3; rep=$4; shift 4
bash $S/ten/lock.sh take $lock cline 3000 || { echo "no lock $lock" >> logs/load.txt; exit 1; }
for t in "$@"; do curl -s -m 8 http://$ip:41997/lol/self | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const c=JSON.parse(s).capacity;console.log(new Date().toTimeString().slice(0,8),'$f $t $rep','seats',c.seatsUsed+'/'+c.slots,'busy',c.busy,'queued',c.queued)})" >> logs/load.txt; node run.js $f $t $rep; done
bash $S/ten/lock.sh free $lock cline; echo "done $f $rep $*" >> logs/load.txt
