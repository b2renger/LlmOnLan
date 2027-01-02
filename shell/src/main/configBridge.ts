// config-bridge — the ONLY module that knows Open WebUI's config surface.
//
// Per the integration contract (CLAUDE.md) + the research brief, we couple to
// OWUI exclusively through env vars (+ its public REST API — the renderer's app.js
// holds the few user-settings writes env cannot do). The chosen strategy is
// ENV-AUTHORITATIVE:
//
//   OWUI's OPENAI_* are "PersistentConfig" — env seeds only the FIRST boot, then
//   the SQLite DB wins, so a single admin-UI edit could pin a stale farm URL
//   forever (DHCP moves the IP). We set ENABLE_PERSISTENT_CONFIG=false so env is
//   authoritative on EVERY launch: repointing the farm == restart the sidecar
//   with a new OPENAI_API_BASE_URL, with no OWUI edits and no stale URL winning.
//
// This is invariant #4 ("touch OWUI only through its public surface") and the
// M1 acceptance criterion. The admin REST path (POST /openai/config/update) is a
// documented alternative but is session-only while persistent config is off, so
// we don't use it.

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as os from 'os';
import { app } from 'electron';
import { WEB_SEARCH_PATH } from './mcp';
import { EDIT_MODEL, PICTURE_MODEL } from './comfyqImages';
import { CHAT_HEADER } from './appsDoor';

// Stable WEBUI_SECRET_KEY (signs JWTs / encrypts at rest). Generated once and
// persisted so OWUI sessions survive restarts. OWUI would auto-generate one in
// CWD otherwise; we own it explicitly + keep it out of CWD.
export function getSecretKey(): string {
    const file = path.join(app.getPath('userData'), '.webui-secret-key');
    try {
        const v = fs.readFileSync(file, 'utf8').trim();
        if (v) return v;
    } catch { /* create below */ }
    const key = crypto.randomBytes(32).toString('hex');
    try { fs.writeFileSync(file, key, 'utf8'); } catch { /* non-fatal; ephemeral key */ }
    return key;
}

export interface SidecarEnvInput {
    endpoint: string | null;   // the farm OpenAI base URL, e.g. http://10.0.0.5:4000/v1
    dataDir: string;
    apiKey?: string | null;    // farm master key, or null for an open LAN proxy
    defaultModel?: string | null; // the farm's advertised default model → OWUI DEFAULT_MODELS
    searxngUrl?: string | null;   // the farm's shared SearXNG → OWUI web search
    tts?: { url: string; voice: string; model: string } | null; // farm Kokoro → OWUI AUDIO_TTS_*
    extract?: { url: string; key: string } | null; // farm lol-extract → OWUI external document loader (OCR)
    embed?: FarmEmbed | null;  // farm document search → OWUI's embedding engine, when this client knows its contract
    stt?: FarmStt | null;      // farm speech to text → OWUI AUDIO_STT_* (the microphone and Call mode)
    contextPerSlot?: number | null; // farm's per-slot context window (snapshot backend.contextPerSlot) → RAG mode
    comfyq?: boolean;          // the farm's ComfyQ plugin is switched on → Open WebUI's image engines point here (imagesEnv)
}
// The farm's speech to text, as its snapshot `stt` advertises it: POST {url}/v1/audio/transcriptions with this key and model.
export interface FarmStt { url: string; key: string; model: string }

// ---- document search: which model turns a document's text into vectors (owner, 2026-10-08) ----------------------
// The farm does it (farm/src/embed.js, EmbeddingGemma 2): Open WebUI sends it the text of each piece of a document,
// and of a search, and keeps the vectors in DATA_DIR as before; the farm keeps nothing. Vectors of two models cannot
// be searched together (other numbers, often another size), so a data folder keeps ONE contract for good: written to
// DATA_DIR/lol-embedding.json the first time the folder meets a farm offering a contract this client knows. Until
// then it stays on Open WebUI's MiniLM, on this computer; after it, never MiniLM again: on a farm without that
// contract the engine points nowhere (NO_EMBEDDING_URL), so an upload fails instead of being indexed with another
// model, and the person is told why (sidecar.ts).
export interface EmbeddingContract { model: string; dims: number; queryPrefix: string; docPrefix: string }
export const EMBEDDING_CONTRACTS: Record<string, EmbeddingContract> = {
    // = farm/src/embed.js MODEL: the prefixes are Google's for search (a query; a text without a title).
    'embeddinggemma-2/768/v1': { model: 'embeddinggemma-2', dims: 768, queryPrefix: 'task: search result | query: ', docPrefix: 'title: none | text: ' },
};
export interface FarmEmbed { url: string; key: string; contract: string }
/** Can Open WebUI load its own MiniLM here? Not on an Intel Mac: the last PyTorch made for one is 2.2.2, Open WebUI's transformers 5
 * asks for 2.4, and the import ends Open WebUI's start ("name 'nn' is not defined"), not only the document's. */
export const miniLmRuns = (platform: string = process.platform, arch: string = process.arch): boolean => !(platform === 'darwin' && arch === 'x64');
export const EMBEDDING_MARKER = 'lol-embedding.json';
// Port 0: nothing can listen there, so the request fails at once on this computer and no text leaves it. Never left
// unset: Open WebUI's RAG_OPENAI_API_BASE_URL falls back to the CHAT address, which would send the text to the farm.
export const NO_EMBEDDING_URL = 'http://127.0.0.1:0/v1';

/** The data folder's contract (its marker), or null while it is still on MiniLM. */
export function folderContract(dataDir: string): string | null {
    try {
        const c = JSON.parse(fs.readFileSync(path.join(dataDir, EMBEDDING_MARKER), 'utf8')).contract;
        return typeof c === 'string' && c ? c : null;
    } catch { return null; }
}
const farmContract = (embed?: FarmEmbed | null): string | null =>
    (embed && embed.url && embed.key && EMBEDDING_CONTRACTS[embed.contract] ? embed.contract : null);
/** The contract this launch indexes with: the folder's, else the farm's when this client knows it (sidecar.ts writes
 * it then), else null = MiniLM. */
export function embeddingContract(dataDir: string, embed?: FarmEmbed | null): string | null {
    return folderContract(dataDir) || farmContract(embed);
}
/** The folder indexes with a contract this farm does not offer: uploads fail here rather than mix two models. */
export function embeddingBlocked(dataDir: string, embed?: FarmEmbed | null): boolean {
    const c = folderContract(dataDir);
    return !!c && farmContract(embed) !== c;
}
/** Before a folder adopts the farm's model for good: does the service answer from THIS computer, with the key, and
 * the contract's size? A farm whose firewall blocks its port would otherwise switch the folder and fail every upload.
 * Sends one search of the word "ok". */
export async function embedAnswers(embed: FarmEmbed, timeoutMs = 4000,
    doFetch: (u: string, init: RequestInit) => Promise<{ ok: boolean; json(): Promise<unknown> }> = fetch): Promise<boolean> {
    const c = EMBEDDING_CONTRACTS[embed.contract];
    if (!c) return false;
    try {
        const r = await doFetch(`${embed.url.replace(/\/+$/, '')}/v1/embeddings`, {
            method: 'POST', signal: AbortSignal.timeout(timeoutMs),
            headers: { 'content-type': 'application/json', authorization: `Bearer ${embed.key}` },
            body: JSON.stringify({ model: c.model, input: [`${c.queryPrefix}ok`] }),
        });
        const j = r.ok ? await r.json() as { data?: { embedding?: unknown[] }[] } : null;
        return !!(j && j.data && j.data[0] && Array.isArray(j.data[0].embedding) && j.data[0].embedding.length === c.dims);
    } catch { return false; }
}
/** Run before each start: the first meeting with a farm offering a known contract writes the folder's marker.
 * → 'reindex' when MiniLM had indexed documents here (Open WebUI's Chroma holds a collection: they need Reindex once),
 * 'fresh' when it had none, null when nothing changed. */
export function adoptEmbedding(dataDir: string, embed?: FarmEmbed | null): 'reindex' | 'fresh' | null {
    const c = folderContract(dataDir) ? null : farmContract(embed);
    if (!c) return null;
    let had = false;
    try { had = fs.readdirSync(path.join(dataDir, 'vector_db'), { withFileTypes: true }).some((e) => e.isDirectory()); }
    catch { /* no vector store yet */ }
    fs.mkdirSync(dataDir, { recursive: true });
    const marker = { contract: c, since: new Date().toISOString(), before: 'sentence-transformers/all-MiniLM-L6-v2' };
    fs.writeFileSync(path.join(dataDir, EMBEDDING_MARKER), JSON.stringify(marker, null, 2));
    return had ? 'reindex' : 'fresh';
}

// Where Hugging Face keeps its hub cache for a process with this environment — the same order
// huggingface_hub resolves it: HF_HUB_CACHE, else $HF_HOME/hub, else
// ${XDG_CACHE_HOME:-~/.cache}/huggingface/hub. The sidecar inherits the shell's environment
// (sidecar.ts spreads process.env under the bridge's env), so this is the cache OWUI will use.
export function hfHubDir(env: NodeJS.ProcessEnv = process.env, home: string = os.homedir()): string {
    if (env.HF_HUB_CACHE) return env.HF_HUB_CACHE;
    if (env.HF_HOME) return path.join(env.HF_HOME, 'hub');
    return path.join(env.XDG_CACHE_HOME || path.join(home, '.cache'), 'huggingface', 'hub');
}

// True when every Hugging Face model OWUI might fetch at runtime is already on disk, where the
// pinned OWUI (0.10.2 and 0.11.4 alike) actually looks for it (verified against the packaged
// sidecar's source):
//   - MiniLM (embeddings, loaded at boot): retrieval/utils.py get_model_path() passes
//     cache_dir=$SENTENCE_TRANSFORMERS_HOME (unset by us) to snapshot_download, so it lives in the
//     default HF hub cache above — once per machine, shared by every data folder.
//   - faster-whisper base (STT, loaded on first mic use): routers/audio.py passes
//     download_root=WHISPER_MODEL_DIR, which config.py defaults to <DATA_DIR>/cache/whisper/models;
//     faster_whisper turns that into snapshot_download's cache_dir. So Whisper is per DATA FOLDER,
//     never in the hub — the old check looked for it in the hub and HF_HUB_OFFLINE never turned
//     on for a real install (docs review SA-2). A "Start fresh" data folder correctly stays online
//     until Whisper has been fetched into it.
// Gates HF_HUB_OFFLINE.
//
// "Cached" is judged as huggingface_hub judges it when OWUI asks for a model locally
// (snapshot_download(local_files_only=True), hub 1.33): it follows refs/main to ONE snapshot folder
// and hands that folder back as the model, whatever is in it. So: no ref, or no such folder →
// 'missing' (OWUI then lets its loader download the model); the folder holds every file the model
// needs to load and no dangling link → 'cached'; anything else → 'partial'. A first download cut
// off half-way leaves 'partial' (reproduced 2026-10-08 with the bundled sidecar: every boot after
// failed to load MiniLM, so every upload failed), and so does hub 1.33's whole-repository download
// on a cache with symlinks: one of MiniLM's three identical onnx files comes back a dangling link,
// and the hub's file list then refuses the snapshot at every local lookup.
// The files: what each loader reads (measured file by file, 2026-10-08) — MiniLM without
// sentence_bert_config.json loads with the wrong length (512, other vectors), without modules.json
// loses its normalisation; faster-whisper needs its vocabulary, .txt or .json.
// ponytail: a hub file list claiming files that are simply absent (a whole-repository download cut
// off after the files above) still reads 'cached'; only OWUI's own update (off since 2026-10-07)
// wrote those lists.
type HfModel = { repo: string; files: (string | string[])[] };
const MINILM: HfModel = { repo: 'models--sentence-transformers--all-MiniLM-L6-v2',
    files: ['modules.json', 'config.json', 'sentence_bert_config.json', '1_Pooling/config.json',
        ['tokenizer.json', 'vocab.txt'], ['model.safetensors', 'pytorch_model.bin']] };
const WHISPER: HfModel = { repo: 'models--Systran--faster-whisper-base',
    files: ['config.json', 'model.bin', 'tokenizer.json', ['vocabulary.txt', 'vocabulary.json']] };
export type HfState = 'cached' | 'partial' | 'missing';
const hasDanglingLink = (dir: string): boolean => fs.readdirSync(dir, { withFileTypes: true }).some((e) => {
    const p = path.join(dir, e.name);
    return e.isSymbolicLink() ? !fs.existsSync(p) : e.isDirectory() && hasDanglingLink(p);
});
export function hfModelState(root: string, m: HfModel): HfState {
    const repo = path.join(root, m.repo);
    let snap: string;
    try { snap = path.join(repo, 'snapshots', fs.readFileSync(path.join(repo, 'refs', 'main'), 'utf8')); } catch { return 'missing'; }
    if (!fs.existsSync(snap)) return 'missing';
    try {
        const whole = m.files.every((f) => [f].flat().some((x) => fs.existsSync(path.join(snap, x))));
        return whole && !hasDanglingLink(snap) ? 'cached' : 'partial';
    } catch { return 'partial'; }
}
const miniLmRoot = (env: NodeJS.ProcessEnv, home: string) => env.SENTENCE_TRANSFORMERS_HOME || hfHubDir(env, home);
export function miniLmState(env: NodeJS.ProcessEnv = process.env, home: string = os.homedir()): HfState {
    return hfModelState(miniLmRoot(env, home), MINILM);
}
// `miniLm` false: a data folder that indexes on the farm never loads MiniLM, so only Whisper counts.
export function hfModelsCached(dataDir: string, env: NodeJS.ProcessEnv = process.env, home: string = os.homedir(), miniLm = true): boolean {
    const whisper = env.WHISPER_MODEL_DIR || path.join(dataDir, 'cache', 'whisper', 'models');
    return (!miniLm || miniLmState(env, home) === 'cached') && hfModelState(whisper, WHISPER) === 'cached';
}

// Run before every Open WebUI start (sidecar.ts) on a 'partial' MiniLM, never touching the downloaded
// bytes (blobs/, reused). First the cheap repair: the hub's file list (trees/) and any dangling link —
// a whole snapshot damaged only by hub 1.33's shared blobs then loads from disk, offline too (healthy at
// 11.3 s with the network dropped). Still partial (a download cut off): the snapshots go, so OWUI's local
// lookup misses and its loader fetches the files it needs — up to ~92 MB, healthy at 22.7 s, then
// offline-proof (all measured 2026-10-08). OWUI's own update would complete it too, but fetches the
// whole repository (0.94 GB: once 196 s, past the 180 s start wait) and leaves the dangling link above.
// Returns what it did, for the log; null when there was nothing to do.
// ponytail: the unused whole-repository blobs an old OWUI update left (~0.9 GB) stay in blobs/.
export function repairMiniLm(env: NodeJS.ProcessEnv = process.env, home: string = os.homedir()): string | null {
    if (miniLmState(env, home) !== 'partial') return null;
    const dir = path.join(miniLmRoot(env, home), MINILM.repo);
    fs.rmSync(path.join(dir, 'trees'), { recursive: true, force: true });
    const prune = (d: string): void => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            const p = path.join(d, e.name);
            if (e.isSymbolicLink() && !fs.existsSync(p)) fs.rmSync(p, { force: true });
            else if (e.isDirectory()) prune(p);
        }
    };
    try { prune(path.join(dir, 'snapshots')); } catch { /* no snapshots folder */ }
    if (miniLmState(env, home) === 'cached') return `removed a broken link and the file list of the embedding model (${dir}): it loads from disk`;
    fs.rmSync(path.join(dir, 'snapshots'), { recursive: true, force: true });
    return `removed a half-downloaded embedding model (${dir}): Open WebUI downloads it again (up to ~92 MB)`;
}

// Whether huggingface.co answers within the limit (any HTTP answer counts). Asked before a start only while
// MiniLM is not on disk (sidecar.ts): where the site does not answer, this launch runs hub-offline. The
// caller passes a fetch that goes through the proxies the hub itself will use (Electron's net.fetch: the
// system proxy, as Python's urllib reads it) — Node's own fetch ignores them, and on a proxy-only network
// every launch would then run offline and MiniLM would never download (measured 2026-10-08).
export async function hubAnswers(url = 'https://huggingface.co/api/models/sentence-transformers/all-MiniLM-L6-v2',
    timeoutMs = 3000, doFetch: (u: string, init: RequestInit) => Promise<unknown> = fetch): Promise<boolean> {
    try { await doFetch(url, { method: 'HEAD', signal: AbortSignal.timeout(timeoutMs) }); return true; }
    catch { return false; }
}
// A proxy in the environment: the hub (httpx, trust_env) uses it, and the probe could not see the same
// path, so no probe — the launch stays online as before.
export const envProxy = (env: NodeJS.ProcessEnv = process.env): boolean =>
    ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy'].some((k) => !!env[k]);

// Whole-document RAG needs the whole document to FIT. Below this per-slot context
// the farm can't hold a typical attachment + the answer, so injecting full text
// turns "attach a webpage" into a hard ContextWindowExceededError (llama.cpp) or a
// silently beheaded prompt (Ollama keeps the tail, drops the system prompt).
// 24k ≈ a 60-80 KB document with room to answer — matrix-verified on the 16k farm,
// where a 41k-token attachment errored in full mode and answered in retrieval mode.
export const FULL_CONTEXT_MIN_CTX = 24576;
// On a farm below that, a file still goes whole up to this many characters (three pages, about 2,400 tokens), and is searched above.
// Open WebUI's own limit, since 0.13.1, is 50,000: 12,000 tokens or more for one file, on a farm that has 8,000 or 16,000 for everything
// (docs/spike/runs/owui_small_farm_check.sh shows it). One figure for every small farm, so moving between two of them restarts nothing.
export const SMALL_FARM_WHOLE_FILE = '8000';

// Build the environment Open WebUI is launched with. This is the whole coupling.
// The Computer's MCP server (src/main/mcp.ts): set once at boot, before the first sidecar spawn, and the
// same for every launch after — so it never makes the env differ (no extra OWUI restart).
let computerMcp: { url: string; token: string; comfyqUrl?: string; appsUrl?: string; imagesUrl?: string } | null = null;
export function setComputerMcp(conn: { url: string; token: string; comfyqUrl?: string; appsUrl?: string; imagesUrl?: string } | null): void { computerMcp = conn; }
// The Blender tools' local mcpo (mcpoSupervisor.ts) while Preferences' Blender switch is on (BLENDER_TOOLS_ENV_PLAN):
// set before the sidecar starts, and a change restarts Open WebUI (sidecar.ts reloadToolServers): env is read at start.
let blenderTools: { url: string; apiKey: string } | null = null;
export function setBlenderTools(conn: { url: string; apiKey: string } | null): void { blenderTools = conn; }
// Twinmotion's own MCP server while Preferences' Twinmotion switch is on (TWINMOTION_MCP_PLAN, the owner 2026-12-23):
// built into Twinmotion, HTTP, on this computer only, no key. Set before the sidecar starts; a change restarts Open
// WebUI (sidecar.ts reloadToolServers), as Blender's does.
let twinmotionTools: { url: string } | null = null;
export function setTwinmotionTools(conn: { url: string } | null): void { twinmotionTools = conn; }
/** Twinmotion's MCP address for a port (8100 unless changed in Twinmotion's Preferences). `localhost`, as Epic's page
 * writes it: it does not say whether Twinmotion listens on IPv4 or IPv6, and both clients try each. PURE. */
export const twinmotionUrl = (port: number) => `http://localhost:${Math.max(1, Math.min(65535, Math.floor(Number(port)) || 8100))}/mcp`;
// The Unreal Editor's own MCP server while Preferences' Unreal switch is on (UNREAL_MCP_PLAN, the owner 2026-12-23): UE
// 5.9's built-in plugin, HTTP, bound to 127.0.0.1, no key, an Origin allow-list (Open WebUI's server sends no Origin).
let unrealTools: { url: string } | null = null;
export function setUnrealTools(conn: { url: string } | null): void { unrealTools = conn; }
/** The editor's MCP address for a port (8000 unless changed in its Editor Preferences). 127.0.0.1, as Epic's page
 * writes it and the editor binds by default. ponytail: the path is Epic's default `/mcp`; a field for its *Server URL
 * Path* if a person changes it. PURE. */
export const unrealUrl = (port: number) => `http://127.0.0.1:${Math.max(1, Math.min(65535, Math.floor(Number(port)) || 8000))}/mcp`;

/** OWUI's public tool-server setting (config.py TOOL_SERVER_CONNECTIONS; env is authoritative,
 * ENABLE_PERSISTENT_CONFIG=false): the Computer's MCP server (type "mcp", listed as `server:mcp:lol-computer`) and,
 * while it is on, Blender's mcpo (type "openapi", listed as `server:lol-blender`, which the renderer selects in the
 * person's `ui.tools`). Both bearer; with no access_grants both are admin-only, which the one local user is
 * (WEBUI_AUTH=false). Open WebUI fetches an OpenAPI server's spec again at each tool listing (no Redis here), so mcpo
 * may come up after Open WebUI. Before 0.13.4 Blender was a person's own tool server (`ui.toolServers`), which
 * 0.13.4 dropped. */
export function toolServerConnections(computer: { url: string; token: string; comfyqUrl?: string; appsUrl?: string; imagesUrl?: string } | null, blender: { url: string; apiKey: string } | null, twinmotion: { url: string } | null = null, unreal: { url: string } | null = null): string | undefined {
    const list: object[] = [];
    if (computer) list.push({
        type: 'mcp', url: computer.url, auth_type: 'bearer', key: computer.token,
        config: { enable: true },
        info: { id: 'lol-computer', name: 'LlmOnLan Computer', description: 'Build and run graphs on the LlmOnLan Computer, and write prompts for ComfyQ\'s image, video and audio models (this computer only).' },
    });
    // COMFYQ_PLAN step 4 (the owner, 2026-12-22): ComfyQ as its own tool, on the same listener and bearer: a person
    // switches it on in a chat's tools to generate with ComfyQ's machines through the farm (comfyqTools.ts).
    if (computer && computer.comfyqUrl) list.push({
        type: 'mcp', url: computer.comfyqUrl, auth_type: 'bearer', key: computer.token,
        headers: { [CHAT_HEADER]: '{{CHAT_ID}}' },      // a file the person picks is for the chat that asked (comfyqOwn.ts)
        config: { enable: true },
        info: { id: 'lol-comfyq', name: 'ComfyQ', description: 'Make pictures, videos and sounds with ComfyQ\'s machines on this network (a real job in their shared queue).' },
    });
    // APPS_DOOR_PLAN (the owner, 2026-12-29): the creative apps of this computer behind one entry (appsDoor.ts), selected in new
    // chats by the renderer. The header, a public field of this setting that Open WebUI fills, says which chat calls: each
    // chat has its own folder.
    if (computer && computer.appsUrl) list.push({
        type: 'mcp', url: computer.appsUrl, auth_type: 'bearer', key: computer.token,
        headers: { [CHAT_HEADER]: '{{CHAT_ID}}' },
        config: { enable: true },
        info: { id: 'lol-apps', name: 'Apps on this computer', description: 'What this computer can make, for the chat to offer; and the work in its creative apps (PhotoCraft…), switched on in Preferences, Creative apps. What they make is kept in your data folder.' },
    });
    if (blender) list.push({
        type: 'openapi', url: blender.url, path: '/openapi.json', auth_type: 'bearer', key: blender.apiKey,
        config: { enable: true },
        info: { id: 'lol-blender', name: 'Blender', description: 'Control Blender running on this machine.' },
    });
    // No key (Twinmotion's server has none): Open WebUI 0.14 sends a header only for bearer, session and its OAuth types.
    if (twinmotion) list.push({
        type: 'mcp', url: twinmotion.url, auth_type: 'none',
        config: { enable: true },
        info: { id: 'lol-twinmotion', name: 'Twinmotion', description: 'Control Twinmotion running on this computer: its scene, environment, materials, lights, cameras and exports. Its changes are real (Ctrl+Z in Twinmotion undoes them).' },
    });
    if (unreal) list.push({
        type: 'mcp', url: unreal.url, auth_type: 'none',
        config: { enable: true },
        info: { id: 'lol-unreal', name: 'Unreal Editor', description: 'Control the Unreal Editor running on this computer: its level, actors, assets, materials and screenshots, through its toolsets (list_toolsets, describe_tools, then call_tool). Its changes are real (the editor\'s undo; save first). One call at a time.' },
    });
    return list.length ? JSON.stringify(list) : undefined;
}

export function buildSidecarEnv(input: SidecarEnvInput, miniLm = miniLmRuns()): Record<string, string> {
    // Adaptive retrieval mode: whole-document injection on farms with room for it,
    // classic top-k retrieval on small-context farms (16k default fleets). An old
    // farm that doesn't advertise backend.contextPerSlot keeps the historic
    // whole-document behavior.
    const fullContext = input.contextPerSlot == null || input.contextPerSlot >= FULL_CONTEXT_MIN_CTX;
    const env: Record<string, string> = {
        // --- data locality (invariant #3): everything lives under DATA_DIR ---
        DATA_DIR: input.dataDir,
        WEBUI_SECRET_KEY: getSecretKey(),

        // --- kiosk / single-user: no login ceremony (data is already per-user + local) ---
        WEBUI_AUTH: 'false',

        // --- env is authoritative every launch (no stale persisted farm URL) ---
        ENABLE_PERSISTENT_CONFIG: 'false',

        // --- OWUI version updates are OUR job, not OWUI's ---
        // We pin + repackage OWUI as a sidecar tarball and ship updates through the
        // app's own "Check for chat-engine update" (sidecarManager). OWUI's built-in
        // upstream check would pop a "new version available" toast for releases we
        // haven't packaged yet — which directly contradicts our up-to-date button and
        // confused users. Turn it off so the app is the single source of truth.
        ENABLE_VERSION_UPDATE_CHECK: 'false',

        // --- connection: talk ONLY to the farm's OpenAI-compatible endpoint ---
        // ENABLE_OPENAI_API is set below — true only when we have a farm endpoint,
        // so a no-farm boot can't fall back to OWUI's default api.openai.com.
        ENABLE_OLLAMA_API: 'false',   // never hit Ollama directly; the farm fronts it

        // --- documents: turned into vectors by the farm once this folder adopted its contract (below), else by
        // Open WebUI's in-process MiniLM (RAG_EMBEDDING_ENGINE unset). Either way the vectors stay in DATA_DIR. ---

        // --- documents: answer from the WHOLE document, not top-k chunks ---
        // OWUI's default retrieval sends only the RAG_TOP_K (3!) best-matching
        // chunks to the model, so whole-document asks ("list ALL items in this
        // invoice") deterministically miss content that doesn't match the query —
        // rig-verified: a 6-page invoice answered from 3 chunks listed 4 of 9
        // products. Workshop docs are small and whole-doc questions dominate, so
        // full-context mode (inject the entire extracted text, skip retrieval) is
        // the right default here. Trade-off: a LARGE attached knowledge collection
        // is injected whole too — revisit if workshops grow big knowledge bases.
        // Needs a model context that fits a document — which is exactly what the
        // farm's advertised contextPerSlot tells us, hence the adaptive gate above.
        RAG_FULL_CONTEXT: fullContext ? 'true' : 'false',
        ...(fullContext ? {} : { FULL_TEXT_THRESHOLD: SMALL_FARM_WHOLE_FILE }),
        // The whole document goes at the end of the SYSTEM message, the same bytes every turn, instead of before the
        // newest question, where it moves each turn and the farm reads all of it again (CONTEXT_128K_PLAN step 3, owner
        // 2026-11-20: a ~100k-token document's 2nd and 3rd questions answered in 0.13-0.15 s instead of 5.3 s on
        // Open WebUI 0.13.3; docs/spike/runs/owui_doc_check.sh checks it at each pin bump). Whole documents only: in
        // retrieval mode the passages change with each question, and in the system message they would make the farm
        // read the whole conversation again instead.
        RAG_SYSTEM_CONTEXT: fullContext ? 'true' : 'false',
        // Only read in retrieval mode (full-context ignores k). OWUI's default of 3
        // chunks was the original "listed 4 of 9 products" bug; 8 chunks ≈ 2-3k
        // tokens — comfortably inside even a 8k slot, and much better recall.
        RAG_TOP_K: '8',

        // --- attach webpage must work on a LAN-first product ---
        // OWUI's web loader refuses URLs that resolve to private addresses (SSRF
        // guard for hosted multi-user deployments — matrix-verified: attaching any
        // intranet page fails with a generic "Error querying knowledge base"). This
        // app IS the LAN: the farm, the wiki, the dashboards people want to attach
        // all live on private IPs, the app is single-user, and OWUI only ever binds
        // 127.0.0.1. Allow local fetches.
        ENABLE_LOCAL_WEB_FETCH: 'true',

        // --- attached files must not cost a hidden second completion ---
        // With files attached, OWUI first asks the model to write retrieval queries
        // (ENABLE_RETRIEVAL_QUERY_GENERATION, default ON) — a full extra LLM call
        // on the farm's inference slot BEFORE the real answer (matrix-verified: 13
        // farm completions for 7 chats). In full-context mode the generated queries
        // are never used; in retrieval mode OWUI falls back to embedding the user's
        // message itself, which is the standard RAG pattern anyway. Same class of
        // fix as the follow-up/tags trio below. (ENABLE_SEARCH_QUERY_GENERATION is
        // a separate flag and stays ON: only OWUI's legacy function calling uses it.
        // Under 0.11's default native function calling the model searches through
        // its search_web/fetch_url tools and no query call runs — measured
        // 2026-10-05, multi-user plan 1.4.)
        ENABLE_RETRIEVAL_QUERY_GENERATION: 'false',

        // --- default model capabilities (vision, + web_search when the farm has it) ---
        // Over an OpenAI-style connection OWUI can't discover a model's capabilities
        // (the farm's /v1/models lists names only), so it defaults vision OFF — and a
        // vision-off model means OWUI neither sends attached images inline NOR enables
        // the camera/webcam. That's why image description AND the webcam did nothing
        // while the mic (capability-independent STT) worked. This baseline flips vision
        // on for all models. The farm's per-model supports_vision still decides whether
        // LiteLLM actually forwards the image to Ollama, so a text-only model simply has
        // its image dropped at the proxy (harmless). `web_search` gates OWUI's per-chat
        // globe toggle the same way — offered only when the farm hosts a SearXNG. Web
        // search is off by default; the globe button turns it on for a chat.
        // Env-authoritative every launch, so it's zero-config across all clients.
        // `file_context` (OWUI 0.13.1+, "Preload files" in a model's Capabilities): with native function calling, the
        // default, 0.13 no longer puts an attached document into the conversation and leaves the model to fetch it with a
        // tool (utils/tools.py is_file_context_enabled). On keeps 0.11.4's behaviour, which RAG_FULL_CONTEXT and the farm's
        // document search are tuned for; the student attaches exactly as before. Ignored by 0.11.4.
        DEFAULT_MODEL_METADATA: JSON.stringify({
            capabilities: { vision: true, file_context: true, ...(input.searxngUrl ? { web_search: true } : {}) },
        }),

        // --- a person's own tool servers (OWUI 0.12.4 to 0.13.3) ---
        // Tool servers a person adds in their own settings are dropped from every chat while "Direct Integrations" is
        // off, its default since 0.12.4 (main.py: `tool_servers = None`). On, as in 0.11.4. The client's own servers no
        // longer go there: the Computer's and, since 2026-11-27, Blender's are in TOOL_SERVER_CONNECTIONS (below), which
        // this does not touch. 0.13.4 dropped a person's own servers and 0.14.0 no longer reads this name (checked
        // 2026-12-10), so it only matters on 0.13.3. Ignored by 0.11.4.
        ENABLE_DIRECT_INTEGRATIONS: 'true',

        // --- voice: fully LOCAL speech, no cloud (privacy + works on a closed LAN) ---
        // Speech-to-text: OWUI's built-in faster-whisper runs on THIS machine's CPU.
        // An empty AUDIO_STT_ENGINE selects that local engine (NOT OpenAI/cloud, and
        // not the browser "Web Speech" API — which doesn't exist in Electron). We pin
        // a small Whisper model so the one-time first-use download is quick.
        AUDIO_STT_ENGINE: '',            // '' = local faster-whisper (never cloud)
        WHISPER_MODEL: 'base',           // tiny|base|small — base ≈ 150 MB, good CPU speed
        // Text-to-speech: empty engine = handled client-side by the browser's Web
        // Speech voices (Chromium/OS voices) — offline, zero bundle cost, no farm hit.
        AUDIO_TTS_ENGINE: '',

        // --- keep the farm's inference slot for the USER's message (TTFT) ---
        // OWUI quietly runs EXTRA LLM calls around a chat, all against the same farm
        // endpoint. The farm's llama-server runs ONE inference slot
        // (llamacpp.parallel=1), so any background call still in flight makes the
        // user's next completion QUEUE behind it — felt as a long time-to-first-token
        // that LOL Vibe (which sends only the completion) never showed. In the pinned
        // OWUI (0.10.2 and 0.11.4 alike), follow-up-question generation and tag
        // generation are default-ON and fire after EVERY response — exactly when the
        // user is typing their next message. Off. Autocomplete is default-OFF in both;
        // pinned off so a future pin bump can't silently re-enable per-keystroke
        // completions. Title
        // generation stays ON: once per chat, a few tokens, and it's what names chats
        // in the sidebar. (Env names verified against the pinned OWUI's config.py;
        // ENABLE_PERSISTENT_CONFIG=false makes env authoritative.)
        ENABLE_AUTOCOMPLETE_GENERATION: 'false',
        ENABLE_FOLLOW_UP_GENERATION: 'false',
        ENABLE_TAGS_GENERATION: 'false',

        // --- the background calls that are left answer WITHOUT thinking (owner decision 9) ---
        // Title and web-search-query generation read OWUI 0.11's TASK_MODEL_PARAMS (config.py →
        // routers/tasks.py apply_task_model_params), copied onto the task's request body for an
        // OpenAI connection. Same pair as the Computer's structured asks (renderer/chat/net/request.mjs):
        // the farm's LiteLLM forwards chat_template_kwargs to vLLM / llama-server and turns `think`
        // into Ollama's own. Setting it drops OWUI's title default of max_tokens 1000, so that is
        // restated (it now bounds the search-query call too). Chats are untouched; 0.10.x ignores it.
        TASK_MODEL_PARAMS: JSON.stringify({ chat_template_kwargs: { enable_thinking: false }, think: false, max_tokens: 1000 }),

        // --- default UI language: English (backend fallback; the Chromium --lang
        // switch in index.ts is what the frontend detector actually reads) ---
        DEFAULT_LOCALE: 'en-US',

        // --- telemetry fully off ---
        ANONYMIZED_TELEMETRY: 'false',
        DO_NOT_TRACK: 'true',
        SCARF_NO_ANALYTICS: 'true',

        // NOTE: we deliberately leave HF_HOME at its default (~/.cache/huggingface),
        // NOT under DATA_DIR. The ~90 MB MiniLM embedding model then downloads ONCE
        // per machine and is shared across data folders — so changing DATA_DIR (M4)
        // doesn't trigger a re-download or a huge cache copy. It's still 100% local.
    };

    // --- boot time + offline resilience: skip the per-boot Hugging Face check ---
    // OWUI's startup asks huggingface.co for the embedding model's latest revision
    // even when it is fully cached (boot-profiled). Online that's a wasted round
    // trip; where huggingface.co is silently blocked it held every boot until the
    // system's connect timeout, 21 s on Windows, for every profile whose Whisper was
    // never fetched (measured 2026-10-07: the request has no timeout of its own, and
    // the etag timeout below does not cover it). Not asking for updates removes the
    // request: a cached MiniLM loads from disk, a missing one is still downloaded by
    // SentenceTransformer at that boot (OWUI 0.10.x and 0.11.4, retrieval/utils.py
    // get_model_path). A half-downloaded or damaged one is removed before the start
    // (repairMiniLm, sidecar.ts), so it too is fetched like a missing one.
    env.RAG_EMBEDDING_MODEL_AUTO_UPDATE = 'false';
    // Once BOTH models OWUI might pull at runtime are cached — MiniLM (embeddings,
    // loaded at boot, in the HF hub) and faster-whisper base (STT, loaded on first
    // mic use, under this DATA_DIR) — go hub-offline.
    // While either is missing the flag stays off so the one-time download works —
    // the etag timeout below then keeps a dead internet from stalling those
    // metadata checks for more than a moment (downloads are unaffected).
    const contract = embeddingContract(input.dataDir, input.embed);
    if (hfModelsCached(input.dataDir, undefined, undefined, !contract && miniLm)) env.HF_HUB_OFFLINE = '1';
    else env.HF_HUB_ETAG_TIMEOUT = '2';

    // Document search on the farm (see EMBEDDING_CONTRACTS): Open WebUI's OpenAI-style embedding engine at the farm's
    // service, with the contract's model and prefixes (OWUI 0.11.4 prepends them to the text: no field name is set).
    // Batches of 32 pieces, two at a time per upload; one file's indexing gives up after 300 s. With the openai
    // engine Open WebUI never loads MiniLM. The env changes only with the farm's service or the folder's marker.
    // Where MiniLM cannot load at all (miniLmRuns), a folder without a contract gets the engine that points nowhere.
    if (contract || !miniLm) {
        const c = EMBEDDING_CONTRACTS[contract ?? ''];   // undefined: a contract a newer client wrote; still never MiniLM
        const here = !!contract && farmContract(input.embed) === contract;
        env.RAG_EMBEDDING_ENGINE = 'openai';
        env.RAG_EMBEDDING_MODEL = c ? c.model : contract ?? 'none';
        env.RAG_OPENAI_API_BASE_URL = here ? `${input.embed!.url.replace(/\/+$/, '')}/v1` : NO_EMBEDDING_URL;
        env.RAG_OPENAI_API_KEY = here ? input.embed!.key : 'sk-lol-none';
        if (c) { env.RAG_EMBEDDING_QUERY_PREFIX = c.queryPrefix; env.RAG_EMBEDDING_CONTENT_PREFIX = c.docPrefix; }
        env.RAG_EMBEDDING_BATCH_SIZE = '32';
        env.RAG_EMBEDDING_CONCURRENT_REQUESTS = '2';
        env.RAG_EMBEDDING_TIMEOUT = '300';
    }

    // Point at the farm. Set ONLY the singular pair (the brief warns against also
    // setting the plural OPENAI_API_BASE_URLS — a config.py bug can reset the
    // singular back to the OpenAI default and mis-map keys↔URLs).
    if (input.endpoint) {
        env.ENABLE_OPENAI_API = 'true';
        env.OPENAI_API_BASE_URL = input.endpoint;
        // OWUI requires a non-empty key string even for a keyless LAN proxy.
        env.OPENAI_API_KEY = input.apiKey || 'sk-lol-lan';
        // Pre-select the farm's model so OWUI always has a default selected. Without
        // this, OWUI has no default over an OpenAI connection, so switching the served
        // model (via the `lol up` picker) leaves chats with a stale/blank selection and
        // the user must pick a model on every message. The client feeds the farm's own
        // advertised default here, so OWUI auto-selects whatever the farm serves —
        // env-authoritative each launch, and it re-applies when the model changes
        // (the sidecar restarts on repoint).
        if (input.defaultModel) env.DEFAULT_MODELS = input.defaultModel;
    } else {
        // No farm discovered yet → keep OWUI from reaching the public OpenAI API
        // (its default base URL) while we wait. Privacy intent: only the farm.
        env.ENABLE_OPENAI_API = 'false';
    }

    // Web search — the farm hosts one shared SearXNG and advertises it in the
    // beacon. Search runs from THIS machine. Web search v2 (2026-10-05): OWUI's
    // search_web goes to this app's main process (webSearch.ts, behind the
    // Computer's loopback listener and its bearer), which asks the farm's SearXNG,
    // reads the top pages and hands back their best passages. OWUI 0.10.x and
    // 0.11.4 POST {query, count} with no timeout; main answers within its own
    // deadline. When that listener could not start (its port taken), OWUI asks
    // SearXNG itself (the `/search?q=<query>` suffix is mandatory: OWUI substitutes
    // <query>), in the question's own language. Both: 5 results, and a page the model
    // fetches itself (fetch_url) cut at 12000 characters. Measured on 12 fresh facts
    // (OWUI 0.11.4): 2/12 right with OWUI's searxng engine and 3 results, 9/12 with
    // tuned engines (Yandex still among them then) and these knobs, 10/12 through
    // main — at 2.3 generations a message, as cheap as web search off. Every knob
    // here exists in 0.10.x too.
    // No searxngUrl → no env → the feature stays hidden, exactly as before.
    if (input.searxngUrl) {
        env.ENABLE_WEB_SEARCH = 'true';
        env.WEB_SEARCH_RESULT_COUNT = '5';
        env.WEB_SEARCH_CONCURRENT_REQUESTS = '10';
        env.WEB_FETCH_MAX_CONTENT_LENGTH = '12000';
        if (computerMcp) {
            env.WEB_SEARCH_ENGINE = 'external';
            env.EXTERNAL_WEB_SEARCH_URL = new URL(WEB_SEARCH_PATH, computerMcp.url).href;
            env.EXTERNAL_WEB_SEARCH_API_KEY = computerMcp.token;
        } else {
            env.WEB_SEARCH_ENGINE = 'searxng';
            env.SEARXNG_QUERY_URL = `${input.searxngUrl.replace(/\/+$/, '')}/search?q=<query>`;
            env.SEARXNG_LANGUAGE = 'auto';
        }
    }

    // Neural TTS — the farm hosts a shared Kokoro voice server and advertises it in
    // the beacon; point OWUI's OpenAI-compatible TTS at it (overriding the empty
    // client-side default above). No farm TTS → AUDIO_TTS_ENGINE stays '' (Web
    // Speech), exactly as before. The URL already ends in /v1.
    if (input.tts && input.tts.url) {
        env.AUDIO_TTS_ENGINE = 'openai';
        env.AUDIO_TTS_OPENAI_API_BASE_URL = input.tts.url;
        env.AUDIO_TTS_OPENAI_API_KEY = 'sk-lol-tts';   // keyless LAN server; OWUI needs a non-empty key
        env.AUDIO_TTS_MODEL = input.tts.model || 'kokoro';
        env.AUDIO_TTS_VOICE = input.tts.voice || 'af_heart';
    }
    // Call mode speaks a reply sentence by sentence while it is still being written: OWUI 0.11.4's frontend cuts the
    // streamed text at . ! ? and line breaks (a piece under 4 words or 50 characters joins the next) and asks
    // /audio/speech for each piece. 'punctuation' is OWUI's default; restated so a pin bump cannot turn it off.
    env.AUDIO_TTS_SPLIT_ON = 'punctuation';

    // Speech to text on the farm (2026-10-09): OWUI's microphone and Call mode send each recording to the farm's
    // service (OpenAI's /audio/transcriptions; OWUI appends that path to the base URL, without trimming a slash),
    // instead of the local faster-whisper "base" on this CPU. The snapshot's `stt` decides the server and the model,
    // so another transcriber is a farm-side change. The recording goes to the trusted-LAN farm to be written down and
    // is dropped there; OWUI keeps its own copy in DATA_DIR/cache/audio, on this computer, as it does with the local
    // engine. No farm STT → the local engine above, exactly as before.
    if (input.stt && input.stt.url && input.stt.key) {
        env.AUDIO_STT_ENGINE = 'openai';
        env.AUDIO_STT_OPENAI_API_BASE_URL = `${input.stt.url.replace(/\/+$/, '')}/v1`;
        env.AUDIO_STT_OPENAI_API_KEY = input.stt.key;
        env.AUDIO_STT_MODEL = input.stt.model;
    }

    // Document OCR — the farm hosts one shared "lol-extract" service and advertises
    // it in the beacon; point OWUI's content-extraction engine at it so every
    // uploaded image / scanned PDF is OCR'd (searchable AND transcribable) with zero
    // client setup. This is the ONLY OWUI surface that receives an uploaded file's
    // bytes (external tool servers never do — verified against OWUI 0.10.2), so both
    // the RAG and vision-transcript goals funnel through this one engine. OWUI does
    // PUT <url>/process itself; the loader requires BOTH a url AND a non-empty key.
    // The raw file transits to the trusted-LAN farm for extraction (that's where the
    // GPU/vision model is), same trust boundary as SearXNG receiving queries; the
    // extracted text is then indexed as above (the farm's document search, or MiniLM). No farm OCR
    // → nothing set → OWUI's built-in default extractor, exactly as before.
    if (input.extract && input.extract.url) {
        env.CONTENT_EXTRACTION_ENGINE = 'external';
        env.EXTERNAL_DOCUMENT_LOADER_URL = input.extract.url.replace(/\/+$/, '');
        env.EXTERNAL_DOCUMENT_LOADER_API_KEY = input.extract.key || 'sk-lol-ocr';
    }

    // The Computer as a tool server Open WebUI's models can use (owner, 2026-09-27; this machine only), and the
    // Blender tools while they are on (BLENDER_TOOLS_ENV_PLAN, 2026-11-27; before, the renderer wrote them into the
    // person's own tool servers, which Open WebUI 0.13.4 dropped).
    const tools = toolServerConnections(computerMcp, blenderTools, twinmotionTools, unrealTools);
    if (tools) env.TOOL_SERVER_CONNECTIONS = tools;
    Object.assign(env, imagesEnv(computerMcp, !!input.comfyq));
    return env;
}

/** Open WebUI's own image making and editing, answered by this listener with ComfyQ (OWUI_IMAGE_EDIT_PLAN, the owner
 * 2026-12-23 14:21: on whenever the farm offers ComfyQ, generation too). Its public env, both engines on one address
 * and key, which 0.14.3 folds into one image connection with two models (`migrate_legacy_image_config`, rebuilt at every
 * start with ENABLE_PERSISTENT_CONFIG=false) and 0.14.0 reads as two engines; both run in
 * docs/spike/runs/owui_image_edit_spike.js. The chat's Image switch stays the person's. `comfyq` is the farm's plugin
 * switch (its beacon's plugins.comfyq.enabled), not its machines: they come and go, and each change would restart Open
 * WebUI. PURE. */
export function imagesEnv(computer: { token: string; imagesUrl?: string } | null, comfyq: boolean): Record<string, string> {
    if (!computer || !computer.imagesUrl || !comfyq) return {};
    const base = computer.imagesUrl;
    return {
        ENABLE_IMAGE_GENERATION: 'true', IMAGE_GENERATION_ENGINE: 'openai', IMAGES_OPENAI_API_BASE_URL: base,
        IMAGES_OPENAI_API_KEY: computer.token, IMAGE_GENERATION_MODEL: PICTURE_MODEL,
        ENABLE_IMAGE_EDIT: 'true', IMAGE_EDIT_ENGINE: 'openai', IMAGES_EDIT_OPENAI_API_BASE_URL: base,
        IMAGES_EDIT_OPENAI_API_KEY: computer.token, IMAGE_EDIT_MODEL: EDIT_MODEL,
    };
}
