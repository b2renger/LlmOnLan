// @ts-check
// Strings for the IDE's coding agent in LOL Vibe (projects/agent.mjs, docs/plans/IDE_PLAN.md): what a reply says about
// its steps, and the sentences for a turn that could not run or did not finish.
import { registerStrings } from '../core/i18n.mjs';

registerStrings('agent', {
  // The recap a fresh agent session starts with (the thread is the durable history; the files are the state).
  recapHead: 'Earlier in this conversation (the project\'s files already hold the result):',
  recapSubject: '(What the person asked for at the start is whole in subject.md, in their own words, however long. Read it before you change the film; never write in it.)',
  recapPerson: 'Person: {text}',
  recapYou: 'You: {text}',
  recapNow: 'Now:',

  // The step log, in the reply's collapsible block.
  stepOk: '→ {name} {target} ✓',
  stepFailed: '→ {name} {target} ✗ {error}',
  cut: '→ This reply was longer than the model may write at once: its last step was not done.',
  // "Tell it" (SPEAK_WHILE_IT_WORKS_PLAN): where, among its steps, the agent read what the person wrote; and what goes before
  // the next message when it never did.
  heard: '← It has read what you wrote meanwhile.',
  toldBefore: '(Said while you were working, and not read then: {text})',
  // Its memory filled up while it worked (VIBE_CONTEXT_PLAN).
  compacted: '← Its memory was nearly full: it was compacted, and it goes on from the summary.',
  compactFailed: '← Its memory is nearly full, and could not be compacted: the model wrote no summary that is short enough.',
  stepChanges: '({n} change)',
  stepChangesMany: '({n} changes)',

  // "Let the agent run commands": the reply ended while one waited, or ran.
  commandNotAnswered: 'Not run: the reply was stopped.',
  commandStopped: 'It was stopped.',
  // One was asked while the person read another chat.
  commandWaits: 'The agent asks to run a command, in another chat. It waits for your answer there.',

  // "Keep going until done" (dsh's goal loop): the goal, each round dsh starts on its own, and how it ended.
  goalSet: '◎ Goal set: it keeps working round after round until it has checked the job is done.',
  round: '◎ Round {n} of {max}',
  goalDone: '◎ Goal done — the agent checked its work and marked it complete.',
  goalBlocked: '◎ The agent says it is blocked: {why}',
  loopMaxTokens: 'The loop stopped: one of the agent\'s replies was longer than the model may write at once. What it did so far is kept; send a message to go on.',
  loopStalled: 'The loop stopped: the agent did not start its next round. What it did so far is kept; send a message to go on.',
  loopRoundLimit: 'The loop stopped after {max} rounds, its limit. What it did so far is kept; send a message to go on.',
  loopBlocked: 'The agent stopped because it is blocked: {why}. What it did so far is kept.',

  // "Plan first" (STUDENT_PLAN_MODE_PLAN): the two buttons under a plan, and the message Go ahead sends (a message that
  // says exactly this is carried out, never planned: projects/agent.mjs isGoAhead).
  goAhead: 'Go ahead',
  tipGoAhead: 'Carry out this plan: the agent may change the project now',
  goAheadText: 'Carry out the plan above.',
  // The last line of our own two messages (Go ahead, Try to fix the errors): agent.mjs inTheirLanguage.
  theirLanguage: 'Answer in the language of my own words: “{words}”',
  changePlan: 'Change the plan',
  tipChangePlan: 'Say what to change in the message box; the agent plans again',
  changePlanHint: 'Say what to change in the plan, then send it: the agent plans again.',

  // When a turn does not end with an answer.
  noApp: 'The coding agent runs in the LlmOnLan app, not here.',
  outOfRoom: 'The model ran out of room before it finished. Ask for a smaller change, or pick a model that is good at editing code (the Project panel says which).',
  endedEarly: 'The coding agent stopped before it answered ({reason}).',
  noAnswer: 'The coding agent finished without a word. The Changes tab shows what it did.',
  noAnswerFiles: 'The coding agent finished without a word. Its steps say what it did with the files.',
  noAnswerCommands: 'The coding agent finished without a word. What its commands did is under this reply, and in the History tab.',
  noAction: 'The coding agent stopped before it did anything: nothing changed. Send your message again, or press Regenerate.',
  noAnswerNoChange: 'The coding agent finished without a word, and changed no file. Ask again, saying what to change.',

  // VIBE_PAGE_ERRORS_PLAN: after a reply that changed files, the page runs once, hidden; what went wrong goes under the
  // reply, and only the person's click sends it to the agent (the owner's label, 2026-12-08).
  pageErrorsOne: 'The page shows 1 error when it runs:',
  pageErrorsMany: 'The page shows {n} errors when it runs:',
  pageErrorsMore: 'and {n} more',
  pageStalled: 'The page did not answer in time — the code may be looping.',
  // VIBE_P5_PLAN step 2: a canvas draws nothing then, and the browser says nothing.
  pageLost: 'A drawing was given a position or a size that is not a number, so it does not show',
  pageLostMove: 'A drawing was moved, turned or resized by a value that is not a number, so it is not where it should be',
  pageLostAt: ' ({file}, line {line}).',
  pageReached: 'The check runs the page offline: what it gets from outside this computer was not loaded, and the code that uses it did not run.',
  pageReachedFrom: 'The check runs the page offline: what it gets from {hosts} was not loaded, and the code that uses it did not run.',
  pageOutside: 'This page loads code from the internet ({host}): it was not checked.',
  pageNo3d: 'The 3D of this computer has stopped for a few minutes: this page was not checked. There is nothing to change in it.',
  pageFix: 'Try to fix the errors',
  tipPageFix: 'Send these errors to the coding agent, as your message',
  pageFixText: 'The page shows these errors when it runs. Fix them, and change nothing else:\n{errors}',
});
