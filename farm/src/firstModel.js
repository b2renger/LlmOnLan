// The model a first setup picks for the computer it runs on (docs/plans/FIRST_SETUP_PLAN.md): one table, one function,
// and the sentences the setup screen shows. The Farm app requires this file from the farm it ships, before anything is
// installed: no dependency. Every model here reads pictures; one that cannot is never picked. `gb`: what Ollama's
// registry said on 2026-12-30. `check`: the 28 questions of our quality check on Ollama, thinking off (docs/spike/RESULTS.md),
// null until we have run them; Qwen4's and the 26B's: 2026-12-04; the 12B's and the E4B's: 2026-12-30; on the RTX PRO 6000.
// Why 12 and not 10 for the 12B: held to 12 GB, with 2 places of 32,768 tokens, it takes 11.0 GB (2026-12-30). A Mac of
// 16 GB counts for 10: it gets the E4B, 5.7 GB with 2 places of 16,384, and the same 27 of 28.
const MODELS = [   // the biggest first; `from`: the graphics memory, in GB, a model is picked from
    { id: 'qwen4:35b-a3b', name: 'Qwen4 35B', gb: 37, from: 48, check: 27 },
    { id: 'gemma4:26b', name: 'Gemma 4 26B', gb: 18.7, from: 24, check: 28 },
    { id: 'gemma4:12b', name: 'Gemma 4 12B', gb: 8, from: 12, check: 27 },
    { id: 'gemma4:e4b', name: 'Gemma 4 E4B', gb: 6.6, from: 0, check: 27 },
];
// What reads scanned pages beside vLLM, Basalt and llama.cpp (config.js `preinstall`). A computer that gets the 12B or
// the E4B runs none of them for a class: its own model reads the pages, and nothing else is downloaded.
const READER = MODELS[2];
const readerFor = (m) => (m.from > READER.from ? READER : null);

// The memory a model may use. A card's own; two thirds of a memory the graphics share with everything else (a Mac, a
// DGX Spark); none without an NVIDIA card (systemInfo.js reads nvidia-smi only, so an AMD or Intel card counts as none).
function memoryOf({ vramGb = 0, ramGb = 0, unified = false, platform = process.platform, arch = process.arch } = {}) {
    const mac = platform === 'darwin' && arch === 'arm64';
    if (mac || unified) return { kind: 'shared', gb: Math.floor(ramGb * 2 / 3) };
    return vramGb > 0 ? { kind: 'card', gb: vramGb } : { kind: 'none', gb: 0 };
}

const chooseFirstModel = (hw) => { const { gb } = memoryOf(hw); return MODELS.find((m) => gb >= m.from); };

const checked = (m) => (m.check == null ? 'We have not measured it yet.' : `${m.check} of 28 right on our quality check.`);

// One honest sentence for `m` on this computer: why it is picked, or what choosing it instead means.
function lineFor(m, picked, kind) {
    if (m === picked) {
        const fits = { card: "It fits in this card's memory.", shared: "It fits in this computer's memory.", none: 'With no NVIDIA card found, expect it to run on the processor, slowly.' }[kind];
        return `It reads pictures. ${m.from ? fits : kind === 'none' ? `The smallest of the four. ${fits}` : 'The smallest of the four.'} ${checked(m)}`;
    }
    if (MODELS.indexOf(m) > MODELS.indexOf(picked)) return `Smaller, quicker to download. ${checked(m)}`;
    const slow = { card: 'Too big for this card: a part of it would run on the processor, and it would answer slowly.',
        shared: "Too big for this computer's memory: it would answer very slowly, or not start.",
        none: 'It would run on the processor and answer very slowly.' }[kind];
    return `${slow} ${checked(m)}`;
}

// The same where Basalt or Strata can run one of the panel's three starts (starts.js anyStart; STARTING_PRESETS_PLAN, the
// owner 2026-12-31): the smallest first, for the panel offers a bigger one next. The others stay to be chosen.
const SMALLEST = MODELS[MODELS.length - 1];
function lineToStart(m, suits, kind) {
    if (m === SMALLEST) return `The smallest of the four, to start quickly. It reads pictures. ${checked(m)} This computer can run a stronger one, with an engine made for its card: the farm's panel offers it next, under Get started.`;
    return MODELS.indexOf(m) < MODELS.indexOf(suits) ? lineFor(m, suits, kind) : `It fits in this ${kind === 'card' ? "card's" : "computer's"} memory. ${checked(m)}`;
}

// The setup screen's choices, the picked one first. `hw`: systemInfo.js detectHardware's, plus the platform and arch.
function firstChoices(hw, { small = false } = {}) {
    const memory = memoryOf(hw);
    const suits = chooseFirstModel(hw);
    const picked = small ? SMALLEST : suits;
    const row = (m) => ({ id: m.id, name: m.name, gb: m.gb, reader: readerFor(m), line: (small ? lineToStart : lineFor)(m, suits, memory.kind) });
    return { memory, choices: [picked, ...MODELS.filter((m) => m !== picked)].map(row) };
}

// The computer in one line. `cpu`: its processor's name (a Mac's chip); `freeGb`: free where the models go, null unknown.
function computerText(hw, { cpu = 'This computer', freeGb = null } = {}) {
    const { kind, gb } = memoryOf(hw);
    const card = hw.gpu && hw.gpu !== 'Unknown GPU' ? hw.gpu : null;
    const disk = freeGb == null ? '' : `, ${Math.floor(freeGb)} GB free on disk`;
    if (kind === 'shared') return `${card || cpu}, ${hw.ramGb} GB of memory shared with the graphics (${gb} GB counted for the model)${disk}.`;
    if (kind === 'card') return `${card}, ${gb} GB of graphics memory, ${hw.ramGb} GB of memory${disk}.`;
    return `No NVIDIA card found (the memory of an AMD or Intel card is not read), ${hw.ramGb} GB of memory${disk}.`;
}

module.exports = { MODELS, READER, memoryOf, chooseFirstModel, readerFor, firstChoices, computerText };
