# SKILL_SWITCH_PLAN: a switch per skill in LOL Vibe's Project panel

**Status: approved by the owner, 2026-12-09 (11:09: "yes build the skill switch"). Built by day the same morning (steps 0–3), released in v0.2.28** (DEVLOG 2026-12-09). The owner asked how to turn a skill on or off
(10:00) and said yes to this plan (10:50: "3 yes"). Size **S**. Client only.

## Today (read in the code, 2026-12-09)

- The coding agent's skills are the folders of `DATA_DIR/skills` (`studio.ts` `skillsOf`), given to dsh as its one
  `customSkillDirs` root (`buildPatch`). dsh 0.1.7-rc.2's `skill-filesystem` plugin reads every `<name>/SKILL.md` there
  and **watches** the folder (`watch: true` by default): it has no option to leave one skill out.
- The four bundled skills (`agent-page`, `graphify`, `ponytail`, `shader-art`) are copied in at each agent start
  (`seedSkills`): one that is missing is copied again, so deleting a bundled skill does not stick; a copy a person edited
  is never replaced.
- Nothing in the app lists the skills or turns one off; the guide names a few by their requests.

## The proposal

1. **Off is a move, not a delete:** turning a skill off moves its folder from `DATA_DIR/skills/<name>` to
   `DATA_DIR/skills.off/<name>`; on moves it back. What the person changed in it stays; the folders say the state,
   readable with **Open folder**; dsh's watch drops or picks the skill up without a restart (checked in step 0).
2. **`seedSkills` skips a name in `skills.off`:** a bundled skill turned off stays off across starts and updates; turned
   back on, a newer bundled copy replaces it only if it was never edited (today's rule).
3. **The Project panel's list** (a *Skills* disclosure beside *Git*): each skill's name and its `SKILL.md` description
   (the first sentence), a switch, and *bundled* or *yours*. Below: **Open skills folder** (to add one: drop its folder
   there). A main-process call lists and moves (`lol:studio:skills`, `lol:studio:skill-switch`), each name checked as a
   folder of `DATA_DIR/skills` or `skills.off` (no path in the call, no `..`).
4. **A turn running:** the switch waits for it to end (the agent is never changed mid-turn), with a line saying so.
5. **Tests:** unit tests for the move and the seeding (off stays off, an edited copy is kept, a name with `..` is
   refused); a harness scenario: the list shows the four bundled skills, `shader-art` off → its folder in
   `skills.off`, a restart of the agent does not bring it back, on again; the mock dsh is asked which skills it sees.
6. **Docs:** the guide's skills section says how to switch one off and how to add one; `context/client.md`.

## Steps

0. **Probe:** a running dsh 0.1.7-rc.2 session, a skill folder moved out and back: does its next turn's skill list
   follow (the watch), or does it need a new session? If it needs one, the switch takes effect at the next agent start
   and the panel says so.
1. The move and the seeding, in `studio.ts`, with their unit tests.
2. The panel's list and switches; the harness scenario.
3. The guide and `client.md`.

## Privacy

Nothing leaves the computer; the folders stay in `DATA_DIR`. `privacy.md` is unchanged.

## Step 0's answer (2026-12-09)

A fake model server recorded the skills dsh 0.1.7-rc.2 listed: with `shader-art` moved out, a **new session** in the
running agent no longer listed it, and listed it again once moved back; a session already open kept the list it began
with. So a switch stops the agent once it is idle (as a model change does): every chat's next message starts a session
with the new list, carried over by its recap. The move worked while dsh watched the folder.

## The owner's answer (2026-12-09, 11:09)

Build it: **yes**.
