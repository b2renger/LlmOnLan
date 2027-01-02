'use strict';
// STRATA_ENGINE_PLAN (approved by the owner 2026-12-30): Strata (github.com/Niko1221/Strata, MIT), a large model on a
// small NVIDIA card, what the card cannot hold staying in the computer's ordinary memory. For A FEW PEOPLE, never a class
// (the owner, 2026-12-31): they share its speed (RESULTS 2026-12-31). One model at a time, of the three in LIBRARY. Like Basalt it runs in the
// `external` engine slot, so routing, the seat gate, the snapshot and the switch are the external engine's; this file sets
// it up, builds its command, and starts, waits for, stops and removes it.
//
// Privacy (docs/context/privacy.md): it listens on 127.0.0.1 only; it has no telemetry (its "API monitor", its saved slots and its
// debug lines are off unless asked for: serve/server.py of 0.1.98, 0.1.100 and 0.1.101, read), and it writes no conversation on the disk
// because each model's own switch stops it (NO_DISK_MIB, NCX_KV_SSD_SPILL, kv-spill-dir): `start` reads that in its engine's log, or stops it. `strataEnv` is the farm's own seal on top: no variable of ours reaches it, its updater is off, the proxy
// it would leave by leads nowhere, and everything it writes is under the farm's own folder. A picture is
// deleted once read (the two newer engines': when its question ends, cancelled or not), but what Qwen4 made of it (a .sve file, 64 at most) stays until Strata stops: all are in `tmpOf`,
// emptied at each start and stop.

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { killTree } = require('./proc');

const VERSION = '0.1.101';
const RELEASE = 'https://github.com/Niko1221/Strata/releases/download';
// The two programs, from the project's release (v0.2.49, 2027-01-01, its own SHA256SUMS); each file downloaded and its
// sum computed here on 2027-01-01. `control`: its launcher and server, with its own Python. `engine`: the build made for
// Qwen4 35B ("q4_lite"; the main engine does not run it), CUDA 13, for cards from the RTX 20 series to Blackwell. Its
// CUDA 12 build is not used: nine times slower on Blackwell, by the project's own word.
// BEFORE MOVING THIS PIN: run docs/spike/runs/closed-farm/strata-disk.mjs on the new version (control, refuse, proof). From 0.2.47 on
// it writes conversations on the disk unless NO_DISK_MIB below stops it, and only a run says whether it still does (STRATA_ENGINE_PLAN, Moving its pin).
const CONTROL = { file: `strata-control-${VERSION}-windows-x86_64.zip`, url: `${RELEASE}/v0.2.49/strata-control-${VERSION}-windows-x86_64.zip`, bytes: 64590380, sha256: '87fcadd82587b9bed9c2e545f2b4bb9603f27fa854128781a3ca889fc933f4e5' };
const engineOf = (shape, bytes, sha256) => ({ version: VERSION, file: `strata-${shape}-${VERSION}-windows-x86_64-cuda-cuda13.tar.gz`, url: `${RELEASE}/v0.2.49/strata-${shape}-${VERSION}-windows-x86_64-cuda-cuda13.tar.gz`, bytes, sha256 });
const ENGINE = engineOf('q4-lite', 708305649, '359bdadb4de9a3717db4deba9bff78c7d4666609e47e00f8095dbdb982e470f1');
// Balanced, the one worth Ollama's Qwen4 (RESULTS: 27 of 28, its French as good; Compact's is five times worse), with the
// files it needs beside it. Apache-2.0. Sums from the repository's own SHA256SUMS at this revision.
const HUB = { repo: 'strata-engine/Qwen4-35B-A3B-Strata', rev: '7075570aadec5c33168c9295521d032bc2b83c48' };
const MODEL = 'Qwen4-35B-A3B-Balanced.strata';
const FILES = [
    { file: MODEL, bytes: 22636199936, sha256: '8f2ee55fe78b42653909e2d21caa8a120e7e9cf055b4af30506b2beca1340be7' },
    { file: 'Qwen4-35B-A3B-PLE-Q4.gguf', bytes: 11520226288, sha256: '2d98fe1c307fa80497dfc5e10ac47afddee0154a210f420431fe51831cda2c60' },
    { file: 'Qwen4-35B-A3B-Vision.strata', bytes: 893190144, sha256: '950cf1924f70cc7022d77a8608e2530441c877c4668095571392ded39f2005b0' },
    { file: 'Qwen4-35B-A3B-MTP.strata', bytes: 375226368, sha256: 'a88c15d27b271bb379ff03755c49bea761d5c17ec55ddb0b3ef36e1a3eebcbc2' },
    { file: 'tokenizer/tokenizer.json', bytes: 13305274, sha256: 'acfb8b5f1aefe5b6705cb33f4bd82e0525efcd6c26658f26a15397696983262e' },
    { file: 'tokenizer/tiktoken.model', bytes: 4827458, sha256: '0962a705e31bbe4a227efd28017240ad97378a5aeb16ea0fa0b818048dda7315' },
    { file: 'tokenizer/chat_template.jinja', bytes: 11897, sha256: '33d8fe1cbc49b3320af4afe54b00b9cb14dbf26745e2284fa601bbf46eb958e0' },
    { file: 'tokenizer/tokenizer_config.json', bytes: 8645, sha256: '316eca8075beddb07a7b31357de252d0a208b9e550d44ec723459e46c8dafda9' },
    { file: 'tokenizer/generation_config.json', bytes: 201, sha256: 'fd7aeda4b1c5c23c80381ab32a06bde66a1da9a0266a3ae75eff7395c83a09fc' },
].map((f) => ({ ...f, ...HUB }));
// The two others (the owner, 2027-01-01: "in strata we should be also able to serve mistral nano and muse glimmer"), each with an engine of its own. One build each, the
// one of its family Strata itself puts first at a good size: GSQ-RCO IQ3_XXS, by ISTA-DASLab. Its makers say it keeps 99.8 % (Nano) and 99.7 % (Glimmer) of the whole model's
// score on five benchmarks: THEIR figure; ours are to come (docs/spike/runs/strata-models). Sums from the Hub, each file downloaded and its sum computed here on 2027-01-01.
// Nano's reader of pictures and its words come from Strata's own repository. Left out: their drafters (1 to 1.6 GB): Nano's does nothing for two people or more.
const NANO = { repo: 'strata-engine/NemoChonk-Nano-95B-A7B-Preview-Strata', rev: 'd3b310494081437ae27c6617e733d733ce43a098' };
const GLIMMER = { repo: 'ISTA-DASLab/Muse-Glimmer-1.5-30B-GSQ-RCO-GGUF', rev: '50d3ef7c9a9df569ab7ada95cb9bd816bb9279e1' };
const NANO_FILES = [
    { file: 'NemoChonk-Nano-95B-A7B-Preview-GSQ-RCO-IQ3_XXS.gguf', bytes: 37009231456, sha256: '2cf406d8e2e4d1ac09012c77a5e47a0933ff91d2a80b174dffa053b067285276', repo: 'ISTA-DASLab/NemoChonk-Nano-95B-A7B-Preview-GSQ-RCO-GGUF', rev: 'e91443894077fb5c48c426c242fe05e277bf9137' },
    { file: 'NemoChonk-Nano-95B-A7B-Vision.strata', bytes: 1742110720, sha256: '61441ddcea8bba6e78495407f3e85ce6b2d04b9c15a16012b664d32c4b7259bf' },
    { file: 'tokenizer/tekken.json', bytes: 33528416, sha256: '27aeaa4a09f008272de4fb4636d39e11822ac0fe6b6c7431344a191d8f1bb70c' },
    { file: 'tokenizer/tokenizer.json', bytes: 22176222, sha256: 'd1a79d6979bfe8037c6ef5cb42812ce9e0740261cdcdcd3e42e6e0d7d81547e3' },
    { file: 'tokenizer/chat_template.jinja', bytes: 3117, sha256: 'e4e23e1b23855c04f60e1b70371cf91e6d1f925e7e720b816a5df4ec5bcbf093' },
    { file: 'tokenizer/generation_config.json', bytes: 168, sha256: 'cb53cc295b30798eca63e152db641fd89ef51bc06908fb1d99327d1a90998906' },
    { file: 'tokenizer/tokenizer_config.json', bytes: 237, sha256: '2d171e0b4de9e8064a80bd6a4e3b50e419d32dff0bc2b1a84581bfda941e9347' },
    { file: 'tokenizer/config.json', bytes: 3408, sha256: '3fd9a94bfee93cfed66adb442b2913a5d5e63e38f86b3abd17476aa395ce4ef6' },
    { file: 'tokenizer/params.json', bytes: 3908, sha256: '71eac6d54e6636845b090254b840e7950992e0be5ff4a0fe0ef5e8fa03b4a297' },
    { file: 'tokenizer/preprocessor_config.json', bytes: 424, sha256: '68d5667bc45bbb31d39b02bd73f6a566e16876c082246c10c9dda89b66da125e' },
].map((f) => ({ ...NANO, ...f }));
const GLIMMER_FILES = [
    { file: 'Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_XXS.gguf', bytes: 12627774976, sha256: '744d7b43e7b256047920671588dc3e6ad6fb23b99f5cc68e512cfc856c620762' },
    { file: 'mmproj-Muse-Glimmer-1.5-30B-Q8_0.gguf', bytes: 2055298080, sha256: '8934867026bc5c3a34ae42a2fc56b122c30c4e3e8c6724c3ec5ab598371dc107' },
].map((f) => ({ ...GLIMMER, ...f }));
const NANO_ENGINE = engineOf('nemochonk', 640774804, 'f3f09fbf6396e26ec5a9cb525a55378f5b9f599c1c3569f3621d24f84980d660');
const GLIMMER_ENGINE = engineOf('glimmer', 648273109, 'dc920db05803e8511ba0e936731b478694a0149286489c371d462bdc8c1a635a');

const MAX_SEATS = 8;           // the owner's plan: eight requests at once at most (its own ceiling is 16)
const WINDOW = 32768;          // each person's context after the setup
// What the panel offers: up to what the model reads (its max_position_embeddings). The size is the operator's choice (the owner, 2026-12-31: *"we can
// only warn"*): nothing here refuses one for the memory it takes.
const WINDOWS = [8192, 16384, 32768, 65536, 131072, 262144, 524288, 1048576];
const sizeText = (n) => (n % 1048576 === 0 ? `${n / 1048576}M` : n % 1024 === 0 ? `${n / 1024}k` : String(n));
const PORT = 8782;             // 127.0.0.1 only; Basalt's is 8781
const NEEDS = { vramGb: 8, driver: '580.65', computeCap: 7.5 };   // the memory each model wants is in LIBRARY

const FOR_WHOM = 'For a few people, not for a class: they share its speed.';
const MARK = 'engine-ok';

/** PURE: a >= b for "580.65"-like versions. */
function atLeast(a, b) {
    const x = String(a).split('.').map(Number); const y = String(b).split('.').map(Number);
    for (let i = 0; i < y.length; i++) if ((x[i] || 0) !== y[i]) return (x[i] || 0) > y[i];
    return true;
}

/**
 * PURE: whether this computer can run the model: null, or the sentence that says why not. `hw` = detectHardware() with `driver`.
 * Only what was tried or measured is offered: Windows, NVIDIA, 8 GB of graphics memory (a big card held to it), and the 33
 * to 42 GB of ordinary memory it held.
 */
function whyNot(hw, platform = process.platform, arch = process.arch, m = QWEN4) {
    if (platform !== 'win32' || arch !== 'x64') return 'Strata was tried on Windows only.';
    if (!hw || !hw.gpu || /^unknown gpu$/i.test(hw.gpu)) return 'Strata needs an NVIDIA graphics card, and none was found on this computer.';
    if (hw.unified || Number(hw.vramGb) < NEEDS.vramGb) return `Strata needs a graphics card of ${NEEDS.vramGb} GB or more: this computer's ${hw.gpu} has ${hw.vramGb} GB.`;
    if (hw.computeCap && !atLeast(hw.computeCap, NEEDS.computeCap)) return `Strata needs an RTX card: this computer's ${hw.gpu} is too old for it.`;
    if (Number(hw.ramGb) < m.ramGb) return `${m.name} needs a computer with ${m.sold} GB of memory: ${m.holds}, and this one has ${hw.ramGb} GB.`;
    if (hw.driver && !atLeast(hw.driver, NEEDS.driver)) return `Strata needs NVIDIA's driver ${NEEDS.driver} or newer: this computer has ${hw.driver}. Update it with the NVIDIA app, then restart the farm.`;
    return null;
}

/** PURE: places at the start: two for a card under 24 GB (one person's chat and what the chat asks beside it), else four. */
const seatsFor = (hw) => (Number(hw && hw.vramGb) >= 24 ? 4 : 2);

/** PURE: the most people at once on this card. With eight on one of 8 or 10 GB, too little is left for Strata to read a question in: it
 *  takes 1.5 GB more, past the card's end, and the last person waited 50 s for a word; 14 s on 12 GB, which holds them (2026-12-31). */
const maxSeatsFor = (hw, m = QWEN4) => Math.min(m.maxSeats, Number(hw && hw.vramGb) < 12 ? 4 : MAX_SEATS);

/**
 * PURE: the panel's Apply → {patch} (contextLength, parallel, vision, and leaveGb when it changes) | {same: true} | {error}. `ex` = config.external. A size
 * nobody offers but the file holds is kept, and a room asked when the card could give it. `roomMost`: mostLeft.
 */
function settingsPatch(body, ex, hw, roomMost = 0) {
    const b = body && typeof body === 'object' ? body : {};
    const ctx = b.contextLength === undefined ? ex.contextLength : b.contextLength;
    if (!WINDOWS.includes(ctx) && ctx !== ex.contextLength) return { error: `Context per person: ${WINDOWS.map(sizeText).join(', ')} tokens. The model reads no more.` };
    const most = maxSeatsFor(hw, modelOf(ex.strata));
    if (!Number.isInteger(b.parallel) || b.parallel < 1 || b.parallel > most) return { error: `People at once: 1 to ${most} on this computer.` };
    if (typeof b.vision !== 'boolean') return { error: 'Pictures: on or off.' };
    const was = ex.leaveGb || 0; const leaveGb = b.leaveGb === undefined ? was : b.leaveGb;
    if (leaveGb !== was && (!Number.isInteger(leaveGb) || leaveGb < 0)) return { error: `Room for other programs: 0 to ${roomMost} GB on this card, a whole number.` };
    if (leaveGb !== was && leaveGb > roomMost) return { error: roomMost ? `Room for other programs: ${roomMost} GB at most on this card. The model needs the rest to start.` : 'Room for other programs: this card has none to give. The model needs all of it to start.' };
    if (ctx === ex.contextLength && b.parallel === ex.parallel && b.vision === !!ex.vision && leaveGb === was) return { same: true };
    return { patch: { contextLength: ctx, parallel: b.parallel, vision: b.vision, ...(leaveGb !== was ? { leaveGb } : {}) } };
}

/** PURE: the `external` block the setup saves, switched off: the settings `m` starts with. Nano answers no request with a penalty (a 400): none is ever added. */
const blockFor = (hw, root, m = QWEN4, port = PORT) => ({
    enabled: false, contextLength: WINDOW, parallel: m.places || seatsFor(hw), vision: true, presencePenalty: null, model: null, label: null,
    strata: { root, port, model: m.id },
});

/**
 * PURE: a part of the `external` block as the config file gets it. Its room and its model are newer than farm-v0.0.74, which refuses a whole file that holds a name it does not know:
 * they are written only when they say something (`undefined`: taken out of the file), so that a farm where neither was used can go back to it.
 */
const onFile = (x) => ({ ...x, ...(x.leaveGb === 0 ? { leaveGb: undefined } : {}), ...(x.strata && x.strata.model === QWEN4.id ? { strata: { ...x.strata, model: undefined } } : {}) });

/** Where the setup puts it: `<storage>/strata`, else the farm's own `.strata` (kept by a Farm app update). */
const setupDir = (storageDir, farmDir) => (storageDir ? path.join(storageDir, 'strata') : path.join(farmDir, '.strata'));

const python = (root) => path.join(root, 'app', 'python', 'python.exe');
const baseUrlOf = (s) => `http://127.0.0.1:${s.port}/v1`;

/**
 * PURE: where it writes a picture while it reads it. Strata cannot use a folder with a space in its path for that (its
 * issue 480) and would take the root of the drive instead, where a crash leaves the pictures: so a farm folder with a
 * space (the Farm app's own, by default) uses one under ProgramData.
 */
const tmpOf = (root, env = process.env) => (/\s/.test(root) ? path.join(env.ProgramData || 'C:\\ProgramData', 'LlmOnLan-strata-tmp') : path.join(root, 'tmp'));

/** PURE: the environment every Strata command gets (the file's header says why). */
function strataEnv(root, env = process.env) {
    const set = {
        PYTHONUTF8: '1', PYTHONUNBUFFERED: '1', PYTHONNOUSERSITE: '1',
        STRATA_HOME: path.join(root, 'home'), LOCALAPPDATA: path.join(root, 'local'), APPDATA: path.join(root, 'roaming'),
        TEMP: tmpOf(root, env), TMP: tmpOf(root, env),
        STRATA_UPDATE_CHECK: '0', STRATA_NO_AUTO_UPDATE: '1',
        NCX_KV_SSD_SPILL: '0',   // Nano's engine: no conversation on the disk (LIBRARY)
        HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', ALL_PROXY: 'http://127.0.0.1:9', NO_PROXY: '127.0.0.1,localhost',
    };
    const out = {};
    for (const [k, v] of Object.entries(env)) if (!(k.toUpperCase() in set) && !/^(STRATA|PYTHON|HF|HUGGINGFACE|MODELSCOPE|NCX|GLIMMER)_?/i.test(k)) out[k] = v;
    return { ...out, ...set };
}

/**
 * PURE: how Strata shares the card: where its picture reader runs ('off', 'cpu', 'gpu') and what it must leave free, in MiB.
 * The reader: Strata's own rule, said out loud so that we know it: on the card from 23 GB, else on the processor.
 * The room: Strata's own (0.6 to 1.25 GB) is made for one person. Its engine takes more as people ask at once, past what it
 * was told to leave: 870 MiB with two, 1270 with four, 1810 with eight (2026-12-31); and it does not count the reader's
 * 1.5 GB, nor the plugins. A card filled past its end is one Windows pages: it slows to a crawl. Measured with Qwen4; Nano's engine gets the same.
 * Glimmer's reader stays on the card once it has read a picture, and its engine does not count it in what it leaves: 3.6 GB (2027-01-02), its `readerMib`.
 * So on a card of 24 GB that also reads documents (9 GB), it reads pictures on the processor: with its reader it would keep less there than on a card of 12 (`readerFrom`, what the plugins must leave it).
 * `leaveGb`, what the operator keeps for other programs: as on a card that much smaller, never more than the card can give (a file's figure, a plugin turned on since).
 */
function cardPlan({ vision, parallel, leaveGb = 0, strata }, vramGb, pluginsGib = 0) {
    const card = Number(vramGb) - Math.min(leaveGb, Math.max(0, Math.floor(Number(vramGb) - NEEDS.vramGb - pluginsGib)));
    const reader = !vision ? 'off' : card >= 23 && card - pluginsGib >= (modelOf(strata).readerFrom || 0) ? 'gpu' : 'cpu';
    return { reader, reserveMib: Math.round((Number(vramGb) - card + pluginsGib) * 1024) + 1280 + 160 * Math.max(0, parallel - 2) + (reader === 'gpu' ? readerMib(strata) : 0) };
}
const readerMib = (strata) => modelOf(strata).readerMib || 1600;

/** What a full context of Qwen4 takes, in GiB for 1,024 tokens (measured 2026-12-31, docs/spike/RESULTS.md): on the card, 14.6 MiB for the first, from the start, and 13 for
 *  each other as it grows (11.4 for the conversation itself, the rest beside it), taken as 14; and 16.6 MiB of ordinary memory, for the copy that spares reading it all
 *  again at the next question. `modelGib`: the least the model leaves itself on a card (set for one person, the engine puts part of a context
 *  that does not fit in ordinary memory, and works). The panel warns with them, and nothing refuses. */
const ROOM = { cardGib: 0.0137, ramGib: 0.0162, modelGib: 6.5 };

const serves = (config) => !!(config.external && config.external.enabled && config.external.strata);
/** PURE: Strata serves on a card with no room beside it: Qwen4 takes 6.5 GB at the least, whatever it is told to leave (6.8 with people on it, 2026-12-31), and
 *  document search 1.2 more. An 8 GB card also shows the screen, so document search then runs on the processor (up.js, embed.js). */
const fillsCard = (config, hw) => serves(config) && Number(hw && hw.vramGb) - (config.external.leaveGb ? config.external.leaveGb + shareGib(config, hw) : 0) < 10;

// "Leave room for other programs" (the owner, 2027-01-01: "Yes definitely we want this asap"): N GB of the card for Blender, Unreal, Twinmotion. Strata then works as on a
// card N GB smaller, of 8 GB at the least (NEEDS). Its engines count what they leave from the WHOLE card, not from what is free (on Windows a program sees its own memory
// only, RESULTS 2026-12-31): so every plugin that is on is counted, once, running or not.
/** PURE: the card that the plugins with no other place hold, in GiB: document reading's model (on a card that has 9 GB to give), speech to text, the SVG tracer. */
const shareGib = (config, hw) => (config.ocr && config.ocr.enabled && Number(hw.vramGb) >= 24 ? config.vllm.ocrReserveGib : 0) + require('./stt').reserveGib(config) + require('./svg').reserveGib(config);
/** PURE: the same with document search, which goes to the processor when the model has under 10 GB. */
const pluginsGib = (config, hw) => shareGib(config, hw) + (config.embed && config.embed.enabled === true && !fillsCard(config, hw) ? require('./embed').RESERVE_GIB : 0);
/** PURE: the most this card can leave to other programs. */
const mostLeft = (config, hw) => Math.max(0, Math.floor(Number(hw.vramGb) - NEEDS.vramGb - shareGib(config, hw)));
/** PURE: a room is asked on a card with no share for document reading's model: Ollama would put it in that room, so it is told to stay in the computer's memory. */
const readsOffCard = (config, hw) => serves(config) && config.external.leaveGb > 0 && Number(hw.vramGb) < 24;
/**
 * PURE: what the panel says before Apply. `rows[n]`, for n GB left: what the model keeps of the card and what the plugins take (GiB, reckoned, not measured), the room for
 * conversations beside Qwen4 (ROOM), and what leaves the card: 'search', 'pictures', 'scans'. `now`: what the plugins are counted for when no room is asked, by the start itself (up.js strataShare).
 */
function leaveView(config, hw, now = shareGib(config, hw)) {
    const most = mostLeft(config, hw); const V = Number(hw.vramGb); const asked = config.external.leaveGb || 0;
    const as = (leaveGb) => ({ ...config, external: { ...config.external, enabled: true, leaveGb } });
    const reader = (n) => cardPlan(as(n).external, V, n ? pluginsGib(as(n), hw) : now).reader;
    const rows = Array.from({ length: most + 1 }, (_, n) => {
        const c = as(n); const plugins = n ? pluginsGib(c, hw) : now; const p = cardPlan(c.external, V, plugins);
        return {
            keeps: Math.round((V - p.reserveMib / 1024) * 10) / 10, plugins, context: Math.max(0, V - n - plugins - ROOM.modelGib - (p.reader === 'gpu' ? readerMib(c.external.strata) / 1024 : 0)),
            moves: [config.embed && config.embed.enabled === true && fillsCard(c, hw) && !fillsCard(as(0), hw) && 'search', reader(n) !== reader(0) && 'pictures', config.ocr && config.ocr.enabled && readsOffCard(c, hw) && 'scans'].filter(Boolean),
        };
    });
    return { cardGb: V, asked, given: Math.min(asked, most), most, rows };
}

/**
 * From 0.2.47 on, Strata gives its engine a folder on the disk for the conversations its memory no longer holds (0.2.47 also keeps them
 * across restarts). The farm keeps nothing. The switch made for it (`conversation-spill-mib`) was dropped by `--set` with a warning until 0.2.48; 0.2.49
 * passes it, and then the engine says nothing of its disk at all, where `start` wants its word. This one is in the engine's help, from 0.2.45 to 0.2.49: how much of the
 * disk must stay free before the engine writes a conversation there, or saves one. So a petabyte: no disk has it, and the engine writes none (its words: "no SSD tier: the disk is full").
 */
const NO_DISK_MIB = 2 ** 30;

const SAID = Object.fromEntries(require('./capacity/basalt.json').models.map((m) => [m.id, { name: m.name.replace(/ \(.*$/, ''), maker: m.maker, licence: m.licence, terms: m.terms }]));
const HELD = 'In our tests, on a big card held to the size of a small one,';
const PICTURES = 'A picture waits until the answers being written are finished, and the next questions wait for it.';
/**
 * The models Strata serves here, one at a time, under Basalt's names for them (capacity/basalt.json). `dir`: its folder under `models`. `shape`, `packs`: where Strata keeps its
 * engine and what it prepares for it. `mark`: written once its engine is installed. `disk`: what it writes beside the downloads. `args` and `set`: its part of the command.
 * `drops`: what a question may ask that its engine refuses. `speeds`: what one person had on the big card held to each size, the largest first (RESULTS 2027-01-02 and, for Qwen4 on 12 GB, 2026-12-31),
 * for Get started, which offers no model where it was `tooSlow`. `places`: how many it starts with, when the card's size does not say. `disks`: what its engine's log says when it keeps no conversation on the disk, and when it does.
 */
const LIBRARY = [
    {
        id: 'qwen4-35b-a3b', dir: '', files: FILES, engine: ENGINE, shape: 'q4_lite', packs: /^qwen4-35b-a3b/, mark: MARK,
        disk: 8e9,             // the two programs unpacked (0.4 and 1.2 GB) and what it prepares from the model at its first start (6.4 GB, measured)
        ramGb: 60, sold: 64, holds: 'Strata keeps it there (33 to 42 GB in our tests)', maxSeats: MAX_SEATS,   // 60: a computer sold with 64 GB says 63 or 64
        about: `${HELD} it answered 2.5 to 5 times faster than Ollama, with answers as good.`,
        takes: 'It keeps 33 to 42 GB in the computer\'s memory while it serves.',
        speeds: [{ gb: 16, tok: '186 to 241', real: 'about 120 on a real one, an RTX 4080 SUPER' }, { gb: 12, tok: '151 to 180' }, { gb: 8, tok: '56 to 61' }],
        args: ['--ple', 'q4', '--drafting', 'mtp'],
        // How long a piece of a question its engine reads at once: the engine's own choice. From 0.2.48 on it is fixed at 4,096 for two chats or more, 1,536 where that does not
        // fit, and eight people on a card of 12 GB waited 38 s for a word instead of 13 (RESULTS 2027-01-01).
        set: ['--set', `session-min-free-mib=${NO_DISK_MIB}`, '--set', 'prefill=auto'],
        disks: { off: /conversation cache: no SSD tier/, on: /conversation cache: SSD tier in / },
    },
    {
        // Its engine puts a long conversation that fits neither the card nor the memory in a file (nck*.tmp, gone when it ends) unless NCX_KV_SSD_SPILL=0 (strataEnv). It says at
        // its start whether it may, and then that it is ready: both read in its source, 0.2.48 and 0.2.49.
        id: 'mistral-5-nano', dir: 'mistral-5-nano', files: NANO_FILES, engine: NANO_ENGINE, shape: 'nemochonk', packs: /^nemochonk-/, made: ['tokenizer-serve'], mark: `${MARK}-mistral-5-nano`,
        disk: 2e9,
        ramGb: 60, sold: 64, holds: 'Strata keeps it there (34 to 36 GB in our tests)', maxSeats: 4,
        about: `Mistral's general model. ${HELD} it wrote for one person 67 to 84 tokens a second on 24 GB, 29 to 41 on 12 and 15 to 30 on 8, where Qwen4 writes 56 to 61.`,
        takes: `It keeps 34 to 36 GB in the computer's memory while it serves, and up to 8 GB more of earlier conversations when it is set for one person at once. A picture takes about 30 seconds to read on a card of 8 or 12 GB. ${PICTURES}`,
        speeds: [{ gb: 24, tok: '67 to 84' }, { gb: 16, tok: '68 to 82' }, { gb: 12, tok: '29 to 41', also: 'A picture takes about 30 seconds.' },
            { gb: 8, tok: '15 to 30', also: 'A page of new text waits 5 seconds for a first word, a picture takes about 30.' }],
        args: ['--mtp', 'off'], set: [],
        // What a person can set in a chat's controls and its engine refuses a question for (nemochonk_kind.refuse, 0.2.49): left out by LiteLLM. It refuses `logprobs` too, which only a program asks: that
        // one keeps its refusal, for an answer without them would not be what it asked.
        drops: ['presence_penalty', 'frequency_penalty', 'repetition_penalty', 'logit_bias'],
        disks: { off: /\[ncx\] READY:/, on: /SSD spill ON|pinned RAM\+SSD/ },
    },
    {
        // Its engine would put what the memory cannot hold of the conversations in a folder: 0 is its word for none, and its `ready` line says so. The pictures it has read could go to another, which nothing asks for.
        id: 'muse-glimmer-1.5-30b', dir: 'muse-glimmer-1.5-30b', files: GLIMMER_FILES, engine: GLIMMER_ENGINE, shape: 'glimmer', packs: /^glimmer-/, mark: `${MARK}-muse-glimmer-1.5-30b`,
        disk: 2e9,
        // 30: its makers say 16 GB for the program alone; Windows and the farm need theirs. Measured: 3 to 9 GB in memory, and 14 to 24 counted against Windows' limit.
        ramGb: 30, sold: 32, holds: 'Strata keeps there what the card cannot hold', maxSeats: MAX_SEATS,
        about: `Meta's model for code. ${HELD} it wrote for one person about 40 tokens a second on 16 and 24 GB, and 34 on 12 (set for two people), where a page of text waits 7 seconds for a first word; Qwen4 writes about five times faster there. Set for four people on 12 GB, each had 3 to 8, and one alone 7 to 10. On 8 GB a short question took 37 seconds.`,
        takes: `It takes all the graphics memory your plugins leave: on a small card, turn off the ones you do not need. On a card under 16 GB, a part of it works from the computer's memory. On one of 24 GB, document reading keeps 9 GB: it then has what a card of 12 to 16 gives it. ${PICTURES}`,
        speeds: [{ gb: 24, tok: '42' }, { gb: 16, tok: '39' }, { gb: 12, tok: '34', also: 'A page of new text waits 7 seconds for a first word.' }],
        tooSlow: 'On a big card held to 8 GB, a short question took 37 seconds.',
        places: 2,             // on 24 GB document reading leaves it 15, and set for four on 12 GB one person alone had 7 to 10 tokens a second
        args: ['--mtp', 'off'], set: ['--set', 'kv-spill-dir=0'], readerMib: 3700, readerFrom: 18,   // whole on the card it holds 12.5 GB for two people, before its reader and what is left free (2027-01-02)
        disks: { off: /\[glimmer\] ready: [^\n]*spill=0\)/, on: /\[glimmer\] ready: [^\n]*spill=[1-9]|image disk cache: / },
    },
].map((m) => ({ ...SAID[m.id], ...m, label: `${SAID[m.id].name} · Strata` }));
const QWEN4 = LIBRARY[0];
/** PURE: the model a farm's `external.strata` block serves. A block of before the three says none: Qwen4. */
const modelOf = (s) => LIBRARY.find((m) => s && m.id === s.model) || QWEN4;
const sum = (files) => files.reduce((n, f) => n + f.bytes, 0);

const sizeOf = (p) => { try { return fs.statSync(p).size; } catch { return -1; } };
const modelsDir = (root, m) => path.join(root, 'models', m.dir);
const fileOf = (root, m) => path.join(modelsDir(root, m), m.files[0].file);
/** Whether this farm's setup put the model in `root`, whole. */
const installed = (root, m) => fs.existsSync(path.join(root, m.mark)) && !halfWay(root, m) && m.files.every((f) => sizeOf(path.join(modelsDir(root, m), f.file)) === f.bytes);
/** What is left to download to serve it from `root`, in bytes. */
const missingBytes = (root, m) => (fs.existsSync(python(root)) && !outdated(root) ? 0 : CONTROL.bytes) + (engineDue(root, m) ? m.engine.bytes : 0) + sum(m.files.filter((f) => sizeOf(path.join(modelsDir(root, m), f.file)) !== f.bytes));
const readMark = (root, m) => { try { return fs.readFileSync(path.join(root, m.mark), 'utf8').trim(); } catch { return null; } };   // the version of its engine, or null: none
const engineDue = (root, m) => { const v = readMark(root, m); return v === null || (v !== '' && v !== m.engine.version); };
/** A Strata set up by an older farm: it goes on serving the model it has, and is brought up to date when another is added. */
function outdated(root) {
    try { const v = fs.readFileSync(path.join(root, 'app', 'VERSION'), 'utf8').trim(); return /^\d/.test(v) && !atLeast(v, VERSION); } catch { return false; }
}

/** An update cut short, which a new download finishes: its program is gone, or is this farm's with the engine of before still under `m`. */
const halfWay = (root, m) => !fs.existsSync(python(root)) || (!outdated(root) && engineDue(root, m) && readMark(root, m) !== null);
/** Whether a download replaces a part of what is there: Strata is not started meanwhile (up.js). */
const behind = (root) => outdated(root) || LIBRARY.some((m) => readMark(root, m) !== null && engineDue(root, m));

/** PURE: what an engine's log says of that folder: 'off', 'on', or null when it says nothing. Said on once, it is on. */
const diskTier = (log, m = QWEN4) => (m.disks.on.test(log) ? 'on' : m.disks.off.test(log) ? 'off' : null);

/** How long its engines' logs are (one for each context length, each added to at every start): path → bytes, or null when that can't be read. */
function engineLogs(root) {
    const dir = path.join(root, 'local', 'Strata', 'launch');
    try { return !fs.existsSync(dir) ? {} : Object.fromEntries(fs.readdirSync(dir).filter((n) => n.endsWith('.engine.log')).map((n) => [path.join(dir, n), fs.statSync(path.join(dir, n)).size])); } catch { return null; }
}

/** What they say since `before` (engineLogs, asked before the start): '' when it can't be read, which the caller takes as a no. */
function newLog(root, before) {
    const now = before && engineLogs(root);
    try {
        return Object.entries(now || {}).map(([p, size]) => {
            const from = before[p] <= size ? before[p] : 0;   // shorter than it was: begun again
            const fd = fs.openSync(p, 'r'); const b = Buffer.alloc(size - from);
            try { fs.readSync(fd, b, 0, b.length, from); } finally { fs.closeSync(fd); }
            return b.toString('utf8');
        }).join('\n');
    } catch { return ''; }
}

/** PURE: `strata launch`'s arguments for the external engine `ex` (its `strata` block set), as they were tried. */
function launchArgs(ex, { reserveMib = 0, reader = ex.vision ? 'on' : 'off', cards = 1 } = {}) {
    const { root, port } = ex.strata; const m = modelOf(ex.strata);
    return [
        path.join(root, 'app', 'strata.py'), 'launch',
        '--model-path', fileOf(root, m), '--data-dir', path.join(root, 'data'),
        '--no-tui', '--yes', '--restart',
        '--parallel', String(Math.min(m.maxSeats, Math.max(1, ex.parallel))), '--context', String(ex.contextLength),
        '--vision', reader, ...m.args, '--tune', 'skip',
        '--access', 'local', '--no-api-key', '--port', String(port),
        ...(reserveMib > 0 ? ['--vram-reserve-mib', String(Math.round(reserveMib))] : []),
        // With two NVIDIA cards it may share a model between them: what it must leave free is then counted from the wrong card, and its engine says nothing of its disk (generate.cpp, 0.2.49),
        // where `start` wants its word. So on the one the farm has measured (systemInfo.js). Read in its source: no computer with two cards here.
        ...(cards > 1 ? ['--gpu', '0'] : []),
        ...m.set,
        // It names what it saves of a start from the build and the context alone, and the two others are the same build (GSQ-RCO-IQ3_XXS): it would refuse the second.
        ...(m === QWEN4 ? [] : ['--save-preset', m.id]),
    ];
}

/** Run one of its commands. `onLine` gets each line it prints, `onChild` its process. → {code, tail} (its last lines). */
function command(root, args, { onLine = () => {}, onChild = () => {}, timeoutMs = 200000, env = process.env } = {}) {
    return new Promise((resolve) => {
        const tail = [];
        let rest = '';
        const add = (d) => {
            const lines = (rest + d.toString('utf8')).split(/\r?\n|\r/);
            rest = lines.pop();
            for (const l of lines.map((x) => x.trim()).filter(Boolean)) { tail.push(l); if (tail.length > 40) tail.shift(); onLine(l); }
        };
        let child;
        try { child = spawn(python(root), args, { cwd: path.join(root, 'app'), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: strataEnv(root, env) }); } catch (e) { return resolve({ code: -1, tail: [e.message] }); }
        onChild(child);
        let timer = null;
        const done = (code) => { clearTimeout(timer); if (rest.trim()) tail.push(rest.trim()); resolve({ code, tail }); };
        timer = setTimeout(() => { tail.push(`it did not finish in ${Math.round(timeoutMs / 60000)} minutes`); child.kill(); }, timeoutMs);
        child.stdout.on('data', add);
        child.stderr.on('data', add);
        child.on('error', (e) => { tail.push(e.message); done(-1); });
        // Not 'close' alone: the server it leaves running may hold its pipes. What was still in them comes within a moment.
        child.on('close', (code) => done(code == null ? -1 : code));
        child.on('exit', (code) => setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); done(code == null ? -1 : code); }, 500));
    });
}

function getJson(url, timeoutMs) {
    return new Promise((resolve) => {
        const req = http.get(url, { timeout: timeoutMs }, (res) => {
            let b = '';
            res.on('data', (c) => { b += c; });
            res.on('end', () => { try { resolve(JSON.parse(b)); } catch { resolve(null); } });
            res.on('close', () => resolve(null));
        });
        req.on('timeout', () => req.destroy());
        req.on('error', () => resolve(null));
    });
}

/** Whether Strata answers on its port, its model loaded. */
async function healthy(s, timeoutMs = 3000) {
    const j = await getJson(`http://127.0.0.1:${s.port}/health`, timeoutMs);
    return !!(j && j.service === 'strata' && j.loaded === true);
}

function emptyTmp(root) {
    const dir = tmpOf(root);
    try { removeTree(dir); } catch { /* a file still held: the next stop empties it */ }
    // An engine stuck for a minute writes what its threads hold in memory beside the program, for a report to its maker: pieces of a chat may be in it.
    const app = path.join(root, 'app');
    try { for (const n of fs.readdirSync(app)) if (/^strata-stall-\d+\.dmp$/.test(n)) fs.unlinkSync(path.join(app, n)); } catch { /* not installed, or still held: the next one */ }
    return dir;
}

let starting = null;   // the start command while it runs: a stop meanwhile ends it first, with what it started

/** Start it (a Strata already there is replaced) and wait until its model answers. → {ok, model} | {ok: false, message}. */
async function start(ex, { reserveMib, reader, cards, onLine = () => {} } = {}) {
    const { root } = ex.strata; const m = modelOf(ex.strata);
    if (!fs.existsSync(python(root))) return { ok: false, message: `Strata's program is not in ${root}: an update of it was cut short, or its folder was emptied. Press Download beside ${m.name}: it puts back what is missing.` };
    if (!fs.existsSync(fileOf(root, m))) return { ok: false, message: `Strata's model, ${m.name}, is not in ${root}: press Remove Strata, then set it up again.` };
    fs.mkdirSync(emptyTmp(root), { recursive: true });
    const before = engineLogs(root);
    // 20 minutes: the first start checks 35 GB of files and prepares 6 GB from them (141 s on a fast disk; the next ones 36 to 55 s).
    const r = await command(root, launchArgs(ex, { reserveMib, reader, cards }), { onLine, onChild: (c) => { starting = c; }, timeoutMs: 20 * 60000 });
    starting = null;
    let kept = '';
    if (r.code === 0 && await healthy(ex.strata, 10000)) {
        const l = await getJson(`${baseUrlOf(ex.strata)}/models`, 10000);
        const id = l && Array.isArray(l.data) && l.data[0] && l.data[0].id;
        // The farm keeps no conversation: it serves only with an engine that says so itself. Silence is a no (but Nano's says only that it is ready: LIBRARY).
        if (id && diskTier(newLog(root, before), m) === 'off') return { ok: true, model: id };
        if (id) kept = 'Strata was stopped: its engine did not say that it keeps no conversation on the disk, and this farm keeps none.';
    }
    await stop(ex.strata);
    if (kept) return { ok: false, message: kept };
    return { ok: false, message: `Strata did not start${r.tail.length ? `: ${r.tail.slice(-4).join(' · ').replace(/\.$/, '')}` : ''}.` };
}

/** Stop it, by its own command: it answers for the processes it started, and only those of the farm's folder. */
async function stop(s) {
    if (starting) { const c = starting; starting = null; await killTree(c.pid); }
    const r = fs.existsSync(python(s.root)) ? await command(s.root, [path.join(s.root, 'app', 'strata.py'), 'launch', '--stop']) : { code: 0, tail: [] };
    emptyTmp(s.root);
    if (r.code === 0 && !(await healthy(s, 1000))) return { ok: true };
    return { ok: false, error: `Strata did not stop${r.tail.length ? `: ${r.tail.slice(-2).join(' · ').replace(/\.$/, '')}` : ''}.` };
}

/** Delete a folder without following a link or a junction out of it (Electron's rmSync does). */
function removeTree(p) {
    let folder;
    try { folder = fs.lstatSync(p).isDirectory(); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
    if (folder) for (const n of fs.readdirSync(p)) removeTree(path.join(p, n));
    try { if (folder) fs.rmdirSync(p); else fs.unlinkSync(p); } catch (e) {
        if (e.code === 'ENOENT') return;
        if (!folder) fs.chmodSync(p, 0o666);   // a read-only file (Windows)
        if (folder) fs.rmdirSync(p); else fs.unlinkSync(p);
    }
}

// All the setup and Strata itself make in the farm's folder, beside the models.
const MADE = ['app', 'app.part', 'app.old', 'data', 'home', 'local', 'roaming', 'tmp'];

/** Delete one model from `root`: its files, its engine and what Strata prepared for it. The others stay. The mark first: a removal cut short never leaves it beside an engine half gone. */
function removeModel(root, m) {
    removeTree(path.join(root, m.mark));
    for (const n of [...m.files.map((f) => f.file), ...(m.made || [])]) removeTree(path.join(modelsDir(root, m), n));
    for (const d of ['tokenizer', '']) { try { fs.rmdirSync(path.join(modelsDir(root, m), d)); } catch { /* it holds something else, or is gone */ } }
    const packs = path.join(root, 'data', 'packs');
    try { for (const n of fs.readdirSync(packs)) if (m.packs.test(n)) removeTree(path.join(packs, n)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    removeTree(path.join(root, 'local', 'Strata', 'components', 'shapes', m.shape));
}

/**
 * Remove Strata's files from `root`: only what the setup made there, and only where it did (its mark), for `root` comes
 * from a file a person can write and the folder may hold something of theirs. → the sentence that says what stays, or ''.
 */
function removeFiles(root) {
    if (!fs.existsSync(root)) return '';
    if (!LIBRARY.some((m) => fs.existsSync(path.join(root, m.mark)))) return ` Its files stay in ${root}: this farm's setup did not put them there.`;
    emptyTmp(root);
    for (const m of LIBRARY) removeModel(root, m);
    for (const n of MADE) removeTree(path.join(root, n));
    // Its engine makes that folder for conversations even with nothing to put there: beside the nearest folder named `models` above, when there is one (D:/models/strata: D:/conversation-spill).
    for (let d = path.resolve(root); d !== path.dirname(d); d = path.dirname(d)) if (path.basename(d).toLowerCase() === 'models') { try { fs.rmdirSync(path.join(path.dirname(d), 'conversation-spill')); } catch { /* none, or not empty: not ours */ } break; }
    for (const d of ['models', '']) { try { fs.rmdirSync(path.join(root, d)); } catch { /* it holds something else, or is gone */ } }
    return fs.existsSync(root) ? ` The folder ${root} stays: it holds something Strata did not make.` : '';
}

/**
 * The setup of a model, in the download slot: Strata's program if it is not there, the model's engine and its files, each checked. Beside a model that serves, which
 * nothing here touches. `deps`: download (ollama.js downloadGguf), extract (llamacpp.js), sha256File and freeBytes
 * (storage.js), ensurePack (basaltSetup.js), serving() (the model Strata runs now, else false; asked again before anything there is replaced), ready() (its program and engines are in place: only the model's files are left), say(text, pct). Uses no graphics memory but for the seconds Strata tries an engine it installs.
 * Returns the `external` block. ponytail: a dropped download starts that file over, as Basalt's.
 */
async function setup({ hw, root, keepFree, platform, arch, model = QWEN4 }, { download, extract, sha256File, freeBytes, ensurePack, serving = () => false, ready = () => {}, say = () => {}, heldMs = 15000 }) {
    const why = whyNot(hw, platform, arch, model);
    if (why) throw new Error(why);
    const old = outdated(root);
    // The newer model's engine wants this program, and neither a program nor an engine that serves can be replaced.
    const notUnder = (used) => { if (used) throw new Error(`${model.name} needs Strata ${VERSION}, and this farm serves with an older one. Switch to another engine first, then download it again: Strata is brought up to date with it.`); };
    const engineUsed = (m) => { const on = serving(); return readMark(root, m) !== null && (on === true || on === m); };
    notUnder((old && serving()) || (engineDue(root, model) && engineUsed(model)));
    const models = modelsDir(root, model);
    const need = missingBytes(root, model) + model.disk + keepFree;
    const free = await freeBytes(root);
    if (free != null && free < need) throw new Error(`${model === QWEN4 ? 'Strata' : model.name} needs ${Math.ceil(need / 1e9)} GB free in ${root}, and ${Math.floor(free / 1e9)} GB are. Free some room (or choose another folder in Model storage), then set it up again.`);
    for (const f of model.files) fs.mkdirSync(path.dirname(path.join(models, f.file)), { recursive: true });

    // A name that is not found, a door that stays shut: in words, and nothing was replaced yet.
    const online = async (job) => { try { return await job(); } catch (e) { const c = (e && (e.code || (e.cause && e.cause.code))) || ''; if (!/^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|ECONNRESET|UND_ERR_CONNECT_TIMEOUT)$/.test(c)) throw e; throw new Error(`The download could not reach the internet (${c}${e.hostname ? `, ${e.hostname}` : ''}). Check this computer's connection, then press the button again. What was already here still works.`); } };
    const fetch = async (a, what) => {
        say(`downloading ${what} (${Math.round(a.bytes / 1e6)} MB)`, 0);
        const got = await online(() => download(a.url, (pct) => say(`downloading ${what} (${Math.round(a.bytes / 1e6)} MB)`, pct)));
        if ((await sha256File(got.path)) === a.sha256) return got.path;
        fs.rmSync(got.path, { force: true });
        throw new Error(`${a.file} is not the file the farm knows (its checksum differs). It was deleted; set Strata up again.`);
    };
    if (old || !fs.existsSync(python(root))) {
        const zip = await fetch(CONTROL, 'Strata');
        say('unpacking Strata', null);
        const part = path.join(root, 'app.part');
        removeTree(part);
        await extract(zip, part);
        // The one before is put aside in one move, whole or not at all: for a moment after a stop, Strata's own programs still hold their files (seen on 2027-01-02), and a folder
        // half deleted starts nothing.
        const app = path.join(root, 'app'); const aside = path.join(root, 'app.old');
        removeTree(aside);
        for (const until = Date.now() + heldMs; fs.existsSync(app);) {
            if (serving()) { removeTree(part); fs.rmSync(zip, { force: true }); notUnder(true); }
            try { fs.renameSync(app, aside); } catch (e) {
                if (Date.now() > until) throw new Error(`Strata's program in ${root} is still in use (${e.code}), so it was not replaced. Wait a minute, then download again.`);
                await new Promise((r) => setTimeout(r, 250));
            }
        }
        // The new one in its place. A file still held (an antivirus reads it) is waited for too; and if it never comes free, the one before goes back.
        for (const until = Date.now() + heldMs; !fs.existsSync(app);) {
            try { fs.renameSync(part, app); } catch (e) {
                if (Date.now() <= until) { await new Promise((r) => setTimeout(r, 250)); continue; }
                let back = false; try { fs.renameSync(aside, app); back = true; } catch { /* there was none, or it is held too: Download again puts one there */ }
                throw new Error(`Strata's new program could not be put in ${root}: a file of it is in use (${e.code}). ${back ? 'The one before is back.' : 'Strata cannot start until this is done.'} Wait a minute, then download again.`);
            }
        }
        try { removeTree(aside); } catch { /* still held: gone with the next update, or with Remove */ }
        fs.rmSync(zip, { force: true });
        if (!fs.existsSync(python(root))) throw new Error('Strata\'s archive did not hold its program.');
    }
    // This model's engine; and, after an older Strata, those of the models already here.
    for (const m of LIBRARY.filter((x) => engineDue(root, x) && (x === model || (readMark(root, x) !== null && !serving())))) {
        const tgz = await fetch(m.engine, `its engine for ${m.name}`);
        if (engineUsed(m)) { fs.rmSync(tgz, { force: true }); notUnder(true); }
        say('installing its engine', null);
        fs.mkdirSync(tmpOf(root), { recursive: true });   // not emptied: a model that serves may be reading a picture there
        // Its own installer, from the file just checked: it checks the maker's signature and each file inside again.
        const r = await command(root, [path.join(root, 'app', 'strata.py'), 'components', 'install-file', tgz], { timeoutMs: 10 * 60000 });
        fs.rmSync(tgz, { force: true });
        if (r.code !== 0) throw new Error(`Strata's engine did not install: ${r.tail.slice(-3).join(' · ')}`);
        fs.writeFileSync(path.join(root, m.mark), `${m.engine.version}\n`);
    }
    ready();
    // The small ones without a word each ("0 GB", "a few minutes"): said once.
    for (const f of model.files) {
        const big = f.bytes > 5e8;
        if (!big) say('downloading and checking its small files', null);
        await online(() => ensurePack(f, models, { download, sha256File, freeBytes: null, say: big ? say : () => {} }));
    }
    return blockFor(hw, root, model);
}

module.exports = {
    VERSION, CONTROL, LIBRARY, QWEN4, modelOf, installed, halfWay, behind, missingBytes, outdated, removeModel, MAX_SEATS, WINDOW, WINDOWS, ROOM, PORT, NEEDS, FOR_WHOM,
    atLeast, whyNot, seatsFor, maxSeatsFor, blockFor, sizeText, settingsPatch, onFile, setupDir, baseUrlOf, tmpOf, strataEnv, cardPlan, fillsCard, pluginsGib, mostLeft, readsOffCard, leaveView, launchArgs, diskTier, command, healthy, start, stop, removeTree, removeFiles, setup,
};
