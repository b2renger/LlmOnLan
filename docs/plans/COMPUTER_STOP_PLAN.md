# COMPUTER_STOP_PLAN: Stop ends a run at once, whatever the box is waiting for

**Status: proposed night n° 25 (2026-12-03), from the review's finding L4** ([SESSION_REVIEW_2026-12-03](../reviews/SESSION_REVIEW_2026-12-03.md)).
A review's findings are work the owner approved in advance (CLAUDE.md); this plan only chooses how. Size **S**. No
change to what a box does or sends. **Built the same night** (`41713399`, released in v0.2.25): `runner.mjs` `untilStopped`, with a grace of
100 ms (`STOP_GRACE_MS`) that the first version lacked: an item answering as Stop lands keeps its answer (the existing
fan-out Stop test caught it, and a Stop raised from inside the box's own run came before the race began). The runner
test: on the old runner the run ended 568 ms after Stop, now under 300 ms, the late answer not written. The harness
part of *Done when* is not done: a slow test server would be on this machine, which `io.ts` refuses (loopback).

## Why

The runner awaits each box (`graph/runner.mjs:911`). A box whose request takes the run's abort signal stops at once
(Instruction, Classify, Trace, Document, the voice boxes). Three go through main by IPC with no signal, so **Stop holds
until their request ends**:

| Box | Door | Longest wait |
|---|---|---|
| Fetch (and Open data, the Agent's `fetch`) | `io.get` → `src/main/io.ts` | 15 s (`FETCH_TIMEOUT_MS`) |
| Home (a read) | `homeDoor` → `homeAssistant.ts` | 8 s (20 s for a history) |
| Send | `outputsDoor` → `outputs.ts` | 5 s |

Proof (night n° 25, `scratchpad/n25/runner-stop.mjs`, the runner test's own rig): one box that ignores the signal and
ends after 1.5 s, Stop at 50 ms: the run ended **1,450 ms after Stop**. A teacher pressing Stop on a slow site sees the
button do nothing for up to 15 s.

## What would change

1. **The runner stops waiting** (`graph/runner.mjs`, where it awaits `spec.run`): the box's promise is raced with the
   run's abort, so Stop takes effect at once for every box, present and future. The box's own promise keeps a
   `.catch(() => {})`, so a late rejection is never unhandled; its late result is dropped (the run is already
   cancelled and the box back to *stale*, as today).
2. **Nothing changes in main**: a request already handed to main still ends there (bounded by its own timeout), and a
   Send already handed over still goes out, exactly as today; only the waiting ends. A cancel door per IPC call (the
   other way) would touch three doors and their tests for what (1) already gives the person.
3. **A test**: the probe above as a runner test: Stop ends the run within 100 ms while a box ignores the signal, the
   box ends *stale*, and its late result is not written.

*Done when* the runner test passes, the existing Stop tests pass, and a Fetch box aimed at a slow address (the
harness's mock can delay) stops at once in the harness.

## Not in it

Making main abort the request itself (a cancel id on each door): only if a measured case shows a request that must
not finish after Stop.
