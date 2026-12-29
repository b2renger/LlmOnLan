# SSH from the PRO 6000 to a DGX Spark, for the sessions

Written 2026-12-17 on the owner's ask: *"we should be able to reach a spark via ssh, can you write a documentation on
how to set this up"*. With it a session can check what it builds for a Spark (Basalt's setup, BASALT_SPARK_PLAN) on
the Spark itself, instead of leaving it to a human test.

**About 10 minutes, once per Spark.** The example is `spark-2cb5`; do the same for `spark-59f9` if you want it too.

## 1. On the Spark: SSH answers

DGX OS is Ubuntu 24.04. In a terminal on the Spark:

```sh
sudo apt install -y openssh-server          # usually already there
sudo systemctl enable --now ssh
systemctl is-active ssh                      # active
whoami                                       # the account the session will use: note it
```

## 2. On the PRO 6000: a key for the sessions only

In PowerShell on the PRO 6000, as the account the sessions run under (`ateliernum`):

```powershell
ssh-keygen -t ed25519 -f $env:USERPROFILE\.ssh\lol_spark -C "llmonlan-sessions" -N '""'
```

No passphrase, so a night session can use it unattended. It is a key of its own, so you can withdraw it alone (step 6)
without touching any other key of yours.

## 3. Give the Spark that key, from this computer only

Replace `<user>` with the account from step 1. Windows has no `ssh-copy-id`; this does the same, once, and asks for
that account's password. The line is built here and piped, because PowerShell mangles quotes inside a program's
arguments; `tr` removes the line ending Windows adds:

```powershell
$line = 'from="10.10.17.145" ' + (Get-Content $env:USERPROFILE\.ssh\lol_spark.pub)
$line | ssh <user>@spark-2cb5 "mkdir -p ~/.ssh && chmod 700 ~/.ssh && tr -d '\r' >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
```

`from="10.10.17.145"` makes the Spark accept this key from the PRO 6000's address only. If that address changes (the
office's DHCP moved it once, about 2026-11-30), edit that line on the Spark.

## 4. Name the Spark for the sessions

Add to `%USERPROFILE%\.ssh\config` (create the file if it is not there):

```
Host spark-2cb5
    HostName spark-2cb5
    User <user>
    IdentityFile ~/.ssh/lol_spark
    IdentitiesOnly yes
    AddressFamily inet
    ServerAliveInterval 30
```

- The file is named `config`, with no extension: Notepad saves `config.txt` unless *Save as type* is *All files*.
  `dir $env:USERPROFILE\.ssh` must show `config`. Saved from PowerShell, use `Set-Content -Encoding ascii`: Windows'
  OpenSSH refuses a file that starts with the byte-order mark `Out-File` writes.
- `AddressFamily inet` keeps the connection on IPv4. The office names resolve to an IPv6 address too
  (`spark-2cb5.local`: `fe80::…`), and over IPv6 the Spark sees this computer as `fe80::…`, not `10.10.17.145`, so
  step 3's `from=` refuses the key.

## 5. Check it

```powershell
ssh spark-2cb5 "uname -m; nvidia-smi --query-gpu=name,compute_cap,driver_version --format=csv,noheader; ls ~/.config/'LlmOnLan Farm'"
```

**Expected,** with no password asked:
- `aarch64`;
- `NVIDIA GB10, 12.1` and the driver version;
- the Farm app's folder (`farm`, `farm.log`, …).

If a password is asked, the key was not offered or was refused. `ssh -v spark-2cb5 true` says which:
- no *Offering public key: …lol_spark* line: step 4's `config` is missing or misnamed (2026-12-18: this was it);
- *Offering* then *Authentications that can continue: publickey,password*: the Spark refused it. Check its
  `~/.ssh/authorized_keys` line (one line, starting `from="10.10.17.145"`), that *Connecting to* shows an IPv4
  address, and that this computer's address is still `10.10.17.145` (`ipconfig`).

Then tell the session *"ssh spark-2cb5 works"*: it records it in DECISIONS.

**spark-2cb5, 2026-12-18 10:00:** works (`10.10.16.218`, account `ateliernum`), checked by a session with this step.

## 6. Withdraw it

On the Spark, delete the line ending in `llmonlan-sessions` from `~/.ssh/authorized_keys`. Nothing else uses that key.

## What a session does with this access

These rules hold until you say otherwise (DECISIONS, 2026-12-18).
- **Without asking:** read.
  - The Farm app's version and log (`~/.config/LlmOnLan Farm/farm.log`), `nvidia-smi`, free disk and memory.
  - Basalt's `doctor` in a folder of the session's own.
  - Files the session copies to the Spark's `/tmp/lol-session-*`, which it deletes afterwards.
- **Only with your yes for that run, as on the PRO 6000:**
  - stopping or restarting the Spark's Farm app, or changing its config;
  - loading a model on its GPU (memory is shared, so the Spark's farm would feel it);
  - installing anything.
- **Never:** `sudo` (the key gets no password-free root; leave it so), another account, or any machine but this Spark.
- The Sparks stay open: no session asks to stop them or to put a password on them (DECISIONS, 2026-11-18).
