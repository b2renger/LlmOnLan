# both.sh <farm> <ip> <lock>: the six tasks, then the six again
cd "$(dirname "$0")"; for r in 1 2; do bash bench.sh $1 $2 $3 $r t2-p5 lampe question t31-tween-bugs t9-ui-signin t17-three-solaire > logs/bench-$1-$r.txt 2>&1 < /dev/null; done
