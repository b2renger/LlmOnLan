# CLIENT_RETURN_PLAN: a farm closed for an update no longer moves its clients twice

**Status: a plan, 2027-01-02, waiting for the owner's yes.** Client only. The owner asked for it on 2026-12-23 (11:02, [DECISIONS](../sessions/DECISIONS.md)):
*"A client waits before moving back to a farm that restarted: yes, a plan first."* Not built since, not even in part (read 2027-01-02).

**In short:** wait longer before **leaving** (2 minutes 30, not 1 minute). It is two numbers, and a farm closed for an update then costs no restart at all.
Waiting before **going back** saves no restart, and it weakens a protection: it is written below too, for you to choose.

## What happens today

Seen on 2026-12-23: a farm closed for an update, for less than two minutes, moved its client twice, and each move is an Open WebUI restart of 10 to 27 s. The code says the same of any farm
that is away for more than a minute and comes back: the client leaves it after 60 s, and returns at its first sign of life.

## What exists (`shell/src/main/` unless said)

- **Leaving waits.** A farm is *not responding* after 12 s of silence (`discovery.ts:73`) and is left after 60 s (`farmSelect.ts:98`, `QUIET_GRACE_MS`). One that says it is unhealthy is left at once (`:106`). After 120 s it leaves the list (`discovery.ts:74`, `DROP_MS`).
- **Going back does not wait.** There are three cases, and the DEVLOG's *"Automatic, least busy"* is not the reason:
  - a farm **chosen by hand** (pinned): back at its first sign of life (`farmSelect.ts:108`);
  - **Automatic, now on a farm this client does not know** (never the first it used, never clicked, no password typed): back at once to the one it knows (`:109-112`). This is on purpose: anything on the Wi-Fi can say it is a farm (`:64-66`).
  - **Automatic, now on a farm it knows**: it stays there. It never goes back by itself.
- **A password changes little.** A farm whose password we do not have is never the one we flee to (`index.ts:379`, `farmSelect.ts:71`). The stored password survives a restart of the farm (`:18-21`).
- **Every move restarts Open WebUI.** The farm's address, password and model are in its environment, read only at its start (`sidecar.ts:444-480`). The Computer and LOL Vibe do not restart: each request takes the address when it starts (`renderer/chat/app/controller.mjs:769`, `ask.mjs:331`). The coding agent restarts at its next message (`studio.ts:1078`).
- **Nothing that runs holds a move.** `onFarms` → `connectTo` → `repoint` (`index.ts:496`, `:461`, `:491`) look at one thing: whether Open WebUI is still starting (`sidecar.ts:470`). Then the move comes right after that start. A reply being written in Open WebUI is cut.
- **What the person sees:** *Reconnecting…* and *Pointing Open WebUI at the server* (`renderer/app.js:527`, `:1050`). Nothing says which farm, why, or that it will move again. They can click a farm's card: it moves at once, and pins that farm (`index.ts:1538`).
- **Back is not always ready.** A farm on vLLM says it is healthy while its model loads, with a job *Starting vLLM* (`farm/src/commands/up.js:2482`). Its gate refuses chats meanwhile. The client does not look at the job, so it goes back too early.

## The ways

| | Way | A farm closed 2 minutes | Against it |
|---|---|---|---|
| **A** | **Leave later: after 2 min 30 of silence, not 1 min** (recommended) | **no restart** | when a farm is really gone, 90 s more before the client moves by itself. A longer closure still moves it twice |
| B | Go back only when this computer is quiet | one now, one when nobody is there | quiet means about 15 minutes after the last reply: in a busy lesson a student may stay on the other farm to the end, unless they click. And the protection, below |
| C | Go back after the farm was steady for N minutes | one now, one N minutes later | it cuts whatever is being written at that minute. The same protection |
| D | Never by itself: a sentence and a button | one now, one at the click | who never clicks stays on the other farm, perhaps a small one. The same protection |

**Why A.** The first move gains little: by the time the other farm can answer, a farm closed for an update is nearly back. How often a closure lasts between one minute and two and a half is not measured.
When a farm is really gone, the top bar says *not responding* after 12 s, and a click on another card moves at once.

**The protection (B, C and D).** A student's laptop knows one farm, the first it used: every other one is unknown to it. Today it leaves an unknown farm as soon as its own is back. Any wait there keeps a person's chats longer
on a farm nobody chose. Without touching this, B would only serve a person who chose a farm by hand and has also clicked the other one once.

## Steps

1. **A: two numbers.** `QUIET_GRACE_MS` 60 → 150 s, and `DROP_MS` 120 → 180 s (a farm out of the list cannot be kept). **S.** *Done when:* a unit test beside `shell-main.test.mjs:409` keeps a farm silent for 149 s and leaves it at 151 s, and one holds `DROP_MS` above the wait; the class rehearsal with a farm silent for 2 minutes (`--outage 120/180 --minutes 9`) shows 0 farm moves; the client itself, its scratch farm closed 2 minutes then started, shows no restart in `boot.log`; `discovery.md` says it in the same commit.
2. **B: the rule, only if question 2 is a yes.** A pure function in `farmSelect.ts`, one more input to `chooseActive`; `onFarms` fills it, `select-farm` does not, so a click is never held. The client goes back when **all three** are true: its own farm is healthy with no model starting (a job of kind `engine`) for 2 minutes; **this computer holds no seat** on the farm in use (`capacity.mine`, read every 2 s already, `farm/src/snapshot.js:405`: it covers Open WebUI, LOL Vibe, the agent and the Computer, **with no new call to Open WebUI**); nobody has touched the computer for 5 minutes (`getSystemIdleTime`, used at `index.ts:331`). It does not wait:
   - at a click, or when the farm in use stops answering or says it is unhealthy;
   - when Open WebUI has not left its own farm yet: a start that hears the other farm first would stay on it;
   - when the farm in use is full and this computer has no seat there: its messages are refused;
   - on an unknown farm, after 20 minutes without touching the computer, **whatever that farm says**: a machine that only pretends to be a farm could say *"you hold a seat"* for ever.

   A farm without the seat gate cannot say who is writing: there, only the click goes back. The 2, 5 and 20 minutes are choices, not measures. **S.** *Done when* each line above has its unit test (TRUST-6, `:2361`, rewritten), and a reply being written between two scratch farms when the first returns ends whole.
3. **B: the sentence.** Once on the screen, then on the farm's card while the client waits: *"PRO 6000 is back. LlmOnLan returns to it after about 15 quiet minutes. To go now, click its card."* **S.** *Done when* it shows then and only then, and the tutorial that explains *Automatic* says it.

## What it does not do

- It does not make Open WebUI's restart shorter, nor bring an Automatic client back from a farm it knows.
- B does not see work that holds no seat: a folder of documents being indexed, or a ComfyQ picture asked from Open WebUI that waits more than 15 minutes (main keeps no list of them, `comfyqImages.ts`). With nobody at the computer, going back can cut those, as today.
- Not checked: whether a message typed in Open WebUI and not sent is still there after its restart.

## Privacy

Nothing new is sent, by A or by B. A keeps a client on its own farm longer. B keeps it longer on the other one, as said above.

## Questions for the owner

1. **Build A (step 1)?** I recommend yes. *Without an answer: it waits, and the 1 minute stays.*
2. **Build B too (steps 2 and 3), which is what you asked for in words?** I recommend not now: try A first, and come back to it if longer closures trouble people. A yes also says that a client may stay longer on a farm it does not know. *Without an answer: no.*
