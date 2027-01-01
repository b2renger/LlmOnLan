// page.mjs — /lol-computer.mjs of an app exported from LlmOnLan: the same two calls a page has in LlmOnLan, and the graph runs
// right here, by LlmOnLan's own code (lol-engine/). The questions go to this app's server, which asks the AI of settings.json.
//
//   import { run, takePicture } from '/lol-computer.mjs';

import { small } from '/lol-engine/agent-page/lol-computer.mjs';

let engine = null;
const ready = () => {
  if (!engine) {
    engine = Promise.all([import('/lol-engine/chat/export/engine.mjs'), fetch('/lol-graphs/graphs.json').then((r) => r.json())]).then(([m, graphs]) => m.createEngine(graphs));
    engine.catch(() => { engine = null; });   // a page whose server was closed can ask again
  }
  return engine.catch(() => { throw new Error('This app is closed: start it again, then reload this page.'); });
};

/** Run a graph: see agent-page/lol-computer.mjs, whose run() this is. */
export async function run(graph, inputs = {}, o = {}) { const sent = await small(inputs); return (await ready()).run(graph, sent, o); }
/** A picture from the camera as a data URL, or null when the person closes it. */
export async function takePicture() { return (await ready()).takePicture(); }
