# LOL Vibe's Generate: a job still followed after the app restarts

**Status: proposed by night n° 45 (2026-12-24), waiting on the owner.** From review
[SESSION_REVIEW_2026-12-24](../reviews/SESSION_REVIEW_2026-12-24.md) L4, the part that is a feature.

## Why

With **Generate** on, LOL Vibe books a ComfyQ job and follows it, rewriting the reply as the job waits, runs and ends,
then keeps its picture, video or sound with the chat (`app/comfyq.mjs` `follow`). The follow lives in the app's memory:

- a person who quits LlmOnLan while the job waits (the end of a lesson, a restart for an update) comes back to a reply
  frozen on *Waiting* or *Running (40 %)*; the result stays on ComfyQ's own page, and nothing says so;
- since 2026-12-24 a follow that reaches its hour says so (`followEnded`); a restart still does not.

A class's videos on one machine can wait longer than a lesson, so this is the case a teacher meets.

## What

1. **The reply keeps its job:** the message gets `comfyqJob: { machine, job, name, bookedAt }` when Generate books it
   (in the chat's own store, on this computer). The import allow-list leaves it out, so an imported chat never
   follows a job that is not this computer's (`transfer-format.mjs` `MESSAGE_FIELDS`: unchanged).
2. **At start, the follows resume:** for each reply with a `comfyqJob` booked less than an hour ago whose text is not an
   end (*Done*, *Cancelled*, *It failed*, *lost track*, *stopped following*), `follow` runs again from where it was,
   through the active farm (the relay answers only the address that booked the job, which is this computer).
3. **What cannot resume says so:** a farm restarted since no longer knows the job (*"No such job of yours on this
   farm"*): after `FAIL_MS` the reply says LOL Vibe lost track of it, with where to look (`lostTrackStill`).

Not in it: the farm's job table across a farm restart (in memory, `comfyq.js` `makeGenerate`); Open WebUI's paths (the
image endpoint answers one request; its ComfyQ tool's `get_result` is called again by the model).

## Privacy

Nothing new leaves the computer: the job id goes to the farm as it does today while a follow runs. One more field is
kept in the chat on this computer.

## Steps and checks

1. The field, the resume at start, its unit test (a stand-in relay; a job booked, the app's `install` run again, the
   reply ends with the result). **S**. Client.
2. The harness scenario k44 gains a restart step: book, quit, open, the result in the chat. **S**. Client.

## Question for the owner

Build it? *Recommended:* yes, after the client patch with the review's fixes. *Default if no answer:* not built; the
reply keeps saying nothing after a restart.
