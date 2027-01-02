#!/bin/bash
# go.sh check | there | back     Mistral 5 Nano on spark-2cb5 for one night (nano.py does it there; the farm's own switch, no restart of its app)
# `there`: between 23:00 and 05:00 only, with spark2 and spark2b mine, after a check that finds nobody; it first sets the timer on the Spark itself:
# Glimmer comes back at 06:30 (BACK="2027-01-02 06:30:00") even if this computer is off. All of it runs there by itself (a unit of its own, a log): a cut line changes nothing.
H=spark-2cb5; D="$(cd "$(dirname "$0")" && pwd)"; BACK="${BACK:-2027-01-02 06:30:00}"; s() { ssh -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 $H "$@"; }
unit() { s "systemd-run --user --collect $2 --unit=$1 -p StandardOutput=append:\$HOME/lol-session-d0101/$4.log -p StandardError=append:\$HOME/lol-session-d0101/$4.log /usr/bin/python3 -u \$HOME/lol-session-d0101/nano.py $3 2>&1"; }
# runs one word of nano.py there, and waits for its END line
go() { s "rm -f ~/lol-session-d0101/$1-now.log"; unit lol-nano-$1-now "" $1 $1-now || return 1
  for i in $(seq 1 400); do sleep 5; e=$(s "grep ' END ' ~/lol-session-d0101/$1-now.log" 2>/dev/null) && break; done; s "cat ~/lol-session-d0101/$1-now.log"; case "$e" in *"END $1 good"*) return 0;; *) return 1;; esac; }
case "$1" in
  check) s 'mkdir -p ~/lol-session-d0101 && cat > ~/lol-session-d0101/nano.py' < "$D/nano.py" && go check;;
  there) h=$(date +%-H); [ "$h" -ge 23 ] || [ "$h" -lt 5 ] || { echo "$(date +%H:%M): not before 23:00"; exit 1; }
         for l in spark2 spark2b; do case "$(bash "$D/../ten/lock.sh" who $l)" in "apps-models "*) ;; *) echo "$l is not mine"; exit 1;; esac; done
         "$0" check || exit 1
         s "systemctl --user is-active -q lol-nano-back.timer" || unit lol-nano-back "--on-calendar='$BACK' --timer-property=AccuracySec=1s" back back || exit 1
         go there;;
  back)  go back; r=$?; [ $r = 0 ] && s 'systemctl --user stop lol-nano-back.timer'; s 'systemctl --user list-units --all --no-pager --no-legend "lol-*"'; exit $r;;
  *) sed -n 2,4p "$0"; exit 2;;
esac
