// @ts-check
// Strings for the memory of LOL Vibe's coding agent (ui/agent-memory.mjs, docs/plans/VIBE_CONTEXT_PLAN.md): the ring beside Send, its card, and
// the line under a reply after which it was compacted. "Memory" is what the model holds of this chat; nothing else.
import { registerStrings } from '../core/i18n.mjs';

registerStrings('memory', {
  // the ring: its tooltip and its name
  ring: 'The agent’s memory of this chat: {used} of {window} tokens. Click for the details.',
  ringAbout: 'The agent’s memory of this chat: about {used} of {window} tokens. Click for the details.',
  ringNear: 'The agent’s memory of this chat is nearly full: {used} of {window} tokens. It will soon compact itself. Click for the details.',
  ringEmpty: 'The agent holds nothing of this chat now. Click for the details.',
  ringWorking: 'The agent is compacting its memory…',

  // the card
  title: 'What the agent remembers of this chat',
  used: 'In its memory',
  usedOf: '{used} of {window} tokens',
  usedOfAbout: 'about {used} of {window} tokens',
  rules: 'Its instructions and its tools',
  talk: 'This chat, and the files it wrote',
  read: 'The files and results it read',
  about: 'about {n}',
  auto: 'When it reaches {at}, it compacts by itself: it sums up what was said and done, and goes on from the summary. The rest of the {window} is kept free for its replies.',
  never: 'This model reads too little at once for the agent to compact its memory by itself: start a new chat when it gets lost.',
  safe: 'The chat you see stays whole, and your files are not touched.',
  empty: 'Nothing for now: the agent was stopped, its model or one of its switches was changed, it worked in another project, or LlmOnLan was closed. Your next message goes with a short reminder of this chat, and the project’s files hold the work.',
  now: 'Compact now',
  tipNow: 'Sum up what it remembers, to make room. The same as writing /compact in the message box.',
  working: 'Compacting…',
  fresh: 'New chat in this project',
  tipFresh: 'Start with an empty memory, on the same files',

  // why not now
  busy: 'Not while the agent works: compact its memory when its reply is done.',
  already: 'It is compacting its memory now.',
  nothing: 'There is nothing to compact: the agent holds nothing of this chat now.',
  plain: '/compact is for a chat tied to a project, where the coding agent answers. In this chat, the oldest messages are left out by themselves when it gets too long.',
  noWords: 'Write /compact alone. To make sure something is kept, say it to the agent in a message first.',
  hold: 'The agent is compacting its memory. Send your message when it is done, or press Stop.',

  // the line under a reply
  lineLabel: 'The agent’s memory',
  lineItself: 'The agent’s memory was nearly full, so it was compacted: from {before} to {after} tokens.',
  linePerson: 'You compacted the agent’s memory: from {before} to {after} tokens.',
  lineTrimmed: 'The agent’s memory was nearly full, so the longest files and results it had read were shortened in it: from {before} to {after} tokens.',
  lineOpen: 'What it kept',
  lineAbout: 'The agent goes on from this summary, and no longer has the exact words before it. This chat and your files are whole.',
});
