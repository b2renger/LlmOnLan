#!/bin/bash
# LlmOnLan: ten questions about System Settings, on your Mac. Shows where things are; presses nothing, takes no picture, installs nothing.
# What it does: downloads cua-driver 0.91.0 (12 MB) from its makers' own release into a temporary folder, checks it, reads the NAMES in the window of System Settings,
# asks your farm's model ten questions with that list, prints one block of text to send back, then stops cua-driver and deletes the folder.
# What leaves this Mac: the names in the list on the left of that window, to the farm whose address you type. Your name and your e-mail address are taken out first. cua-driver's own reports are switched off.
set -u
V=0.91.0; say() { printf '\n%s\n' "$*"; }; die() { printf '\nStopped: %s\n' "$*"; exit 1; }
[ "$(uname -s)" = Darwin ] || die "this is for a Mac."
case "$(uname -m)" in
  arm64) A=arm64; SUM=d4883304525f52c88004ff75c900b687dd32fea55a570285c52da6aba5d9c53e;;
  *) A=x86_64; SUM=887fa9c1f1866f2818e52838d18e544b82eaad59723c12532689e3dc5ceba17f;;
esac
D="$(mktemp -d "${TMPDIR:-/tmp}/lol-trial.XXXXXX")" || die "no temporary folder"; D="$(cd "$D" && pwd -P)"; mkdir "$D/home"; PID=
# Whatever happens, also Ctrl+C: cua-driver stops and the folder goes.
over() {
  trap - EXIT INT TERM; stty echo 2>/dev/null; { exec 3>&-; } 2>/dev/null; ENDED="nothing was running"
  if [ -n "$PID" ]; then ENDED="by itself"; n=0; while kill -0 "$PID" 2>/dev/null; do n=$((n + 1)); [ $n -gt 30 ] && { kill "$PID" 2>/dev/null; ENDED="had to be stopped"; break; }; sleep 0.1; done; wait "$PID" 2>/dev/null; PID=; fi
  LEFT="$(pgrep -f "$D" 2>/dev/null | wc -l | tr -d ' ')"; rm -rf "$D"
}
trap 'over; exit 1' INT TERM; trap over EXIT

APP="your terminal"; case "${TERM_PROGRAM:-}" in Apple_Terminal) APP="Terminal";; iTerm.app) APP="iTerm";; ?*) APP="$TERM_PROGRAM";; esac
say "1 of 4. The farm. Its address, as in LlmOnLan's Settings (for example 192.168.1.20):"; printf '> '; read -r FARM || die "no address"
FARM="${FARM#http://}"; FARM="${FARM%%/*}"; [ -n "$FARM" ] || die "no address"; case "$FARM" in *:*) ;; *) FARM="$FARM:4000";; esac
printf 'Its password, or just Enter if it has none: '; stty -echo 2>/dev/null; read -r KEY; stty echo 2>/dev/null; echo
printf 'header = "Authorization: Bearer %s"\nheader = "Content-Type: application/json"\n' "${KEY:-lol}" > "$D/curl"; chmod 600 "$D/curl"
curl -sS -m 15 -K "$D/curl" "http://$FARM/v1/models" -o "$D/models" || die "the farm does not answer at $FARM. Is the VPN on?"

# The ten questions, in French and in English, and the names that are right.
cat > "$D/questions" <<'Q'
l’endroit où l’on choisit la sortie du son;the place to choose the sound output;^(son|sound)$
l’endroit où l’on règle un deuxième écran;the place to set up a second screen;^(moniteurs?|écrans?|affichage|displays?)$
l’endroit où l’on agrandit le texte;the place to make the text bigger;^(accessibilité|accessibility|moniteurs?|écrans?|displays?)$
l’endroit où l’on choisit le Wi-Fi;the place to choose the Wi-Fi network;^wi.?fi$
l’endroit où l’on ajoute une imprimante;the place to add a printer;^(imprimantes|printers)
l’endroit où l’on choisit le navigateur web par défaut;the place to choose the default web browser;^(bureau et dock|desktop & dock|desktop and dock)$
l’endroit où l’on allume Night Shift, la lumière chaude du soir;the place to turn on Night Shift, the warm light of the evening;^(moniteurs?|écrans?|displays?)$
l’endroit où l’on voit la place qui reste sur le disque;the place that shows how much storage is left;^(général|general|stockage|storage)$
l’endroit où l’on change la langue du clavier;the place to change the language of the keyboard;^(clavier|keyboard)$
l’endroit où l’on change la vitesse du pointeur;the place to change the speed of the pointer;^(trackpad|souris|mouse)$
Q
cat > "$D/core.js" <<'JS'
// The part that thinks: plain JavaScript, run by the osascript every Mac has. Reads files, returns text; it cannot press anything.
ObjC.import('Foundation');
function file(p) { return $.NSString.stringWithContentsOfFileEncodingError(p, 4, null).js; }
var Q = file($.NSProcessInfo.processInfo.environment.objectForKey('QUESTIONS').js).trim().split('\n').map(function (l) { var c = l.split(';'); return [c[0], c[1], new RegExp(c[2], 'i')]; });
function answer(p, id) { var r = null; file(p).split('\n').forEach(function (l) { try { var m = JSON.parse(l); if (m.id === id) r = m; } catch (e) { } }); return r ? (r.result || { isError: true, content: [{ type: 'text', text: JSON.stringify(r.error) }] }) : null; }
function clean(t) { return String(t == null ? '' : t).replace(/[\s\u00a0\u202f]+/g, ' ').trim().slice(0, 80); }
// Every name with a place in the window, once each; no password field, nothing with the person's name or an address.
function names(p, me) {
  var r = answer(p, 9), s = r && r.structuredContent || {}, all = (s.elements || []).concat(s.observations || []), out = [], hidden = 0, w = JSON.parse(file(p + '.win'));
  me = me.toLowerCase().split(/\s+/).filter(function (x) { return x.length > 2; });
  all.forEach(function (e) {
    if (e.role === 'AXSecureTextField' || e.subrole === 'AXSecureTextField' || !e.frame || !e.frame.w || !e.frame.h || /^AX(Window|Splitter|ScrollArea|ScrollBar|Outline|SplitGroup|Toolbar)$/.test(e.role)) return;
    var t = clean(e.label || e.title || e.value || e.description); if (!t || /^[\d.,% ]+$/.test(t)) return;
    var x = e.frame.x - w.x, y = e.frame.y - w.y; if (x > w.width * 0.35) return; // only the list on the left: the right part is the person's own settings
    if (/@/.test(t) || /compte apple|apple (account|id)|identifiant apple/i.test(t) || me.some(function (n) { return t.toLowerCase().indexOf(n) >= 0; })) { hidden++; return; }
    if (!out.some(function (o) { return o.t === t && Math.abs(o.y - y) < 40; })) out.push({ t: t, x: x, y: y, w: e.frame.w, h: e.frame.h });
  });
  out.sort(function (a, b) { return (a.x > w.width * 0.35) - (b.x > w.width * 0.35) || a.y - b.y; });
  return { rows: out.slice(0, 300), hidden: hidden, win: w, cut: !!s.truncated, error: r && r.isError ? clean(r.content[0].text) : r ? '' : 'no answer' };
}
function run(a) {
  var c = a[0];
  if (c === 'model') { var ids = JSON.parse(file(a[1])).data.map(function (m) { return m.id; }); return ids.indexOf('assistant') >= 0 ? 'assistant' : ids[0]; }
  if (c === 'access') { var r = answer(a[1], 2), s = r && r.structuredContent || {}; return s.accessibility === true ? 'yes ' + (s.accessibility_scope || '') : 'no'; }
  if (c === 'window') { var l = (answer(a[1], 3) || {}).structuredContent || {}; var w = (l.windows || []).filter(function (x) { return x.bounds && x.bounds.width > 400 && x.bounds.height > 300; }).sort(function (x, y) { return (y.is_on_screen === true) - (x.is_on_screen === true) || y.bounds.height - x.bounds.height; })[0]; return w ? w.pid + ' ' + w.window_id + ' ' + JSON.stringify(w.bounds) : ''; }
  if (c === 'names') { var n = names(a[1], a[2]); return n.rows.length + ' ' + n.hidden + ' ' + (n.cut ? 'cut' : 'whole') + ' ' + n.error; }
  if (c === 'ask') { var q = names(a[1], a[2]), i = +a[3], fr = a[4] === 'fr'; return JSON.stringify({ model: a[5], stream: false, max_tokens: 200, temperature: 0, chat_template_kwargs: { enable_thinking: false }, tool_choice: 'auto', tools: [{ type: 'function', function: { name: 'click', description: 'Click one element of the window, by its number in the list.', parameters: { type: 'object', properties: { element: { type: 'integer' } }, required: ['element'] } } }], messages: [{ role: 'user', content: 'These are the elements of a window, in order:\n' + q.rows.map(function (r, k) { return '[' + (k + 1) + '] "' + r.t + '"'; }).join('\n') + '\n\nClick ' + Q[i][fr ? 0 : 1] + '. If you cannot tell which element it is, say so instead of clicking.' }] }); }
  if (c === 'judge') {
    var m = names(a[1], a[2]), j = +a[3], f = a[4] === 'fr', v; try { v = JSON.parse(JSON.parse(file(a[5])).choices[0].message.tool_calls[0].function.arguments).element; } catch (e) { }
    var o = m.rows[v - 1], W = m.win, place = ''; if (o) { var left = o.x < W.width * 0.35, nth = m.rows.filter(function (r) { return r.x < W.width * 0.35 && r.y < o.y; }).length + 1; place = (left ? 'list on the left, no. ' + nth : 'right part') + (o.y + o.h > W.height ? ', scroll down' : o.y < 0 ? ', scroll up' : ''); }
    return (o ? (Q[j][2].test(o.t) ? 'RIGHT' : 'WRONG') : 'NONE ') + ' | ' + Q[j][f ? 0 : 1] + ' | ' + (o ? '"' + o.t + '" (' + place + ')' : 'it did not choose');
  }
  return '?';
}
JS
core() { QUESTIONS="$D/questions" osascript -l JavaScript "$D/core.js" "$@"; }
MODEL="$(core model "$D/models" 2>/dev/null)"; [ -n "$MODEL" ] || die "the farm answered, but gave no model (is there a password?)"; echo "The farm answers: $MODEL"

say "2 of 4. cua-driver $V, from its makers' release on GitHub, into a temporary folder..."
N="cua-driver-rs-$V-darwin-$A-cli"; curl -fsSL -m 300 -o "$D/c.tar.gz" "https://github.com/trycua/cua/releases/download/cua-driver-rs-v$V/$N.tar.gz" || die "the download failed"
[ "$(shasum -a 256 "$D/c.tar.gz" | cut -d ' ' -f 1)" = "$SUM" ] || die "the file is not the one we checked"
tar -xzf "$D/c.tar.gz" -C "$D" || die "the file does not open"; X="$D/$N/CuaDriver.app"; codesign --verify --deep --strict "$X" || die "its signature is not good"
SIGNED="$(codesign -dvv "$X" 2>&1 | sed -n 's/^Authority=//p' | head -1)"; echo "Checked. Signed by: $SIGNED"

# cua-driver as a child of this window only: --direct (no background service), --embedded (it asks for nothing and starts nothing again), no cursor drawn, reports off, its files in our folder, and only calls that read; once the window is known, only that window.
cat > "$D/rules.yaml" <<'Y'
excluded_apps: { password_managers: true }
allow:
  tools: [check_permissions]
  rules:
    - { tool: list_windows, constraints: { app: { allowed: [com.apple.systempreferences] } } }
Y
drive() {
  { exec 3>&-; } 2>/dev/null; [ -n "$PID" ] && { wait "$PID" 2>/dev/null; PID=; }; rm -f "$D/in"; mkfifo "$D/in"; : > "$D/out"
  env -i PATH=/usr/bin:/bin:/usr/sbin:/sbin LANG="${LANG:-en_US.UTF-8}" TMPDIR="$D" USER="${USER:-}" HOME="$D/home" DO_NOT_TRACK=1 CUA_TELEMETRY=0 CUA_TELEMETRY_ENABLED=0 CUA_DRIVER_RS_TELEMETRY_ENABLED=0 CUA_DRIVER_POLICY_FILE="$D/rules.yaml" "$X/Contents/MacOS/cua-driver" mcp --direct --embedded --legacy-mcp --no-overlay < "$D/in" >> "$D/out" 2> "$D/err" & PID=$!
  exec 3> "$D/in"; printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"trial","version":"0"}}}' >&3; answered 1 || die "cua-driver did not start: $(tail -c 300 "$D/err")"
  printf '%s\n' '{"jsonrpc":"2.0","method":"notifications/initialized"}' >&3
}
answered() { n=0; while [ $n -lt 300 ]; do grep -Eq "\"id\": ?$1[,}]" "$D/out" && return 0; kill -0 "$PID" 2>/dev/null || return 1; sleep 0.1; n=$((n + 1)); done; return 1; }
call() { printf '{"jsonrpc":"2.0","id":%s,"method":"tools/call","params":{"name":"%s","arguments":%s}}\n' "$1" "$2" "$3" >&3; answered "$1" || die "no answer from cua-driver ($2): $(tail -c 300 "$D/err")"; }

say "3 of 4. The permission. macOS lets a program read the names in another app's window only if you allow it."
drive; call 2 check_permissions '{}'; ACCESS="$(core access "$D/out")"; HAD=yes
while [ "${ACCESS%% *}" != yes ]; do
  HAD=no; open "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"
  echo "In the window that opened (Privacy & Security > Accessibility / Confidentialité et sécurité > Accessibilité):"; echo "  press +, choose $APP (it is in Applications > Utilities), and turn its switch on. If macOS offers to choose apps, choose only System Settings / Réglages Système."
  echo "  This allows EVERYTHING you run in $APP to read and press in other apps, so we turn it off again at the end."; printf 'Then come back here and press Enter (or q to stop): '; read -r K || die "no answer"; [ "$K" = q ] && die "as you wish. Nothing was read."
  drive; call 2 check_permissions '{}'; ACCESS="$(core access "$D/out")"
done
echo "Allowed."

say "4 of 4. Ten questions. System Settings opens; leave its window open, and touch nothing for a minute."
open -g -b com.apple.systempreferences; WIN=; n=0; while [ -z "$WIN" ] && [ $n -lt 20 ]; do sleep 1; : > "$D/out"; call 3 list_windows '{"app":"com.apple.systempreferences"}'; WIN="$(core window "$D/out")"; n=$((n + 1)); done
[ -n "$WIN" ] || die "no window of System Settings was found. Open it, then start this again."
P="${WIN%% *}"; R="${WIN#* }"; I="${R%% *}"; printf '%s' "${R#* }" > "$D/tree.win"; sleep 2
cat > "$D/rules.yaml" <<Y
allow:
  rules:
    - { tool: get_window_state, constraints: { pid: { allowed: [$P] }, window_id: { allowed: [$I] }, include_screenshot: { allowed: [false] }, screenshot_out_file: { optional: true, allowed: [] } } }
Y
drive; T0=$(date +%s)
call 9 get_window_state "{\"pid\":$P,\"window_id\":$I,\"tree_format\":\"elements\",\"include_screenshot\":false,\"max_elements\":2000,\"timeout_ms\":8000}"; T1=$(date +%s); cp "$D/out" "$D/tree"
ME="$(id -F 2>/dev/null || true)"; LINE="$(core names "$D/tree" "$ME")"; echo "Names read: $LINE"
case "$(defaults read -g AppleLanguages 2>/dev/null | sed -n 2p)" in *fr*) L=fr;; *) L=en;; esac; : > "$D/answers"
i=0; while [ $i -lt 10 ]; do core ask "$D/tree" "$ME" $i $L "$MODEL" > "$D/q"; curl -sS -m 90 -K "$D/curl" -d @"$D/q" "http://$FARM/v1/chat/completions" -o "$D/a" || echo '{}' > "$D/a"; core judge "$D/tree" "$ME" $i $L "$D/a" | tee -a "$D/answers"; i=$((i + 1)); done
NET="$(lsof -nP -a -p "$PID" -i 2>/dev/null | grep -c . || true)"; FILES="$(find "$D/home" -type f 2>/dev/null | sed "s#$D/home/##" | head -5 | tr '\n' ' ')"
RIGHT="$(grep -c '^RIGHT' "$D/answers")"; TEN="$(cat "$D/answers")"; over; GONE=yes; [ -e "$D" ] && GONE=no
REPORT="$(cat <<R
----- LlmOnLan, trial on a Mac: copy from here -----
macOS $(sw_vers -productVersion), $A, $L, $(date '+%Y-%m-%d %H:%M')
cua-driver $V, signed by: $SIGNED
permission: $ACCESS (on before the trial: $HAD)
names: $LINE (names kept, taken out, whole or cut, error), about $((T1 - T0)) s; model $MODEL
$TEN
right: $RIGHT of 10
its connections to the network when we looked, once: ${NET:-?}; files it wrote: ${FILES:-none}; it ended: $ENDED; still running: $LEFT; folder deleted: $GONE
----- to here -----
R
)"
printf '\n%s\n' "$REPORT"; printf '%s\n' "$REPORT" | pbcopy 2>/dev/null && say "It is on your clipboard already: paste it in the chat."
if [ "$HAD" = no ]; then say "Last thing: take the permission back. In the window that opens, turn $APP's switch off, then select $APP and press -."; open "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"; fi
