#!/bin/bash
# What the farm needs to know about vLLM on this computer, as key=value lines (farm/src/vllm.js parseStatus).
# Read-only: it starts, stops and creates nothing. Env: LOL_VLLM_ROOT (default ~/lol-vllm), LOL_VLLM_ROOTS (more
# roots to look for an install in, colon-separated).
#   home= arch= root= distro= uv= curl=      this Linux, and the tools install.sh needs
#   cc=                                       a C compiler (vLLM builds a small GPU launcher with it at each start)
#   gpu=<name>, <MiB total>, <MiB free>, <compute capability>   (no line: nvidia-smi sees no GPU)
#   mem_total_kb= mem_available_kb= disk_free_kb=   (the disk under the root)
#   install=<root> <vLLM version>             one per root with a vLLM, and venv_link=<root> when its .venv is a link,
#                                             audio=<root> when it has vLLM's sound extras
#   model=<folder> <kB> vision=<0|1> native=<window> partial=<0|1>   one per folder in <root>/hf (a GGUF folder: its
#                                             config/ read, partial until it is there)
#   pathmodel=<kB> vision= native= partial= <path>   one per folder of LOL_VLLM_PATHS_B64 that holds a model
#   running=<pgid>, then env=LOL_VLLM_…=, arg=<each `vllm serve` argument, the model first>, ready=1
#   found=<root> <port> <pgid>                every serve.sh running on this computer, from any root
#   guard=<the memory guard's last line>  installing=<pgid>  managed=1 (the farm owns the root)
set -u
ex() { echo "${1/#\~/$HOME}"; }
leader() { [ -n "$1" ] && grep -qa "$2" "/proc/$1/cmdline" 2>/dev/null; }
# The root a process runs from: its LOL_VLLM_ROOT, default ~/lol-vllm (empty when its environment is not readable).
rootof() { local r; [ -r "/proc/$1/environ" ] || return; r=$(tr '\0' '\n' < "/proc/$1/environ" 2>/dev/null | sed -n 's/^LOL_VLLM_ROOT=//p' | head -1); r=$(ex "${r:-$HOME/lol-vllm}"); echo "${r%/}"; }
# A pid file names this root's own script only when that leader runs from this root: WSL hands out the same low pids
# at every boot, so a file left in one root can name another root's live server.
# And never a plugin's instance (serve.sh's LOL_VLLM_INSTANCE): this report is the engine's.
instof() { tr '\0' '\n' < "/proc/$1/environ" 2>/dev/null | sed -n 's/^LOL_VLLM_INSTANCE=//p' | head -1; }
ours() { leader "$1" "$2" && [ "$(rootof "$1")" = "${ROOT%/}" ] && [ -z "$(instof "$1")" ]; }
ROOT=$(ex "${LOL_VLLM_ROOT:-$HOME/lol-vllm}")
echo "home=$HOME"; echo "arch=$(uname -m)"; echo "root=$ROOT"; echo "distro=${WSL_DISTRO_NAME:-}"
echo "uv=$(command -v uv || { [ -x "$HOME/.local/bin/uv" ] && echo "$HOME/.local/bin/uv"; })"
echo "curl=$(command -v curl)"
echo "cc=$(command -v gcc || command -v cc || command -v clang)"
g=$(nvidia-smi --query-gpu=name,memory.total,memory.free,compute_cap --format=csv,noheader,nounits 2>/dev/null | head -1)
[ -n "$g" ] && echo "gpu=$g"
awk '/^MemTotal:/{print "mem_total_kb=" $2} /^MemAvailable:/{print "mem_available_kb=" $2}' /proc/meminfo
# The disk the models go to: hf/ (a link to the farm's model folder after a move), else the root (it may not exist yet).
d="$ROOT/hf"; while [ ! -d "$d" ]; do d=$(dirname "$d"); done
echo "disk_free_kb=$(df -Pk "$d/" | awk 'NR==2{print $4}')"
seen=:
IFS=: read -ra MORE <<< "${LOL_VLLM_ROOTS:-}"
for r in "$ROOT" "${MORE[@]}"; do
  r=$(ex "$r"); case "$seen" in *":$r:"*) continue;; esac; seen="$seen$r:"
  [ -x "$r/.venv/bin/vllm" ] || continue
  v=$(ls -d "$r"/.venv/lib/python3*/site-packages/vllm-*.dist-info 2>/dev/null | tail -1); v=${v##*/vllm-}
  echo "install=$r ${v%.dist-info}"
  [ -L "$r/.venv" ] && echo "venv_link=$r"
  # vLLM's sound extras (install.sh's vllm[audio]): without them a message with sound fails.
  ls "$r"/.venv/lib/python3*/site-packages/soundfile.py >/dev/null 2>&1 && echo "audio=$r"
done
for m in "$ROOT"/hf/*/; do
  [ -d "$m" ] || continue
  # An unfinished file: an .incomplete (<hash>.<ETag>[.<random>].incomplete) whose ETag has no .metadata beside it yet.
  # huggingface_hub names each attempt's temp file uniquely and keeps a stopped one (a Stop is a TERM: no cleanup), and
  # the next download finishes the file under another name: counted, it kept a whole model "partly downloaded" for good
  # (review 2026-11-24, reproduced: Stop, then Download again).
  c="$m/config.json"; inc=; g=
  while IFS= read -r f; do
    e=$(basename "$f" | cut -d. -f2)
    grep -qsx -- "$e" "$(dirname "$f")"/*.metadata || { inc=$f; break; }
  done < <(find "$m" -name '*.incomplete' 2>/dev/null)
  # A model published as one GGUF file (Flint's NVFP4): its config is the other repo's, in config/ (install.sh).
  [ -f "$c" ] || { ls "$m"*.gguf >/dev/null 2>&1 && g=1 && c="$m/config/config.json"; }
  [ -f "$c" ] || [ -n "$g" ] || [ -n "$inc" ] || continue   # a folder that is not a model
  vis=0; grep -q '"vision_config"' "$c" 2>/dev/null && vis=1
  nat=$(grep -o '"max_position_embeddings": *[0-9]*' "$c" 2>/dev/null | head -1 | grep -o '[0-9]*$')
  part=0; { [ -n "$inc" ] || [ ! -f "$c" ]; } && part=1
  echo "model=$(basename "$m") $(du -sk "$m" | cut -f1) vision=$vis native=${nat:-} partial=$part"
done
# The list's models by their own folder anywhere in this Linux (LOL_VLLM_PATHS_B64: their paths, NUL-separated, in
# base64): a line for each that holds a model, the path last.
if [ -n "${LOL_VLLM_PATHS_B64:-}" ]; then
  while IFS= read -r -d '' m || [ -n "$m" ]; do
    c="$m/config.json"; [ -f "$c" ] || continue
    inc=$(find "$m" -name '*.incomplete' 2>/dev/null | head -1)
    vis=0; grep -q '"vision_config"' "$c" 2>/dev/null && vis=1
    nat=$(grep -o '"max_position_embeddings": *[0-9]*' "$c" 2>/dev/null | head -1 | grep -o '[0-9]*$')
    part=0; [ -n "$inc" ] && part=1
    echo "pathmodel=$(du -skL "$m" 2>/dev/null | cut -f1) vision=$vis native=${nat:-} partial=$part $m"
  done < <(printf %s "$LOL_VLLM_PATHS_B64" | base64 -d 2>/dev/null)
fi
G=$(cat "$ROOT/run/vllm.pgid" 2>/dev/null)
if ours "$G" 'serve\.sh'; then
  echo "running=$G"
  tr '\0' '\n' < "/proc/$G/environ" 2>/dev/null | grep -E '^LOL_VLLM_(PORT|MIN_FREE_GB|ARGS_B64)=' | sed 's/^/env=/'
  p=$(pgrep -o -g "$G" -f ' serve ')   # vLLM's API server: `… vllm serve <model> <flags>`
  [ -n "$p" ] && tr '\0' '\n' < "/proc/$p/cmdline" | sed -n '/^serve$/,$p' | tail -n +2 | sed 's/^/arg=/'
  curl -sf -o /dev/null -m 5 --unix-socket "$ROOT/run/vllm.sock" http://localhost/health && echo "ready=1"
fi
for p in $(pgrep -f 'serve\.sh'); do
  [ "$(cut -d' ' -f5 "/proc/$p/stat" 2>/dev/null)" = "$p" ] && leader "$p" 'serve\.sh' || continue   # a group leader
  [ -z "$(instof "$p")" ] || continue   # a plugin's instance is no engine to take over
  pt=$(tr '\0' '\n' < "/proc/$p/environ" 2>/dev/null | sed -n 's/^LOL_VLLM_PORT=//p')
  echo "found=$(rootof "$p") ${pt:-8100} $p"
done
[ -e "$ROOT/run/vllm.guard" ] && echo "guard=$(grep '^\[guard\]' "$ROOT/logs/vllm.log" 2>/dev/null | tail -1)"
I=$(cat "$ROOT/run/install.pgid" 2>/dev/null)
ours "$I" 'install\.sh' && echo "installing=$I"
[ -e "$ROOT/run/managed-by-farm" ] && echo "managed=1"
exit 0
