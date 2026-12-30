# HELPER_MODELS_PLAN: small models beside the big one, each with one job

**Status: the test (steps 1 to 3) and both downloads approved by the owner, 2026-12-29 (20:22).
Measured the same evening ([RESULTS](../spike/RESULTS.md#helper-models-2026-12-29)): Qwen4 with thinking off is right 56, 60 and 35 times
(of 60, 60, 40) in about 0.3 s; Laya 36 and 39; Superintelligence-1 4, 22 and 0. So no helper earns its place on these three
jobs, and none is built. Neutrino-2, run on 30 December with its network cut (the owner's yes, 13:56), is as right as Qwen4: 56, 59 and 38.
It changes nothing for the farm, which has Qwen4 already; it is the first candidate for a computer with no farm.** The owner's words (19:46), on Neutrino-2 and
Superintelligence-1: *"don't be so sure, superintelligence and neutrino could be specialized side models that could run as
agents for specific tasks (for instance superintelligence could only run on computer or as a specialized agent in lol
vibe)"*. Part of [the overview](NEXT_CHAPTER_OVERVIEW.md); the models are read in
[AGENTS_AND_SMALL_MODELS](../research/AGENTS_AND_SMALL_MODELS_2026-12-29.md). Size **S** for the test, **M** after.

## Why it is worth a test

We already have one helper: **Laya**, behind the Computer's *Classify* box. It answers one kind of question and runs on the
farm's processor. It also shows the risk: on 194 headlines in French and English it was right 59 % of the time, against 73 %
for the class's model of the time, which now answers in its place when the farm's engine allows. A helper pays off when a job is **small, frequent and narrow**: the class's big model is then free for the
conversation. And a helper that runs on the student's own computer costs the farm nothing.

It does not pay off when the big model does the job as fast. Qwen4 with thinking off answers a short question in a fraction
of a second. So each helper has to beat **Qwen4 with thinking off**, not an empty chair.

## The candidates, honestly

| | Neutrino-2 | Superintelligence-1 | Laya (what we have) |
|---|---|---|---|
| Size | 26.4 billion, in 4.8 GB | **73 million** | small, on the processor |
| Reads pictures | no | no | no |
| Reads at once | long texts | **2,048 tokens**, about three pages | one question |
| French | listed | **English only** | weak: 59 % on those headlines |
| Calls tools | its card: 78 % on a public test | its card says it is **not** made for strict tool formats | no |
| Runs on | a 6 GB card, Apple silicon, or the processor | any laptop | the farm |
| Licence | its own: free for students, teachers and schools; must show *"Powered by Neutrino, Fermion Research"*. **Its engine is closed** | Apache-2.0; needs a special version of llama.cpp | in use |

- **Neutrino-2** is a real candidate: a helper on a student's own laptop, or for LlmOnLan at home. It is made from an open
  model, **Inkling-2-Mini**, which reads pictures and is free to use: that one is the better base if we ever build our
  own helper.
- **Superintelligence-1** can't be an agent as it is: it is in English, near chance on two of its own card's tests. But it
  is tiny and open. The way to use it is to **train it for one job** on examples we write. That is a small research
  project; I'd try it only if the test below shows a job worth it.

## Three jobs to test

1. **Which tool fits this request?** The router behind *a chat that suggests its tools* ([APPS_DOOR_PLAN](APPS_DOOR_PLAN.md)).
   60 requests, French and English, one right answer each, or *none*.
2. **Which way should this go in a graph?** The Computer's sorting and conditions: 60 short texts with their labels.
3. **Turn a sentence into fields.** *"A 20 cm red cube, two of them"* → width, colour, number. 40 sentences.

**Measured for each:** right answers, wrong but sure, time, memory, and the time it takes away from the chat when 30 people
write at once.

**The four to compare:** Laya, Qwen4 with thinking off, Neutrino-2, Superintelligence-1 as it is.

## Steps

1. **Write the 160 examples**, checked by a person. No graphics card needed. *From you:* ten minutes on the French ones.
2. **Run Laya and Qwen4.** *Done when:* the table has two columns. If Qwen4 is right 95 times out of 100 in under half a
   second, a helper has little to win, and I'll say so.
3. **Download and run Neutrino-2 and Superintelligence-1** in a scratch folder, offline. *From you:* a yes for the
   downloads. Neutrino-2's engine is a closed program: it runs with the network cut, and never on the farm.
4. **Decide, job by job.** A helper that wins gets its own short plan.

## Questions

1. **A yes to download both** for step 3 (4.8 GB and a few hundred MB, scratch folder, nothing installed for others)?
   Recommended: yes.
