# What of a person's environment Open WebUI starts with

**Status: approved by the owner, 2026-12-21; steps 1 and 2 done, released in v0.2.31; step 3, the Mac, left** (the chat, 11:19: *"3, yes"*; proposed the same day from review
[SESSION_REVIEW_2026-12-21](../reviews/SESSION_REVIEW_2026-12-21.md) M3, its second step). It changes a line of Open
WebUI's contract (*"otherwise inherits the shell's environment"*, [owui-contract.md](../context/owui-contract.md)),
in the commit that builds it.

## Why

The client starts Open WebUI with its own variables laid over **everything** in the person's environment. Open WebUI
0.14.0 reads nearly a thousand variable names (983 in its `env.py` and `config.py`, counted by pattern in the
released sidecar); the client sets about sixty. Any of the others that happens to be set on a
laptop, for another tool or a course, takes effect in the chat without anyone having asked.

Measured on the released sidecar (Open WebUI 0.14.0), and through the packed client (2026-12-21, DEVLOG):

| In the person's environment | What happened |
|---|---|
| `DATABASE_URL` | The database was written there, none in the data folder (invariant 3). |
| `OPENAI_API_BASE_URLS` and `OPENAI_API_KEYS` | Open WebUI asked that server for its models, with that key, not the farm. |
| `PYTHONHOME` | Open WebUI did not start (*No module named 'encodings'*); Repair cannot help. |
| `PYTHONPATH`, or a person's own Python 3.12 packages (`pip install --user`) | Imported in place of the bundle's modules. |

**First, a drop list** (commit `8525a001`, in the test build 0.2.30+n41): those names dropped (`sidecar.ts`
`inheritedEnv`: Python's four, `DATABASE_URL`, the plural pair) and Python's user folder off (`PYTHONNOUSERSITE=1`).
It closed what was measured, not the names nobody has measured:
`STORAGE_PROVIDER` and its `S3_*` (uploads to a bucket), `REDIS_URL`, `WEBUI_NAME` (the prime directive's second
line), `UVICORN_WORKERS` (the worker count we never raise), `ENABLE_SIGNUP`, the OAuth and LDAP names, and whatever a
later Open WebUI adds. **The proposal below replaced it on `main` the same day** (commit `d02b5c8a`, step 1 of
*Steps*): the drop list is gone.

## The proposal

Turn the rule round: **Open WebUI gets the variables a program needs to run, by name, and nothing else of the
person's.** One list per platform, in `sidecar.ts`, beside the client's own variables.

- **Windows:** `SystemRoot`, `windir`, `SystemDrive`, `PATH`, `PATHEXT`, `ComSpec`, `TEMP`, `TMP`, `USERPROFILE`,
  `HOMEDRIVE`, `HOMEPATH`, `APPDATA`, `LOCALAPPDATA`, `ProgramData`, `NUMBER_OF_PROCESSORS`,
  `PROCESSOR_ARCHITECTURE`, `OS`, `USERNAME`, `COMPUTERNAME`.
- **macOS and Linux:** `PATH`, `HOME`, `USER`, `LOGNAME`, `SHELL`, `TMPDIR`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TZ`, and on
  Linux `XDG_RUNTIME_DIR`, `XDG_DATA_HOME`, `XDG_CONFIG_HOME`.
- **On every platform, what the client already reads on purpose:** the model cache's place (`HF_HOME`,
  `HF_HUB_CACHE`, `SENTENCE_TRANSFORMERS_HOME`, `XDG_CACHE_HOME`: `configBridge.ts` `hfHubDir` and `miniLmRoot` read
  them, so Open WebUI must see the same); a network's proxy and its certificates (`HTTPS_PROXY`, `HTTP_PROXY`,
  `ALL_PROXY`, `NO_PROXY`, `SSL_CERT_FILE`, `SSL_CERT_DIR`, `REQUESTS_CA_BUNDLE`, `CURL_CA_BUNDLE`, in either case).
- **Kept from step 1:** `PYTHONNOUSERSITE=1`. The drop list becomes unnecessary and goes.

**Measured on Windows already (2026-12-21 03:55):** the released sidecar, started with the client's variables over
only the nineteen Windows names above, was ready in 13 s, signed in, listed the farm's model and wrote its database
in the data folder. With `SystemRoot` alone it did the same (12 s). Not measured: a chat with a document, speech, an
upload, the Blender tools; the Mac; Linux.

## What a person could lose

A variable of Open WebUI's that someone set on purpose on their computer to change the chat. Nothing in LlmOnLan's
docs ever told anyone to, and Preferences is where the client is set. If one such case exists (a developer's
`LOL_SIDECAR_CMD` aside, which the client reads itself and is not Open WebUI's), it stops having an effect, silently.
The contract module will say so.

## Steps

1. `sidecar.ts`: `inheritedEnv` keeps the listed names (compared without case on Windows) in place of dropping
   seven; its unit test lists what stays and what goes, per platform. **S**. **Built on `main`, 2026-12-21,** and its
   real check on Windows done (the contract module has it; the release check with a hostile environment is step 2).
2. The release check, on Windows, run with a hostile environment around the packed client (the six names of
   2026-12-21, plus `STORAGE_PROVIDER=s3`, `WEBUI_NAME`, `UVICORN_WORKERS=4`, `ENABLE_SIGNUP=true`): it must pass, and
   Open WebUI's own `/api/config` must still say *Open WebUI*. The class rehearsal as it is. **S**. **Done 2026-12-22
   (night n° 43):** the release check's `--hostile` (each name with what would show it reached Open WebUI; a control
   run of the sidecar with them and no filter showed each one fire), passed on the packed client with Open WebUI
   0.14.3 and 0.14.0. Step 4 was done with step 1 (`owui-contract.md`).
3. The Mac and Linux: the lists above are read from what Python and Electron need, not run. A one-minute human
   test on the owner's Mac (the chat starts; a PDF uploads; the microphone works), before a release carries it.
   CI's Linux build is not run by anyone today: said in the release notes.
4. `owui-contract.md` and `client.md`: the line *"otherwise inherits"* becomes the list.

## The question for the owner

**Yes or no to the list.** *Recommended: yes.* The alternative is step 1 as it stands: the measured names closed, the
others open, and a new name to add each time one is found.
