// @ts-check
// Show me (COMPUTER_USE_PLAN §1, step 1): the button beside a tutorial's step. The app goes to the right place and puts a ring with the
// step's number around the real button, the ring of the tutorial's picture. It only shows: the person presses. It sends nothing.
// From the Docs tab, which the app leaves, the step's sentence comes along on a small card; the Docs window stays beside the app, so there
// the card comes only to say what is missing. Nothing is put in Open WebUI's page: its steps have the tutorial's picture.
import { TUTORIALS, make, rich } from './docs.mjs';

const NEW = 'Press **New** first, at the top left.';
const CHATS = 'Open the list of chats first: the button at the top left.';
const FILM = 'Open a film first, or make one.'; const SHOT = 'Open a film, and click a shot in the list.'; const FIRST = 'Go back to the first page: **Your films**, above the film.';
const PROJECT = 'Open a project first: press **Project**, above the chat.'; const GRAPH = 'Open a graph first, or press **New**.'; const AGENT = 'It is there while the agent works.'; const LEARN = 'Open **Learn** first, in the left column.';
/** 'tutorial.step' → what it presses, in our own window; with a second word, what to do first when it is not on the screen (else: the step before). */
export const RINGS = Object.freeze(/** @type {Record<string, string | [string, string]>} */ ({
  'connect.1': '#status',
  'tabs.1': '#view-owui', 'tabs.2': '#view-motion', 'tabs.3': '#view-chat', 'tabs.4': '#view-computer', 'tabs.5': '#view-docs',
  'settings.1': '#settings-btn', 'settings.2': '#change-folder', 'settings.3': '#check-app-update', 'settings.4': '#theme-toggle',
  'apps.1': '#pref-apps', 'apps.4': '#pref-apps-folder',
  'blender.1': '.pref-app:has(#pref-blender) summary', 'blender.2': '.pref-row:has(#pref-blender)', 'film-blender.1': '.pref-row:has(#pref-blender)',
  'twinmotion.2': '.pref-row:has(#pref-twinmotion)', 'twinmotion.3': '.pref-more:has(#unreal-words) summary',
  'home.1': '#pref-home-url', 'home.4': '#pref-home-arm',
  'chat-computer.3': '#view-computer', 'suggest.3': '#view-seg',
  // Inside Open WebUI nothing is pointed at: these steps have their number in the tutorial's picture, and the card shows it.
  ...Object.fromEntries('ask.1 ask.5 document.1 document.3 knowledge.1 knowledge.2 web.1 image.1 image.2 edit-image.1 edit-image.2 edit-image.3 voice.1 voice.2 comfyq.1 chat-computer.1 from-file.1 from-file.4 suggest.1 suggest.2'.split(' ').map((at) => [at, ''])),
  'page.1': '.chat-header-work',
  'chats.1': ['.chat-search-input', CHATS], 'chats.3': ['.chat-new-menu', CHATS], 'chats.4': ['.chat-header-system', 'Open a chat first, or write a first message: it is above the chat.'],
  'tour.1': '.comp-learn', 'template.1': '.comp-learn',
  'graph.1': '.comp-side-row [data-act="new"]', 'share-graph.2': '.comp-side-row [data-act="import"]',
  'list.1': ['.graph-add', NEW], 'where.1': ['.graph-add', NEW], 'watch.1': ['.graph-add', NEW],
  // The others are on a screen of their own. (test/docs-pictures: the steps above are pressed by show.cjs, these compared with the pictures by --rings.)
  'connect.2': ['#farm-list .farm:not(.farm-auto)', 'Click the pill at the top right first.'], 'connect.3': ['#add-host', 'Click the pill at the top right first.'], 'connect.4': ['.farm-key-in', 'A card asks for it only when its farm has a password.'], 'connect.5': ['.farm-auto', 'Click the pill at the top right first.'],
  // LOL Motion
  'film.1': ['.film-about', FIRST], 'film.2': ['.film-styles', FIRST], 'film.3': ['.film-make', FIRST], 'film.5': ['.film-shot-head', FILM],
  'redo.1': ['.film-shot-head', FILM], 'redo.2': '.film-change', 'redo.3': ['.film-redo', SHOT], 'redo.4': ['.film-changes', 'It comes once you have asked for a change in this shot.'], 'redo.5': '#chat-input',
  'film-list.1': ['.film-style-now', FILM], 'film-list.2': ['.film-shot-head', FILM], 'film-list.3': ['.film-add', FILM], 'film-list.4': ['.film-back', FILM],
  'film-files.1': ['.film-folder', FILM], 'film-files.2': '#chat-input',
  'film-look.3': ['.film-note-row .film-note', 'It comes by itself, when a film has just been made.'], 'film-look.5': ['.film-look-stop', 'It is there while the farm’s model is looking.'], 'film-look.6': ['.film-change', SHOT],
  'film-hand.1': ['[class*="film-open-"]', 'Open a film, and click a shot that is made.'], 'film-hand.5': ['.film-hand label', 'It comes with your first work in this shot.'], 'film-hand.6': ['.film-redo', SHOT],
  'film-3d.1': ['.film-maker', SHOT], 'film-3d.2': ['.film-ask', SHOT], 'film-3d.3': ['.film-redo', SHOT], 'film-3d.5': ['.film-change', SHOT],
  'film-comfyq.1': ['.film-maker', SHOT], 'film-comfyq.2': ['.film-ask', SHOT], 'film-comfyq.3': ['.film-cq-picture', 'In **Made with**, choose **A picture or a clip, by ComfyQ** first. It is there when the farm knows a ComfyQ machine.'], 'film-comfyq.4': ['.film-cq-clip', 'It comes with the first picture of this shot.'],
  'film-comfyq.5': ['[class*="film-told-picture"]', 'It comes once the picture has been asked for.'], 'film-comfyq.6': '#chat-input',
  'film-blender.2': ['.film-maker', SHOT], 'film-blender.3': ['.film-ask', SHOT], 'film-blender.6': ['.film-bl-draw', 'It is there on a shot that Blender draws.'],
  'film-notes.1': ['.film-annotate', FILM], 'film-notes.2': '.film-noting', 'film-notes.3': ['.film-noting .chat-proj-annot-send', 'Press **Annotate**, under the film, first.'], 'film-notes.5': ['.film-fix', 'It comes with your first note.'], 'film-notes.6': ['.film-changes', 'It comes once you have asked for a change in this shot.'],
  'film-matter.1': ['.film-styles', FIRST], 'film-matter.2': ['.film-colours', FIRST], 'film-matter.4': ['.film-letters-now', FILM], 'film-matter.5': ['.film-change', SHOT],
  'film-own-blend.1': ['.film-maker', SHOT], 'film-own-blend.2': '.film-bl-pick', 'film-own-blend.3': ['.film-ask', SHOT], 'film-own-blend.5': ['.film-bl-from', 'Click a shot made with **3D, by Blender**.'], 'film-own-blend.6': ['.film-bl-pick', 'Click a shot made with **3D, by Blender**.'],
  'film-words.1': ['.film-shot-head', FILM], 'film-words.2': ['.film-words .film-word', SHOT], 'film-words.3': ['.film-words', 'Click a shot made of a picture or a clip.'], 'film-words.4': ['.film-unsaid-one', 'It comes when the film says something that you did not write.'],
  'film-words.6': ['.film-bar .chat-proj-tab-history, .chat-proj-tab-history', FILM],
  'film-turntable.1': ['.film-maker', SHOT], 'film-turntable.2': ['.film-bl-pick', 'In **Made with**, choose **3D, by Blender** first.'], 'film-turntable.3': ['.film-ask', SHOT], 'film-turntable.5': ['.film-change', SHOT], 'film-turntable.6': ['.film-ask', SHOT],
  'film-chart.1': '.film-table-give', 'film-chart.2': ['.film-about', FIRST], 'film-chart.3': ['.film-chart-kind', 'Click a shot that is a chart.'], 'film-chart.4': ['.film-chart-title', 'Click a shot that is a chart.'], 'film-chart.5': ['.film-maker', SHOT],
  'film-card.1': ['.film-ask', SHOT], 'film-card.2': ['.film-maker', SHOT], 'film-card.3': ['.film-cd-fields', 'Choose a card first, in step 2.'], 'film-card.4': ['.film-cd-book', 'Choose a card first, in step 2.'], 'film-card.5': ['.film-take', 'It comes once the card has made its first one.'],
  'film-colours.1': ['.film-colour-now', FILM], 'film-colours.2': '.film-own-row', 'film-colours.4': ['.film-own-use', 'Do step 1 first.'], 'film-colours.5': ['.film-colour-now', FILM], 'film-colours.6': ['.film-own-last', 'Do step 1 first. It is there once you have used colours of yours.'],
  'film-ready.1': ['.film-ready-row', FIRST], 'film-ready.3': ['.film-words .film-word', SHOT], 'film-ready.5': ['.film-change', SHOT],
  // LOL Vibe
  'commands.1': ['.chat-proj-more', PROJECT], 'commands.2': '#chat-input', 'commands.3': ['.chat-cmd[data-state="asked"]', 'It comes when the agent asks to run a command.'], 'commands.5': ['.chat-proj-tab-history', PROJECT], 'commands.6': ['.chat-proj-more', PROJECT],
  'agent-memory.1': ['.chat-meter', 'It comes after the first reply, in a chat of a project.'], 'agent-memory.2': ['.chat-meter', 'It comes after the first reply, in a chat of a project.'], 'agent-memory.3': ['.chat-mem-now', 'Click the ring first.'], 'agent-memory.4': ['.chat-compacted-one', 'It comes once the agent has compacted.'], 'agent-memory.5': ['.chat-mem-new', 'Click the ring first.'],
  'folder.1': ['.chat-proj-more', PROJECT], 'folder.2': ['.chat-proj-docs-read', 'Choose a folder first: step 1.'], 'folder.3': '#chat-input', 'folder.4': ['.chat-proj-more', PROJECT], 'folder.5': ['.graph-docs .graph-board-choose', 'Open a graph that has an **Agent** box, or add one.'], 'folder.6': ['.chat-proj-docs-chat', 'Open **Documents…** of a project first: step 1.'],
  'export-app.1': ['.chat-proj-more', PROJECT], 'export-app.2': ['.chat-proj-export-files', 'Do step 1 first.'], 'export-app.3': ['.chat-proj-export-where', 'Do step 1 first.'], 'export-app.4': ['.chat-proj-export-write', 'Do step 1 first.'],
  'headset.1': '#chat-input', 'headset.2': ['.chat-proj-share', PROJECT], 'headset.3': ['.chat-proj-share-note', 'Press **Share on the LAN** first.'],
  'page.2': '.chat-proj-name-in', 'page.3': '#chat-input', 'page.4': ['.chat-proj-tab-preview', PROJECT],
  'annotate.1': ['.chat-proj-annotate', 'Open a project that has a page, and its **Preview**.'], 'annotate.2': '.chat-proj-annot-host', 'annotate.3': ['.chat-proj-annot-host textarea, .chat-proj-annot-host input', 'Do step 1 first.'], 'annotate.4': ['.chat-proj-annot-send', 'Do step 1 first.'],
  'versions.1': ['.chat-proj-tab-changes', PROJECT], 'versions.2': ['.chat-proj-tab-history', PROJECT], 'versions.3': '.chat-proj-go-back', 'versions.4': ['.chat-proj-tab-code', PROJECT],
  'plan.1': ['.chat-plan-first', PROJECT], 'plan.2': ['.chat-proj-keep', PROJECT], 'plan.3': ['#chat-stop', AGENT],
  'pictures.1': '#chat-input', 'pictures.2': '#chat-input', 'pictures.3': '#chat-input', 'solid.1': '#chat-input', 'scene.1': '#chat-input', 'slides.1': '#chat-input', 'front.3': '#chat-input', 'files.2': '#chat-input', 'run-its-code.2': '#chat-input', 'tell-it.1': '#chat-input', 'tell-it.2': '#chat-input',
  'generate.1': '.chat-composer-tools', 'generate.2': '#chat-input', 'generate.3': '#chat-input', 'generate.4': '#chat-input', 'generate.5': '.chat-composer-tools',
  'errors.1': ['.chat-msg-note', 'It comes when the page of a project shows an error.'], 'errors.2': ['[data-action="page-fix"]', 'It comes when the page of a project shows an error.'],
  'screens.1': ['.chat-proj-size', PROJECT], 'screens.2': ['.chat-proj-browser', PROJECT], 'screens.3': ['.chat-proj-share', PROJECT], 'screens.4': ['.chat-proj-share', PROJECT],
  'solid.3': ['.chat-proj-frame-wrap', PROJECT], 'scene.3': ['.chat-proj-frame-wrap', PROJECT], 'slides.2': ['.chat-proj-size', PROJECT], 'slides.4': ['.chat-proj-browser', PROJECT],
  'schedule.1': ['.chat-proj-more', PROJECT], 'schedule.2': '.chat-proj-sched-kind', 'schedule.3': ['.chat-proj-sched-start', 'Do step 1 first.'], 'schedule.4': ['.chat-proj-sched-stop', 'It is there while a schedule runs.'],
  'github.2': ['.chat-proj-git', 'Open a project, and its **History**.'], 'github.3': '.chat-proj-token-in', 'github.4': '.chat-proj-push',
  'skills.1': ['.chat-proj-more', PROJECT], 'skills.2': '.chat-proj-skill-row', 'skills.3': ['.chat-proj-skills-open', 'Do step 1 first.'],
  'chats.2': ['.chat-thread-more', 'It needs a chat in the list, at the left.'], 'chats.5': ['.chat-msg', 'Open a chat first.'],
  'front.2': ['.chat-proj-more', PROJECT], 'run-its-code.1': ['.chat-proj-more', PROJECT], 'run-its-code.3': ['.chat-reasoning', 'It comes with the reply.'],
  'tell-it.3': ['#chat-tell', 'It is there while the agent works and you have written something.'], 'tell-it.4': '.chat-told-one',
  'files.1': ['.chat-proj-folder', PROJECT], 'files.3': ['.chat-reasoning', 'It comes with the reply.'], 'files.4': ['.chat-proj-tab-history', PROJECT], 'files.5': ['.chat-plan-first', PROJECT],
  // LOL Computer
  'tour.2': ['.comp-lesson[data-lesson="l00-tour"]', LEARN], 'tour.3': ['.comp-rail-card', 'Open a lesson first.'], 'tour.4': ['.comp-lesson[data-lesson="l01-hello-farm"]', LEARN],
  'graph.2': ['.graph-add', GRAPH], 'graph.3': ['.graph-wire-pill', 'It comes once two boxes are joined by a wire.'], 'graph.4': ['.graph-ins-instruction', 'Click an **Instruction** box first.'], 'graph.5': ['.comp-run-all', GRAPH],
  'example.1': ['.graph-part-help', 'Open a graph that has a box first.'], 'example.3': ['.comp-run-all', GRAPH],
  'template.2': ['.comp-template[data-template="creative-coding"]', LEARN], 'template.3': '.graph-part[data-type="note"] .graph-text', 'template.4': ['.graph-preview-edit', 'It comes on a drawing, once the graph has run.'],
  'picture-graphs.1': ['.comp-template[data-template="see-an-edge"]', LEARN], 'picture-graphs.2': ['.comp-run-all', GRAPH], 'picture-graphs.3': ['.graph-part[data-type="note"] .graph-text', 'Do step 1 first.'], 'picture-graphs.4': ['.graph-part[data-type="code"] .graph-code-fold', 'Do step 1 first.'],
  'picture-graphs.5': ['.graph-part[data-type="image"]', 'Do step 1 first.'], 'picture-graphs.6': ['.comp-template[data-template="what-changed"]', LEARN],
  'camera-graphs.1': ['.comp-template[data-template="count-on-a-table"]', LEARN], 'camera-graphs.2': ['.graph-preview-live', 'Do step 1 first.'], 'camera-graphs.4': ['.comp-template[data-template="pose-game"]', LEARN], 'camera-graphs.6': ['.graph-preview-edit', 'Do step 1 first.'],
  'publish.1': ['.comp-pub-open', GRAPH], 'publish.2': '.comp-pub-field', 'publish.3': ['.comp-pub-doors', 'Do step 1 first.'], 'publish.4': ['.comp-pub-switch', 'Do step 1 first.'],
  'voicebot.1': ['.comp-template[data-template="voice-persona"]', LEARN], 'voicebot.2': '.graph-part[data-type="note"] .graph-text', 'voicebot.3': ['.graph-converse-start', 'Do step 1 first.'], 'voicebot.4': ['.graph-part[data-type="converse"]', 'Do step 1 first.'], 'voicebot.5': ['.graph-converse-end', 'It is there while you talk.'],
  'world.1': ['.comp-lesson[data-lesson="l09-act-on-the-world"]', LEARN], 'world.2': '.graph-part[data-type="note"] .graph-port[data-dir="out"]', 'world.3': ['.comp-run-outputs', 'Do step 2 first.'], 'world.4': ['.comp-run-all', GRAPH],
  'opendata.1': ['.comp-template[data-template="analyse-a-dataset"]', LEARN], 'opendata.3': ['.graph-part[data-type="opendata"]', 'Do step 1 first.'],
  'list.2': ['.graph-add', GRAPH], 'list.3': ['.graph-add', GRAPH], 'list.4': ['.comp-run-all', GRAPH],
  'share-graph.1': ['.comp-card', 'It needs a graph in the library, at the left.'],
  'where.2': ['.graph-add', GRAPH], 'where.3': ['.graph-ins-instruction', 'Click the **Where is it?** box first.'], 'where.4': ['.comp-run-all', GRAPH], 'where.6': ['.graph-part-help', 'Open a graph that has a box first.'],
  'watch.2': ['.graph-preview-live', 'It is on the sketch: add it first.'], 'watch.3': ['.graph-converse-start', 'Do step 1 first.'], 'watch.5': ['.graph-converse-end', 'It is there while the box is watching.'], 'watch.6': ['.graph-add', GRAPH],
}));

/** The part of it a person sees, [x, y, width, height]: cut by each box it scrolls in, and by the window. @param {Element} el */
function seen(el) {
  let { left: x0, top: y0, right: x1, bottom: y1 } = el.getBoundingClientRect();
  const cut = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d) => { x0 = Math.max(x0, a); y0 = Math.max(y0, b); x1 = Math.min(x1, c); y1 = Math.min(y1, d); };
  for (let p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflow !== 'visible') { const r = p.getBoundingClientRect(); cut(r.left, r.top, r.right, r.bottom); }
  cut(0, 0, innerWidth, innerHeight);
  return x1 - x0 > 4 && y1 - y0 > 4 ? [x0, y0, x1 - x0, y1 - y0] : null;
}

let stop = () => {};
/** @param {string} at @param {{ from: 'tab' | 'window', show: (view: string) => void, prefs: (page: string) => void, ring: (rect: number[]) => void }} o `prefs('')` closes Preferences */
export function showMe(at, o) {
  stop();
  const [id, n] = at.split('.'); const t = TUTORIALS.find((x) => x.id === id); const step = t && t.steps[Number(n) - 1]; if (!step) return false;
  const [want, first] = /** @type {string[]} */ ([]).concat(RINGS[at] || []);
  // Where it is: a page of Preferences, the bar at the top (always there), or else the tutorial's tab.
  const sec = want ? /** @type {HTMLElement | null} */ (document.querySelector(want)?.closest('.pref-sec') || null) : null;
  o.prefs((sec && sec.dataset.page) || ''); if (!sec && t.tab) o.show(t.tab);

  const layer = make('div', 'docs-show'); layer.popover = 'manual';
  const ring = make('div', 'docs-ring'); ring.hidden = true; ring.append(make('span', '', n));
  const card = make('div', 'docs-card'); card.setAttribute('role', 'group'); card.setAttribute('aria-label', `Tutorial: ${t.title}`); card.hidden = o.from === 'window';
  const missing = rich(first || (Number(n) > 1 ? `Do step ${Number(n) - 1} first.` : 'It is not on the screen now.'), 'p', 'docs-card-first'); missing.hidden = true;
  const button = (/** @type {string} */ text, /** @type {() => void} */ fn) => { const b = make('button', 'docs-btn', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const said = make('div'); said.setAttribute('aria-live', 'polite'); said.append(rich(Array.isArray(step) ? step[0] : step), missing);
  const foot = make('div', 'docs-card-foot');
  if (o.from === 'tab') foot.append(button('Back to the tutorial', () => { stop(); o.prefs(''); o.show('docs'); }));
  if (o.from === 'tab' && t.steps[Number(n)]) foot.append(button('Next', () => showMe(`${id}.${Number(n) + 1}`, o)));
  const close = button('×', () => stop()); close.classList.add('docs-card-x'); close.setAttribute('aria-label', 'Close');
  card.append(make('p', 'docs-where', `${t.title} · ${n} of ${t.steps.length}`), close, said);
  if (!want && t.tab === 'owui') { const img = make('img'); img.alt = ''; img.src = new URL(`./img/${id}.webp`, import.meta.url).href; img.addEventListener('error', () => img.remove()); card.append(img); }
  card.append(foot); layer.append(ring, card); document.body.append(layer); layer.showPopover();

  let on = true; let pressed = !want; let was = ''; let el = /** @type {Element | undefined} */ (undefined); let found = false; let since = performance.now(); let timer = 0;
  const place = (/** @type {number[] | null} */ r) => {
    ring.hidden = !r; if (r) ring.style.cssText = `left:${r[0] - 4}px;top:${r[1] - 4}px;width:${r[2] + 8}px;height:${r[3] + 8}px`;
    ring.classList.toggle('is-left', !!r && r[0] <= 24); ring.classList.toggle('is-top', !!r && r[1] <= 24);
    const w = card.offsetWidth; const h = card.offsetHeight; const X = innerWidth - w - 16; const Y = innerHeight - h - 16;
    const over = (/** @type {number[]} */ [a, b]) => (r ? Math.max(0, Math.min(a + w, r[0] + r[2] + 20) - Math.max(a, r[0] - 20)) * Math.max(0, Math.min(b + h, r[1] + r[3] + 20) - Math.max(b, r[1] - 20)) : 0);
    // The corner that hides the ring least, the first of them. With the picture of LOL Chat: the middle of the right side, between what is at the top there and the message's bar.
    const [x, y] = want ? [[X, Y], [16, Y], [X, 16], [16, 16]].sort((a, b) => over(a) - over(b))[0] : [X, Math.max(16, Math.round((innerHeight - h) / 2))];
    card.style.left = `${x}px`; card.style.top = `${y}px`;
  };
  const frame = () => {
    if (!on) return;
    if (!pressed && !(el && el.checkVisibility())) {
      el = [...document.querySelectorAll(want)].find((e) => e.checkVisibility() && e.getBoundingClientRect().width > 4);
      if (el) { const r = el.getBoundingClientRect(); const s = seen(el); if (!s || s[2] * s[3] < r.width * r.height - 4) el.scrollIntoView({ block: r.height > innerHeight / 2 ? 'start' : 'center' }); }
    }
    const r = !pressed && el ? seen(el) : null; const now = performance.now(); if (el) since = now;
    if (found && !el && o.from === 'window' && now - since > 1000) { stop(); return; }   // it went away with its page
    missing.hidden = pressed || found || !!el || now - since < 4000; if (o.from === 'window') card.hidden = missing.hidden;
    const key = `${r} ${innerWidth} ${innerHeight} ${card.offsetHeight}`; if (key !== was) { was = key; place(r); }
    if (r && !found) { found = true; o.ring(r.map(Math.round)); }
    timer = r ? requestAnimationFrame(frame) : window.setTimeout(frame, 200);
  };
  const press = (/** @type {Event} */ e) => { if (el && el.contains(/** @type {Node} */ (e.target))) { pressed = true; el = undefined; if (o.from === 'window') stop(); } };
  // Escape takes the ring away and does nothing else: in LOL Vibe it would also stop the reply being written.
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stop(); } };
  document.addEventListener('click', press, true); window.addEventListener('keydown', key, true);
  stop = () => { on = false; cancelAnimationFrame(timer); clearTimeout(timer); layer.remove(); document.removeEventListener('click', press, true); window.removeEventListener('keydown', key, true); stop = () => {}; };
  frame();
  return true;
}
