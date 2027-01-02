# RESTART_BASALT_PLAN: a button that starts the Basalt just downloaded, and goes back if it fails

Status: a plan, 2027-01-02, waiting for the owner's yes.

**The ask.** The owner, 2026-12-23 11:02: *"yes to all"*, the third question being *a Restart Basalt button after Update
Basalt* (DECISIONS: *yes, a plan first*). Farm only, size **S to M**. Read in the code of `farm/src/commands/up.js`, 2027-01-02; only step 2 was run.
The restart decided on 2026-12-21 is another one: Basalt started again when it stops by itself.

## Today

- **Update Basalt** downloads the release the farm pins beside the old one, writes its folder in the settings, and restarts
  nothing. The old folder stays on the disk.
- **The panel then says** *Basalt X is downloaded*, *Basalt still serves with Y until it starts again*.
  That row has no button.
- **What an operator must do:** serve another model and come back (two loads), change a setting and Apply (and change it
  back: two restarts), switch to another engine and back, or close the Farm app and open it. Serve on the model that runs
  answers *already serves*, and Apply is grey when nothing changed.
- **There is no way back to the old release.** Update replaced its folder in the settings. When a start fails,
  `applyBasalt` puts "the previous settings" back, and these already name the new release: it fails
  a second time. After a closed Farm app, the farm serves with Ollama for that run, and Update Basalt is
  no longer offered. **The button is the one moment when the farm still knows both releases** (`basaltState.root`).
- **How long a start takes:** on the PRO 6000, 41 to 43 s for an Apply or a switch (BASALT_SETTINGS_PLAN), 74 s for Mistral 5
  Nano; on a Spark, 27 s from the restart of the whole Farm app to Basalt serving (RESULTS, 2026-12-21).
- **What people see:** answers being written are cut. A new message gets *This farm's model is starting: a few minutes. Try
  again then.*, then errors for the few seconds LiteLLM restarts. Places are kept: the gate does not
  restart. The client's top bar shows the job's name.
- **Corrected on 2027-01-02, for farm-v0.0.76:** while the old Basalt was stopping, the farm did not say *starting*, and the health look marked it unhealthy until the
  new model had loaded. Every client leaves such a farm at once. Serve and Apply had the same fault, and Strata too (DEVLOG, 2027-01-02).

## The steps

1. **Restart, with a real way back (S).** In `applyBasalt`, the settings to go back to take the folder of the Basalt that
   runs (`basaltState.root`), and `basalt` is always among what is saved, so the file goes back too. Serve and Apply gain it.
   A small `basaltRestart()` calls it in a job named *Restarting Basalt*, by its own route `/lol/admin/basalt-restart`; it
   refuses when the release that runs is the one downloaded. On a failure the job says which release failed, why, and which one serves
   again; the panel then offers Update Basalt again, which finds the folder there and downloads nothing.
   *Done when*, on the test farm (`farm/test/fake-farm.js`, two stand-in releases, no download): Update then Restart serves from
   the new folder; with a new release made to fail, the old one serves again and the settings file names the old folder.
   The same failure after an Apply does the same; that test must fail on today's code first.
2. ~~**The farm says *starting* from the stop on (S).**~~ **Done 2027-01-02**, as a fault corrected with its tests: the farm stays healthy from the stop to the
   end of the load, and the gate tells a chat that the model is starting.
3. **The button (S).** **Restart Basalt** on the row *Basalt X is downloaded*, grey during another job. It asks first:
   *Restart Basalt with X? Answers being written stop, and nobody can start a chat for a minute or two. N clients are
   connected.* The row and the job's message name the button in place of today's ways around.
   *Done when* the panel test shows it only while the two releases differ, and the two tests that hold the old words
   hold the new ones.
4. **Documents and one real try (S).** `farm/README.md` (*Update Basalt*, the table of routes), `docs/context/farm.md`, the list at
   the top of `selfServer.js`, one HUMAN_TESTS entry. *Done when* a real farm with an older release has gone Update, Restart, a chat
   answered, all from the panel. Not on a Spark before 4 January (DECISIONS, 2027-01-01).

## What it does not do

- It does not restart by itself after an Update, and there is no Restart button when the release that runs is the right one.
- It deletes no old release, and does not go back to one after the Farm app was closed, or once the new one has served.
- A new release that ends at once is known in seconds. One that hangs holds the farm 15 minutes before the way back
  (as every start of Basalt today). Left as it is until it is seen.
- If the old Basalt stops by itself between Update and Restart, the farm starts the new one, as today, with no way back.
- No new dependency, and nothing new leaves the computer.

## Questions for the owner

1. **Build it?** *Recommended: yes,* in the Farm app that moves the Basalt pin next, or before. The pin stays at v0.10.0 for now, so
   until it moves only a farm older than v0.10.0 would show the button. *Default if no answer:* it waits.
2. **Restart at the press, or wait until nobody is connected**, as Get started's switch does? *Recommended: at the press,* with the
   question that says how many are connected. The operator knows the room, and waiting needs more code.
