# EXTERNAL_PICTURES_PLAN: a server set by hand says itself whether it reads pictures

**Status: proposed, waiting on the owner** (written 2026-12-19 by night n° 39). It finishes the owner's rule of
2026-12-18, *"We should definitely have vision whatever the model, the farm etc. People expect it."* (DECISIONS), for
the one case the night of 12-18 left open (plans ▸ 2, *Pictures whatever the model*).

## Why

Every model the farm runs itself now reads pictures: the vLLM list holds no blind model, a blind folder is refused
when added, Basalt's setup turns pictures on, every llama.cpp entry has its projector, Ollama's default is Gemma 4
(DEVLOG 2026-12-18 18:51). What is left is the **external server an operator sets by hand** (an `external` block with a
`baseUrl`, no `basalt`): its `vision` defaults to **false**, so the farm tells every client the model is blind
(`litellm.js` `supports_vision`), and LOL Vibe and the Computer refuse to send it a picture even when it reads them.
Turning the default to true without asking the server would be worse: Open WebUI sends pictures whatever the farm says,
and a blind server answers with an error a person reads raw, as the owner did on 2026-12-18 at 18:25 (*"litellm.
BadRequestError: … this server was started without image input"*).

## What

1. **`external.vision` defaults to `null`** (unknown) instead of `false`; `true` or `false` written in the file still
   wins, as an operator's word.
2. **When it is `null`, the farm asks the server once:** after `externalAlive` says it answers (`up.js` step 0c-bis, at
   boot, and after any change of the block), one chat to `{baseUrl}/chat/completions` with the server's own key, an
   8 × 8 PNG drawn by the farm (two colours, nothing of anyone's) and `max_tokens: 1`. A 200 is *reads pictures*; a 400
   or 422 is *does not*; anything else (a timeout, a 5xx) keeps *unknown* and asks again at the next health tick, at most
   once a minute. The answer lives in memory (`external.visionResolved`, as vLLM's `visionResolved` does), never in the
   file, so a server that changes is asked again at the next start.
3. **What clients are told** follows it: `supports_vision` true only on *reads pictures*.
4. **The panel says it** on the external engine's row: *"Reads pictures"* or *"Does not read pictures: every model this
   farm serves should (pick a model that does)"*, and *"Checking whether it reads pictures…"* while unknown.

Cost: one short request at boot. Privacy: the picture is the farm's own; nothing of a person goes anywhere new
(privacy.md unchanged). No new dependency, button or setting.

## Tests

A fake OpenAI server in `farm/test` that accepts pictures, refuses them with a 400, or times out: the three answers,
the file's own `true`/`false` winning, the route's `supports_vision`, the panel's three sentences. One run on a real
scratch server (a vLLM with and without its projector) before the next Farm app release.

## The question for the owner

A server that **does not** read pictures: serve it with the panel's warning (the operator chose it by hand), or refuse
to serve it and fall back to Ollama's model, which does? *Recommended: serve it with the warning.* Size **S**. Farm.
