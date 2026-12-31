#!/bin/bash
# LlmOnLan: ten questions about System Settings, on your Mac. Shows where things are; presses nothing, takes no picture, installs nothing.
# What it does: downloads cua-driver 0.91.0 (12 MB) from its makers' own release into a temporary folder, checks it, reads the NAMES in the window of System Settings,
# asks your farm's model ten questions with that list, prints one block of text to send back, then stops cua-driver and deletes the folder.
# What leaves this Mac: the names in the list on the left of that window, to the farm whose address you type. The rows with your name, your Apple account or an e-mail address, and the notices at its top, are taken out first. cua-driver's own reports are switched off.
set -u
V=0.91.0; HAD=yes; ACCESS=; say() { printf '\n%s\n' "$*"; }; die() { printf '\nStopped: %s\n' "$*"; back; exit 1; }
# However it ends: a permission given for the trial is to be taken back.
back() { [ "$HAD" = no ] && [ "${ACCESS%% *}" = yes ] || return 0; say "Last thing: take the permission back. In the window that opens, turn $APP's switch off, then select $APP and press - (or leave it on if you start this again now)."; open "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"; }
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
// The list on the left: the only list (AXOutline, AXTable, AXList) of ten rows or more that stands on the left of the window. Its rows and their names are found by the tree (each item says which one it is in), not by their place:
// macOS gives the names below the edge of the window too, but not where they are. No such list, or two: no names at all, and the script stops.
// When the keyboard is elsewhere (you have just pressed a switch on the right), cua-driver gives that list without a number, and its rows as the window's own, beside those of the lists on the right (the names of your apps).
// Then a row counts only if its own place is within the list on the left; one with a name and no place is not read, and never sent.
// Taken out: the rows taller than the others (the Apple account, the notices), and whatever has the person's name, an account or an address. A row without a name is a gap between two groups if it is lower than a line; if not, it was not read, and the list is CUT.
function names(p, me) {
  var r = answer(p, 9), s = r && r.structuredContent || {}, E = s.elements || [], all = E.concat(s.observations || []), w = JSON.parse(file(p + '.win')), at = {}, out = [], hidden = 0, unread = 0;
  var said = r ? (r.content || []).map(function (c) { return c.text || ''; }).join('\n') + (s.tree_markdown || '') : '', cut = !!s.truncated || s.elements_complete === false || /out of view are not listed/.test(said);
  E.forEach(function (e) { at[e.element_index] = e; });
  function up(e) { return e.parent_index == null ? null : at[e.parent_index]; }
  function row(e) { for (var n = 0; e && n < 50; n++, e = up(e)) if (e.role === 'AXRow') return e; return null; }
  function has(f) { return f && f.w > 0 && f.h > 0; }
  function rowsOf(l) {
    if (l.element_index != null) return E.filter(function (e) { return e.role === 'AXRow' && up(e) === l; });
    var theirs = E.filter(function (e) { return e.role === 'AXRow' && e.parent_index === l.parent_index && e.depth === l.depth + 1; });
    var on = theirs.map(function (e) { return has(e.frame) && e.frame.x >= l.frame.x - 2 && e.frame.x + e.frame.w <= l.frame.x + l.frame.w + 2; }), first = on.indexOf(true), last = on.lastIndexOf(true);
    return theirs.filter(function (e, i) { return on[i] || (i > first && i < last && !has(e.frame)); });
  }
  var lists = all.filter(function (l) { return /^AX(Outline|Table|List)$/.test(l.role) && has(l.frame) && l.frame.x - w.x < w.width * 0.2 && l.frame.x + l.frame.w - w.x < w.width * 0.6 && rowsOf(l).length >= 10; });
  var error = !r ? 'no answer' : r.isError ? clean(r.content[0].text) : lists.length !== 1 ? lists.length + ' lists found on the left' : ''; if (error) return { rows: out, hidden: 0, unread: 0, win: w, cut: cut, error: error };
  me = me.toLowerCase().split(/\s+/).filter(function (x) { return x.length > 2; });
  var apart = lists[0].element_index == null, rows = rowsOf(lists[0]).map(function (o) {
    return { f: has(o.frame) ? o.frame : null, t: all.filter(function (e) { return e.role !== 'AXImage' && !/Secure/.test(e.role + e.subrole) && row(e) === o; }).map(function (e) { return clean(e.label || e.title || e.value || e.description); }).filter(function (x) { return x && !/^[\d.,% ]+$/.test(x); })[0] };
  });
  var tall = rows.filter(function (o) { return o.t && o.f; }).map(function (o) { return o.f.h; }).sort(function (x, y) { return x - y; }), line = tall[Math.floor(tall.length / 2)] || 0; // the height of an ordinary row
  rows.forEach(function (o, i) {
    if (apart && o.t && !o.f) { unread++; return; }
    if (!o.t) { // its own height, or the room between the rows around it
      var a = rows.slice(0, i).filter(function (x) { return x.f; }).pop(), b = rows.slice(i).filter(function (x) { return x.f; })[0], room = o.f ? o.f.h : b ? b.f.y - (a ? a.f.y + a.f.h : lists[0].frame.y) : line;
      if (room >= line * 0.8) unread++; return;
    }
    var no = out.length + hidden + 1; if (o.f && o.f.h > line * 1.15 || /@/.test(o.t) || /compte apple|apple (account|id)|identifiant apple/i.test(o.t) || me.some(function (n) { return o.t.toLowerCase().indexOf(n) >= 0; })) { hidden++; return; }
    out.push({ t: o.t, no: no, y: o.f ? o.f.y - w.y : 0, h: o.f ? o.f.h : 0 });
  });
  return { rows: out, hidden: hidden, unread: unread, win: w, cut: cut || unread > 0, error: out.length < 10 ? 'only ' + out.length + ' names in the list on the left' : '' };
}
// What was seen, for a stop: shapes, counts and places, never a name.
function seen(p) {
  var r = answer(p, 9), s = r && r.structuredContent || {}, E = s.elements || [], w = JSON.parse(file(p + '.win')), n = {}, box = function (f) { return f ? [f.x, f.y, f.w, f.h].map(Math.round).join(',') : '-'; };
  E.concat(s.observations || []).forEach(function (e) { n[e.role] = (n[e.role] || 0) + 1; });
  var lists = E.filter(function (l) { return /^AX(Outline|Table|List|Browser|Grid|ScrollArea|SplitGroup|Window|Sheet)$/.test(l.role); }).slice(0, 14).map(function (l) {
    var kids = E.filter(function (e) { return e.parent_index === l.element_index; }), rows = kids.filter(function (e) { return e.role === 'AXRow'; }).length; return l.role + (l.subrole ? '/' + l.subrole : '') + ' [' + box(l.frame) + '] ' + kids.length + ' in it, ' + rows + ' rows'; });
  return 'window ' + [w.x, w.y, w.width, w.height].map(Math.round).join(',') + '; ' + E.length + ' elements, ' + (s.observations || []).length + ' texts' + (s.elements_complete === false ? ', not complete' : '') + '; ' + Object.keys(n).sort().map(function (k) { return k + ' ' + n[k]; }).join(', ') + '; ' + (lists.join(' | ') || 'no list at all');
}
function run(a) {
  var c = a[0]; if (c === 'seen') return seen(a[1]);
  if (c === 'model') { var ids = JSON.parse(file(a[1])).data.map(function (m) { return m.id; }); return ids.indexOf('assistant') >= 0 ? 'assistant' : ids[0]; }
  if (c === 'access') { var r = answer(a[1], 2), s = r && r.structuredContent || {}; return s.accessibility === true ? 'yes ' + (s.accessibility_scope || '') : 'no'; }
  if (c === 'window') { var l = (answer(a[1], 3) || {}).structuredContent || {}; var w = (l.windows || []).filter(function (x) { return x.bounds && x.bounds.width > 400 && x.bounds.height > 300; }).sort(function (x, y) { return (y.is_on_screen === true) - (x.is_on_screen === true) || y.bounds.height - x.bounds.height; })[0]; return w ? w.pid + ' ' + w.window_id + ' ' + JSON.stringify(w.bounds) : ''; }
  if (c === 'names') { var n = names(a[1], a[2]); if (n.error && !n.rows.length) return 'no ' + n.error; return (n.error ? 'no' : 'ok') + ' ' + n.rows.length + ' names, ' + n.hidden + ' taken out, ' + n.unread + ' not read, the list is ' + (n.cut ? 'CUT' : 'whole') + (n.error ? '; ' + n.error : ''); }
  // No tool: JSON by a schema the farm's engine enforces, the reason first, then the number, 0 for "no page has it". Asked through a tool, as on the first run (2026-12-31), the model often writes its choice as text, and nothing read it.
  if (c === 'ask') { var q = names(a[1], a[2]), i = +a[3], fr = a[4] === 'fr'; return JSON.stringify({ model: a[5], stream: false, max_tokens: 200, temperature: 0, chat_template_kwargs: { enable_thinking: false }, response_format: { type: 'json_schema', json_schema: { name: 'page', strict: true, schema: { type: 'object', properties: { reason: { type: 'string', maxLength: 160 }, element: { type: 'integer', minimum: 0, maximum: q.rows.length } }, required: ['reason', 'element'], additionalProperties: false } } }, messages: [{ role: 'user', content: 'These are the pages of a computer\u2019s settings, in order:\n' + q.rows.map(function (r, k) { return '[' + (k + 1) + '] "' + r.t + '"'; }).join('\n') + '\n\nSomebody looks for ' + Q[i][fr ? 0 : 1] + '. Give the reason in a few words, then the number of the page that has it, or 0 if none has.' }] }); }
  if (c === 'judge') {
    var m = names(a[1], a[2]), j = +a[3], f = a[4] === 'fr', v, said = ''; try { var got = JSON.parse(file(a[5])), g = got.choices && got.choices[0].message; if (!g) said = got.error ? 'the farm refused, ' + (got.error.code || got.error.type || 'no code') : 'the farm did not answer'; else { said = g.content || 'nothing'; var w = JSON.parse(said); v = w.element; said = w.reason; } } catch (e) { }
    var o = m.rows[v - 1], place = o ? 'list on the left, no. ' + o.no + (o.y + o.h > m.win.height ? ', scroll down' : o.y < 0 ? ', scroll up' : '') : '';
    return (o ? (Q[j][2].test(o.t) ? 'RIGHT' : 'WRONG') : 'NONE ') + ' | ' + Q[j][f ? 0 : 1] + ' | ' + (o ? '"' + o.t + '" (' + place + ')' : (v === 0 ? 'it says that no page has it: ' : 'no number came, it said: ') + '"' + String(said).replace(/\s+/g, ' ').slice(0, 160) + '"');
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
drive; call 2 check_permissions '{}'; ACCESS="$(core access "$D/out")"
while [ "${ACCESS%% *}" != yes ]; do
  HAD=no; open "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"
  echo "In the window that opened (Privacy & Security > Accessibility / Confidentialité et sécurité > Accessibilité):"; echo "  press +, choose $APP (it is in Applications > Utilities), and turn its switch on. If macOS offers to choose apps, choose only System Settings / Réglages Système."
  echo "  This allows EVERYTHING you run in $APP to read and press in other apps, so we turn it off again at the end."; printf 'Then come back here and press Enter (or q to stop): '; read -r K || die "no answer"; [ "$K" = q ] && die "as you wish. Nothing was read."
  drive; call 2 check_permissions '{}'; ACCESS="$(core access "$D/out")"
done
echo "Allowed."

say "4 of 4. Ten questions. System Settings opens; leave its window open, and touch nothing for a minute."
open -g -b com.apple.systempreferences; WIN=; WAS=-; n=0; while [ $n -lt 20 ]; do sleep 1; : > "$D/out"; call 3 list_windows '{"app":"com.apple.systempreferences"}'; WIN="$(core window "$D/out")"; [ -n "$WIN" ] && [ "$WIN" = "$WAS" ] && break; WAS="$WIN"; n=$((n + 1)); done # the same window at the same place twice: it has settled
[ -n "$WIN" ] || die "no window of System Settings was found. Open it, then start this again."
P="${WIN%% *}"; R="${WIN#* }"; I="${R%% *}"; printf '%s' "${R#* }" > "$D/tree.win"; sleep 2
cat > "$D/rules.yaml" <<Y
allow:
  rules:
    - { tool: get_window_state, constraints: { pid: { allowed: [$P] }, window_id: { allowed: [$I] }, include_screenshot: { allowed: [false] }, screenshot_out_file: { optional: true, allowed: [] } } }
Y
drive; T0=$(date +%s)
call 9 get_window_state "{\"pid\":$P,\"window_id\":$I,\"tree_format\":\"elements\",\"full_output\":true,\"include_screenshot\":false,\"max_elements\":4000,\"timeout_ms\":20000}"; T1=$(date +%s); cp "$D/out" "$D/tree"
ME="$(id -F 2>/dev/null || true)"; LINE="$(core names "$D/tree" "$ME")"
[ -n "${LOL_TRIAL_KEEP:-}" ] && cp "$D/tree" "$D/tree.win" "$LOL_TRIAL_KEEP/" # GitHub's Mac only
[ "${LINE%% *}" = ok ] || die "the list on the left of System Settings cannot be told apart from the rest (${LINE#* }). Nothing was sent to the farm. Please send back these lines (shapes and counts, no names):
macOS $(sw_vers -productVersion), $A, $(defaults read -g AppleLanguages 2>/dev/null | sed -n 2p | tr -d ' ",'), cua-driver $V: $(core seen "$D/tree")"
LINE="${LINE#* }"; echo "Read: $LINE"
case "$(defaults read -g AppleLanguages 2>/dev/null | sed -n 2p)" in *fr*) L=fr;; *) L=en;; esac; : > "$D/answers"
i=0; while [ $i -lt 10 ]; do core ask "$D/tree" "$ME" $i $L "$MODEL" > "$D/q"; curl -sS -m 90 -K "$D/curl" -d @"$D/q" "http://$FARM/v1/chat/completions" -o "$D/a" || echo '{}' > "$D/a"; core judge "$D/tree" "$ME" $i $L "$D/a" | tee -a "$D/answers"; i=$((i + 1)); done
NET="$(lsof -nP -a -p "$PID" -i 2>/dev/null | grep -c . || true)"; FILES="$(find "$D/home" -type f 2>/dev/null | sed "s#$D/home/##" | head -5 | tr '\n' ' ')"
RIGHT="$(grep -c '^RIGHT' "$D/answers")"; TEN="$(cat "$D/answers")"; over; GONE=yes; [ -e "$D" ] && GONE=no
REPORT="$(cat <<R
----- LlmOnLan, trial on a Mac: copy from here -----
macOS $(sw_vers -productVersion), $A, $L, $(date '+%Y-%m-%d %H:%M')
cua-driver $V, signed by: $SIGNED
permission: $ACCESS (on before the trial: $HAD)
the list on the left: $LINE; read in about $((T1 - T0)) s; model $MODEL
$TEN
right: $RIGHT of 10
its connections to the network when we looked, once: ${NET:-?}; files it wrote: ${FILES:-none}; it ended: $ENDED; still running: $LEFT; folder deleted: $GONE
----- to here -----
R
)"
printf '\n%s\n' "$REPORT"; printf '%s\n' "$REPORT" | pbcopy 2>/dev/null && say "It is on your clipboard already: paste it in the chat."
back
