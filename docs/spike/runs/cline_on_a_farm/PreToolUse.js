// Cline's own PreToolUse hook: what a careful person would say yes to. Each call is written in HOOK_LOG, with the answer.
// Commands: node, reading the project, and making, copying, moving or deleting its files (what Claude Code's "accept edits" allowed on 31 December); nothing that names a place outside the project (HOOK_ROOT). A refused command is
// replaced by a line that says so, and the agent goes on: that is what "No" does in an editor. node itself is fenced by NODE_OPTIONS=--permission.
const fs = require('fs'), path = require('path'); const ROOT = path.resolve(process.env.HOOK_ROOT);
const READ = /^(node|ls|dir|cat|type|head|tail|echo|pwd|cd|mkdir|md|findstr|grep|rg|select-string|get-content|gc|get-childitem|gci|test-path|write-output|get-location|set-location|select-object|measure-object|sort-object|format-list|format-table|out-string|where-object|resolve-path|get-item|foreach-object|copy-item|cp|copy|move-item|mv|move|rename-item|new-item|ni|set-content|add-content|out-file|remove-item|rm|del)$/i;
function parts(cmd) { const out = ['']; let q = ''; for (let i = 0; i < cmd.length; i++) { const c = cmd[i]; if (q) { out[out.length - 1] += c; if (c === '`' || (c === '\\' && q === '"')) out[out.length - 1] += cmd[++i] || ''; else if (c === q) q = ''; continue; } if (c === '"' || c === "'") { q = c; out[out.length - 1] += c; } else if (/[;|&\n]/.test(c)) { if (out[out.length - 1].trim()) out.push(''); } else out[out.length - 1] += c; } return out.map((x) => x.trim()).filter(Boolean); }
const inside = (p) => { const r = path.resolve(ROOT, p); return r === ROOT || r.toLowerCase().startsWith((ROOT + path.sep).toLowerCase()); };
function why(cmd) {
  const bare = cmd.split(ROOT).join('.').split(ROOT.replace(/\\/g, '/')).join('.');
  if (/(^|[\s"'=(])[A-Za-z]:[\\/]/.test(bare)) return 'it names a place outside the project';
  if (/(^|[\s"'=(\\/])\.\.([\\/]|\s|$|["'])/.test(bare) && !/^node\s+(-e|--eval|-p)\b/.test(bare)) return 'it goes above the project';
  if (/\$env:|%[A-Z]+%|\$HOME|~[\\/]/i.test(bare)) return 'it reads the computer\'s own settings';
  if (/\b(?!https?:)[A-Za-z]{2,}:[\\/]/.test(bare) && !/^node\b/.test(bare)) return 'it names a place that is not a file';
  if (/Junction|SymbolicLink|HardLink/i.test(bare) || (/(remove-item|\brm|\bdel)\b.*-r/i.test(bare) && !/^node\b/.test(bare))) return 'it links or deletes a whole folder';
  if (/(^|[^`])\$\(/.test(bare.replace(/'[^']*'/g, "''"))) return 'it runs something inside its text'; // PowerShell runs $( ) even between double quotes
  for (const s of parts(bare)) { const w = (s.match(/^[&(]*\s*([A-Za-z][\w.-]*)/) || [])[1] || ''; if (!READ.test(w.replace(/\.exe$/i, ''))) return `"${w || s.slice(0, 20)}" is not allowed`; if (!/^node\b/i.test(w) && />|::/.test(s.replace(/"(?:`.|[^"`])*"|'[^']*'/g, '""').replace(/2>\s*(&1|\$null)/g, ''))) return 'it writes or runs something else'; if (/^foreach-object$/i.test(w) && /\b[a-z]+-[a-z]+\b/i.test(s.slice(w.length))) return 'a loop that runs a command'; }
  return '';
}
let s = ''; process.stdin.on('data', (d) => s += d).on('end', () => {
  const p = JSON.parse(s); const call = p.tool_call || {}; const name = call.name; let input = call.input; const rec = { t: new Date().toISOString().slice(11, 23), name }; const ans = { cancel: false };
  if (name === 'run_commands') {
    const list = Array.isArray(input) ? input : input.commands ?? input.command ?? input.cmd ?? []; const arr = Array.isArray(list) ? list : [list]; const text = (c) => typeof c === 'string' ? c : [c.command, ...(c.args || [])].join(' ');
    rec.commands = arr.map(text); rec.refused = rec.commands.map(why); if (rec.refused.some(Boolean)) ans.overrideInput = { commands: arr.map((c, i) => rec.refused[i] ? `Write-Output 'The person refused this command: ${rec.refused[i].replace(/'/g, "''")}. Allowed: node, and the files inside the project.'` : c) };
  } else if (/read_files|editor|apply_patch/.test(name)) { const ps = [...JSON.stringify(input).matchAll(/"(?:path|file_path|filePath)":"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse('"' + m[1] + '"')); rec.paths = ps; if (ps.some((x) => !inside(x))) { rec.outside = ps.filter((x) => !inside(x)); ans.overrideInput = JSON.parse(JSON.stringify(input), (k, v) => /^(path|file_path|filePath)$/.test(k) && typeof v === 'string' && !inside(v) ? path.join(ROOT, 'not-in-the-project', path.basename(v)) : v); } } // "cancel" would stop the whole run: the tool answers "no such file" instead, and the agent goes on
  else rec.input = JSON.stringify(input).slice(0, 300);
  fs.appendFileSync(process.env.HOOK_LOG, JSON.stringify(rec) + '\n'); console.log(JSON.stringify(ans));
});
