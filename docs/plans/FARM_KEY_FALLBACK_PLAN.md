# FARM_KEY_FALLBACK_PLAN: LOL Vibe gets the password of the farm Open WebUI is on, even when no farm in the list matches

**Status: proposed, night n° 24 (2026-12-02); waiting for the owner.** D-C3's second half (plans ▸ Later). Size **S**.

## Why

`renderer/app.js` `publishFarm` hands LOL Vibe the farm Open WebUI is on. When a farm of the list has Open WebUI's
address, LOL Vibe gets that farm, its password included (`apiKey: f._key`). When none has it, the fallback is
`{ name: 'farm', openaiBaseUrl: sidecarState.endpoint, defaultModel: null }`: **no password**, so on a farm with one
every LOL Vibe request is refused. Two ways to be there:

- the endpoint is pinned (`LOL_ENDPOINT`, `src/main/index.ts:165, 467`: "pinned endpoint: discovery is informational
  only"), and the pinned farm is not, or not yet, in the list;
- a farm has left the list (not heard) while Open WebUI still points at it.

Main knows the key Open WebUI runs with (`currentKey`, `settings.lastFarmKey`, `index.ts:1016, 1215, 1279`); the
state it sends the page (`sidecar-state`) does not carry it.

Not reproduced yet: the plan's first step does it (a dev client pinned to a scratch farm with a password).

## What would change

1. **Reproduce:** a scratch farm with an admin password, a dev client with `LOL_ENDPOINT` set to it and no discovery;
   LOL Vibe's first message refused (expected: a password error).
2. **Main:** the `sidecar-state` it sends the page carries `apiKey` (the key Open WebUI was started with, or null).
   Nothing stored, nothing new leaves the computer: the page already holds the keys of the farms it lists (`_key`).
3. **`publishFarm`:** the fallback takes `apiKey: sidecarState.apiKey || null`. A test in `bridge.test.mjs` (the
   real `publishFarm`, as its other tests); the step 1 rig again: LOL Vibe answers.
4. `docs/context/client.md` says it.

*Done when* step 1's refusal becomes an answer, with the test, `test:chat` and the harness green.

## Question for the owner

1. **Build it?** Recommended: not before other work. `LOL_ENDPOINT` is a developer's switch (`docs/context/discovery.md`:
   "(dev)"); a person's farm added by address (Preferences ▸ Connection) is in the list, so it has its password. What
   is left for people is a farm that has just left the list, whose requests fail anyway. *Default if no answer:* it
   waits in plans ▸ Later.
