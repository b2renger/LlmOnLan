// VIBE_BROWSER_PLAN, the trial: which doors Playwright's browser opens on this computer, and whom it calls by itself, while it holds a page
// of this computer only for a minute. Windows. No model.
const path = require('path'), { execFileSync } = require('child_process'), { serve, hands, WORK, sleep } = require('./lib.cjs');
const PS = `$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, WorkingSetSize, PrivatePageCount; $ids = @(ROOT); do { $n = $ids.Count; $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId }).ProcessId | Select-Object -Unique) } while ($ids.Count -gt $n);
$t = Get-NetTCPConnection -ErrorAction SilentlyContinue | Where-Object { $ids -contains $_.OwningProcess -and $_.State -notin 'TimeWait','Bound' } | ForEach-Object { "$($_.State) $($_.LocalAddress):$($_.LocalPort) > $($_.RemoteAddress):$($_.RemotePort)" };
$u = Get-NetUDPEndpoint -ErrorAction SilentlyContinue | Where-Object { $ids -contains $_.OwningProcess } | ForEach-Object { "UDP $($_.LocalAddress):$($_.LocalPort)" };
$m = $all | Where-Object { $ids -contains $_.ProcessId }; "MEM $([int](($m | Measure-Object PrivatePageCount -Sum).Sum / 1MB)) MB in $($m.Count) processes: $(($m | Group-Object Name | ForEach-Object { "$($_.Count) $($_.Name)" }) -join ', ')"; $t; $u`;
(async () => {
    for (const arm of process.argv.slice(2)) {
        const srv = await serve(path.join(__dirname, 'pages', 'gallery')), h = await hands(arm, srv.url, path.join(WORK, 'outward', arm));
        const t0 = Date.now(); if (arm === 'window') await h.call('open'); else await h.call('browser_navigate', { url: srv.url });
        console.log(arm, 'first page after', Date.now() - t0, 'ms');
        const seen = new Set(); let mem = '';
        for (let i = 0; i < 12; i++) { const o = execFileSync('powershell', ['-NoProfile', '-Command', PS.replace('ROOT', h.pid)], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean); for (const l of o) if (l.startsWith('MEM')) mem = l; else if (!l.includes(':' + srv.port)) seen.add(l); await sleep(3000); }
        console.log(arm, mem); console.log(arm, 'connections besides the page\'s own server:', seen.size ? [...seen].join('\n   ') : 'none');
        await h.close(); srv.close();
    }
    process.exit(0);
})();
