# FULL_FARM_WAIT_PLAN: a program that is not ours waits for a seat

**Status: proposed, 2027-01-01, waiting on the owner.** Nothing is built. From the trial of [Cline](../research/CLINE_2027-01-01.md).

**Now.** On a full farm the gate (`farm/src/seats.js`) answers 429 at once, with a true `Retry-After`: the seconds until the soonest quiet seat
frees, or the whole *Free an idle seat after* when everyone is writing. Cline asks four times and obeys a wait only under 60 seconds; else it waits 2, 4 and 8
(read in extension 4.1.30; measured with the command line: 15 s in all with a wait of 900, 91 s with 30). Claude Code stopped at once with 900, and asked ten
times in 350 s with 30 (measured). LOL Vibe does not decide by this header: it looks at the farm's count every 5 seconds, for 15 minutes.

**A. Tell it to come back within a minute (recommended, S).** One more header, `retry-after-ms`, on the 429 and on the 503 of an engine that
starts: the same wait, 59,000 at most. `Retry-After` stays true. Cline would then have about **3 minutes**, not 15 seconds, and not LOL Vibe's 15 minutes
(read in its program, which takes this header first; not run).
- *Cost to the others:* none to LlmOnLan, which does not read it, and LOL Vibe looks more often, so it will most often have the seat first. Claude Code and programs made
  with OpenAI's or Anthropic's tools may obey it too and say later that the farm is full. So may a farm that sends its people to other farms (its LiteLLM asks again 3 times,
  `farm/src/litellm.js`). To measure, both.
- *Done when:* a unit on the header; on a stand-in, Cline's command line gets a seat that frees after two minutes; Claude Code timed once.

**B. Hold the request in the gate, 4 minutes a try (the only way to equal LOL Vibe; not recommended now).** A held request takes the seat the moment it frees,
before LOL Vibe's people, unless the gate lets them pass first. The person sees a wait with no reason. A program nobody watches can take a seat. Each request stays in the
farm's memory. And the gate cannot be sure who asks: it would need an address of its own (`/wait/v1`). It is the old question *keep the 429, or queue?*
(multi-user, decision 2): to answer for everyone, not for Cline.

**Without code, today:** *Free an idle seat after* at 1 minute. Cline then obeys the wait for a quiet seat, but not when everyone is writing: the farm says 60, one
second too many. A corrects that.

**The question:** A, yes or no? Without an answer nothing changes; the farm's README says what to do today.
