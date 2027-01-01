// @ts-check
// "Export as an app…" in LOL Vibe's Project panel (ui/export-app.mjs). What an exported app says itself is in
// export/engine.mjs and assets/export-app/.
import { registerStrings } from '../core/i18n.mjs';

registerStrings('export', {
  button: 'Export as an app…',
  tip: 'Make a folder that runs this page, and its graphs, on a computer without LlmOnLan',
  title: 'Export as an app',
  intro: 'A folder that runs on a computer without LlmOnLan: this page, the graphs it uses, and what runs them. Nothing is written until you choose where.',
  reading: 'Reading the page…',
  not: 'What will not work there',
  allWorks: 'Everything that was found in the page and its graphs works outside.',
  boxStops: '“{box}”, in the graph “{graph}”, does not work outside LlmOnLan yet. An answer is made from it: the graph will stop there.',
  boxStays: '“{box}”, in the graph “{graph}”, does not work outside LlmOnLan yet. It stays here; the page gets its answers without it.',
  noGraph: 'The page asks the Computer, but no published graph has a name it uses: nothing will answer. Publish the graph first, or ask the agent to check its name.',
  ours: 'The page uses {file}, which only LlmOnLan has: that part will not work.',
  refs: 'The page uses {file}. What you gave the agent stays here: ask it to copy that file out of refs first.',
  ignored: 'The page uses {file}, which .gitignore keeps out: it stays here.',
  sites: 'The page names {list}: what it loads from there needs the internet.',
  graphs: 'Graphs that go: {list}, with what is written in their boxes. A box that the page fills goes empty. The answers stay here.',
  ownHead: 'These boxes go with the text or the picture you put in them. To keep one here, empty its box in LOL Computer, then export again',
  own: '“{box}”, in the graph “{graph}”',
  go: { one: 'One file of the project goes ({size})', other: '{count} files of the project go ({size})' },
  stay: { one: 'One file stays here. Tick it if the page needs it', other: '{count} files stay here. Tick those the page needs' },
  kb: '{n} KB',
  mb: '{n} MB',
  where: 'Where is the AI, on that computer?',
  ollama: 'On the computer itself, with Ollama (free, to install there)',
  farm: 'On a LlmOnLan farm, on the same network',
  farmKey: 'This farm has a password. It is not put in the folder: you write it there yourself, in settings.json, after “key”.',
  model: 'Model',
  address: 'Address',
  smaller: 'A small model answers less well than the school’s. Try the app with it before you leave.',
  write: 'Choose where to put it…',
  tipWrite: 'Opens a window to choose a folder. The app goes in a new folder inside it',
  writing: 'Choose a folder in the window that opened…',
  done: 'Done: the folder “{folder}”, {count} files. Its README says what that computer needs; then a double-click on start opens the page.',
});
