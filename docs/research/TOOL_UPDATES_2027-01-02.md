# The tools we use and the open models: what changed, 2027-01-02

## The daily open-weights check, 2027-01-02 13:04 local (12:04 UTC)

Compared with yesterday's check (12:04 UTC). Sources: `gh api` on each repository's releases, tags, pulls and commits; PyPI's JSON;
Docker Hub's tag API; Hugging Face's API; the Ollama and Unsloth pages.

### vLLM: still no release with Qwen4 (newest v0.36.0)

- **No release, rc or tag since v0.36.0** (12-25; `releases`, `tags`); PyPI's newest is 0.36.0. Its registry names Qwen4, but it
  refuses a chat without `--trust-remote-code` ([12-30's section](TOOL_UPDATES_2026-12-30.md)).
- **Today's nightly** is `1833ee21` (Docker Hub, 07:14 UTC). Not tried here.
- **Merged since yesterday's check:** 12 pulls (five pages of `pulls?state=closed&sort=updated`, back to 12-29 02:29 UTC, kept by
  `merged_at`). None names Qwen4, in its title or its text. One names our card: #75949, a correction of vLLM's own speed test, tried by its
  author on an RTX PRO 6000 under WSL. It changes nothing in how vLLM serves.
- **Qwen4's recipe:** last commit still `1264f003` (12-24); no commit in `recipes/models/` since yesterday's check.

### Elsewhere: no release, no new model for a class

- **Ollama:** v0.40.26 (12-24) still the newest; the same eight Qwen4 tags on its library page.
- **SGLang:** v1.0.1 (12-22). #55182 closed, unmerged (last update 12-17).
- **llama.cpp:** b13895 (01-01, 21:49 UTC; our pin b13368).
- **Basalt:** v0.12.0 (12-28) still the newest; its README's last commit still `c281e5ad` (12-27), so the model table has not moved.
  320 commits on `main` since yesterday, read by their titles only; about 50 are people's speed tests. For the next release, what may matter to a class:
  - **the same beginning read once for several people:** Qwen4's conversations share one pool of the card's memory (`15798047`), and a
    conversation can copy what another has read, with Muse Glimmer (`5725b260`) and Mistral 5 Nano (`c7a76664`). Measured by nobody here;
  - Muse Glimmer's replies: the lines that mark a tool or the thinking no longer end up in the answer (`dd94a928`, `579ce93e`, `c0706d35`). Our farm
    writes its forms in words for that model on v0.10.0, so nothing to change today.
- **Checkpoints:** no new Qwen4 repository from Qwen, nvidia, RadixArk or RedHatAI (the newest is of 12-25). By creation date, two
  new uploads, neither a chat model: nvidia's `gr00t2-robodojo` (it drives a robot) and RadixArk's `MAGI-2-Ludicrous-Preview` (an
  add-on for a 482B film model, non-commercial). Nothing new from unsloth, Qwen, mistralai or deepseek-ai. No Nemotron 4.
- **Unsloth's guides:** the same 81 pages as yesterday, compared link by link.
