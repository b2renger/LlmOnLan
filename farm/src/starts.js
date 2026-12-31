'use strict';
// STARTING_PRESETS_PLAN step 1 (approved by the owner 2026-12-31): three presets to get a farm started, at the top of the
// panel. Each is a model for a use; the computer chooses the engine: Basalt on an NVIDIA Blackwell card the model fits in,
// else Strata, for a few people, else Ollama. A start never puts another model under its name: where its own was not
// tried, or cannot run, it is grey and says why. The four presets of presets.js ("By use") stay beside them, remembered apart.
//
// `startOf` and `anyStart` are PURE and need no installed package: the Farm app's first screen asks them before anything
// is installed. `makeStarts` is the panel's review and Apply; up.js gives it the farm's own setups, downloads and switches.

const SC = require('./capacity/scenarios');
const CATALOG = require('./capacity/catalog.json');
const BASALT = require('./capacity/basalt.json');
const basalt = require('./basalt');
const basaltSetup = require('./basaltSetup');
const strata = require('./strata');
const firstModel = require('./firstModel');

const nameOf = (model) => model.name.replace(/ \(.*$/, '');   // without its maker's version in brackets
const STARTS = [
    { id: 'general', label: 'General', what: 'Chat in good French, documents, pictures, and the tools (Blender, ComfyQ).' },
    { id: 'code', label: 'Code', what: 'LOL Vibe\'s agent, a coding lab.' },
    { id: 'fast', label: 'Fast', what: 'The most people at once, the quickest answers, very long documents.', small: 'Quick answers for chat, pictures and the tools.' },
].map((s) => { const model = basaltSetup.LIBRARY.find((m) => m.start === s.id); return { ...s, model, name: nameOf(model) }; });
const FAST = STARTS[2].model;                                                    // the one Strata and Ollama run too
const ON_OLLAMA = firstModel.MODELS.find((m) => m.id === 'qwen4:35b-a3b');
const ENGINE = { basalt: 'Basalt', strata: 'Strata', ollama: 'Ollama' };

// What the farm's plugins keep of the card beside Basalt, as the farm ships them (up.js startBasalt: document reading 9,
// document search 1.5, and 1 to spare). up.js passes the real figure.
const PLUGINS_GIB = 11.5;

/** PURE: null when Basalt can hold `m` on this computer, else the sentence that says why not. */
function basaltWhy(m, name, hw, reserveGib) {
    if (!basalt.isBlackwell(hw.computeCap)) return `Not on this computer yet: we have not measured ${name} with Strata or Ollama, and Basalt needs an NVIDIA Blackwell card (RTX 50, RTX PRO Blackwell, DGX Spark).`;
    if (!basaltSetup.assetFor(hw.platform, hw.arch)) return `Not on this computer yet: we have not measured ${name} with Strata or Ollama, and Basalt has no version for this computer.`;
    const { cardGb, spills, ramGb } = basaltSetup.modelPack(m, hw).memory;
    const card = Number(hw.vramGb); const kept = Math.ceil(reserveGib);
    if (spills && !hw.unified) {
        if (card < cardGb) return `Not tried on a card this size: ${name} wants about ${cardGb} GB of graphics memory, and this card has ${card}. Basalt can keep a part of it in the computer's memory, and nobody has measured that here.`;
    } else if (card < cardGb) return `${name} does not fit on this card: it takes about ${cardGb} GB of graphics memory, and this card has ${card}.`;
    else if (card - reserveGib < cardGb) return `${name} does not fit beside the farm's plugins: it takes about ${cardGb} GB of graphics memory, and they keep ${kept} of this card's ${card}. Turn some off (document reading alone keeps 9), then look here again.`;
    // A computer sold with 64 GB says 63 or 64, a little less with shared graphics.
    if (ramGb && !hw.unified && Number(hw.ramGb) < ramGb - 4) return `Not tried with so little memory: ${name} wants a computer with ${ramGb} GB, where it keeps a part of itself, and this one has ${hw.ramGb}.`;
    return null;
}

/** PURE: why Qwen4 can run on this computer neither with Strata nor with Ollama, the way out that is closest first. */
function fastWhy(hw, name) {
    const { kind, gb } = firstModel.memoryOf(hw);
    if (hw.platform === 'win32' && kind === 'card') return strata.whyNot(hw, hw.platform, hw.arch);
    if (kind === 'none') return `${name} needs a graphics card, and no NVIDIA card was found on this computer.`;
    if (kind === 'shared') return `This computer has ${hw.ramGb} GB of memory: ${name} wants ${ON_OLLAMA.from * 1.5} GB, shared with everything else.`;
    return `This card has ${gb} GB: with Ollama, ${name} wants ${ON_OLLAMA.from}. Strata runs it on smaller cards, and was tried on Windows only.`;
}

/**
 * PURE: the engine that runs a start on this computer: { engine } ('basalt', 'strata' or 'ollama') or { engine: null, why }.
 * `hw`: systemInfo's detectHardware, plus `platform` and `arch`. `here`: the engine already set up in the farm's one
 * extra place and the models it has on the disk ({ engine, has }), or null: what is there and has the model is kept.
 */
function startOf(s, hw, { reserveGib = PLUGINS_GIB, here = null } = {}) {
    if (here && here.has.includes(s.model.id)) return { engine: here.engine, why: null };
    const why = basaltWhy(s.model, s.name, hw, reserveGib);
    if (!why) return { engine: 'basalt', why: null };
    if (s.model !== FAST) return { engine: null, why };
    if (!strata.whyNot(hw, hw.platform, hw.arch)) return { engine: 'strata', why: null };
    if (firstModel.memoryOf(hw).gb >= ON_OLLAMA.from) return { engine: 'ollama', why: null };
    return { engine: null, why: fastWhy(hw, s.name) };
}

/** PURE: whether Basalt or Strata can run one of the three here: the Farm app then installs a small model only. */
const anyStart = (hw) => STARTS.some((s) => ['basalt', 'strata'].includes(startOf(s, hw).engine));

/**
 * PURE: for how many people, in words: measured with Basalt on this very card (capacity/basalt.json), never worked out
 * from another. { people, note }: the note sends a class to Fast.
 */
function peopleOf(s, engine, hw, { ollamaPeople = 2 } = {}) {
    if (engine === 'strata') return { people: 'For a few people: they share its speed.', note: null };
    if (engine === 'ollama') return { people: `For a few people: Ollama answers ${ollamaPeople} at a time, and the others wait.`, note: null };
    const box = SC.matchHardware(CATALOG, hw);
    const row = (id) => (box && box.exact && BASALT.rows.find((r) => r.box === box.id && r.model === id)) || null;
    const r = row(s.model.id); const fast = row(FAST.id);
    if (!r) return { people: 'Not measured on this card: we cannot say for how many people.', note: null };
    const n = r.farm || r.underWay;
    return {
        people: n <= 2 ? 'For 1 or 2 people.' : `For ${n} people once a session is under way, ${r.cold} when everyone starts together.`,
        note: s.model === FAST || !fast ? null : `Slower than Fast, which is the one for a class${fast.cold >= 30 ? ' of 30 that starts together' : ''}.`,
    };
}

/** PURE: a big card that is not a Blackwell serves a class with vLLM, which the presets By use pick. Null elsewhere. */
const classHint = (hw) => (!basalt.isBlackwell(hw.computeCap) && !hw.unified && Number(hw.vramGb) >= 40
    ? 'For a class on this card, take Balanced under By use: it serves with vLLM, made for many people at once.' : null);

/** PURE: how long a download takes at the school's usual speed (6 MB/s, the figure the panel gives for Basalt's). */
function downloadTime(bytes) {
    const min = Math.max(2, Math.round(bytes / 6e6 / 60));
    if (min < 60) return `about ${min} minutes`;
    const q = Math.round(min / 15) * 15; const h = Math.floor(q / 60);
    return `about ${h} h${q % 60 ? ` ${q % 60} min` : ''}`;
}

const persons = (n) => (n === 1 ? '1 person is connected' : `${n} people are connected`);

/**
 * The panel's Get started. Apply gets what is missing in the download slot, the farm serving meanwhile; then it switches by
 * itself only when nobody is connected, else the start is Ready and waits for Switch now. A model that does not start:
 * the engine's own switch puts the farm back as it was (up.js), and the job says why. One path for the three engines.
 * ctx: jobs (up.js makeJobs), hw(), here(), reserveGib(), ollamaPeople(), people() → how many are connected,
 * serving() → { engine, model, up, text }, blocked(engine) → a sentence or null (another server in that place),
 * files(engine, model) → { dir, bytes to download, disk bytes, done }, free(dir) → bytes or null, keepFree,
 * refresh() (what Ollama has, read again), prepare(engine, model, progress) and serve(engine, model, progress) → { ok, error }, stored(), record(rec) → a warning or null.
 */
function makeStarts(ctx) {
    const { jobs } = ctx;
    // The start downloaded and waiting for Switch now. Kept in memory only: after a farm restart its files are found on
    // the disk, so Apply is ready at once.
    let ready = null;

    function look(s) {
        const hw = ctx.hw();
        const { engine, why } = startOf(s, hw, { reserveGib: ctx.reserveGib(), here: ctx.here() });
        const now = ctx.serving();
        const current = !!engine && now.engine === engine && now.model === s.model.id;
        const files = engine ? ctx.files(engine, s.model) : null;
        return { s, engine, why: why || (engine && !current ? ctx.blocked(engine) : null), current, now, files };
    }
    const find = (id) => STARTS.find((s) => s.id === id) || null;

    /** For the panel, on every poll: the three, what each takes here, and the one that serves. */
    function view() {
        const stored = ctx.stored();
        const n = ready ? ctx.people() : 0;
        return {
            hint: classHint(ctx.hw()),
            starts: STARTS.map((s) => {
                const { engine, why, current, files, now } = look(s);
                return {
                    // Its crowd and its long documents are Basalt's: Strata and Ollama hold neither.
                    id: s.id, label: s.label, what: engine === 'basalt' || !s.small ? s.what : s.small, name: s.name, engine: ENGINE[engine] || null, why,
                    ...(engine ? peopleOf(s, engine, ctx.hw(), { ollamaPeople: ctx.ollamaPeople() }) : { people: null, note: null }),
                    gb: files ? Math.round(files.bytes / 1e9) : null, done: !!(files && files.done),
                    current, down: current && !now.up, chosen: !!(stored && stored.id === s.id),
                    ready: !!(ready && ready.id === s.id), connected: ready && ready.id === s.id ? n : 0,
                };
            }),
        };
    }

    // What Apply would do, and what stands in its way.
    async function plan(id) {
        const s = find(id);
        if (!s) return { error: 'Pick General, Code or Fast.' };
        await ctx.refresh();
        const p = look(s);
        const { engine, files, now } = p;
        if (!engine) return { ...p, refusal: p.why };
        let refusal = p.why;
        if (!refusal && !files.done && !p.current) {
            const free = await ctx.free(files.dir);
            if (free != null && free < files.disk + ctx.keepFree) {
                refusal = `Not enough room on the disk: this takes ${Math.ceil(files.disk / 1e9)} GB in ${files.dir}, ${Math.floor(free / 1e9)} GB are free, and the farm leaves ${Math.round(ctx.keepFree / 1e9)} GB free. Free some space, or choose another folder under Model storage.`;
            }
        }
        const changes = [];
        if (!p.current && !files.done) {
            const gb = Math.round(files.bytes / 1e9);
            changes.push(gb ? `Downloads ${s.name}${files.setUp ? ` and ${ENGINE[engine]}, the engine that runs it` : ''}: ${gb} GB into ${files.dir}, each file checked. At the school's usual speed, ${downloadTime(files.bytes)}. The farm keeps serving meanwhile.`
                : `Sets up ${ENGINE[engine]}, the engine that runs ${s.name}, and checks its files: a few minutes. The farm keeps serving meanwhile.`);
        }
        if (p.current && !now.up) changes.push(`Starts ${s.name} again. Nobody can chat for a minute or two while it starts.`);
        if (!p.current) {
            changes.push(now.text === s.name ? `Then the farm serves ${s.name} with ${ENGINE[engine]}. Nobody can chat for a minute or two while it starts.`
                : `Then the farm serves ${s.name} with ${ENGINE[engine]}, in place of ${now.text}. Nobody can chat for a minute or two while it starts.`);
            changes.push('The plugins and their settings stay as they are.');
        }
        return { ...p, refusal, changes };
    }

    async function dryRun(id) {
        const p = await plan(id);
        if (p.error) return { ok: false, error: p.error };
        const n = ctx.people();
        return {
            ok: true, dryRun: true, id, label: p.s.label, name: p.s.name, engine: ENGINE[p.engine] || null, refusal: p.refusal || null, current: p.current,
            changes: p.changes || [], terms: p.s.model.terms || null, licence: p.s.model.licence, connected: n,
            when: p.files && p.files.done
                ? (n ? `${persons(n)}: the farm waits for Switch now, so nobody is cut off.` : 'Nobody is connected: the farm switches at once.')
                : 'When the download ends, the farm switches by itself if nobody is connected. Otherwise it waits, and you press Switch now.',
        };
    }

    const waits = (s, n) => {
        ready = { id: s.id };
        return { ok: true, message: `${s.label} is ready (${s.name}). ${n ? `${persons(n)}: press` : 'Press'} Switch now, under Get started, when nobody can chat for a minute or two.` };
    };

    // The switch, a job of its own. `asked`: a person pressed Switch now, whoever is connected.
    function switchTo(p, asked) {
        const { s, engine } = p;
        return jobs.runJob('start', `Switching to ${s.label} (${s.name})`, async (progress) => {
            const n = asked ? 0 : ctx.people();   // somebody came since the download ended
            if (n) return waits(s, n);
            ready = null;   // one that does not start is not tried again by itself
            const r = await ctx.serve(engine, s.model, progress);
            if (!r || r.ok === false) return { ok: false, error: `${s.name} is not serving. ${(r && r.error) || 'The switch did not finish.'}` };
            const warn = ctx.record({ id: s.id, engine });
            return { ok: true, message: `The farm serves ${s.name} with ${ENGINE[engine]}${warn || ''}.` };
        });
    }
    // Everything is on the disk: switch, or wait for a person.
    function switchOrWait(p) {
        const n = ctx.people();
        if (n || jobs.busy()) return waits(p.s, n);
        const r = switchTo(p, false);
        return r.ok ? { ok: true, message: `${p.s.name} is on this computer. Nobody is connected: the farm switches to it now.` } : waits(p.s, 0);
    }

    async function apply(id) {
        const p = await plan(id);
        if (p.error || p.refusal) return { ok: false, error: p.error || p.refusal };
        const { s, engine } = p;
        if (p.current && p.now.up) return { ok: true, already: true, message: `The farm serves ${s.name} already.` };
        if (p.current) return switchTo(p, true);   // its model is down: nobody is cut off
        if (p.files.done) return switchOrWait(p);
        return jobs.runDownload('start', `Getting ${s.label} ready (${s.name})`, async (progress) => {
            ready = null;
            const r = await ctx.prepare(engine, s.model, progress);
            if (r && r.ok === false) return r;
            return switchOrWait(p);
        }, { about: `start:${s.id}` });
    }

    async function switchNow(id) {
        if (!ready || ready.id !== id) return { ok: false, error: 'It is not ready: press Review first.' };
        const p = await plan(id);
        if (p.error || p.refusal) return { ok: false, error: p.error || p.refusal };
        if (!p.files.done) { ready = null; return { ok: false, error: `The files of ${p.s.name} are not on the disk any more: press Review to get them again.` }; }
        return switchTo(p, true);
    }

    return { view, dryRun, apply, switchNow };
}

module.exports = { STARTS, FAST, ON_OLLAMA, ENGINE, PLUGINS_GIB, nameOf, startOf, anyStart, peopleOf, classHint, downloadTime, makeStarts };
