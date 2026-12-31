// Shared types for the Farm app's main process + the renderer IPC contract.

// One phase of the first-run setup, as shown in the wizard checklist.
export type SetupPhaseId = 'runtime' | 'farm' | 'deps' | 'model' | 'launch';
export type PhaseStatus = 'pending' | 'active' | 'done' | 'error';

export interface SetupPhase {
    id: SetupPhaseId;
    label: string;
    status: PhaseStatus;
    detail?: string;          // sub-status line (e.g. "Downloading Python… 40 MB / 60 MB")
    percent?: number;         // 0–100 for the two big downloads (runtime + model)
}

// A model the first screen offers (installer.ts scanSetup; the table and its sentences: farm/src/firstModel.js).
export interface SetupChoice {
    id: string;               // its Ollama tag
    name: string;
    gb: number | null;        // its download, null when not known (a farm's own model outside the table)
    line: string;             // why it suits this computer, or what choosing it means
    reader: { id: string; name: string; gb: number | null } | null;   // a second model, which reads scanned pages
    size: string;             // `gb` in words ('' when not known)
    downloadGb: number;       // all that is still to download with it: models and programs
    download: string;         // the same, in a sentence
    short: string | null;     // too little room on the disk: the sentence that says so
}
export interface SetupScan {
    computer: string;         // this computer in one line
    choices: SetupChoice[];   // the one that suits it first, or the smallest (`small`)
    small: boolean;           // Basalt or Strata can run a stronger one here: the panel offers it next, under Get started
    kept: boolean;            // the first one is this farm's own model, from before
    chosen: string;           // the id shown first: choices[0]'s, or the model of a setup that did not finish
}

// A single setup-progress push to the renderer: the full phase list + an optional
// appended log line. The renderer renders the checklist and appends to the log.
export interface SetupProgress {
    phases: SetupPhase[];
    log?: string;             // a line to append to the collapsible install log
    installed?: boolean;      // true once every phase is done (renderer switches to the running screen)
    error?: string;           // set when a phase failed (renderer shows Retry)
}

// The managed `lol up` farm process lifecycle.
export type FarmStatus = 'idle' | 'starting' | 'ready' | 'restarting' | 'stopping' | 'stopped' | 'error';

export interface FarmState {
    status: FarmStatus;
    adminUrl: string | null;     // http://127.0.0.1:<httpPort>/lol/admin once ready
    selfUrl: string | null;      // http://127.0.0.1:<httpPort>/lol/self (health)
    lanUrls: string[];           // the LAN addresses clients reach the OpenAI proxy at
    message?: string;            // human-readable detail (esp. on error)
}

// Download progress for the runtime pieces (Python / Ollama) + the model pull.
export interface DownloadProgress {
    phase: 'check' | 'download' | 'extract' | 'done' | 'error';
    what?: string;               // "python" | "ollama" | "gemma4:12b"
    receivedMB?: number;
    totalMB?: number;
    percent?: number;
    message?: string;
}

export interface FarmSettings {
    installed: boolean;            // first-run setup completed → skip the wizard
    setupModel: string | null;     // the model a setup not finished yet is installing; null once it is
    farmCodeVersion: string | null; // app version whose farm code is in userData/farm (re-copy on update)
    adminToken: string | null;     // the pinned admin token written into lol.config.json
    dataDir: string | null;        // reserved: a custom farm data folder (null => userData/farm)
    theme: 'dark' | 'light' | 'system';
    launchAtLogin: boolean;
    autoUpdate: boolean;
    // Seeds ollama.contextLength when the farm config is FIRST written. After that the
    // farm panel owns the context window (and routes it to whichever engine is serving),
    // so this is not re-applied on later boots — doing so used to overwrite the panel.
    // 'auto' (the default since the gemma4-on-Ollama default): the farm probes the
    // largest window that stays fully in VRAM and caches the verdict per box.
    contextLength: number | 'auto';
    // Share this farm's compute with the LAN. OFF by default = fully private: the
    // proxy, discovery and the plugins (web search, OCR, voice) bind 127.0.0.1 only
    // and the beacon is off, so no other machine can reach or use it (even by
    // direct IP / subnet scan). ON = bind
    // 0.0.0.0 + advertise as a compute box for other clients.
    shareWithNetwork: boolean;
}
