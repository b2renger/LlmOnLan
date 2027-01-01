'use strict';
// One scene a tutorial: real clicks up to what the tutorial shows, then the picture, with a ring and its step's number on
// what is pressed. A button that is not there fails the scene: that is the check of the tutorial.

/** Open WebUI as it opens: its release notes closed, a new chat. */
async function fresh(c) {
    await c.view('owui'); const o = await c.owui(); await o.until(() => document.querySelector('#chat-input') && 1, 30000);
    await o.ev(() => { const b = [...document.querySelectorAll('button')].find((x) => /Let's Go/.test(x.textContent)); if (b) b.click(); }); await c.sleep(300);
    await o.key('Escape', 'Escape', 27); await o.ev(() => { for (const b of document.querySelectorAll('button[aria-label="Close"]')) if (b.getBoundingClientRect().width) b.click(); }); await c.sleep(300); await o.click('[aria-label="New Chat"]'); await o.until(() => !document.querySelector('.chat-assistant') && document.querySelector('#chat-input') && 1); await c.sleep(500);
    await o.ev(() => { document.body.spellcheck = false; const e = document.querySelector('#chat-input'); e.spellcheck = false; e.focus(); if (e.textContent.trim()) { getSelection().selectAllChildren(e); document.execCommand('delete'); }
        for (const b of document.querySelectorAll('#message-input-container [aria-label="Remove file"]')) b.click(); }); await c.sleep(200); return o;
}
/** The + of the message box, open. */
const plus = async (c, o) => { await o.click('#input-menu-button'); await o.until(() => [...document.querySelectorAll('[role=menuitem]')].some((e) => /Upload Files/.test(e.textContent)) && 1); await c.sleep(250); };
/** A switch of that menu, on. */
async function turnOn(c, o, name) {
    const on = (n) => { const e = [...document.querySelectorAll('[role=menuitemcheckbox]')].find((x) => x.textContent.trim().startsWith(n)); return e ? e.getAttribute('aria-checked') : null; };
    if (await o.until(on, 8000, name) !== 'true') { await o.click('[role=menuitemcheckbox]', name); await c.sleep(300); }
    await o.until((n) => { const e = [...document.querySelectorAll('[role=menuitemcheckbox]')].find((x) => x.textContent.trim().startsWith(n)); return e && e.getAttribute('aria-checked') === 'true'; }, 5000, name);
}
const write = async (o, text) => { await o.click('#chat-input'); await o.type(text); };
/** Preferences, on the page that has this heading. */
async function prefs(c, page) { await c.w.click('#settings-btn'); await c.w.until(() => !document.querySelector('#prefs-backdrop').classList.contains('hidden') && 1); if (page) await c.w.click('#prefs-nav button, #prefs-nav a', page); await c.sleep(400); }
const shut = async (c) => { await c.w.click('#prefs-close'); await c.sleep(200); };

/** + ▸ Tools, with this tool on; the menu stays open. */
async function tool(c, o, name) {
    await plus(c, o); await o.click('[role=menuitem]', 'Tools'); await turnOn(c, o, name);
}
const esc = async (o) => { for (let i = 0; i < 3; i += 1) await o.key('Escape', 'Escape', 27); };
const send = async (c, o, text) => { await write(o, text); await o.key('Enter', 'Enter', 13); await o.until(() => document.querySelector('.chat-assistant') && 1, 20000); };
/** The answer has ended: its buttons are there. */
const answered = async (o, n = 1, ms = 180000) => { await o.until((k) => { const b = document.querySelectorAll('[aria-label="Regenerate"], [aria-label="Read Aloud"]'); return b.length >= k && !document.querySelector('[aria-label="Stop"]') && 1; }, ms, n); await o.sleep(900); };
const top = (o) => o.ev(() => { const m = document.querySelector('#messages-container'); if (m) m.scrollTop = 0; });

const scenes = {
    // ---- First steps
    async connect(c) { await fresh(c); const pill = await c.at('#status'); await c.w.click('#status'); await c.sleep(700); await c.shoot([[1, pill], [2, await c.at('#farm-list .farm.active')], [3, await c.at('#add-host')], [5, await c.at('.farm-auto')]]); await c.w.click('#status'); },
    async tabs(c) { await fresh(c); await c.shoot(await Promise.all(['owui', 'motion', 'chat', 'computer', 'docs'].map(async (v, i) => [i + 1, await c.at('#view-' + v)])), { crop: [508, 0, 760, 260] }); },
    async settings(c) { await fresh(c); const gear = await c.at('#settings-btn'); const sun = await c.at('#theme-toggle'); await prefs(c, 'Data location'); await c.shoot([[1, gear], [2, await c.at('#change-folder')], [3, await c.at('#prefs-nav button', 'About')], [4, sun]], { all: true }); await shut(c); },
    // ---- LOL Chat
    async ask(c) { const o = await fresh(c); await send(c, o, c.words[0]); await answered(o); await top(o); await c.sleep(300); await c.shoot([[1, await c.oat('#chat-input')], [5, await c.oat('[aria-label="New Chat"]')]], { all: true }); },
    async document(c) {
        const o = await fresh(c); 
        await o.files('input[type=file][multiple], input[type=file]:not(#camera-input)', [require('path').join(c.files, 'cycle-de-l-eau.pdf')]); await o.until(() => /cycle-de-l-eau/.test(document.body.innerText) && !document.querySelector('#message-input-container .spinner, .animate-spin') && 1, 60000); await c.sleep(800);
        await send(c, o, c.words[0]); await answered(o); await top(o); await c.sleep(300); await c.shoot([[1, await c.oat('#input-menu-button')], [3, await c.oat('#chat-input')]], { all: true });
    },
    async knowledge(c) {
        const o = await fresh(c); const work = await c.oat('[aria-label="Workspace"]'); await o.click('[aria-label="Workspace"]'); await o.click('a[href="/workspace/knowledge"]'); await c.sleep(600); await o.click('button[aria-label="Create"]');
        await o.click('input[placeholder^="Name your"]'); await o.type('Règlement des études'); await o.click('textarea[placeholder^="Describe"]'); await o.type('Les règles, les dates de rendu et les notes de cette année.');
        await c.shoot([[1, work], [2, await c.oat('input[placeholder^="Name your"]')], [2, await c.oat('button', 'Create Knowledge')]], { all: true }); await o.click('button', 'Create Knowledge'); await c.sleep(1500);
        await o.files('#files-input', [require('path').join(c.files, 'reglement-des-etudes.pdf')]); await o.until(() => /reglement-des-etudes/.test(document.body.innerText) && ![...document.querySelectorAll('.spinner_ajPY')].some((e) => e.getBoundingClientRect().width) && 1, 60000); await c.sleep(1500);
        await fresh(c); await o.click('#chat-input'); await o.type('#'); await c.sleep(1200); await o.type('Règl'); await o.click('button', 'Règlement des études'); await c.sleep(500); await o.type(c.words[0]); await o.key('Enter', 'Enter', 13); await answered(o);
        if (!await o.ev(() => /13 mars/.test([...document.querySelectorAll('.chat-assistant')].pop().innerText))) throw new Error('the answer does not give the date that is in the document');
    },
    async 'edit-image'(c) {
        const o = await fresh(c); await plus(c, o); await turnOn(c, o, 'Image'); await esc(o); await o.files('input[type=file][multiple], input[type=file]:not(#camera-input)', [require('path').join(c.files, 'plage.png')]); await o.until(() => document.querySelector('#message-input-container img, form img') && 1, 20000); await write(o, c.words[0]); await c.sleep(600);
        await c.shoot([[1, await c.oat('#input-menu-button')], [2, await c.oat('#message-input-container img, form img')], [3, await c.oat('#chat-input')]], { min: [860, 430] });
    },
    async web(c) { const o = await fresh(c); await plus(c, o); await turnOn(c, o, 'Web Search'); const r = await c.oat('[role=menuitemcheckbox]', 'Web Search'); await c.shoot([[1, r]]); await esc(o); },
    async image(c) { const o = await fresh(c); await write(o, c.words[0]); await plus(c, o); await turnOn(c, o, 'Image'); await c.shoot([[1, await c.oat('[role=menuitemcheckbox]', 'Image')], [2, await c.oat('#chat-input')]]); await esc(o); },
    async voice(c) { await fresh(c); await c.shoot([[1, await c.oat('#voice-input-button')], [2, await c.oat('[aria-label="Voice mode"]')]], { crop: [270, 180, 770, 330] }); },
    async comfyq(c) { const o = await fresh(c); await tool(c, o, 'ComfyQ'); await esc(o); await send(c, o, c.words[0]); await answered(o); await top(o); await c.sleep(300); await c.shoot([[1, await c.oat('#input-menu-button')]], { all: true }); },
    // Needs the stand-in ComfyQ (comfyq.cjs beside this file): never the school's, a booking there is a real job.
    async 'from-file'(c) {
        const o = await fresh(c); await tool(c, o, 'ComfyQ'); await esc(o); await c.pick(require('path').join(c.files, 'ponton.jpg')); await send(c, o, c.words[0]); await answered(o);
        if (!await o.until(() => [...document.querySelectorAll('.chat-assistant video')].some((v) => v.readyState > 1) && 1, 20000)) throw new Error('no video plays in the answer');
        await o.ev(() => { const v = [...document.querySelectorAll('.chat-assistant video')].pop(); v.scrollIntoView({ block: 'center' }); }); await c.sleep(700);
        await c.shoot([[1, await c.oat('#input-menu-button')], [4, await c.oat('.chat-assistant video')]], { all: true });
    },
    async suggest(c) {
        const o = await fresh(c); await send(c, o, c.words[0]); await answered(o);
        const said = await o.ev(() => { const a = [...document.querySelectorAll('.chat-assistant')].pop(); const p = [...a.querySelectorAll('p, li')].find((e) => /LOL (Motion|Vibe|Computer)/.test(e.textContent)); if (p) p.scrollIntoView({ block: 'center' }); return p && p.textContent; });
        if (!said) throw new Error('the answer offers no tab'); console.log('      it says: ' + said);
        await o.ev(() => { const p = [...[...document.querySelectorAll('.chat-assistant')].pop().querySelectorAll('p, li')].find((e) => /LOL (Motion|Vibe|Computer)/.test(e.textContent)); p.id = 'lol-shot-offer'; }); await c.sleep(300);
        await c.shoot([[1, await c.oat('#chat-input')], [2, await c.oat('#lol-shot-offer')]], { all: true });
    },
    async apps(c) { await fresh(c); await prefs(c, 'Creative apps'); await c.w.click('#pref-apps label', 'PhotoCraft'); await c.shoot([[1, await c.at('#pref-apps label', 'PhotoCraft')], [1, await c.at('#pref-apps button', 'Test connection')]]); await c.w.click('#pref-apps label', 'PhotoCraft'); await shut(c); },
    async blender(c) { await fresh(c); await prefs(c, 'Creative apps'); await c.shoot([[1, await c.at('summary', 'Set up Blender')], [2, await c.at('label', 'Blender')], [2, await c.at('#pref-blender-test')]]); await shut(c); },
    async twinmotion(c) { await fresh(c); await prefs(c, 'Creative apps'); await c.w.click('summary', 'Set up the Unreal Editor'); await c.at('#unreal-words'); await c.sleep(300); await c.shoot([[2, await c.seen('label:has(#pref-twinmotion)')], [2, await c.seen('#pref-twinmotion-test')], [2, await c.seen('label:has(#pref-unreal)')], [2, await c.seen('#pref-unreal-test')], [3, await c.seen('#unreal-words')]].filter(([, r]) => r)); await c.w.click('summary', 'Set up the Unreal Editor'); await shut(c); },
    async home(c) { await fresh(c); await prefs(c, 'Home Assistant'); await c.shoot([[1, await c.at('#pref-home-url')], [1, await c.at('#pref-home-token')], [1, await c.at('#pref-home-link')], [4, await c.at('#pref-home-arm')]]); await shut(c); },
    async 'chat-computer'(c) { const o = await fresh(c); await tool(c, o, 'LlmOnLan Computer'); await esc(o); await send(c, o, c.words[0]); await answered(o, 1, 300000); await top(o); await c.sleep(300); await c.shoot([[1, await c.oat('#input-menu-button')], [3, await c.at('#view-computer')]], { all: true }); },

    // ---- LOL Motion: one film, asked with the tutorial's sentence, made by the model, then changed
    async film(c) {
        await films(c); await c.w.click('.film-about'); await c.w.type(c.words[0]); await c.w.click('.film-styles [data-id="papier"]'); await c.sleep(300);
        await c.shoot([[1, await c.at('.film-about')], [2, await c.at('.film-styles [data-id="papier"]')], [3, await c.at('.film-make')]], { all: true });
        await c.w.click('.film-make'); await c.w.until(() => document.querySelector('.film-main:not([hidden]) .film-bar') && 1, 20000);
    },
    /** While the farm's model looks at the film just made: the line, and the button that ends it. */
    async 'film-look'(c) {
        await c.view('motion'); await c.w.until(() => { const d = window.LolChat.debug.film; const s = d && d.state(); return s && s.looking && 1; }, 600000); await c.sleep(300);
        await c.shoot([[3, await c.at('.film-note-row .film-note')], [5, await c.at('.film-look-stop')], [6, await c.at('.film-shot:nth-child(2) .film-shot-head')]], { all: true });
    },
    async 'film-list'(c) {
        await madeFilm(c); await shot(c, 1);
        await c.shoot([[1, await c.at('.film-style-now')], [1, await c.at('.film-colour-now')], [1, await c.at('.film-letters-now')], [2, await c.at('.film-edit .film-two')], [2, await c.at('.film-up')], [2, await c.at('.film-down')], [2, await c.at('.film-drop')], [3, await c.at('.film-add')], [4, await c.at('.film-back')]], { all: true });
    },
    /** The two programs must be on this computer; neither is opened. */
    async 'film-hand'(c) { await madeFilm(c); await shot(c, 1); await rings(c, [[1, '.film-open-effectcraft'], [1, '.film-open-anicraft'], [6, '.film-redo']]); },
    async 'film-3d'(c) {
        await madeFilm(c); await shot(c, 2); await choose(c, '.film-maker', '3d'); await said(c, '.film-ask', 'Cinq livres de couleur tombent et s’empilent. La caméra ne bouge pas.'); await c.w.click('.film-redo'); await c.sleep(1500); await madeFilm(c); await shot(c, 2);
        await rings(c, [[1, '.film-maker'], [2, '.film-ask'], [3, '.film-redo'], [5, '.film-change']]);
    },
    // Needs a farm with the stand-in ComfyQ (comfyq.cjs beside this file): never the school's, a booking there is a real job.
    async 'film-comfyq'(c) {
        await madeFilm(c); await shot(c, 1); await c.w.until(() => document.querySelector('.film-maker option[value="comfyq"]') && 1); await choose(c, '.film-maker', 'comfyq'); await said(c, '.film-ask', 'Une plage au soleil couchant, un ponton de bois, la mer calme.');
        await c.w.click('.film-cq-picture'); await c.sleep(1500); await c.w.until(() => document.querySelector('.film-take') && !window.LolChat.debug.film.state().jobs.length && 1, 120000); await madeFilm(c); await shot(c, 1);
        await rings(c, [[1, '.film-maker'], [3, '.film-take'], [5, '.film-told-picture'], [3, '.film-cq-picture'], [4, '.film-cq-clip']]);
    },
    async 'film-blender'(c) {
        await smallBlender(c);
        await madeFilm(c); await shot(c, 2); await c.w.until(() => document.querySelector('.film-maker option[value="blender"]') && 1); await choose(c, '.film-maker', 'blender'); await said(c, '.film-ask', 'Une grue soulève une caisse rouge. La caméra tourne lentement autour.'); await choose(c, '.film-secs', '2');
        await c.w.click('.film-redo'); await c.sleep(1500); await c.w.until(() => { const s = window.LolChat.debug.film.state(); return !s.busy && !s.jobs.some((j) => j[1] !== 'failed') && s.film.shots[1].file === 'shot.mp4' && 1; }, 600000); await madeFilm(c); await shot(c, 2);
        await rings(c, [[2, '.film-maker'], [3, '.film-ask'], [6, '.film-bl-draw'], [6, '.film-change']]);
    },
    /** Two notes: the first is kept, the second is being written. Taken back after the picture: nothing is sent. The marks and the words are for the film of that day: look at the shots first (--keep), then change them here. */
    async 'film-notes'(c) {
        const m = (type, x, y) => c.w.cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
        const note = async (n, [x0, y0, x1, y1], words) => { await shot(c, n); await c.w.click('.film-annotate'); await c.w.until((k) => { const s = window.LolChat.debug.film.state(); return s.noting && s.noting.id === s.film.shots[k - 1].id && 1; }, 20000, n); await c.sleep(500); const [x, y, wd, ht] = await c.at('.film-noting .chat-proj-annot-layer'); await m('mousePressed', x + wd * x0, y + ht * y0); await m('mouseMoved', x + wd * x1, y + ht * y1); await m('mouseReleased', x + wd * x1, y + ht * y1); await c.w.until(() => document.querySelector('.film-noting .chat-proj-annot-undo:not([disabled])') && 1, 3000); await c.w.click('.film-noting textarea'); await c.w.type(words); await c.sleep(300); };
        await madeFilm(c); await note(3, [0.035, 0.05, 0.3, 0.21], 'Écris « Bonjour ! », plus grand.'); await c.w.click('.film-noting .chat-proj-annot-send'); await c.w.until(() => !window.LolChat.debug.film.state().noting && 1, 30000); await shot(c, 3); await note(1, [0.85, 0.51, 0.93, 0.655], c.words[0]);
        await rings(c, [[1, '.film-annotate'], [2, '.film-noting textarea'], [3, '.film-noting .chat-proj-annot-send'], [3, '.film-note-line'], [5, '.film-fix']]); await c.w.click('.film-noting button', 'Cancel'); await c.sleep(500); await c.w.click('.film-note-off'); await c.sleep(500);
    },
    /** The first shot that has a word on its picture; the line of figures nobody wrote, when this film has one. A word is typed over, then typed back: the film of the scenes after it is the same. */
    async 'film-words'(c) {
        await madeFilm(c); const n = await c.w.ev(() => window.LolChat.debug.film.state().film.shots.length); let at = 0; for (let k = 1; k <= n && !at; k += 1) { await shot(c, k); await c.sleep(600); if (await c.w.ev(() => !!document.querySelector('.film-words .film-word:not(.is-number)'))) at = k; } if (!at) throw new Error('no shot has a word in a field');
        const word = '.film-words .film-word:not(.is-number)'; const was = await c.w.ev((q) => document.querySelector(q).value, word); const put = async (v) => { await c.w.click(word); await c.w.ev((q) => document.querySelector(q).select(), word); await c.w.type(v); await c.w.click('.film-words .chat-proj-note, .film-words'); await c.sleep(1500); };
        await put(was.replace(/[ .!?…]+$/, '') + ' !'); await madeFilm(c); await shot(c, at);
        await rings(c, [[1, `.film-shot:nth-child(${at}) .film-shot-head`], [2, word], ...(await c.w.ev(() => !!document.querySelector('.film-unsaid-one')) ? [[3, '.film-unsaid-one']] : [])]); await put(was); await madeFilm(c);
    },
    /** The film takes five colours, then the form is opened again for the picture: the film behind it is in them. Its palette is put back after: the film of the scenes that follow is the same. */
    async 'film-colours'(c) {
        await madeFilm(c); const menu = '.film-main .film-colour-now'; const form = '.film-main .film-own'; const was = await c.w.ev((q) => document.querySelector(q).value, menu);
        const open = async () => { await choose(c, menu, 'own-edit'); await c.w.until((q) => { const e = document.querySelector(q); return e && !e.hidden && 1; }, 5000, form); };
        await open(); for (const [x, v] of [['ground', '#f3f6f4'], ['ink', '#14213d'], ['a', '#d7263d'], ['b', '#1b7f79'], ['c', '#f4a300']]) await said(c, `${form} .film-own-code[data-of="${x}"]`, v);
        await c.w.click(`${form} .film-own-use`); await c.sleep(1500); await madeFilm(c); await open();
        await rings(c, [[1, menu], [2, `${form} .film-own-row`], [4, `${form} .film-own-use`, 'low'], [6, `${form} .film-own-last`]]); await c.w.click(`${form} .film-own-cancel`); await choose(c, menu, was); await madeFilm(c);
    },
    async 'film-files'(c) { await madeFilm(c); await c.w.click('#chat-input'); await c.w.type(c.words[0]); await c.sleep(300); await c.shoot([[1, await c.at('.film-folder')], [2, await c.at('#chat-input')]], { all: true }); await clear(c); },
    async 'film-save'(c) {
        await madeFilm(c); const f = await c.inFrame('.film-frame iframe'); await f.p.click('button', 'Make the film'); let save = null; for (let i = 0; i < 40 && !save; i += 1) save = await f.at('button, a', 'Save').catch(() => null); await c.sleep(400);
        const make = await f.at('button', 'Make the film');      // where it is now: the new button moved it
        await c.shoot([[1, make], [3, save]], { crop: [290, 130, 665, 519] });
    },
    // Not the shot of the scenes in 3D: what is asked here stays with the shot, and would win over their sentence.
    async redo(c) {
        await madeFilm(c); await shot(c, 3); const change = '.film-change'; await c.w.click(change); await c.w.type(c.words[0]);
        await rings(c, [[1, '.film-shot:nth-child(3) .film-shot-head'], [2, change], [3, '.film-redo'], [5, '#chat-input']]); await c.w.click('.film-redo'); await c.sleep(1500); await replied(c, 2);      // one reply at a time: the next scene waits for this one
    },
    async 'film-own-blend'(c) { await ownFile(c, 'chaise.blend', 4, [[1, '.film-maker'], [2, '.film-bl-pick'], [3, '.film-ask'], [5, '.film-bl-from'], [6, '.film-bl-draw']]); },
    async 'film-turntable'(c) { await ownFile(c, 'chaise.glb', 5, [[1, '.film-maker'], [2, '.film-bl-pick'], [3, '.film-ask'], [3, '.film-redo'], [5, '.film-change']]); },
    /** The start of LOL Motion, its six ready-made films in view; none is opened, so the film of the other scenes stays the one that is open. */
    async 'film-ready'(c) {
        await films(c); await c.w.until(() => { const i = [...document.querySelectorAll('.film-ready-row img')]; return i.length === 6 && i.every((x) => x.complete) && 1; }, 20000);
        await c.w.ev(() => { document.querySelector('.film-ready').scrollIntoView({ block: 'center' }); }); await c.sleep(500);
        await c.shoot([[1, await c.at('.film-ready-row [data-ready="thanks"]')]], { all: true });
    },
    /** A film of its own, by the farm's model, so the last of LOL Motion: the scenes above work on the film that is open, which is opened again after it. Look at its shots first (--keep), then choose here the one that shows the style best. */
    async 'film-matter'(c) {
        await c.view('motion'); const was = await c.w.ev(async () => { const id = window.LolChat.debug.film.state().projectId; const p = id && (await window.LolChat.app.projects.list()).projects.find((x) => x.id === id && x.kind === 'film'); return p ? p.name : ''; });
        await films(c); await c.w.click('.film-about'); await c.w.type(c.words[0]); await c.w.click('.film-styles [data-id="matiere"]'); await choose(c, '.film-colours', 'soir'); await c.w.click('.film-make');
        await c.w.until(() => document.querySelector('.film-main:not([hidden]) .film-bar') && 1, 20000); await madeFilm(c); await shot(c, 1);
        await rings(c, [[1, '.film-style-now'], [2, '.film-colour-now'], [4, '.film-letters-now'], [5, '.film-change']]);
        if (was) { await films(c); await c.w.click('.film-card', was); await c.w.until(() => document.querySelector('.film-main:not([hidden]) .film-bar') && 1, 20000); }
    },
    /** A film of its own, from the tutorial's own table and sentence. One of its shots must be a chart of that table: that is the check. It stays open, for the scene after it. */
    async 'film-chart'(c) {
        await films(c); await c.w.click('.film-home .film-table-give'); await c.w.click('.film-table-paste'); await c.w.type(c.words[0]); await c.sleep(800); await c.w.click('.chat-dialog-ok'); await c.w.until(() => document.querySelector('.film-home .film-table-list li') && 1, 8000);
        await c.w.click('.film-about'); await c.w.type(c.words[1]); await c.w.click('.film-make'); await c.w.until(() => document.querySelector('.film-main:not([hidden]) .film-bar') && 1, 20000); await madeFilm(c);
        const at = await c.w.ev(() => window.LolChat.debug.film.state().film.shots.findIndex((s) => s.chart) + 1); if (!at) throw new Error('no shot is a chart of the table');
        await shot(c, at); await said(c, '.film-chart-title', 'En {top}, {max} visites'); await madeFilm(c); await shot(c, at);
        await rings(c, [[1, '.film-main .film-table-give'], [3, `.film-shot:nth-child(${at}) .film-shot-head`], [3, '.film-chart-kind'], [4, '.film-chart-title'], [5, '.film-maker']]);
    },
    // Needs a farm with the stand-in ComfyQ started with --ready (comfyq.cjs beside this file), started with deaf.cjs: a booking on the school's ComfyQ is a real job, so the farm must know the stand-in's two machines and no other. Its clip: files/portes-ouvertes.mp4.
    async 'film-card'(c) {
        const knows = ((await c.farm()).comfyq || {}).machines; if (knows !== 2) throw new Error(`the farm knows ${knows || 0} ComfyQ machines, not the stand-in's two: start it with deaf.cjs`);
        const title = 'Make animated typography from your own words'; await madeFilm(c); await shot(c, 1); await c.w.until(() => document.querySelector('.film-maker option[value="comfyq"]') && 1); await said(c, '.film-ask', c.words[0]); await choose(c, '.film-maker', 'comfyq');
        const card = await c.w.until((n) => { const o = [...document.querySelectorAll('.film-cd-what option')].find((x) => x.textContent === n); return o && o.value; }, 20000, title); await choose(c, '.film-cd-what', card);
        await c.w.until(() => { const s = window.LolChat.debug.film.state(); const x = s.film.shots[0].comfyq; return !s.jobs.length && x && x.of && document.querySelector('.film-cd-book:not(:disabled)') && 1; }, 120000); await c.sleep(500);
        await c.w.click('.film-cd-book'); await c.w.until(() => { const s = window.LolChat.debug.film.state(); return !s.jobs.length && /^clip-/.test(s.film.shots[0].file || '') && 1; }, 120000); await madeFilm(c); await shot(c, 1);
        await rings(c, [[1, '.film-ask'], [2, '.film-maker'], [2, '.film-cd-what'], [3, '.film-cd-fields'], [5, '.film-cd-book'], [5, '.film-take']]);
    },
    // ---- LOL Vibe: projects made by the agent, with the tutorials' own words
    async page(c) {
        await newProject(c, 'Exposition'); await c.w.click('#chat-input'); await c.w.type(c.words[0]); await c.w.key('Enter', 'Enter', 13); await replied(c);
        await c.shoot([[1, await c.at('#view-chat')], [3, await c.at('#chat-input')], [4, await tab(c, 'preview')]], { all: true });
    },
    async annotate(c) {
        await project(c, 'Exposition'); await tabOpen(c, 'preview'); await c.sleep(600); const pen = await c.at('.chat-proj-annotate'); await c.w.click('.chat-proj-annotate'); await c.sleep(1500);
        await c.w.click('.chat-proj-annot-host button, .chat-annot button', 'Rectangle'); const [x, y, wd, ht] = await c.at('.chat-proj-annot-layer'); const m = (type, px, py) => c.w.cdp.send('Input.dispatchMouseEvent', { type, x: px, y: py, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
        await m('mousePressed', x + wd * 0.08, y + ht * 0.2); for (const k of [0.3, 0.5, 0.62]) await m('mouseMoved', x + wd * k, y + ht * (0.2 + k * 0.4)); await m('mouseReleased', x + wd * 0.62, y + ht * 0.45); await c.sleep(300);
        await c.w.click('.chat-proj-annot-host textarea, .chat-proj-annot-host input, .chat-annot textarea, .chat-annot input'); await c.w.type(c.words[0]); await c.sleep(300);
        await c.shoot([[1, pen], [2, await c.at('button', 'Rectangle')], [3, await c.at('.chat-proj-annot-host textarea, .chat-proj-annot-host input, .chat-annot textarea, .chat-annot input')], [4, await c.at('button', 'Send to the agent')]], { all: true }); await c.w.click('button', 'Cancel');
    },
    async versions(c) {
        await project(c, 'Exposition'); if (await c.w.ev(() => document.querySelectorAll('.chat-msg.user').length) < 2) { await say(c, 'Mets le titre deux fois plus grand.'); await replied(c, 2); }
        await tabOpen(c, 'history'); await c.sleep(500); await c.w.click('.chat-proj-commit:nth-child(2), .chat-proj-commit-row:nth-child(2)'); await c.sleep(700);
        await c.shoot([[1, await tab(c, 'changes')], [2, await tab(c, 'history')], [3, await c.at('.chat-proj-go-back')], [4, await tab(c, 'code')]], { all: true });
    },
    async plan(c) { await project(c, 'Exposition'); await c.shoot([[1, await c.at('.chat-plan-first')], [2, await c.at('.chat-proj-keep')]], { min: [600, 330] }); },
    // Said while the agent works, so the picture is taken then. The page must have followed it: that is the check.
    async 'tell-it'(c) {
        await newProject(c, 'Planètes'); await say(c, 'Fais index.html : les huit planètes dans un tableau, avec leur taille et leur distance au Soleil.'); await c.w.until(() => { const b = document.querySelector('#chat-tell'); return b && b.getBoundingClientRect().width > 0 && 1; }, 60000); await c.sleep(1500);
        await c.w.click('#chat-input'); await c.w.type(c.words[0]); await c.w.click('#chat-tell'); await c.w.until(() => document.querySelector('.chat-told-one') && 1, 5000); await c.sleep(300);
        await c.shoot([[2, await c.at('#chat-input')], [3, await c.at('#chat-tell')], [4, await c.at('.chat-told-one')]], { all: true, dress: [['spark-59f9 Farm', 'The school farm']] }); await replied(c);
        const page = await c.w.ev(async () => (await fetch(`${window.LolChat.debug.project.state().serveUrl}index.html`)).text()); if (/<table/i.test(page) || !/Neptune/.test(page)) throw new Error('the page did not follow the sentence');
        const mark = await c.w.ev(() => [...document.querySelectorAll('.chat-told-mark')].map((x) => x.textContent).join()); if (mark !== 'read') throw new Error('its mark: ' + mark);
    },
    // Two replies, then Compact now: the line must say that room came back, and hold a summary: that is the check.
    async 'agent-memory'(c) {
        await newProject(c, 'Marées'); await say(c, 'Fais index.html : une page sur les marées, avec un dessin en SVG de la Terre, de la Lune et du Soleil. Les couleurs de la classe sont le bleu nuit et le sable.'); await replied(c);
        await say(c, 'Relis la page en entier, puis ajoute une partie sur les marées vives et les marées mortes.'); await replied(c, 2);
        await c.w.click('.chat-meter'); await c.sleep(300); await c.w.click('.chat-mem-now'); await c.w.until(() => document.querySelector('.chat-compacted-one summary') && 1, 180000); await c.sleep(500);
        const n = await c.w.ev(async () => { const a = window.LolChat.app; const { thread, path } = a.controller.current(); const m = (await a.repo.getMessages(thread.id)).find((x) => x.id === path[path.length - 1].id).compacted.pop(); return { ...m, holds: document.querySelector('.chat-compacted-text').textContent.length }; });
        console.log(JSON.stringify(n)); if (!(n.after < n.before) || n.holds < 100) throw new Error('no room came back, or no summary');
        const line = await c.at('.chat-compacted-one summary'); await c.w.click('.chat-meter'); await c.sleep(300);
        await c.shoot([[1, await c.at('.chat-meter')], [3, await c.at('.chat-mem-now')], [4, line], [5, await c.at('.chat-mem-new')]], { all: true, dress: [['spark-59f9 Farm', 'The school farm']] });
    },
    // The tests must have been run by the agent, and gone well at the end: that is the check.
    async 'run-its-code'(c) {
        await newProject(c, 'Couleurs'); await c.w.click('.chat-proj-more'); await c.sleep(200); await c.w.click('.chat-proj-run'); await c.sleep(300); await say(c, c.words[0]); await replied(c); await c.sleep(500);
        const log = await c.w.ev(() => document.querySelector('.chat-msg.assistant .chat-reasoning-body').textContent); const runs = log.match(/→ run .*/g) || []; console.log(runs.join('\n')); if (!/✓/.test(runs[runs.length - 1] || '')) throw new Error('no run that went well at the end: ' + runs.join(' | '));
        await c.w.click('.chat-msg.assistant .chat-reasoning summary'); await c.sleep(300);
        const lines = await stepLine(c, 'run');
        await c.w.click('.chat-proj-more'); await c.sleep(300);
        await c.shoot([[1, await c.at('.chat-proj-more')], [1, await c.at('.chat-proj-run')], [3, lines]], { all: true, dress: [['spark-59f9 Farm', 'The school farm']] });
    },
    // Three photos of a camera and a page that shows them. The agent must have moved them all, and corrected the page: that is the check.
    async files(c) {
        await newProject(c, 'Sortie au port'); const read = (n) => require('fs').readFileSync(require('path').join(c.files, n)).toString('base64');
        await c.w.ev(async (pics) => {
            const id = window.LolChat.debug.project.state().projectId; const p = window.lol.projects;
            for (const [n, b] of pics) await p.writeBinary(id, n, b);
            await p.write(id, 'index.html', `<!doctype html><meta charset="utf-8"><title>Sortie au port</title><h1>Sortie au port</h1>${pics.map(([n]) => `<img src="${n}" width="300">`).join('')}`);
        }, [['IMG_2041.jpg', read('ponton.jpg')], ['IMG_2044.jpg', read('tasses.jpg')], ['IMG_2052.jpg', read('drawn-cups-1.jpg')]]);
        await say(c, c.words[0]); await replied(c); await c.sleep(500);
        const now = await c.w.ev(async () => { const id = window.LolChat.debug.project.state().projectId; const files = (await window.lol.projects.listFiles(id)).files.map((f) => f.path); return { files, page: (await window.lol.projects.read(id, 'index.html')).text }; });
        const pics = now.files.filter((f) => /\.jpe?g$/i.test(f)); if (pics.length !== 3 || pics.some((f) => !f.startsWith('photos/') || !now.page.includes(f))) throw new Error(`the photos are not in order, or the page does not show them: ${now.files.join(' ')}`);
        await c.w.click('.chat-msg.assistant .chat-reasoning summary'); await c.sleep(300);
        await c.shoot([[2, await c.at('#chat-input')], [3, await stepLine(c, 'move')], [4, await tab(c, 'history')], [5, await c.at('.chat-plan-first')]], { all: true, dress: [['spark-59f9 Farm', 'The school farm']] });
    },
    // A page, its pictures, and a folder that must not be in the archive. One yes for each command it asks; the archive must be right: that is the check. On Windows only.
    async commands(c) {
        await newProject(c, 'Affiche'); const read = (n) => require('fs').readFileSync(require('path').join(c.files, n)).toString('base64');
        await c.w.ev(async (pics) => {
            const id = window.LolChat.debug.project.state().projectId; const p = window.lol.projects;
            for (const [n, b] of pics) await p.writeBinary(id, n, b);
            await p.write(id, 'index.html', '<!doctype html><meta charset="utf-8"><title>Affiche</title><link rel="stylesheet" href="style.css"><h1>Portes ouvertes</h1><img src="images/ponton.jpg" width="400">');
            await p.write(id, 'style.css', 'h1 { font: 700 40px sans-serif }'); await p.write(id, 'brouillons/idees.txt', 'à revoir');
            document.dispatchEvent(new CustomEvent('lolchat:project-files', { detail: { projectId: id } }));
        }, [['images/ponton.jpg', read('ponton.jpg')], ['images/tasses.jpg', read('tasses.jpg')]]); await c.sleep(500); await c.w.click('.chat-proj-reload'); await c.sleep(800);
        await c.w.click('.chat-proj-more'); await c.sleep(200); await c.w.click('.chat-proj-cmd'); await c.w.until(() => document.querySelector('.chat-proj-cmd').getAttribute('aria-pressed') === 'true' && 1, 40000); await c.w.click('.chat-proj-more');
        const yes = '.chat-cmd[data-state="asked"] button[data-say="yes"]'; const ended = () => { const m = [...document.querySelectorAll('.chat-msg.assistant')].pop(); return m && m.getAttribute('data-status') !== 'streaming'; };
        await say(c, c.words[0]); await c.w.until((s) => { const b = document.querySelector(s); return b && !b.disabled && 1; }, 180000, yes); await c.sleep(400);
        await c.shoot([[1, await c.at('.chat-proj-more')], [2, await c.at('#chat-input')], [3, await c.at('.chat-cmd[data-state="asked"] .chat-cmd-text')], [3, await c.at(yes)]], { all: true, dress: [['spark-59f9 Farm', 'The school farm']] });
        for (let i = 0; i < 6 && !await c.w.ev(ended); i += 1) { console.log(await c.w.ev(() => (document.querySelector('.chat-cmd[data-state="asked"] .chat-cmd-text') || {}).textContent)); await c.w.click(yes); await c.w.until((s) => { const m = [...document.querySelectorAll('.chat-msg.assistant')].pop(); const b = document.querySelector(s); return (m && m.getAttribute('data-status') !== 'streaming' || b && !b.disabled) && 1; }, 180000, yes); }
        const id = await c.w.ev(() => window.LolChat.debug.project.state().projectId); const dir = await c.w.ev(async (p) => (await window.lol.projects.path(p)).path, id);
        const names = require('fs').readFileSync(require('path').join(dir, 'rendu.zip')).toString('latin1'); if (!/index\.html/.test(names) || !/ponton\.jpg/.test(names) || /brouillons/.test(names)) throw new Error(`the archive is not right (${names.length} bytes)`);
    },
    async pictures(c) {
        await project(c, 'Exposition'); await c.w.click('#chat-input'); await c.w.ev((b64) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))], 'plage.png', { type: 'image/png' })); document.querySelector('#chat-input').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, require('fs').readFileSync(require('path').join(c.files, 'plage.png')).toString('base64')); await c.w.until(() => document.querySelector('.chat-chip[data-type="image"]') && 1, 8000); await c.w.click('#chat-input'); await c.w.type(c.words[0]); await c.sleep(300);
        await c.shoot([[1, await c.at('.chat-chip[data-type="image"]')], [3, await c.at('#chat-input')]], { min: [600, 330] }); await clear(c); await c.w.ev(() => { for (const b of document.querySelectorAll('.chat-chip[data-type="image"] button')) b.click(); });
    },
    async screens(c) {
        await project(c, 'Exposition'); await tabOpen(c, 'preview'); await c.w.ev(() => { const e = document.querySelector('.chat-proj-size'); e.value = 'phone'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await c.sleep(1200);
        await c.shoot([[1, await c.at('.chat-proj-size')], [2, await c.at('.chat-proj-browser')], [3, await c.at('.chat-proj-share')]], { all: true }); await c.w.ev(() => { const e = document.querySelector('.chat-proj-size'); e.value = 'fit'; e.dispatchEvent(new Event('change', { bubbles: true })); });
    },
    async schedule(c) {
        await project(c, 'Exposition'); const more = await c.at('.chat-proj-more'); await c.w.click('.chat-proj-more'); await c.sleep(200); await c.w.click('.chat-proj-more-menu button', 'Schedule'); await c.sleep(300); await c.w.ev(() => { const k = document.querySelector('.chat-proj-sched-kind'); k.value = [...k.options].find((o) => /day/.test(o.textContent)).value; k.dispatchEvent(new Event('change', { bubbles: true })); });
        await c.w.click('.chat-proj-sched-text'); await c.w.type(c.words[0]); await c.sleep(300); await c.shoot([[1, more], [2, await c.at('.chat-proj-sched-kind')], [2, await c.at('.chat-proj-sched-text')], [3, await c.at('.chat-proj-sched-start')]]); await c.w.click('.chat-proj-more'); await c.w.click('.chat-proj-more-menu button', 'Schedule');
    },
    async github(c) {
        await project(c, 'Exposition'); await tabOpen(c, 'history'); await c.w.ev(() => { document.querySelector('.chat-proj-git').open = true; }); await c.sleep(300);
        await c.shoot([[2, await tab(c, 'history')], [2, await c.at('.chat-proj-remote-in')], [2, await c.at('.chat-proj-save-remote')], [3, await c.at('.chat-proj-token-in')], [3, await c.at('.chat-proj-save-token')], [4, await c.at('.chat-proj-push')], [4, await c.at('.chat-proj-pull')]]); await c.w.ev(() => { document.querySelector('.chat-proj-git').open = false; });
    },
    async skills(c) {
        await project(c, 'Exposition'); await c.w.click('.chat-proj-more'); await c.sleep(200); await c.w.click('.chat-proj-more-menu button', 'Skills'); await c.sleep(700);
        const open = await c.at('.chat-proj-skills-open'); await c.sleep(300); const rows = await c.at('.chat-proj-skill-row', 'motion');
        await c.shoot([[2, rows], [3, await c.at('.chat-proj-skills-open')]], { all: true }); await c.w.click('.chat-proj-more'); await c.w.click('.chat-proj-more-menu button', 'Skills');
    },
    async generate(c) {
        await c.view('chat'); await c.w.click('#chat-new'); await c.sleep(400); const pill = await c.at('#lolchat .chat-composer-tools button', 'Generate'); await c.w.click('#lolchat .chat-composer-tools button', 'Generate'); await say(c, 'liste'); await replied(c, 1); await c.w.ev(() => { document.querySelector('#chat-messages').scrollTop = 0; }); await c.sleep(400);
        await c.shoot([[1, pill], [2, await c.at('#chat-input')], [3, await c.at('.chat-msg.assistant li, .chat-msg.assistant .chat-body')]], { all: true }); if (await c.w.ev(() => [...document.querySelectorAll('#lolchat .chat-composer-tools button')].some((b) => /Generate/.test(b.textContent) && b.getAttribute('aria-pressed') === 'true'))) await c.w.click('#lolchat .chat-composer-tools button', 'Generate');
    },
    async solid(c) { await newProject(c, 'Support'); await say(c, c.words[0]); await replied(c); await tabOpen(c, 'preview'); await c.sleep(2500); await c.shoot([[1, await c.at('#chat-input')], [3, await c.at('.chat-proj-frame-wrap, .chat-proj-frame')]], { all: true }); },
    async errors(c) {
        await newProject(c, 'Compteur'); await say(c, 'Fais index.html : un titre « Compteur » et, au chargement, un appel à la fonction demarrer() d’un fichier compte.js que j’écrirai moi-même. N’écris pas compte.js.'); await replied(c); await c.w.until(() => [...document.querySelectorAll('#lolchat button')].some((b) => /Try to fix the errors/.test(b.textContent)) && 1, 40000); await c.sleep(500);
        await c.shoot([[1, await c.at('.chat-msg-note', 'The page shows')], [2, await c.at('button', 'Try to fix the errors')]], { all: true });
    },
    // The share is switched on for the picture, then off: for these seconds the page is open to the network.
    async headset(c) {
        await newProject(c, 'Balle'); await say(c, c.words[0]); await replied(c); await tabOpen(c, 'preview'); await c.sleep(3000); await c.w.click('.chat-proj-share');
        const where = await c.w.until(() => { const m = /http:\/\/([\d.]+):\d+/.exec(document.querySelector('.chat-proj-share-note').textContent); return m && m[1]; });
        try { await c.shoot([[1, await c.at('#chat-input')], [2, await c.at('.chat-proj-frame-wrap, .chat-proj-frame')], [2, await c.at('.chat-proj-share')], [3, await c.at('.chat-proj-share-note')]], { all: true, dress: [[where, '10.10.16.5'], ['spark-59f9 Farm', 'The school farm']] }); } finally { await c.w.click('.chat-proj-share'); }
    },
    async scene(c) { await newProject(c, 'Chambre'); await say(c, c.words[0]); await replied(c); await tabOpen(c, 'preview'); await c.sleep(3000); await c.shoot([[1, await c.at('#chat-input')], [2, await c.at('.chat-proj-frame-wrap, .chat-proj-frame')]], { all: true }); },
    async slides(c) { await newProject(c, 'Cycle de l’eau'); await say(c, c.words[0]); await replied(c); await tabOpen(c, 'preview'); await c.w.ev(() => { const e = document.querySelector('.chat-proj-size'); e.value = 'projector'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await c.sleep(2000); await c.shoot([[1, await c.at('#chat-input')], [2, await c.at('.chat-proj-size')], [4, await c.at('.chat-proj-browser')]], { all: true }); },
    async chats(c) {
        await c.view('chat'); await c.w.click('#chat-new'); await c.sleep(400); if (await c.w.ev(() => window.LolChat.debug.work.state().open)) await c.w.click('#lolchat .chat-header-work'); await say(c, 'Donne trois idées de titres pour une exposition sur la marée.'); await replied(c); await c.sleep(400);
        const row = await c.at('#lolchat .chat-thread.active'); await c.w.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: row[0] + 60, y: row[1] + 12 }); await c.sleep(300);
        await c.shoot([[1, await c.at('.chat-search-input')], [2, await c.at('.chat-thread-more')], [3, await c.at('.chat-new-menu')], [4, await c.at('.chat-header-system')]], { all: true });
    },
    async front(c) { await project(c, 'Exposition'); const more = await c.at('.chat-proj-more'); await c.w.click('.chat-proj-more'); await c.sleep(300); await c.shoot([[2, more], [2, await c.at('.chat-proj-more-menu button', 'Use the Computer')]]); await c.w.click('.chat-proj-more'); },
    async 'export-app'(c) {
        await newProject(c, 'Photomaton');
        await c.w.ev(async () => {
            const box = (id, type, settings, y) => ({ id, type, x: 0, y, w: 240, h: 180, settings, state: 'idle', value: null, error: null, stats: null }); const wire = (from, to, port) => ({ id: `${from}-${to}`, from, to, port, label: '', back: false });
            await window.LolChat.app.repo.putGraph({ id: 'docs-export', threadId: null, title: 'Légende ma photo', createdAt: 1, updatedAt: 1, rev: 1, view: { x: 0, y: 0, zoom: 1 },
                parts: [box('photo', 'image', {}, 0), box('say', 'ask', { instruction: 'Écris une légende courte.' }, 200), box('shown', 'preview', { mode: 'markdown' }, 400), box('voice', 'speak', {}, 600)],
                wires: [wire('photo', 'say', 'in'), wire('say', 'shown', 'content'), wire('say', 'voice', 'in')],
                settings: { publish: { on: true, name: 'Légende ma photo', what: '', inputs: [{ part: 'photo', name: 'photo' }], outputs: [{ part: 'shown', name: 'legende' }] } } });
            const id = window.LolChat.debug.project.state().projectId; const p = window.lol.projects;
            await p.write(id, 'index.html', '<!doctype html><meta charset="utf-8"><title>Photomaton</title><link rel="stylesheet" href="style.css"><h1>Photomaton</h1><script type="module">import { run } from "/lol-computer.mjs"; const legende = (photo) => run("Légende ma photo", { photo });</script>');
            await p.write(id, 'style.css', 'h1 { font: 700 40px sans-serif }'); await p.write(id, 'idees.txt', 'à revoir');
        });
        const more = await c.at('.chat-proj-more'); await c.w.click('.chat-proj-more'); await c.w.click('.chat-proj-export-btn'); await c.w.until(() => document.querySelector('.chat-proj-export-write') && 1); await c.sleep(400);
        await c.shoot([[1, more], [2, await c.at('.chat-proj-export-not')], [3, await c.at('.chat-proj-export-where')], [4, await c.at('.chat-proj-export-write')]], { all: true, dress: [['spark-59f9 Farm', 'The school farm']] });
    },
    async folder(c) {
        // a folder that looks like a teacher's: the sheet counts names and sizes, and nothing is opened for this picture
        const fs = require('fs'); const path = require('path'); const top = fs.mkdtempSync(path.join(require('os').tmpdir(), 'lol-cours-')); const dir = path.join(top, 'Cours 2026');
        const names = ['Programme arts appliqués.pdf', 'Programme STD2A.pdf', 'Règlement intérieur.docx', 'Charte informatique.pdf', 'Fréquentation des musées.xlsx', 'Semestre 1/Sujet 1.docx', 'Semestre 1/Sujet 2.docx', 'Semestre 1/Cours 1.pptx', 'Semestre 2/Cours 2.pptx', 'Notes de réunion.md', 'Salles.txt', 'affiche.jpg'];
        for (const n of names) { const at = path.join(dir, n); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, Buffer.alloc(/pptx|pdf/.test(n) ? 3e6 : 9e4)); }
        try {
            await newProject(c, 'Accueil des étudiants'); const more = await c.at('.chat-proj-more'); await c.pick(dir); await c.w.click('.chat-proj-more'); await c.w.click('.chat-proj-docs-btn'); await c.w.click('.chat-proj-docs-choose');
            await c.w.until(() => document.querySelector('.chat-proj-docs-read') && 1); await c.sleep(400);
            await c.shoot([[1, more], [2, await c.at('.chat-proj-docs-sheet')], [2, await c.at('.chat-proj-docs-read')], [3, await c.at('#lolchat textarea')]], { all: true, dress: [['spark-59f9 Farm', 'The school farm'], ['spark-2cb5 Farm', 'The school farm']] });
            await c.w.click('.chat-proj-docs-cancel');
        } finally { fs.rmSync(top, { recursive: true, force: true }); }
    },
    // ---- LOL Computer
    async tour(c) { await computer(c); const learn = await c.at('.comp-learn'); await c.w.click('.comp-lesson', 'The tour'); await c.w.until(() => document.querySelector('.comp-rail-card, .comp-rail') && 1); await c.sleep(1200); await c.shoot([[1, learn], [2, await c.at('.comp-lesson', 'The tour')], [3, await c.at('.comp-rail-card')]], { all: true }); },
    async graph(c) {
        await computer(c); await newGraph(c); await add(c, 'Text'); await write1(c, 'Text', 'Un festival de musique au bord de la mer, en juillet, pour les étudiants.'); await add(c, 'Instruction'); await wire(c, 0, 1); await nameWire(c, 0, 'brief'); await write1(c, 'Instruction', c.words[0]); await c.w.click('.graph-tidy'); await c.sleep(500);
        await run(c); await c.w.click('.graph-fit'); await c.sleep(600);
        await c.shoot([[1, await c.at('.comp-side button', 'New')], [1, await c.at('.graph-add')], [3, await c.at('.graph-wire-pill, .graph-wire-chip')], [4, await c.at('.graph-ins-instruction')], [5, await c.at('.comp-run-all')]], { all: true });
    },
    async example(c) { await computer(c); await newGraph(c); await add(c, 'Timer'); const q = await c.at('.graph-part button', '?'); await c.w.press(q); await c.sleep(1500); await c.w.click('.graph-fit'); await c.sleep(600); await c.shoot([[1, await c.at('.graph-part:last-of-type button', '?')], [2, await c.at('.graph-sticky-text')], [3, await c.at('.comp-run-all')]], { all: true }); },
    async template(c) { await computer(c); await c.w.click('.comp-template', 'Creative coding'); await c.sleep(1200); await run(c); await c.w.click('.graph-fit'); await c.sleep(1200); await c.shoot([[1, await c.at('.comp-learn')], [2, await c.at('.comp-template', 'Creative coding')], [3, await c.at('.comp-run-all')], [4, await c.at('.graph-preview-edit, button', 'Edit code')]], { all: true }); },
    async 'picture-graphs'(c) {
        await computer(c); const learn = await c.at('.comp-learn'); await c.w.click('.comp-template', 'See an edge'); await c.sleep(1200); const row = await c.at('.comp-template', 'See an edge'); await run(c); await c.w.click('.graph-fit'); await c.sleep(1200);
        await c.shoot([[1, learn], [1, row], [2, await c.at('.comp-run-all')], [3, await c.at('.graph-part[data-type="note"]')], [4, await c.at('.graph-part button', 'Show the code')], [5, await c.at('.graph-part[data-type="image"]')]], { all: true, dress: [['spark-59f9 Farm', 'The school farm']] });
    },
    async publish(c) {
        await computer(c); await c.w.click('.comp-card-open', '2 boxes · last run'); await c.sleep(600); await c.w.click('.comp-pub-open'); await c.sleep(500); const pub = await c.at('.comp-pub-open'); await c.w.click('.comp-pub-field input'); await c.w.ev(() => /** @type {any} */ (document.activeElement).select()); await c.w.type('Cinq couleurs'); await c.w.click('.comp-pub-field textarea'); await c.w.ev(() => /** @type {any} */ (document.activeElement).select()); await c.w.type('Propose cinq couleurs pour une affiche, à partir d’un brief.'); await c.sleep(300);
        await c.shoot([[1, pub], [2, await c.at('.comp-pub-field input')], [2, await c.at('.comp-pub-field textarea')], [3, await c.at('.comp-pub-doors')], [4, await c.at('.comp-pub-switch, .comp-pub-on')]], { all: true });
        await c.w.click('.comp-pub-open');
    },
    async voicebot(c) { await computer(c); await c.w.click('.comp-template', 'Voice persona'); await c.sleep(1500); await c.w.click('.graph-fit'); await c.sleep(700); await near(c, '.graph-part', 'Converse', 2); await c.shoot([[1, await c.at('.comp-template', 'Voice persona')], [2, await c.at('.graph-part', 'Text')], [3, await c.at('.graph-converse-host button, .graph-part button', 'Start')], [4, await c.at('.graph-part-field, label', 'End of turn after')]], { all: true }); },
    async world(c) { await computer(c); await c.w.click('.comp-lesson', 'act on the world'); await c.sleep(1500); const at = await c.w.ev(() => { const p = [...document.querySelectorAll('.graph-part')]; const n = (d, w) => p.findIndex((e) => e.querySelector('.graph-port[data-dir="' + d + '"]') && e.textContent.startsWith(w)); return [n('out', 'Text'), n('in', 'Send')]; }); await wire(c, at[0], at[1]); await run(c); await c.w.click('.graph-fit'); await c.sleep(700); await c.shoot([[1, await c.at('.comp-lesson', 'act on the world')], [2, await c.at('.graph-send')], [3, await c.at('.comp-run-outputs')]], { all: true }); },
    async opendata(c) { await computer(c); await c.w.click('.comp-template', 'Analyse a dataset'); await c.sleep(1500); await run(c); await c.w.click('.graph-fit'); await c.sleep(1200); await c.shoot([[1, await c.at('.comp-template', 'Analyse a dataset')], [3, await c.at('.comp-run-all')]], { all: true }); },
    async list(c) {
        await computer(c); await newGraph(c); await add(c, 'Text'); await write1(c, 'Text', 'Le vent\nLa marée\nLe phare\nLe port'); await add(c, 'Split'); await wire(c, 0, 1); await add(c, 'Instruction'); await wire(c, 1, 2); await write1(c, 'Instruction', 'Écris une phrase d’accroche pour une affiche sur ce thème.'); await add(c, 'Collect'); await wire(c, 2, 3); await c.w.click('.graph-tidy'); await c.sleep(400); await c.w.click('.graph-fit'); await c.sleep(500); await run(c); await c.w.click('.graph-fit'); await c.sleep(700);
        await c.shoot([[1, await c.at('.graph-part')], [2, await c.at('.graph-part:nth-of-type(2)')], [4, await c.at('.comp-run-all')]], { all: true });
    },
    async 'share-graph'(c) { await computer(c); const card = await c.at('.comp-card'); await c.w.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: card[0] + 100, y: card[1] + 20 }); await c.sleep(300); const ex = await c.at('.comp-card button', 'Export…'); await c.w.click('.comp-card button', 'Export…'); await c.sleep(400); await c.shoot([[1, ex], [1, await c.at('.comp-export-opt')], [2, await c.at('.comp-side button', 'Import…')]], { crop: [0, 52, 760, 420] }); await c.w.key('Escape', 'Escape', 27); },
    async where(c) {
        await computer(c); await newGraph(c); await add(c, 'Image'); await dropIn(c, '.graph-part', `${c.files}/tasses.jpg`); await add(c, 'Where is it?'); await wire(c, 0, 1);
        await c.w.click('.graph-ins-instruction'); await c.w.ev(() => /** @type {any} */ (document.activeElement).select()); await c.w.type(c.words[0]); await run(c); await c.w.until(() => { const e = document.querySelector('.graph-ins-found'); return e && !e.hidden && 1; }); await c.w.click('.graph-tidy'); await c.sleep(400); await c.w.click('.graph-fit'); await c.sleep(900);
        await c.shoot([[1, await c.at('.graph-part', 'Image')], [2, await c.at('.graph-port[data-dir="out"]')], [3, await c.at('.graph-ins-instruction')], [4, await c.at('.comp-run-all')], [4, await c.at('.graph-ins-found')]], { all: true });
    },
    // The camera is a hand we drew, going round on a canvas: nobody is on this picture. The model is the real one, on the processor.
    async watch(c) {
        await computer(c); await newGraph(c); await add(c, 'Watch'); await add(c, 'Follow my hand (p5.js sketch)'); await c.w.click('.graph-fit'); await c.sleep(900);
        await c.w.ev(async (b64) => {
            const w = /** @type {any} */ (window); w.__lolChatTestFlags = { ...w.__lolChatTestFlags, eyeOnCpu: true };
            const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode();
            const cv = document.createElement('canvas'); cv.width = 640; cv.height = 480; const g = /** @type {any} */ (cv.getContext('2d')); let n = 0;
            setInterval(() => { n += 1; g.fillStyle = '#90a3ab'; g.fillRect(0, 0, 640, 480); g.drawImage(img, 110 * Math.sin(n / 9), 45 * Math.sin(n / 4.5), 640, 480); }, 66);
            navigator.mediaDevices.getUserMedia = async () => cv.captureStream();
        }, require('fs').readFileSync(`${c.files}/drawn-hand.jpg`).toString('base64'));
        await c.w.click('.graph-preview-live'); await c.sleep(1500); await c.w.click('.graph-watch .graph-converse-start');
        await c.w.until(() => { const e = /** @type {any} */ (document.querySelector('.graph-watch-picture')); return e && !e.hidden && 1; }, 60000); await c.sleep(6000);
        await c.shoot([[1, await c.at('.graph-part', 'Watch')], [2, await c.at('.graph-preview-live')], [3, await c.at('.graph-converse-mic')], [5, await c.at('.graph-watch .graph-converse-end')], [5, await c.at('.graph-watch select')]], { all: true });
        await c.w.click('.graph-watch .graph-converse-end');
    },
    // Three drawings of a table, one after the other, as if somebody took a cup away: nobody is on this picture either.
    async 'camera-graphs'(c) {
        await computer(c); await c.w.click('.comp-template', 'Count what is on the table'); await c.sleep(1500);
        await c.w.ev(async (pics) => {
            const w = /** @type {any} */ (window); w.__lolChatTestFlags = { ...w.__lolChatTestFlags, eyeOnCpu: true }; w.__table = 0;
            const imgs = await Promise.all(pics.map(async (b64) => { const i = new Image(); i.src = `data:image/jpeg;base64,${b64}`; await i.decode(); return i; }));
            const cv = document.createElement('canvas'); cv.width = 640; cv.height = 480; const g = /** @type {any} */ (cv.getContext('2d'));
            setInterval(() => g.drawImage(imgs[w.__table], 0, 0, 640, 480), 66); navigator.mediaDevices.getUserMedia = async () => cv.captureStream();
        }, [1, 2].map((n) => require('fs').readFileSync(`${c.files}/drawn-cups-${n}.jpg`).toString('base64')));
        await c.w.click('.graph-preview-live'); await c.sleep(1500); await c.w.click('.graph-watch .graph-converse-start');
        const table = (n) => c.w.until((x) => [...document.querySelectorAll('.graph-part td')].some((e) => e.textContent === x) && 1, 60000, n);
        await table('2'); await c.sleep(8000); await c.w.ev(() => { /** @type {any} */ (window).__table = 1; }); await table('1'); await c.sleep(6000);
        await c.shoot([[1, await c.at('.comp-template', 'Count what is on the table')], [2, await c.at('.graph-preview-live')], [2, await c.at('.graph-watch .graph-converse-end')], [3, await c.at('.graph-part iframe')], [6, await c.at('.graph-code-text')]], { all: true });
        await c.w.click('.graph-watch .graph-converse-end');
    },
};
async function computer(c) { await c.view('computer'); await c.w.ev(() => { document.body.spellcheck = false; }); await c.w.until(() => document.querySelector('.comp-learn') && 1, 20000); await c.sleep(300); if (!await c.w.ev(() => !!document.querySelector('.comp-lesson') && document.querySelector('.comp-lesson').getBoundingClientRect().width > 0)) await c.w.click('.comp-learn'); }
/** Closer to a box, as the wheel does with Ctrl. */
async function near(c, sel, text, turns) { const [x, y, w, h] = await c.at(sel, text); for (let i = 0; i < turns; i += 1) { await c.w.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x + w / 2, y: y + h / 2, deltaX: 0, deltaY: -120, modifiers: 2 }); await c.sleep(120); } await c.sleep(400); }
const newGraph = async (c) => { await c.w.click('.comp-side button', 'New'); await c.sleep(600); };
/** A box from the menu of the canvas. */
const add = async (c, name) => { await c.w.click('.graph-add'); await c.sleep(300); await c.w.type(name); await c.sleep(300); await c.w.click('.graph-add-item .graph-add-name', name); await c.sleep(500); };
/** A picture dropped from a folder on this thing. */
async function dropIn(c, sel, file) {
    await c.w.ev((s, b64, name) => { const f = new File([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))], name, { type: 'image/jpeg' }); const dt = new DataTransfer(); dt.items.add(f); const at = document.querySelector(s + ' .graph-image-empty') || document.querySelector(s); for (const t of ['dragenter', 'dragover', 'drop']) at.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt })); }, sel, require('fs').readFileSync(file).toString('base64'), require('path').basename(file));
    await c.sleep(900);
}
/** Words in a box of this kind, the last added. */
const write1 = async (c, kind, text) => { const sel = kind === 'Text' ? '.graph-text textarea, .graph-text-edit, .graph-part textarea' : '.graph-ins-instruction'; await c.w.click(sel); await c.w.type(text); await c.w.ev(() => /** @type {any} */ (document.activeElement).blur()); await c.sleep(300); };
/** A wire, dragged from the n-th box's way out to the m-th's way in. */
async function wire(c, n, m) {
    await c.w.click('.graph-fit'); await c.sleep(400);
    const [a, b] = await c.w.ev((i, j) => { const p = document.querySelectorAll('.graph-part'); const mid = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }; return [mid(p[i].querySelector('.graph-port[data-dir="out"]')), mid(p[j].querySelector('.graph-port[data-dir="in"]'))]; }, n, m);
    const mv = (type, [x, y], buttons) => c.w.cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    await mv('mouseMoved', a, 0); await mv('mousePressed', a, 1); for (const k of [0.3, 0.6, 0.9, 1]) { await mv('mouseMoved', [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], 1); await c.sleep(60); } await mv('mouseReleased', b, 0); await c.sleep(400);
}
const nameWire = async (c, n, name) => { await c.w.click('.graph-wire-pill, .graph-wire-chip, .graph-wire-ph'); await c.sleep(200); await c.w.type(name); await c.w.key('Enter', 'Enter', 13); await c.sleep(300); };
const run = async (c, ms = 180000) => { await c.w.click('.comp-run-all'); await c.sleep(1200); await c.w.until(() => { const b = document.querySelector('.comp-run-stop'); return !(b && b.getBoundingClientRect().width) && 1; }, ms); await c.sleep(700); };
const say = async (c, text) => { await c.w.click('#chat-input'); await c.w.type(text); await c.w.key('Enter', 'Enter', 13); };
/** The n-th answer of this chat has ended. */
const replied = (c, n = 1, ms = 600000) => c.w.until((k) => { const a = document.querySelectorAll('#lolchat .chat-msg.assistant'); return a.length >= k && !document.querySelector('#lolchat .chat-msg.assistant[data-status="streaming"]') && 1; }, ms, n);
const tab = (c, name) => c.at('.chat-proj-tab-' + name); const tabOpen = async (c, name) => { await c.w.click('.chat-proj-tab-' + name); await c.sleep(300); };
/** Where the last step of this kind is written in the open steps of the first reply, brought into view. */
const stepLine = (c, verb) => c.w.ev((v) => { const n = document.querySelector('.chat-msg.assistant .chat-reasoning-body').firstChild; const r = document.createRange(); const all = [...n.data.matchAll(new RegExp(`→ ${v} [^\\n]*`, 'g'))]; const at = (m) => { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); return r.getBoundingClientRect(); }; n.parentElement.scrollIntoView({ block: 'end' }); const d = at(all[all.length - 1]); for (let e = n.parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { e.scrollTop += d.y - e.getBoundingClientRect().y - e.clientHeight / 2; break; } const q = at(all[all.length - 1]); return [q.x, q.y, q.width, q.height]; }, verb);
/** A new chat with a new project of this name, by the panel's own buttons. */
async function newProject(c, name) {
    await c.view('chat'); await c.w.ev(() => { document.body.spellcheck = false; }); await c.w.click('#chat-new'); await c.sleep(500);
    if (!await c.w.ev(() => window.LolChat.debug.work.state().open)) await c.w.click('#lolchat .chat-header-work'); await c.sleep(400);
    if (await c.w.ev(() => { const e = document.querySelector('.chat-proj-main'); return !!e && e.getBoundingClientRect().width > 0; })) { await c.w.click('.chat-proj-other'); await c.sleep(500); }      // a new chat stays in the project it comes from
    await c.w.click('.chat-proj-empty .chat-proj-name-in'); await c.w.type(name); await c.w.click('.chat-proj-empty button', 'New project'); await c.w.until(() => { const e = document.querySelector('.chat-proj-main'); return e && e.getBoundingClientRect().width > 0 && 1; });
}
/** The chat of the project a scene before made. */
async function project(c, name) {
    await c.view('chat'); await c.w.ev(async (n) => { document.body.spellcheck = false; const a = window.LolChat.app; const p = (await a.projects.list()).projects.find((x) => x.name === n); const th = (await a.repo.listThreads()).find((x) => p && x.studio && x.studio.projectId === p.id); if (!th) throw new Error('no project ' + n + ': take the scene that makes it first'); await a.controller.selectThread(th.id); a.work.open('project'); }, name);
    await c.w.until(() => { const e = document.querySelector('.chat-proj-main'); return e && e.getBoundingClientRect().width > 0 && 1; }); await c.sleep(700);
}
/** The film made by the scene "film", once its shots are all drawn. */
// Asked twice: between the look's answer and the agent's correction the film is at rest for a moment.
async function madeFilm(c) { await c.view('motion'); for (let i = 0; i < 2; i += 1) { await c.w.until(() => { const d = window.LolChat.debug.film; const s = d && d.state(); return s && !s.busy && !s.looking && !s.owed && s.checked && s.film && s.film.shots.length && s.states.every((x) => x[1] !== 'todo') && 1; }, 600000); await c.sleep(1500); } }
// Opened again when it is open already: the film goes to a shot when it is opened, and it may have been loaded again since.
const shot = async (c, n) => { const head = `.film-shot:nth-child(${n}) .film-shot-head`; if (await c.w.ev((k) => !!document.querySelector(`.film-shot:nth-child(${k}) .film-edit`), n)) { await c.w.click(head); await c.sleep(300); } await c.w.click(head); await c.sleep(900); };
// `at` scrolls each thing into the list's view, which moves the ones before it: they are measured again once nothing moves, and one that is out of sight then has no ring. A third word, 'low', puts its number under it.
const rings = async (c, list) => { for (const [, sel] of [...list, ...list]) await c.at(sel); const found = []; for (const [n, sel, low] of list) { const r = await c.seen(sel); if (r) found.push([n, r, low]); else console.log(`      no ring ${n}: ${sel} is out of sight`); } await c.shoot(found, { all: true }); };
/** A field of the shot, as a person leaves it. */
const choose = async (c, sel, value) => { await c.w.ev((s, v) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, sel, value); await c.sleep(700); };
const said = async (c, sel, text) => { await c.w.click(sel); await c.w.ev((s) => document.querySelector(s).select(), sel); await c.w.type(text); await c.w.ev((s) => document.querySelector(s).blur(), sel); await c.sleep(700); };
/** A shot that starts from a file of the person's: a small one, made here by the same Blender (chair.py), nobody's own. The shot is one that no scene before gave to another maker. */
const ownFile = async (c, name, n, marks) => {
    const path = require('path'); const { blender, folder } = await smallBlender(c); if (!blender) throw new Error('Blender 5 is not on this computer'); const file = path.join(folder, name);
    require('child_process').execFileSync(blender, ['-b', '--factory-startup', '-t', '2', '--python-exit-code', '3', '-P', path.join(__dirname, 'chair.py'), '--', file], { stdio: 'ignore', timeout: 120000 });
    await madeFilm(c); await shot(c, n); await c.w.until(() => document.querySelector('.film-maker option[value="blender"]') && 1); await choose(c, '.film-maker', 'blender');
    await c.pick(file); await c.w.click('.film-bl-pick'); await c.w.until((f) => { const s = document.querySelector('.film-bl-from'); return s && s.value && !s.disabled && s.selectedOptions[0].textContent === f && 1; }, 120000, name);
    await said(c, '.film-ask', c.words[0]); await choose(c, '.film-secs', '2');
    await c.w.click('.film-redo'); await c.sleep(1500); await c.w.until((i) => { const s = window.LolChat.debug.film.state(); return !s.busy && !s.jobs.some((j) => j[1] !== 'failed') && s.film.shots[i].file === 'shot.mp4' && 1; }, 600000, n - 1); await madeFilm(c); await shot(c, n);
    await rings(c, marks);
};
/** The computer's own Blender, on two threads of its processor and in small pictures: the graphics card may be somebody else's. The switch of Preferences is only said to be on: turned on
 *  for real, it installs the chat's Blender tools. Gives where Blender is, and the client's folder that is thrown away. */
const smallBlender = (c) => c.inMain(() => {
    const need = process.mainModule.require; const fs = need('fs'); const path = need('path'); const cp = need('child_process'); const { app } = need('electron'); const ours = (f) => need(path.join(app.getAppPath(), 'build', 'main', f)); const own = cp.spawn;
    if (!own.small) {
        ours('mcpoSupervisor.js').McpoSupervisor.prototype.isEnabled = () => true;
        cp.spawn = (exe, args, ...o) => { if (/blender/i.test(exe) && args.includes('-b')) { const f = path.join(args[args.length - 1], 'job.json'); const job = JSON.parse(fs.readFileSync(f, 'utf8')); fs.writeFileSync(f, JSON.stringify({ ...job, ...(job.width ? { width: Math.round(job.width / 6) * 2, height: Math.round(job.height / 6) * 2 } : {}), cpu: true })); args = ['-t', '2', ...args]; } return own(exe, args, ...o); }; cp.spawn.small = true;
    }
    const { APPS, findApp } = ours('appsDoor.js'); const at = findApp(APPS.find((a) => a.id === 'blender')); return { blender: at && at.endsWith('.app') ? path.join(at, 'Contents', 'MacOS', 'Blender') : at, folder: app.getPath('userData') };
});
const clear = async (c) => { await c.w.ev(() => { const e = document.querySelector('#chat-input'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); }); };
/** LOL Motion on its first page. */
async function films(c) { await c.view('motion'); await c.w.ev(() => { document.body.spellcheck = false; }); await c.sleep(500); if (await c.w.ev(() => { const m = document.querySelector('.film-main'); return !!m && !m.hidden; })) { await c.w.click('.film-back'); await c.sleep(500); } await c.w.until(() => document.querySelector('.film-home:not([hidden]) .film-about') && 1); }
module.exports = { scenes, order: Object.keys(scenes) };
