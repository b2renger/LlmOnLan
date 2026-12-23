// Which farm the client uses, and what OWUI is launched with for it. PURE: no Electron, no
// settings file, no clock — index.ts feeds it the live values — so the rules are unit-tested
// against the compiled output (shell/test/chat/unit/shell-main.test.mjs).

import { DiscoveredFarm } from './types';

// Reach a farm at the address we actually saw it (beacon source / probed host),
// not its self-reported primary IP, which may be a different interface.
export function farmEndpoint(f: { _host: string; proxyPort: number }): string {
    return `http://${f._host}:${f.proxyPort}/v1`;
}

// What the farm's answer to GET /v1/models with a password says about that password. LiteLLM
// without a database cannot answer a clean 401 for a wrong key: it looks the token up as a virtual
// key and fails with 400/500 (verified live). So 2xx = accepted and any other answer = refused,
// except 502-504: that is the farm's seat gate while LiteLLM restarts (Apply changes, an engine
// switch, a model start; the farm stays healthy meanwhile), and it says nothing about the password.
export function passwordVerdict(status: number): 'accepted' | 'refused' | 'unknown' {
    if (status >= 200 && status < 300) return 'accepted';
    return status >= 502 && status <= 504 ? 'unknown' : 'refused';
}

// The farm password stored for this farm, only at the address it was typed for: an id is public (every beacon carries
// it), so a password follows no id to another machine. A farm that changed address asks again, and a person's answer
// is the only thing that moves it. A password saved before this rule (2026-11-06) belongs to the first address that
// uses it (`bind`: main records it), so an update asks nobody.
export function storedFarmKey(
    keys: Record<string, string> | undefined, hosts: Record<string, string> | undefined, f: { id: string; _host?: string },
): { key: string | null; bind: boolean; moved: boolean } {
    const key = keys?.[f.id];
    if (!key) return { key: null, bind: false, moved: false };
    const host = hosts?.[f.id];
    if (!host) return { key, bind: !!f._host, moved: false };
    return host === f._host ? { key, bind: false, moved: false } : { key: null, bind: false, moved: true };
}

// Load metric for a farm, from the telemetry the beacon already carries. Lower =
// more free. Slot occupancy beats GPU%: clients/slots is "how many people are ahead
// of you", where a busy GPU is just a healthy box mid-answer. Old farms without
// `capacity` keep the util heuristic, and a farm that reports neither is treated as
// mid-load so a box we CAN measure and see idle beats an unknown one.
export function farmLoad(f: DiscoveredFarm): number {
    const cap = (f as { capacity?: { slots?: number; clients?: number } }).capacity;
    if (cap && typeof cap.slots === 'number' && cap.slots > 0) {
        return Math.min(100, Math.round(((cap.clients || 0) / cap.slots) * 100));
    }
    const util = f.usage?.gpuUtil;
    return typeof util === 'number' ? util : 50;
}

// Pick the least-loaded healthy farm, scattering ties randomly so a fleet of
// clients booting at once doesn't stampede the same box (at cold start they all
// see every box idle, so jitter spreads them). This runs only when we're actually
// CHOOSING a farm — chooseActive keeps a healthy current farm sticky, so load-aware
// selection never repoints OWUI mid-session (that churn would cost more than the
// imbalance it fixes); it kicks in at first connect and on failover.
//
// If a coordinator farm is present it "absorbs" the fleet — we route through it
// (it balances every request across the boxes centrally), so the candidate pool
// is the coordinators. With no coordinator, the pool is all healthy farms and we
// balance client-side. One rule cleanly covers both deployment styles.
export const LOAD_BAND = 15; // farms within 15 util-points of the minimum count as "equally free"
//
// A farm this client already trusts (`known`: one it first connected to, or one a person clicked or typed a password
// for) comes before any other, whatever the others say about their load or about being a coordinator: those are a
// stranger's own words, and anything on the Wi-Fi can send them.
export function pickLeastLoaded(
    farms: DiscoveredFarm[], usable: (f: DiscoveredFarm) => boolean, rng: () => number = Math.random,
    known: (f: DiscoveredFarm) => boolean = () => true,
): DiscoveredFarm | null {
    const healthy = farms.filter((x) => x.healthy && !x._stale && usable(x));
    if (!healthy.length) return null;
    const trusted = healthy.filter(known);
    const candidates = trusted.length ? trusted : healthy;
    const coordinators = candidates.filter((x) => x.coordinator);
    const pool = coordinators.length ? coordinators : candidates;
    if (pool.length === 1) return pool[0];
    const min = Math.min(...pool.map(farmLoad));
    const contenders = pool.filter((x) => farmLoad(x) <= min + LOAD_BAND);
    return contenders[Math.floor(rng() * contenders.length)];
}

export interface ChooseInput {
    selectedFarmId: string | null;   // the user's pin (a card click); null = automatic
    activeFarmId: string | null;     // the farm in use right now
    currentEndpoint: string | null;  // the endpoint OWUI was booted with (last session's, on a cold boot)
    usable: (f: DiscoveredFarm) => boolean; // false for a keyed farm we have no password for
    rng?: () => number;
    known?: (f: DiscoveredFarm) => boolean; // a farm this client trusts (pickLeastLoaded); all of them when absent
    now?: number;                    // the clock, for QUIET_GRACE_MS (index.ts passes Date.now())
}

// How long the farm in use (pinned, active, or the one OWUI was booted with) keeps it while it is only QUIET: no beacon
// and no answer to the 2 s poll. `_stale` (12 s) is what the farm list shows; leaving the farm costs a full Open WebUI
// restart, and LOL Vibe and the Computer follow Open WebUI's farm (renderer activeFarm). In the class of 2026-11-17 a
// Mac moved them all ~30 times in 20 min between the PRO 6000 and a full 2-seat Spark, and the moves broke Open
// WebUI's database (plans/OWUI_START_PLAN.md). A farm that SAYS it is unhealthy is left at once.
export const QUIET_GRACE_MS = 60_000;

// Pick the farm OWUI should use: the user's pinned choice, else the current one
// if still good (sticky — avoids flapping between equivalents), else the
// least-loaded healthy farm (spreads a fleet of clients across the boxes).
export function chooseActive(farms: DiscoveredFarm[], o: ChooseInput): DiscoveredFarm | null {
    const now = o.now ?? Date.now();
    // The farm in use: healthy, and heard within the grace. A new pick (pickLeastLoaded) stays strict: fresh only.
    const good = (x: DiscoveredFarm) => x.healthy && (!x._stale || (typeof x._lastSeen === 'number' && now - x._lastSeen < QUIET_GRACE_MS));
    const known = o.known || (() => true);
    if (o.selectedFarmId) { const f = farms.find((x) => x.id === o.selectedFarmId && good(x)); if (f) return f; }
    // Sticky, except a failover to a stranger: once a farm this client trusts is good (fresh) again, it goes back there.
    const fresh = (x: DiscoveredFarm) => x.healthy && !x._stale;
    const sticky = (f?: DiscoveredFarm) => !!f && (known(f) || !farms.some((x) => fresh(x) && known(x) && o.usable(x)));
    if (o.activeFarmId) { const f = farms.find((x) => x.id === o.activeFarmId && good(x)); if (sticky(f)) return f!; }
    // Cold boot on a multi-farm LAN: stay with LAST session's farm while it's
    // healthy. The boot sidecar was already started against its endpoint
    // (lastEndpoint), so re-rolling the load dice here would repoint — a full
    // second OWUI boot — for no gain. Load-aware spreading still applies to
    // first-ever connects and to failover (this farm gone/unhealthy).
    if (o.currentEndpoint) {
        const f = farms.find((x) => good(x) && farmEndpoint(x) === o.currentEndpoint);
        if (sticky(f)) return f!;
    }
    return pickLeastLoaded(farms, o.usable, o.rng, known);
}

// Everything OWUI is launched with for one farm. `key` is the stored password (null for an
// open farm). Built ONCE per farm choice, compared as a whole and persisted as a whole: the
// pin path used to persist only the endpoint and to leave the password out of the comparison,
// so a pinned keyed farm cold-booted with the previous farm's password and 401-looped behind a
// green pill (docs review SA-4).
export interface FarmContext {
    endpoint: string;       // → OPENAI_API_BASE_URL
    key: string | null;     // → OPENAI_API_KEY (the farm password; null = open farm)
    // The farm's advertised default model (or its first) → DEFAULT_MODELS, so OWUI always
    // auto-selects whatever the farm serves. null if the farm lists none.
    model: string | null;
    searxng: string | null; // the farm's shared SearXNG → OWUI web search; null when it hosts none
    tts: { url: string; voice: string; model: string } | null; // shared Kokoro → AUDIO_TTS_*
    // Shared OCR loader → CONTENT_EXTRACTION_ENGINE=external. Needs both a url and a key
    // (OWUI's loader mandates the key).
    extract: { url: string; key: string } | null;
    // The farm's document search → Open WebUI's embedding engine (configBridge decides whether this client uses it:
    // only a contract it knows). Needs a url, a key and a contract.
    embed: { url: string; key: string; contract: string } | null;
    // The farm's speech to text → Open WebUI's AUDIO_STT_* (its microphone and Call mode). The farm decides the
    // server and the model (snapshot `stt`): a url, a key and the model name its requests carry.
    stt: { url: string; key: string; model: string } | null;
    // The context window ONE chat gets (llama.cpp splits --ctx-size across slots; Ollama's
    // num_ctx is already per request) → whole-document vs top-k RAG in configBridge. Null on
    // farms older than farm-v0.0.22 — the bridge then keeps the historic whole-document default.
    ctxPerSlot: number | null;
    // The farm's ComfyQ plugin is switched on (its beacon's plugins.comfyq.enabled, the operator's switch) → Open WebUI's
    // image engines point at this client's listener (configBridge imagesEnv, OWUI_IMAGE_EDIT_PLAN). Not its machines or
    // its health: they change often, and every change here restarts Open WebUI.
    comfyq: boolean;
}

export function farmContext(f: DiscoveredFarm, key: string | null): FarmContext {
    const models = f.models;
    const model = Array.isArray(models) && models.length ? ((models.find((m) => m.default) || models[0])?.id || null) : null;
    const ctx = f.backend?.contextPerSlot;
    return {
        endpoint: farmEndpoint(f),
        key: key || null,
        model,
        searxng: f.searxngUrl || null,
        tts: f.ttsUrl ? { url: f.ttsUrl, voice: f.ttsVoice || 'af_heart', model: f.ttsModel || 'kokoro' } : null,
        extract: f.extract?.url && f.extract.key ? { url: f.extract.url, key: f.extract.key } : null,
        embed: f.embed?.url && f.embed.key && f.embed.contract ? { url: f.embed.url, key: f.embed.key, contract: f.embed.contract } : null,
        // A farm up to farm-v0.0.44 names no model: its service ignores the field, Open WebUI needs one.
        stt: f.stt?.url && f.stt.key ? { url: f.stt.url, key: f.stt.key, model: f.stt.model || 'whisper-1' } : null,
        ctxPerSlot: typeof ctx === 'number' && ctx > 0 ? ctx : null,
        comfyq: !!(f.plugins && f.plugins.comfyq && f.plugins.comfyq.enabled === true),
    };
}

// Did anything OWUI is launched with change?
export function sameContext(a: FarmContext | null, b: FarmContext | null): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
}

// The settings that seed the next cold launch — every field, so the first sidecar boot is
// already right and the first beacon does not force a second OWUI boot.
export interface SavedContext {
    lastEndpoint: string; lastFarmKey: string | null; lastFarmModel: string | null; lastFarmSearxng: string | null;
    lastFarmTts: FarmContext['tts']; lastFarmExtract: FarmContext['extract']; lastFarmEmbed: FarmContext['embed']; lastFarmStt: FarmContext['stt']; lastFarmCtxPerSlot: number | null; lastFarmComfyq: boolean;
}
export function persistedContext(c: FarmContext): SavedContext {
    return {
        lastEndpoint: c.endpoint, lastFarmKey: c.key, lastFarmModel: c.model, lastFarmSearxng: c.searxng,
        lastFarmTts: c.tts, lastFarmExtract: c.extract, lastFarmEmbed: c.embed, lastFarmStt: c.stt, lastFarmCtxPerSlot: c.ctxPerSlot, lastFarmComfyq: c.comfyq,
    };
}

// Connecting to a farm with context `next`: `repoint` when OWUI runs anything else (it restarts), and
// `save` (the settings patch) whenever the settings do not hold `next` yet. The two are independent. A boot
// that found the farm already runs `next`, and saving only on a repoint left that client without a
// lastEndpoint for good: every launch waited up to 4.5 s for discovery before starting OWUI, and a launch
// with the farm not seen yet booted OWUI without it, then again when the farm came (chat at 32 s instead of
// 12 s, measured 2026-10-07). `saved` is the settings; unchanged settings are not rewritten on every beacon.
export function connectPlan(next: FarmContext, running: FarmContext | null, saved: Partial<Record<keyof SavedContext, unknown>>): { repoint: boolean; save: SavedContext | null } {
    const p = persistedContext(next);
    const held = (Object.keys(p) as (keyof SavedContext)[]).every((k) => JSON.stringify(p[k]) === JSON.stringify(saved[k] ?? null));
    return { repoint: !sameContext(next, running), save: held ? null : p };
}

// Plugin keys are tied to the farm password (owner, 2026-09-27): a farm with a password leaves its
// plugins' keys out of the beacon, and a client holding the password fetches them from the farm's
// /lol/plugin-keys (index.ts). These are the pure rules; `hit` is the cached answer for this farm.
export const PLUGIN_KEYS = ['extract', 'classify', 'stt', 'embed', 'svg'] as const;
export interface PluginKeyEntry { sig: string; keys: Record<string, string | null>; retryAt: number }

/** The farm with its plugin keys filled in from `hit`, and `fetchSig` when they must be fetched
 * (first time, the password or a plugin URL changed, or a failed fetch is due for a retry). */
export function applyPluginKeys<T extends { requiresKey?: boolean }>(f: T, key: string | null, hit: PluginKeyEntry | undefined, now: number): { farm: T; fetchSig: string | null } {
    const plugins = f as unknown as Record<string, { url?: string; key?: string | null; keyId?: string } | null | undefined>;
    if (!f.requiresKey || !key) return { farm: f, fetchSig: null };
    const need = PLUGIN_KEYS.filter((k) => plugins[k] && plugins[k]!.url && !plugins[k]!.key);
    if (!need.length) return { farm: f, fetchSig: null };
    const sig = JSON.stringify([key, ...PLUGIN_KEYS.map((k) => [plugins[k]?.url || null, plugins[k]?.keyId || null])]);
    const fresh = !!hit && hit.sig === sig;
    const due = !fresh || (!Object.keys(hit!.keys).length && now >= hit!.retryAt);
    if (!fresh) return { farm: f, fetchSig: sig };
    const out = { ...f } as unknown as Record<string, unknown>;
    for (const k of need) if (hit!.keys[k]) out[k] = { ...plugins[k], key: hit!.keys[k] };
    return { farm: out as unknown as T, fetchSig: due ? sig : null };
}

/** While a keyed farm's plugin keys are still being fetched, keep the OCR loader, the document search and the speech to
 * text Open WebUI already has for the SAME address: a pending fetch must not change the launch env, or a cold launch
 * boots Open WebUI three times (release critic R2). `known` = what Open WebUI runs with (or the saved context). */
export function keepPending<T extends { requiresKey?: boolean; extract?: { url?: string } | null; embed?: { url?: string } | null; stt?: { url?: string } | null }>(next: FarmContext, farm: T, known: Partial<Pick<FarmContext, 'extract' | 'embed' | 'stt'>>): FarmContext {
    if (!farm.requiresKey) return next;
    const out = { ...next };
    for (const k of ['extract', 'embed', 'stt'] as const) {
        const had = known[k];
        if (!out[k] && farm[k] && farm[k]!.url && had && had.url === farm[k]!.url) (out as Record<string, unknown>)[k] = had;
    }
    return out;
}
