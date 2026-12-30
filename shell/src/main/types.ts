// Shared types for the shell's main process + the renderer IPC contract.

// The discovery snapshot a farm advertises (UDP beacon / GET /lol/self). The contract is
// farm/contract/snapshot.schema.json: only its required fields are non-optional here, because
// clients meet farms of every age (test/chat/unit/farm-contract.test.mjs reads them).
export interface FarmSnapshot {
    v: number;
    id: string;
    name: string;
    proxyPort: number;
    httpPort?: number;       // admin/discovery HTTP port → the /lol/admin page lives here
    ips?: string[];
    endpoint?: string;       // http://<ip>:<proxyPort>
    openaiBaseUrl: string;   // http://<ip>:<proxyPort>/v1  — exactly what OWUI wants
    requiresKey: boolean;
    // catalog, plain: which model the farm says the name is (MODEL_LABELS_PLAN); absent from a farm before it.
    models: { id: string; default?: boolean; underlying?: string; catalog?: string; plain?: boolean }[];
    healthy: boolean;
    version?: string;
    health?: {
        proxyUp: boolean | null;
        hostsUp: number | null;
        hostsTotal: number | null;
        loaded: string[];
    };
    // Static hardware (M6) — null on a farm running an older build.
    host?: { gpu: string; vramGb: number; ramGb: number; cpuCores: number } | null;
    // Live usage (M6) — GPU util + VRAM + loaded models.
    usage?: {
        gpuUtil: number | null;
        vramUsedGb: number | null;
        vramTotalGb: number | null;
        loaded: string[];
        clients?: number | null;   // desktop clients heartbeating this farm (absent on older farms)
    };
    // Coordinator mode — this farm aggregates LAN peers into one balanced proxy,
    // so clients prefer it over the individual box-farms. Absent on a plain farm.
    coordinator?: boolean;
    deployments?: number | null;   // balanced backends behind the endpoint (hosts + peers)
    // Shared SearXNG on the farm box (null/absent when off) — the client points
    // OWUI's web search at it, so every client gets search with zero setup.
    searxngUrl?: string | null;
    // Shared Kokoro TTS on the farm box (null/absent when off) — the client points
    // OWUI's AUDIO_TTS_* at it, so every client gets neural voice with zero setup.
    ttsUrl?: string | null;   // already includes /v1 (OWUI's AUDIO_TTS_OPENAI_API_BASE_URL)
    ttsVoice?: string | null;
    ttsModel?: string | null;
    // Shared OCR / document-extraction on the farm box (null/absent when off) — the
    // client points OWUI's CONTENT_EXTRACTION_ENGINE=external + EXTERNAL_DOCUMENT_LOADER_*
    // at it, so every client gets scanned-doc + image OCR with zero setup. `url` is
    // the loader BASE (OWUI appends /process); `key` is the bearer OWUI must send.
    // `key` is null on a farm with a password: the client fetches it from /lol/plugin-keys (index.ts).
    extract?: { url: string; key: string | null; keyId?: string } | null;
    // Document search on the farm (farms after farm-v0.0.43, owner 2026-10-08): Open WebUI's embedding engine. Used only when this
    // client knows `contract` (configBridge EMBEDDING_CONTRACTS); `key` as for extract.
    embed?: { url: string; key: string | null; keyId?: string; model?: string; dims?: number; contract: string } | null;
    // Speech to text on the farm: POST {url}/v1/audio/transcriptions → Open WebUI's AUDIO_STT_* (configBridge). `model`
    // is absent on farm-v0.0.44 and older; `key` as for extract.
    stt?: { url: string; key: string | null; keyId?: string; model?: string } | null;
    // The SVG tracer (farms after farm-v0.0.58, SVG_TRACE_PLAN): POST {url}/trace → the Computer's Trace box; `key` as for extract.
    svg?: { url: string; key: string | null; keyId?: string } | null;
    // Serving engine + context geometry (absent on farms older than farm-v0.0.22).
    // contextPerSlot is what ONE chat can actually hold — the client picks
    // whole-document vs top-k RAG from it (configBridge FULL_CONTEXT_MIN_CTX).
    backend?: { engine?: string; contextLength?: number | null; contextPerSlot?: number | null; slots?: number } | null;
    // The seat gate's numbers (absent on farms older than the gate). `mine` is true when the caller's IP holds a seat:
    // only a unicast /lol/self can say it (the beacon never carries it) — discovery.ts keeps the last unicast answer.
    capacity?: { slots?: number; clients?: number; seatsUsed?: number; seatIdleSec?: number; mine?: boolean } | null;
    // Farm-side plugin state (web search / voice / OCR): { id: {label, runsOn, enabled, healthy} }.
    plugins?: Record<string, { label?: string; runsOn?: string; enabled?: boolean; healthy?: boolean }>;
    // Client-side plugins (e.g. "blender") the farm RECOMMENDS — the client auto-applies
    // what it can run (see applyFarmRecommendations); the farm can't run them itself.
    recommendedClientPlugins?: string[];
    ts?: number;
}

// A farm in the shell's discovered map, annotated with how/when we saw it.
export interface DiscoveredFarm extends FarmSnapshot {
    _source: 'beacon' | 'scan' | 'added';
    _host: string;        // the address we actually reach it at (beacon source / probed host)
    _lastSeen: number;
    _stale: boolean;
}

export type SidecarStatus = 'idle' | 'starting' | 'ready' | 'restarting' | 'stopped' | 'error';

export interface SidecarState {
    status: SidecarStatus;
    url: string | null;        // http://127.0.0.1:<port> once ready
    dataDir: string;
    endpoint: string | null;   // the farm OpenAI base URL it's pointed at
    message?: string;          // human-readable detail (esp. on error)
    notice?: string;           // said once when this launch is ready (e.g. it started offline)
    repairable?: boolean;      // an error from a database a migration left half-built: the panel offers the repair
}

export interface ScanRange {
    base: string;              // first two octets, e.g. "10.10"
    third: [number, number];
    fourth: [number, number];
}

// Local "assistant tools" server (mcpo wrapping the Blender MCP server) lifecycle.
export type McpoStatus = 'idle' | 'installing' | 'starting' | 'ready' | 'stopped' | 'error';
export interface McpoState {
    status: McpoStatus;
    url: string | null;        // http://127.0.0.1:<port> once ready
    message?: string;          // human-readable detail (install progress / error)
}

export interface ShellSettings {
    clientId: string | null;           // stable per-install id for the farm presence heartbeat (generated once)
    dataDir: string | null;            // null => default per-user app-data path
    theme: 'dark' | 'light' | 'system';
    manualPeers: string[];             // host[:httpPort] entries for broadcast-blocked LANs
    autoScan: boolean;
    scanRange: ScanRange | null;
    selectedFarmId: string | null;     // user's pinned farm choice when several are found
    lastEndpoint: string | null;       // last-known-good openaiBaseUrl (fallback before discovery)
    // Last-known farm context, persisted with lastEndpoint. Seeds the FIRST sidecar
    // boot when the beacon hasn't arrived yet: without it the boot starts OWUI with
    // model/searxng/tts/extract = null, and the first beacon then forces a repoint —
    // a full second OWUI boot on nearly every cold launch (~20-40s of "starting").
    // With it, an unchanged farm makes the repoint a no-op and OWUI boots ONCE.
    lastFarmModel: string | null;
    lastFarmSearxng: string | null;
    lastFarmTts: { url: string; voice: string; model: string } | null;
    lastFarmExtract: { url: string; key: string } | null;
    lastFarmEmbed: { url: string; key: string; contract: string } | null;
    lastFarmStt: { url: string; key: string; model: string } | null;
    lastFarmCtxPerSlot: number | null;
    lastFarmComfyq: boolean;          // the farm's ComfyQ plugin was on → Open WebUI's image engines (OWUI_IMAGE_EDIT_PLAN)
    comfyqMachine: string | null;     // the ComfyQ machine that answered last, "10.10.17.47:3000" (comfyqOwn.ts)
    comfyqThroughFarm?: boolean;      // by hand only: Open WebUI's ComfyQ tool through the farm's relay, as up to v0.2.32
    // Per-farm shared passwords (ComfyQ-style), keyed by farm id — entered once
    // in the farm list, verified against the endpoint before being stored.
    farmKeys: Record<string, string>;
    farmKeyHosts: Record<string, string>; // farm id → the address its password was typed for (farmSelect storedFarmKey)
    knownFarms: Record<string, string>;   // farm id → the address of a farm this client trusts (pickLeastLoaded)
    lastFarmKey: string | null;        // rides with lastEndpoint for the cold-boot seed
    launchAtLogin: boolean;
    autoUpdate: boolean;
    blenderMcp: boolean;               // local Blender assistant-tools server (mcpo) on/off
    blenderMcpUserSet: boolean;        // user toggled Blender explicitly → farm recommendations won't override
    blenderPort: number;               // Blender's MCP extension socket port (BLENDER_MCP_PORT; default 9876)
    twinmotionMcp: boolean;            // Twinmotion's own MCP server as a tool in Open WebUI (TWINMOTION_MCP_PLAN), off by default
    twinmotionPort: number;            // its port, as Twinmotion's Preferences set it (default 8100)
    unrealMcp: boolean;                // the Unreal Editor's own MCP server as a tool in Open WebUI (UNREAL_MCP_PLAN), off by default
    unrealPort: number;                // its port, as the editor's preferences set it (default 8000)
    appsOn: string[];                  // creative apps switched on, by id (appsDoor.ts APPS), none by default (APPS_DOOR_PLAN)
    suggestApps: boolean;              // the chat may know this computer's creative apps and offer one (the owner's yes, 2026-12-29)
    // The main window's session lives in <DATA_DIR>/lol-client (clientData.ts). A Preferences move
    // cannot copy it while Chromium holds it open, so the move is saved here and done at the next
    // launch, before the window opens; cleared once it landed.
    pendingClientMove: { from: string; to: string } | null;
    // True once the one-time import of a v0.1.x profile (the default session under userData) ran,
    // so a later "Start fresh" folder is never filled with that old copy.
    legacyClientDataImported: boolean;
    // A fingerprint of that old copy when it was imported (clientData.legacyStamp; null = none).
    // A later change means an older build wrote LOL Vibe history there that the data folder lacks.
    legacyClientDataStamp: string | null;
    // The Computer's MCP server's bearer (src/main/mcp.ts), made once per install; Open WebUI gets it in
    // TOOL_SERVER_CONNECTIONS. null until the first launch that serves it.
    mcpToken: string | null;
    // Open WebUI's port on this computer, chosen at random once per install (sidecar.ts owuiPortOf; review 2026-12-21
    // M4, the owner's yes of 2026-12-21): a web page cannot know where to send. null until the first start.
    owuiPort: number | null;
}
