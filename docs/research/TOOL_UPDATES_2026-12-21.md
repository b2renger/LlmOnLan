# Tool updates, 2026-12-21 (session n° 41, the review night)

The Qwen4 watch (the `lol-session` skill), looked at 02:48 local (01:48 UTC) against
[yesterday's last check](TOOL_UPDATES_2026-12-20.md) (13:16 local). Sources: `gh api` on each repository's releases
and tags, PyPI's JSON, Hugging Face's API. The full daily check (the merged pulls, Ollama's tags, Unsloth's page, the
organisations' uploads) is the 13:03 job's; this is the night's look.

## What changed for us

Nothing in a release. Seen:

- **vLLM:** newest release v0.35.0 (2026-12-08); tags `v0.36.0rc1`, `v0.36.0rc0`; PyPI's newest is 0.35.0; #71879
  (Qwen4's own tokenizer) open, untouched since 2026-12-13. Still no release that serves Qwen4.
- **Ollama** v0.40.25, **SGLang** v1.0.0, **Basalt** v0.10.0, **Open WebUI** v0.14.3: as yesterday. **llama.cpp**
  b13559 (its rolling builds; our pin is b13368).
- **NVIDIA's Cascade 3** (found 2026-12-20): still no GGUF from Unsloth or bartowski on the Hub (a search by its
  name: NVIDIA's own repository and community conversions only, the most downloaded from accounts we do not use). So
  it is not run on the lab's tiers yet (CODING_LAB_PLAN).
- **Unsloth** touched `Muse-Glimmer-1.5-30B-GGUF` on 2026-12-21 (its newest upload; what changed was not read).

## The owner on Cascade 3, and Nemotron 4 (looked at 11:10)

The owner, in the chat at 11:06, on the line that the watch had found Cascade 3 and not measured it: *"for me it has
no vision module, and nvidia will release nemotron4 soon I think"*. Both read at the source:

- **Cascade 3 reads text only: confirmed in its own files** (`nvidia/Nemotron-Labs-Cascade-3-30B-A3B`, Hugging Face's
  API and the repository's `config.json`): architecture `NemotronHForCausalLM`, model type `nemotron_h`,
  `pipeline_tag` `text-generation`; no key of `config.json` names a picture, vision or audio; its 31 files hold no
  `preprocessor_config.json` and no processor (the one picture is the card's results figure). Yesterday's note said
  only that *the card has no word on pictures*: this is the stronger fact, and the one to read first next time.
  Still no GGUF from Unsloth or bartowski (bartowski's one hit is Cascade 2). **It leaves the queue: not downloaded,
  not run on the lab's tiers** ([DECISIONS](../sessions/DECISIONS.md), [CODING_LAB_PLAN](../plans/CODING_LAB_PLAN.md)).
- **Nemotron 4 is announced, and has no weights yet.** NVIDIA's newsroom page (1 December 2026, GTC Washington,
  D.C.), read through a fetch tool that returns extracts, so the words below are close to the page and not checked
  letter for letter: *"NVIDIA Nemotron 4 is a family of open, frontier multimodal models built for long-running
  coding and knowledge work agents"*; *"Nemotron 4 Super will be the first to debut … coming in early 2027"*,
  *"followed by Ultra and Lightning"*. The page gives **no size, no licence, no hardware and no engine, and does not
  say which inputs "multimodal" covers** (pictures are likely and not stated).
- **Its sizes, from news outlets only** (a search's summary of them; their pages were not read here, one refused the
  fetch): Super 422 B parameters with 24 B active, Ultra about 2 T with about 100 B active, Lightning *"cost-efficient
  high-volume"* with no size. **Not checked.** If they hold, Super at 4 bits a weight is about 211 GB by arithmetic:
  the class of the DeepSeek pack kept on `F:` (260 GB), not of the one 96 GB card a class is served from; Lightning,
  whose size nobody gives, is the one that could serve a farm.
- **On the Hub (11:07):** none of nvidia's 40 newest uploads is a Nemotron 4; its newest Nemotron repository by
  creation is Cascade 3 (12-18), before it Nemotron 3.5 Bolt E2B (11-18). **A trap for the watch:** a search for
  `Nemotron-4` finds `nvidia/Nemotron-4-340B-Instruct`, `-Base` and `-Reward`, created 2024-06-13 (touched
  2026-12-02): the old family that carries the number. The new one is told by its creation date and by the listing
  of nvidia's own uploads, which the daily check already reads.

Sources: [the repository](https://huggingface.co/nvidia/Nemotron-Labs-Cascade-3-30B-A3B) and
`https://huggingface.co/api/models?author=nvidia&sort=lastModified&direction=-1`;
[NVIDIA's announcement](https://nvidianews.nvidia.com/news/nvidia-open-models-advance-frontier-for-enterprises-and-industries);
for the sizes, [Constellation Research](https://www.constellationr.com/insights/news/nvidia-launches-nemotron-4-family)
and [The New Stack](https://thenewstack.io/nvidia-nemotron-4-models/) as a search summarised them.

## Two facts read for the review (SESSION_REVIEW_2026-12-21), kept here with their sources

- **vLLM has `--allowed-media-domains`** (its own help, 0.33.0, read in the trial root: *"If set, only media URLs that
  belong to this domain can be used for multi-modal inputs. (default: None)"*) beside `--allowed-local-media-path`
  (*"a security risk … (default: )"*). Measured on a scratch farm: without it vLLM fetched a web address a chat
  request named (`ua=vLLM/0.33.0`); with it set to a name no address has, the request was refused (*"The URL must be
  from one of the allowed domains"*) and a picture sent inside the request still answered. The farm passes neither
  flag today (review M5; plans, *1. Now*).
- **Open WebUI 0.14.3 does not look at the `Host` it is asked under, as 0.14.0 does not** (measured on the released
  0.14.0 sidecar and the 0.14.3 one built in scratch on 2026-12-20): a sign-in and the chat list sent with another
  site's `Host` and `Origin` answered 200 on both (0.14.0 gives the token in the answer; 0.14.3 sets cookies and gives
  none). And a note on yesterday's measurement: 0.14.3's *403 "Invalid request origin."* came for a sign-in sent by
  Node's `fetch` with no `Origin`; tonight a sign-in sent by Node's `http.request`, with no `Origin` either, got 200
  and a token in the answer on 0.14.3. The difference between the two was not looked for (Node's `fetch` adds
  headers of its own, `sec-fetch-mode` among them: a guess). So *"a browser sign-in no longer returns a token"*
  (0.14.2's notes) holds for requests that look like a browser's, not for every client (review M4).

- **llama.cpp b13368 refuses non-public addresses for a picture a request names** (one server alone, Qwen3.8
  UD-IQ2_S with `mmproj-F16.gguf`, 04:00): `127.0.0.1`, `localhost`, `10.10.17.145`, `192.168.1.20`: *400 "host is not
  a public address: …"*; `file:`: *"file:// URLs are not allowed unless --media-path is specified"*; a picture inside
  the request: answered. A public address is what is left; not tried.

## Open WebUI 0.14.3 under the client, measured further (04:03–04:14): the wait does end, far too late, and the chat then works

Yesterday's note said the released client *stays* on *"Finishing sign-in to Open WebUI"* (3 min 40 s watched). The
client's code gives up after four reloads (`app.js` `MAX_AUTH_RELOADS`), so it was watched longer tonight (the packed
0.2.30+n41 on the scratch 0.14.3 sidecar, the release check's `--keep` after its expected failure):
- **Seven minutes:** still *Finishing sign-in*, the gate's counter at 1, then 2 after 60 s, then 2 to the end.
- **Why:** each wait is 80 timers of 250 ms run **inside Open WebUI's page while the webview is hidden**, and Chromium
  slows a hidden page's timers: eight of them took **106 s** there (2 s on a visible page). A round written as 20 s
  lasts minutes; four rounds, tens of minutes. On 0.14.0 the token is there at the first or second timer, so this
  never shows.
- **What comes after the wait** (the counter set to its limit by hand in the test client, then one reload): the
  window shows Open WebUI 0.14.3, signed in by its cookie (`GET /api/v1/auths/` 200, no `localStorage.token`), the
  farm's model listed under its real name, and **a chat answered** (*"Yellow"*, through the page's own
  `/api/chat/completions`). The client's three settings writes did not run (they need the token).
- **So, precisely:** with the pin moved to 0.14.2 or later and no change in the client, a person waits many minutes
  on *Finishing sign-in*, then gets a working chat without the date line, the web-search undo and the Blender tool
  registration. The change the client needs is small and is the same as measured yesterday: ask Open WebUI whether
  the page is signed in (the cookie answers) in place of reading a token; the plan for it waits for the owner's yes.

## Not checked

- The merged pulls since 2026-12-20 12:16 UTC on vLLM's `main`, Ollama's `qwen4` tags, Unsloth's models page, the
  watched organisations' newest uploads beyond NVIDIA, Unsloth and bartowski: the 13:03 job.
