// @ts-check
// Publishing a graph (computer/published.mjs).
import { registerStrings } from '../core/i18n.mjs';

registerStrings('publish', {
  button: 'Publish',
  buttonHint: 'Let a chat use this graph as a tool, by its name.',
  title: 'Publish this graph',
  lead: 'A chat in Open WebUI can then use it as a tool, when the LlmOnLan Computer tool is on in that chat; LOL Vibe’s agent can too, with Use the Computer on. It gives the texts you name, and gets the answers you name.',
  on: 'Published',
  asTool: 'A chat sees it as {name}.',
  name: 'Name',
  what: 'What it does, in a sentence. The model reads it to know when to use the graph.',
  whatExample: 'e.g. Turns a rough idea into a research question with three angles.',
  inputs: 'What goes in',
  inputsHint: 'The Text boxes that nothing is wired into. Tick the ones a chat fills in; the others keep what you wrote.',
  noInputs: 'No Text box feeds this graph, so a chat only starts it. A chat can give text, not a picture or a file.',
  outputs: 'What comes out',
  outputsHint: 'The boxes whose text goes back to the chat, the ones at the end of the graph first.',
  noOutputs: 'No box here gives an answer yet.',
  doorName: 'Its name for the chat',
  whyWaits: 'This graph can’t be published: its {box} box waits for a person or a device, and a chat would wait for ever.',
  whyHanded: 'This graph came from a file. Run it once yourself, after reading what it reaches, then publish it.',
  whyNoOutput: 'Tick one box that comes out.',
  privacy: 'A chat runs a copy: your boxes and their answers stay as they are. The name, the sentence and the names of what goes in and comes out go to the farm’s model with each message of a chat where the Computer’s tool is on, and to LOL Vibe’s agent with Use the Computer on. Send and Home command boxes only do a dry run. A File box does write its file.',
  running: 'A chat is running “{name}”.',
  stop: 'Stop',
});
