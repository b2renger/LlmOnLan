# Does an ArtCraft app started by step0.mjs touch the graphics card? Every half second or so, until the file <stop> is there:
#   powershell -NoProfile -ExecutionPolicy Bypass -File gpu.ps1 -Root <pid of the node that runs step0.mjs> -Log <file> -Stop <file>
# The classes keep their English names on every Windows (Get-Counter's paths do not). No line for a process = it holds nothing on
# any card. A process of ours with memory or engine time on a card is stopped at once, and said. The first lines are the proof that
# the probe sees: what other programs hold now. It watches the free memory too (commit): under -Least GB it says LOW, and the run ends.
param([int]$Root, [string]$Log, [string]$Stop, [string]$Path = "$env:ProgramFiles\ArtCraft\", [int]$Least = 12)
function Read-Card {
  $m = @(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory | ForEach-Object { [pscustomobject]@{ Id = [int]($_.Name -replace '^pid_(\d+)_.*', '$1'); On = $_.Name -replace '^pid_\d+_', ''; Dedicated = [int64]$_.DedicatedUsage; Shared = [int64]$_.SharedUsage; Engine = 0 } })
  $e = @(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine | Where-Object { $_.UtilizationPercentage -gt 0 } | ForEach-Object { [pscustomobject]@{ Id = [int]($_.Name -replace '^pid_(\d+)_.*', '$1'); On = $_.Name -replace '^pid_\d+_', ''; Dedicated = 0; Shared = 0; Engine = [int]$_.UtilizationPercentage } })
  $m + $e
}
function Write-Log($t) { Add-Content -LiteralPath $Log -Encoding utf8 -Value ("{0:HH:mm:ss.f} {1}" -f (Get-Date), $t) }
$first = Read-Card
Write-Log ("PROBE sees {0} processes with memory on a card" -f @($first | Where-Object { $_.Dedicated -gt 0 } | Select-Object -Unique Id).Count)
$first | Where-Object { $_.Dedicated -gt 0 } | Sort-Object Dedicated -Descending | Select-Object -First 4 | ForEach-Object { Write-Log ("PROBE {0} pid {1}: {2:n0} MB dedicated, {3:n0} MB shared, {4}" -f (Get-Process -Id $_.Id -ErrorAction SilentlyContinue).ProcessName, $_.Id, ($_.Dedicated / 1MB), ($_.Shared / 1MB), $_.On) }
function Read-Free { [math]::Round((Get-CimInstance Win32_OperatingSystem -Property FreeVirtualMemory).FreeVirtualMemory / 1MB, 1) }
$low = Read-Free; Write-Log "MEMORY $low GB free"; if ($low -lt $Least) { Write-Log "LOW under $Least GB" }; Write-Log 'READY'
$seen = @{}; $rounds = 0; $with = 0
while (-not (Test-Path -LiteralPath $Stop)) {
  $rounds++; $all = @(Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, ExecutablePath, Name); $by = @{}; foreach ($p in $all) { $by[[int]$p.ProcessId] = $p }
  if (-not $by[$Root]) { Write-Log 'the run is gone'; break }
  # Ours: an app under this run, and what the app itself started. Said in two steps: in PowerShell -and and -or weigh the same.
  $ours = @(foreach ($p in $all) { $q = $p; $app = $false; $k = 0; while ($q -and $k++ -lt 12) { if ([int]$q.ProcessId -eq $Root) { if ($app) { $p }; break }; if ($q.ExecutablePath -and $q.ExecutablePath.StartsWith($Path, 'OrdinalIgnoreCase')) { $app = $true }; $q = $by[[int]$q.ParentProcessId] } })
  $free = Read-Free; if ($free -lt $low) { $low = $free; if ($free -lt $Least) { Write-Log "LOW $free GB of memory free, under $Least" } }
  if ($ours.Count) {
    $with++; $card = @(Read-Card)
    foreach ($o in $ours) {
      $id = [int]$o.ProcessId; $mine = @($card | Where-Object { $_.Id -eq $id })
      if (-not $seen[$id]) { $seen[$id] = 1; Write-Log ("APP {0} pid {1} (parent {2})" -f $o.Name, $id, $o.ParentProcessId) } else { $seen[$id]++ }
      foreach ($l in $mine) { Write-Log ("CARD {0} pid {1}: {2} bytes dedicated, {3} shared, engine {4} %, {5}" -f $o.Name, $id, $l.Dedicated, $l.Shared, $l.Engine, $l.On); if ($l.Dedicated -gt 0 -or $l.Engine -gt 0) { Stop-Process -Id $id -Force -Confirm:$false; Write-Log ("STOPPED {0} pid {1}" -f $o.Name, $id) } }
    }
  }
}
Write-Log ("END {0} looks, {1} of them with an app running; least memory free {2} GB; looks by process: {3}" -f $rounds, $with, $low, (($seen.Keys | ForEach-Object { "$_=$($seen[$_])" }) -join ' '))
