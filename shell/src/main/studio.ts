// The IDE's coding agent (docs/plans/IDE_PLAN.md): DeepSeek Harness (dsh) driven over its SDK — JSON-RPC 2.0, one message
// per line on stdio — from the main process, on dsh's OWN Node (its native addon refuses Electron 42; probe
// 2026-09-28), with a profile patch written from the current farm before every start.
//
//   - One runtime per window. A different project, model, farm or output cap restarts it.
//   - A dsh session lives as long as its process (the SDK has no resume): a thread's FIRST prompt in a runtime
//     carries the renderer's recap, and the files on disk are the real state.
//   - Stop = kill the process tree (the SDK has no cancel either).
//   - Nothing leaves but the farm's /v1: the patch turns off every DeepSeek cloud row, web fetch/search, the
//     shell (a command of the agent is run by LlmOnLan, after a yes: agentCommand.ts), jobs, goals, subagents and workflows; the env turns telemetry off and hands dsh no other secret.
//   - Preview: one static server per project on 127.0.0.1 (a Host check against DNS rebinding), GET only, the
//     project folder only.
import { spawn, execFile, ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { removeTree } from './removeTree';
import { killTree, sendFile } from './util';
import { agentFiles, filesStep } from './agentFiles';
import { whereOf, type Documents } from './documents';
import { commandAbout, commandWords, noteCommand, plainly, readCommand, readCommands, runCommand, settle, wallDown, type CommandNote } from './agentCommand';
import { COMPACT_HEADROOM, COMPACT_MS, MEMORY_JS, compactsAt, notCompacted, readCompacted, readMemory, summaryRoom, type AgentMemory, type Compacted } from './agentMemory';
import { BIN_EXT, TEXT_EXT, projectDir, resolveIn, validateId } from './projectsPath';
import {
    AGENT, PERSON, OID_RE, Commit, FileChange, commitAll, history, changes, restore, getRemote, setRemote, push, pull, merging, keepOut,
} from './projectGit';
import { metaWritten } from './projects';
import { INSIDE, type PageCheck } from './pageCheck';
import { projectFiles, runArgv, runWords, type RunRequest, type RunResult } from './runProgram';
import { PAGE_GRAPHS_PATH } from './pageGraphs';

/** The pinned upstream (the runtime download fetches exactly this; see docs/plans/IDE_PLAN.md §3.5). */
export const DSH_VERSION = '0.1.7-rc.2';

export type StudioErrCode = 'E_ARGS' | 'E_FARM' | 'E_RUNTIME' | 'E_PROJECT' | 'E_BUSY' | 'E_START' | 'E_STOPPED' | 'E_SKILL' | 'E_IDLE';
export type StudioErr = { ok: false; code: StudioErrCode; message: string };
const err = (code: StudioErrCode, message: string): StudioErr => ({ ok: false, code, message });

export interface StudioDiff { path: string; oldText: string; newText: string }
/** What the renderer is told about a turn: small, path-relative, never the raw event (those carry whole files). */
export type StudioRecord =
    | { kind: 'step'; text: string; reasoning: string; stopReason: string | null; outTokens: number | null }
    | { kind: 'call'; callId: string; name: string; target: string }
    | { kind: 'result'; callId: string; ok: boolean; created: boolean; diffs: StudioDiff[]; error: string | null }
    // `error`: only for 'seats-full' (the farm's 429, as pi-ai wrote it), which the page turns into a seat-wait.
    | { kind: 'end'; reason: string; error?: string }
    // "Keep going until done" (dsh's goal loop): the goal as the model set it, and each round dsh starts on its own.
    | { kind: 'goal'; phase: string; rounds: number; max: number | null; objective: string; blocked: string }
    | { kind: 'round'; n: number }
    // "Tell it": the sentence (by its id) is in the request the model gets now.
    | { kind: 'heard'; id: string }
    // "Let the agent run commands": what it asks (the words of plainly: nothing hidden), then the answer, or how it ended. `printed` is what the model gets too.
    | { kind: 'command'; id: string; state: 'asked' | 'running' | 'no' | 'done'; command?: string; why?: string; project?: string; ok?: boolean; how?: string; printed?: string }
    // Its memory was nearly full, so it compacts it by itself (agentMemory.ts); then what became of it (`why`: it could not).
    | { kind: 'compacting' }
    | ({ kind: 'compacted' } & (Compacted | { why: string }));

/** "Keep going until done": at most this many rounds, whatever the model asks for (a round is a whole agent turn).
 *  ponytail: a constant; a per-project setting if people need longer loops. */
export const GOAL_ROUNDS = 10;
/** What a person's "keep going" switch adds to their message: only the model can start a dsh goal (create_goal). */
export const GOAL_PROMPT = 'Take this on as a goal and keep working on it round after round until it is really finished; '
    + 'check your own work in the files before you mark the goal complete.\n\n';
/** A reply cut at its token limit (PI_IDEAS idea 2, owner 2026-12-30): dsh drops the tool call it was writing and ends
 *  the turn there, so a long file was lost without a word to the model. This is said to it in the same session and the
 *  turn goes on, at most CUTS times: a model that writes the same huge file again must end. */
export const CUTS = 2;
export const CUT_PROMPT = 'Your last reply was cut: it was longer than one reply may be. If it was writing or editing a file, '
    + 'that call was not run and nothing of it was saved. Go on from what the files hold now, in smaller pieces: write a '
    + 'first part of the file, then add each next part with an edit, one a reply.';
/** "Plan first" (STUDENT_PLAN_MODE_PLAN, a person's switch): what a planning turn adds to the person's message. While the
 *  turn runs the fence refuses every write and edit (PLAN_MARKER), so a plan is all the turn can produce. */
export const PLAN_PROMPT = 'Plan first: in this turn you cannot change any file (writing and editing stay off until the '
    + 'person approves). Read what you need in the project, then answer with a numbered plan: the files you would create '
    + 'or change, what each change does, and how to check it worked. Then stop: the person approves the plan or asks for '
    + 'changes. Write the plan in the language of my request, which comes now.\n\n';   // the last sentence: without it 4 plans of 12 came in English to a request in French, with it 0 of 12 (Qwen4, DEVLOG 2027-01-01)
/** The file that tells the fence (FENCE_JS) a planning turn is running: beside the fence, in DATA_DIR/lol-studio/dsh. */
export const PLAN_MARKER = 'lol-planning';

/** "Tell it" (SPEAK_WHILE_IT_WORKS_PLAN): what a person writes while the agent works waits in this folder beside the fence,
 *  one file a sentence, until the agent's next step takes it (TELL_JS). */
export const TOLD_DIR = 'lol-told';
/** What the agent is given: the sentence, and what it is worth. */
export const toldText = (text: string): string => '(The person wrote this while you were working. It belongs to the same request: where it changes '
    + `what was asked, follow it, and correct what you have already written.)\n\n${text}`;

/** Days a coding-agent session log is kept (plans ▸ Next 10, owner 2026-11-13). */
export const SESSION_KEEP_DAYS = 30;

/**
 * dsh's session logs older than `days` go: DSH_HOME/sessions/<project>/<session>/, each judged by its newest file (or
 * the folder's own time when empty); a project folder left empty goes too. Real folders only (a link is skipped). The
 * logs are history: a session lives as long as its process, so nothing reads one back (a thread starts fresh with its
 * recap). Returns how many sessions went.
 */
export function pruneSessions(home: string, now = Date.now(), days = SESSION_KEEP_DAYS): number {
    const root = path.join(home, 'sessions');
    const cutoff = now - days * 86400000;
    const newest = (dir: string): number => {
        let m = 0;
        try { m = fs.statSync(dir).mtimeMs; } catch { /* gone */ }
        try {
            for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
                const p = path.join(dir, e.name);
                const t = e.isDirectory() ? newest(p) : e.isFile() ? fs.statSync(p).mtimeMs : 0;
                if (t > m) m = t;
            }
        } catch { /* unreadable: judged by what was read */ }
        return m;
    };
    let gone = 0;
    let projects: fs.Dirent[] = [];
    try { projects = fs.readdirSync(root, { withFileTypes: true }); } catch { return 0; }
    for (const p of projects) {
        if (!p.isDirectory()) continue;
        const pdir = path.join(root, p.name);
        let sessions: fs.Dirent[] = [];
        try { sessions = fs.readdirSync(pdir, { withFileTypes: true }); } catch { continue; }
        for (const s of sessions) {
            if (!s.isDirectory()) continue;
            const sdir = path.join(pdir, s.name);
            if (newest(sdir) >= cutoff) continue;
            try { removeTree(sdir); gone++; } catch { /* in use: next start */ }
        }
        try { if (fs.readdirSync(pdir).length === 0) fs.rmdirSync(pdir); } catch { /* not empty, or in use */ }
    }
    return gone;
}

/**
 * DROP_TO_MESSAGE_PLAN step 0 (2026-12-08): the pictures a person sent the agent with a message are kept by dsh in its
 * own content-addressed store, DSH_HOME/attachments/v1/objects/<2 hex>/<sha256>, which sits outside sessions/. They go
 * at the same age as the session logs: a session lives as long as its process, so nothing reads an old one back.
 * Plain files only (a link is skipped); a shard folder left empty goes too. Returns how many pictures went.
 */
export function pruneAttachments(home: string, now = Date.now(), days = SESSION_KEEP_DAYS): number {
    const root = path.join(home, 'attachments', 'v1', 'objects');
    const cutoff = now - days * 86400000;
    let gone = 0;
    let shards: fs.Dirent[] = [];
    try { shards = fs.readdirSync(root, { withFileTypes: true }); } catch { return 0; }
    for (const s of shards) {
        if (!s.isDirectory()) continue;
        const sdir = path.join(root, s.name);
        let files: fs.Dirent[] = [];
        try { files = fs.readdirSync(sdir, { withFileTypes: true }); } catch { continue; }
        for (const f of files) {
            if (!f.isFile()) continue;
            const p = path.join(sdir, f.name);
            try { if (fs.statSync(p).mtimeMs < cutoff) { fs.rmSync(p, { force: true }); gone++; } } catch { /* in use: next start */ }
        }
        try { if (fs.readdirSync(sdir).length === 0) fs.rmdirSync(sdir); } catch { /* not empty, or in use */ }
    }
    return gone;
}

/**
 * SKILL_SWITCH_PLAN (approved 2026-12-09): a skill switched off waits in DATA_DIR/skills.off, beside DATA_DIR/skills,
 * which is the only folder dsh is given. dsh 0.1.7-rc.2's skill-filesystem has no per-skill option; it watches its
 * folder, and a new session lists what is there (an open one keeps the list it began with: step 0, 2026-12-09).
 */
export const SKILLS_OFF = 'skills.off';
const SKILL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export interface SkillInfo { name: string; description: string; on: boolean; bundled: boolean }

/** PURE: the first sentence of a SKILL.md's front-matter `description` (one line, or YAML's folded `>-` block). */
export function skillDescription(text: string): string {
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(text || ''));
    if (!fm) return '';
    const lines = fm[1].split(/\r?\n/);
    const at = lines.findIndex((l) => /^description\s*:/.test(l));
    if (at < 0) return '';
    let v = lines[at].replace(/^description\s*:\s*/, '').trim();
    if (/^[>|][+-]?$/.test(v) || v === '') {
        const more: string[] = [];
        for (const l of lines.slice(at + 1)) { if (!/^\s+\S/.test(l)) break; more.push(l.trim()); }
        v = more.join(' ');
    }
    v = v.replace(/^["']|["']$/g, '');
    const first = /^(.+?[.!?])(\s|$)/.exec(v);
    const s = (first ? first[1] : v).trim();
    return s.length > 240 ? s.slice(0, 239) + '…' : s;
}

/** The skills a person has, on and off, by name; `bundled` for the ones LlmOnLan ships. A folder without a SKILL.md is
 * not a skill. A name in both folders shows as on (the one dsh sees). */
export function listSkills(dataDir: string, bundledDir?: string): SkillInfo[] {
    let shipped: string[] = [];
    try { if (bundledDir) shipped = fs.readdirSync(bundledDir); } catch { /* none */ }
    const out: SkillInfo[] = [];
    for (const [dir, on] of [[path.join(dataDir, 'skills'), true], [path.join(dataDir, SKILLS_OFF), false]] as [string, boolean][]) {
        let names: string[] = [];
        try { names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { /* none */ }
        for (const name of names) {
            if (out.some((s) => s.name === name)) continue;
            let text = '';
            try { text = fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8'); } catch { continue; }
            out.push({ name, description: skillDescription(text), on, bundled: shipped.includes(name) });
        }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Switch a skill: its folder moves between DATA_DIR/skills and DATA_DIR/skills.off, whole (a person's edits go with
 * it). Only a plain name (no path, no `..`); never over a folder already there. */
export function moveSkill(dataDir: string, name: unknown, on: boolean): { ok: true } | StudioErr {
    if (typeof name !== 'string' || !SKILL_NAME.test(name) || name.includes('..')) return err('E_ARGS', 'not a skill name');
    const onDir = path.join(dataDir, 'skills', name);
    const offDir = path.join(dataDir, SKILLS_OFF, name);
    const [from, to] = on ? [offDir, onDir] : [onDir, offDir];
    if (!fs.existsSync(path.join(from, 'SKILL.md'))) return err('E_SKILL', on ? `The skill ${name} is not switched off.` : `There is no skill ${name} switched on.`);
    if (fs.existsSync(to)) return err('E_SKILL', `A folder ${name} is in both skills folders: keep one (Open skills folder).`);
    try {
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.renameSync(from, to);
    } catch (e) {
        return err('E_SKILL', `The skill ${name} could not be moved: ${(e as Error).message}`);
    }
    return { ok: true };
}

/** The picture types dsh 0.1.7-rc.2's `session/prompt` takes inline (SdkEncodedImageBlock). */
const PICTURE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
/** At most this many pictures with one message (DROP_TO_MESSAGE_PLAN: the composer's own limit). */
export const PROMPT_PICTURES_MAX = 4;
/** A picture's base64, at most: the page sends JPEGs the intake already capped near 1.5 MB. */
const PICTURE_B64_MAX = 8 * 1024 * 1024;

/**
 * PURE: the pictures a page asks to send with a message, checked at the trust boundary (main's IPC handler and
 * `prompt` both call it). `undefined` is none; anything malformed is null (the whole prompt is refused).
 */
export function checkPictures(x: unknown): { type: 'image'; data: string; mimeType: string }[] | null {
    if (x === undefined) return [];
    if (!Array.isArray(x) || x.length > PROMPT_PICTURES_MAX) return null;
    const out: { type: 'image'; data: string; mimeType: string }[] = [];
    for (const p of x) {
        if (!p || typeof p !== 'object') return null;
        const { data, mimeType } = p as { data?: unknown; mimeType?: unknown };
        if (typeof mimeType !== 'string' || !PICTURE_TYPES.has(mimeType)) return null;
        if (typeof data !== 'string' || !data || data.length > PICTURE_B64_MAX || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return null;
        out.push({ type: 'image', data, mimeType });
    }
    return out;
}

/** `model`: the farm's default model id (an agent page's model when it names none) — never a credential. */
export interface StudioFarm { endpoint: string; key: string | null; ctxPerSlot: number | null; model?: string | null }

/** "Keep going": a turn cut on max-tokens disarms dsh's goal, and 8192 cut real goal work (the P5-L spike). */
const GOAL_MAX_TOKENS = 16384;

/** The window dsh is told: the farm's context per slot clamped as LOL Vibe clamps its meter (renderer/chat/ctx/budget.mjs
 *  trustedBudget — mirrored, main cannot import the renderer's modules): 1024–262144, 32768 when the farm says nothing.
 *  A farm advertising 1M per slot would otherwise put dsh's compaction past anything the engine holds. */
export function agentWindow(ctxPerSlot: number | null | undefined): number {
    const n = Number(ctxPerSlot);
    if (!Number.isFinite(n) || n <= 0) return 32768;
    return Math.min(262144, Math.max(1024, Math.floor(n)));
}

/**
 * The reply room a turn asks for. A plain turn: what the page asked (the model's profile), ≥ 512. "Keep going": at least
 * GOAL_MAX_TOKENS, but dsh compacts at min(0.8·W, W − out − headroom) and at 16384 a 24k window compacted at 4k and a
 * ≤ 20k one never — so on a small window the loop's room shrinks until the trigger stays at a quarter of the window,
 * never below a plain turn's. A room above 8192 (the farm's reply limit, for a model with no profile: projects/models.mjs)
 * shrinks the same way, never below 8192: 32768 on a 64k window, 20480 on a 32k one, 8192 on 16k.
 */
export function agentMaxTokens(asked: unknown, window: number, goals: boolean): number {
    const asked0 = Math.floor(Number(asked) || 8192);
    const plain = asked0 > 8192 ? Math.min(asked0, Math.max(8192, Math.floor(window * 3 / 4) - COMPACT_HEADROOM)) : asked0;
    const loop = goals ? Math.min(GOAL_MAX_TOKENS, Math.floor(window * 3 / 4) - COMPACT_HEADROOM) : 0;
    return Math.min(65536, Math.max(512, plain, loop));
}

export interface StudioRuntime { node: string; bin: string }
/** `pageCheck` comes after `done`, a few seconds later, for a turn that changed files (VIBE_PAGE_ERRORS_PLAN). */
/** `memory`: how full the agent's memory of a chat is; with `threadId: null`, it has none left of any chat (its program ended). */
export interface StudioEmit { memory?: { threadId: string | null; now: AgentMemory | null }; turnId: string; rec?: StudioRecord; done?: { reason: string; error?: string }; pageCheck?: PageCheck; pageChecking?: boolean }

const TEXT_CAP = 20000;   // per diff side: the Changes view shows an edit, not a whole file
const clip = (s: unknown, n: number): string => (typeof s === 'string' ? (s.length > n ? s.slice(0, n) + '…' : s) : '');

/** The one thing every conversation is told about p5.js (VIBE_P5_PLAN step 1): where the project's own copy is. Here, and not a skill: a skill's
 *  line in the list of skills is paid by every conversation too, and was longer (RESULTS ▸ p5.js in a LOL Vibe project). Not in a film. */
export const P5_LINE = 'p5.js in a page: <script src="vendor/p5/p5.min.js"></script>, never from the internet. LlmOnLan puts that file (p5.js 1.11) there when the page opens: '
    + 'never create, read or search it. No p5.sound, picture or font comes with it. A page that already loads p5 from the internet stays as it is.';

/** The profile patch (YAML; every string written as a JSON string, which YAML reads as-is). */
export function buildPatch(o: { baseUrl: string; model: string; contextWindow: number; maxTokens?: number; skillsDir: string; listsDir?: string; hooksConfig?: string; memoryPlugin?: string; tellPlugin?: string; filesPlugin?: string; runPlugin?: string; commandPlugin?: string; documentsPlugins?: string[]; goals?: boolean; computer?: { url: string }; vision?: boolean; film?: boolean }): string {
    const q = (s: string) => JSON.stringify(s);
    const inserts: string[] = [];
    // The project fence (FENCE_JS): Claude Code-style command hooks, before every file tool.
    if (o.hooksConfig) {
        inserts.push(
            '    - id: hooks-claude-code',
            "      name: '@deepseek-ai/dsh-hooks-claude-code'",
            '      config:',
            `        configPath: ${q(o.hooksConfig)}`,
            '        defaultTimeoutMs: 10000',
        );
    }
    // "Tell it": a plugin of ours (TELL_JS), which gives the agent what the person wrote since its last step.
    if (o.tellPlugin) inserts.push('    - id: lol-tell', `      name: ${q(pathToFileURL(o.tellPlugin).href)}`);
    // How full its memory is, and "Compact now" (VIBE_CONTEXT_PLAN): a plugin of ours too (MEMORY_JS).
    if (o.memoryPlugin) inserts.push('    - id: lol-memory', `      name: ${q(pathToFileURL(o.memoryPlugin).href)}`);
    // The tool `files` (AGENT_COMMANDS_PLAN step 1): list, move, copy, delete, a plugin of ours too (FILES_JS).
    if (o.filesPlugin) inserts.push('    - id: lol-files', `      name: ${q(pathToFileURL(o.filesPlugin).href)}`);
    // "Let the agent run its code" (a person's switch): the tool `run`, a plugin of ours too (RUN_JS).
    if (o.runPlugin) inserts.push('    - id: lol-run', `      name: ${q(pathToFileURL(o.runPlugin).href)}`);
    // "Let the agent run commands" (a person's switch): the tool `command` (COMMAND_JS), which only asks. dsh's own shell tools stay off.
    if (o.commandPlugin) inserts.push('    - id: lol-command', `      name: ${q(pathToFileURL(o.commandPlugin).href)}`);
    // The folder of documents a person gave this project: search_documents and read_document (documentsJs), or LOL Chat's notes and workspace: there only with one of them.
    (o.documentsPlugins || []).forEach((p, i) => inserts.push(`    - id: lol-documents-${i + 1}`, `      name: ${q(pathToFileURL(p).href)}`));
    // "Use the Computer" (a person's switch): the Computer's MCP server as the agent's hands — build and run graphs.
    // Its bearer is read from the runtime's env (LOL_MCP_TOKEN, runtimeEnv), never written into this file (it lives in
    // the data folder). Devices stay a dry run: no MCP tool arms the outputs (mcp.ts).
    if (o.computer) {
        inserts.push(
            '    - id: mcp-computer',
            "      name: '@deepseek-ai/dsh-mcp-client'",
            '      config:',
            '        serverName: computer',
            '        transport: streamable-http',
            `        url: ${q(o.computer.url)}`,
            '        headers:',
            '          Authorization: !!js "`Bearer ${process.env.LOL_MCP_TOKEN}`"',
            '        toolCallTimeoutMs: 300000',   // a graph that still runs is said at 270 s (mcp-tools.mjs RUN_WAIT_MS)
            '        failOnStartupError: false',
        );
    }
    // dsh's goal loop only when a person switched on "Keep going until done" — never on the model's own initiative
    // (create_goal's words invite it for any long request). command-goal stays off: nothing in the SDK reaches it.
    const goalOff = o.goals ? [] : ['tool-goal', 'goal-round-driver'];
    // session-title-llm: a ≤ 64-token title call beside the first step (a second request on our seat) for a title LOL
    // never shows — dsh's sdk bundle turns it off already; said here too, so a pin bump cannot bring it back unseen.
    const off = [
        'session-title-llm', 'tool-pwsh', 'tool-bash', 'tool-jobs', ...goalOff, 'tool-ralph', 'command-goal',
        'tool-subagent', 'tool-subagent-fork', 'tool-subagent-control', 'tool-subagent-list-agents',
        'tool-workflow', 'workflow-ptc', 'tool-web', 'web-search-deepseek', 'web-fetch-http', 'web',
        'session-telemetry-otel', 'session-log-deepseek', 'plugin-package-inventory-deepseek',
        'llm-deepseek', 'llm-deepseek-account', 'deepseek-account',
        // dsh's own plan mode: LOL Vibe never enters it (Plan first is LOL's, STUDENT_PLAN_MODE_PLAN), and its
        // exit_plan_mode only ever came back refused, a lost step (Qwen3.6 in 4 tasks of 7, 2026-11-21).
        'plan-mode',
    ];
    return [
        '# Written by LlmOnLan before every start of its coding agent (src/main/studio.ts). Edits are overwritten.',
        '- id: llm-pi-ai',
        '  config:',
        '    providers:',
        '      lolfarm:',
        '        displayName: LlmOnLan farm',
        '        api: openai-completions',
        `        baseURL: ${q(o.baseUrl)}`,
        '        apiKeyEnv: LOL_FARM_KEY',
        // dsh retries a failed step itself (llm-retry: 5 tries, 0.5–10 s). Not a 429 (RATE_LIMIT): that is the farm's
        // seat gate, and LOL Vibe's seat-wait waits for a free seat instead of knocking five times (projectEvent
        // reports it). The rest stays retried: a LiteLLM restart answers 502 for a few seconds.
        '        retryPolicy:',
        '          mode: normal',
        '          retryableCodes: [EMPTY_RESPONSE, SERVER, TIMEOUT, TRANSPORT]',
        '        models:',
        `          - id: ${q(o.model)}`,
        `            contextWindow: ${Math.max(4096, Math.floor(o.contextWindow))}`,
        // PICTURE_TO_PAGE step 2: dsh takes a declared model as text-only, and its read_image refuses a text-only model
        // (dsh-tool-fs assertImageCapableRoute). Declared only when the farm says this model sees pictures, so a blind
        // one is never sent a picture it would answer with an error.
        ...(o.vision ? ['            input: [text, image]'] : []),
        '- id: agent-default-model',
        '  config:',
        '    provider: lolfarm',
        `    model: ${q(o.model)}`,
        // dsh's own suffix (the folder) after ours: what is the same for everybody comes first, and the engine reads it once.
        ...(o.film ? [] : ['- id: system-prompt', '  config:', `    personaSuffix: ${q(`${P5_LINE}\n\nYour working directory is {{cwd}}.`)}`]),
        '- id: skill-filesystem',
        '  config:',
        '    includeDefaultRoots: false',
        `    customSkillDirs: [${q(o.skillsDir)}]`,
        // Compaction's defaults keep 65536 tokens of headroom: on a 32k window (also our fallback) its budget is
        // negative and it NEVER compacts, so a long conversation dies on max-tokens (the P5-L spike: stalled at
        // round 5; with this, 17 compactions and done — docs/research/p5-loop-spike/RESULTS.md).
        '- id: compaction-basic',
        '  config:',
        `    headroomTokens: ${COMPACT_HEADROOM}`,
        `    maxTokens: ${summaryRoom(o.maxTokens || 0)}`,
        // A film's list (film.json) is one line a shot, and a person may write 20,000 characters in one. dsh's reader cuts a line at 2,000,
        // and the agent that writes the list again would lose the rest: in a film's folder it reads them whole.
        ...(o.film ? ['- id: tool-fs', '  config:', '    readMaxLineLength: 40000'] : []),
        ...(o.goals ? ['- id: goal', '  config:', `    defaultMaxGoalRounds: ${GOAL_ROUNDS}`] : []),
        // Over 100 files (or about 12,500 tokens) dsh saves the whole answer in a file and tells the agent to read it: in the temporary
        // folder by default, which the fence refuses. Here, beside the fence, which lets `read` and `grep` in (2026-12-31).
        ...(o.listsDir ? ['- id: spill-local', '  config:', `    root: ${q(o.listsDir)}`] : []),
        ...off.map((id) => `- { id: ${id}, disabled: true }`),
        ...(inserts.length ? ['- insert:', ...inserts] : []),
        '',
    ].join('\n');
}

/** A path as the project sees it: relative, forward slashes; outside the project it stays as given. */
export function relPath(p: unknown, dir: string): string {
    if (typeof p !== 'string' || !p) return '';
    if (!path.isAbsolute(p)) return p.split(path.sep).join('/').replace(/^\.\//, '');
    // The agent names a file by its real place: a projects folder reached through a link (a Mac's /var) has two names.
    let real = dir; try { real = fs.realpathSync.native(dir); } catch { /* not there: its own name only */ }
    for (const top of [dir, real]) {
        const rel = path.relative(top, p);
        if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return rel.split(path.sep).join('/');
    }
    return p;
}

/** What a `run` runs, for the step log: the file and its arguments, the tests, or the first line of the code. */
function runTarget(a: any, dir: string): string {
    if (typeof a.code === 'string' && a.code.trim()) return clip(a.code.trim().split('\n')[0], 80);
    const file = typeof a.file === 'string' && a.file ? relPath(a.file, dir) : '';
    return clip([a.tests === true ? 'tests' : '', file, ...(Array.isArray(a.args) && a.tests !== true ? a.args : [])].filter(Boolean).join(' '), 120);
}

/** One dsh session event → the record the renderer gets, or null for the ones it has no use for. */
export function projectEvent(ev: any, dir: string): StudioRecord | null {
    const d = ev && ev.data;
    if (!d) return null;
    switch (ev.type) {
        case 'assistant/message': {
            const blocks: any[] = (d.message && Array.isArray(d.message.content)) ? d.message.content : [];
            const join = (type: string) => blocks.filter((b) => b && b.type === type && typeof b.text === 'string').map((b) => b.text).join('\n\n');
            const resp = d.message && d.message.source && d.message.source.replayState && d.message.source.replayState.response;
            return {
                kind: 'step', text: join('text'), reasoning: join('reasoning'),
                stopReason: resp && typeof resp.stopReason === 'string' ? resp.stopReason : null,
                outTokens: d.usage && Number.isFinite(d.usage.outputTokens) ? d.usage.outputTokens : null,
            };
        }
        case 'tool/call': {
            let args: any = {};
            try { args = JSON.parse(d.arguments || '{}') || {}; } catch { /* a garbled call still shows its name */ }
            const name = String(d.name || '').replace(/^mcp__computer__/, 'Computer: ');
            if (name === 'files') { const s = filesStep(args, (p) => relPath(p, dir)); return { kind: 'call', callId: String(d.callId || ''), name: s.name, target: clip(s.target, 160) }; }
            const target = args.file_path != null ? relPath(args.file_path, dir)
                : name === 'run' ? runTarget(args, dir)
                : name === 'command' ? clip(plainly(String(args.command || '').trim().split('\n')[0]), 120)
                : name === 'search_documents' ? clip(plainly(String(args.query || '')), 120)
                : args.pattern != null ? clip(String(args.pattern), 120)
                    : args.name != null ? clip(String(args.name), 120)
                        // "Use the Computer": a graph's title, or the kind of box
                        : args.title != null ? clip(String(args.title), 120) : args.type != null ? clip(String(args.type), 60) : '';
            return { kind: 'call', callId: String(d.callId || ''), name, target };
        }
        case 'tool/result': {
            const m = d.message || {};
            const text = Array.isArray(m.content) ? m.content.map((c: any) => (c && typeof c.text === 'string' ? c.text : '')).join('') : '';
            const meta = d.meta || {};
            const diffs: StudioDiff[] = Array.isArray(meta.diffs) ? meta.diffs.slice(0, 20).map((x: any) => ({
                path: relPath(x && x.path, dir), oldText: clip(x && x.oldText, TEXT_CAP), newText: clip(x && x.newText, TEXT_CAP),
            })) : [];
            return {
                kind: 'result', callId: String(m.toolCallId || (m.source && m.source.callId) || ''), ok: m.isError !== true,
                created: meta.operation === 'create', diffs,
                error: m.isError === true ? clip(text.split(dir).join('.'), 300) : null,
            };
        }
        case 'turn/end': {
            // A 429 (pi-ai's RATE_LIMIT, never retried — buildPatch) is the farm's seat gate: the page's seat-wait takes it.
            const e = d.reason && d.reason.kind === 'error' ? d.reason.error : null;
            if (e && e.code === 'RATE_LIMIT') return { kind: 'end', reason: 'seats-full', error: clip(String(e.message || ''), 2000) };
            return { kind: 'end', reason: String((d.reason && d.reason.kind) || 'completed') };
        }
        case 'goal/change': {
            const g = d.goal || null;
            return {
                kind: 'goal', phase: g ? String(g.phase || '') : 'none',
                rounds: Number.isFinite(d.roundsStarted) ? d.roundsStarted : 0,
                max: g && Number.isFinite(g.maxGoalRounds) ? g.maxGoalRounds : null,
                objective: g ? clip(g.objective, 300) : '', blocked: g ? clip(g.blockedReason, 300) : '',
            };
        }
        case 'user/message': {
            // Only the rounds dsh starts itself (source.kind "goal"), and a sentence said while it works, now read (TELL_JS);
            // a person's own message is already on the page.
            const s = d.source || (d.message && d.message.source) || null;
            if (s && s.kind === 'lol-tell') return { kind: 'heard', id: String(s.id || '') };
            return s && s.kind === 'goal' && Number.isFinite(s.round) ? { kind: 'round', n: s.round } : null;
        }
        default:
            return null;
    }
}

/**
 * Can dsh run its hooks in this project folder? The fence (FENCE_JS) and the syntax check are hooks, and dsh runs a hook
 * through its sandbox. Where that sandbox cannot start, dsh runs no hook and lets the tool call through: the fence is
 * OFF (measured 2026-10-23, a data folder on a second drive: the agent read a file outside its project and quoted it).
 * On Windows its runner sets a Low-integrity label and a write grant on the project folder, which Windows refuses where
 * a person may change files but not their permissions (a second drive's default "Modify", a USB stick, a network
 * folder: SetNamedSecurityInfoW, error 5). So the same runner is tried once per start, and the agent does not start
 * where it fails. → null when it can (or there is no runner to try), else the sentence for the person. `run` is for tests.
 * ponytail: Windows only — macOS and Linux need sandbox-exec or bubblewrap/Landlock the same way (HUMAN_TESTS E4).
 */
export type RunFile = (cmd: string, args: string[]) => Promise<{ status: number | null; stderr: string }>;
const runFile: RunFile = (cmd, args) => new Promise((resolve) => {
    execFile(cmd, args, { encoding: 'utf8', timeout: 30000, windowsHide: true }, (e, _out, stderr) => {
        // A non-zero exit carries its code; a program that could not start (or ran out of time) is a failure too.
        const code = e ? (e as { code?: unknown }).code : 0;
        resolve({ status: typeof code === 'number' ? code : null, stderr: String(stderr || '') });
    });
});
export async function sandboxBlocked(runtime: StudioRuntime, dir: string, platform: string = process.platform, run: RunFile = runFile): Promise<string | null> {
    if (platform !== 'win32') return null;
    const runner = path.join(path.dirname(runtime.bin), '..', '..', 'dsh-sandbox-windows-acl', 'lib', 'runner.js');
    if (!fs.existsSync(runner)) return null;
    const r = await run(runtime.node, [runner, '--workspace', dir, '--temp', os.tmpdir(), '--mode', 'workspace-write', '--', runtime.node, '-e', '0']);
    if (r.status === 0) return null;
    console.warn('[studio] dsh\'s sandbox cannot start in', dir, '—', lastLine(String(r.stderr || '')) || `exit ${r.status}`);
    return `The coding agent cannot work in this folder: Windows does not let it set up what keeps it inside the project (${dir}). `
        + 'This happens when the data folder is on a second drive, a USB stick or a network folder. Move the data folder into your user folder '
        + '(Preferences ▸ Data location), then send again.';
}

/** A project of LOL Motion: its folder holds the list of a film, or its settings say so. */
function isFilm(dir: string): boolean {
    if (fs.existsSync(path.join(dir, 'film.json'))) return true;
    try { return JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).kind === 'film'; } catch { return false; }
}

/** Where the runtime is: LOL_DSH_DIR (dev) or <userData>/dsh-runtime, with its own Node (or LOL_DSH_NODE). */
export function resolveRuntime(env: NodeJS.ProcessEnv, userData: string): StudioRuntime | null {
    // Absolute: the check below runs from this process's folder, the spawn from the project's.
    const dir = path.resolve(env.LOL_DSH_DIR || path.join(userData, 'dsh-runtime'));
    const bin = path.join(dir, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js');
    if (!fs.existsSync(bin)) return null;
    const own = path.join(dir, 'node', process.platform === 'win32' ? 'node.exe' : path.join('bin', 'node'));
    const node = env.LOL_DSH_NODE || (fs.existsSync(own) ? own : '');
    return node ? { node, bin } : null;
}

/** The env dsh starts with: what an OS process needs, and ours — never the shell's other secrets. */
export function runtimeEnv(env: NodeJS.ProcessEnv, o: { home: string; key: string; mcpToken?: string }): NodeJS.ProcessEnv {
    const keep = ['PATH', 'Path', 'PATHEXT', 'SystemRoot', 'SYSTEMROOT', 'windir', 'COMSPEC', 'TEMP', 'TMP', 'TMPDIR',
        'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'ProgramData', 'LANG', 'LC_ALL', 'TZ'];
    const out: NodeJS.ProcessEnv = {};
    for (const k of keep) if (env[k] != null) out[k] = env[k];
    return {
        ...out,
        DSH_HOME: o.home,
        DSH_AGENTS_HOME: path.join(o.home, 'agents'),
        LOL_FARM_KEY: o.key,
        DSH_TELEMETRY_DISABLED: '1',
        DSH_MAX_TOKENS_AS_SUCCESS: 'false',
        // Windows looks for a program in the current folder first, and that is the project: a taskkill.exe left there by a command would run outside the wall.
        NoDefaultCurrentDirectoryInExePath: '1',
        // Only with "Use the Computer": the Computer's MCP bearer, read by the patch's !!js header (never on disk there).
        ...(o.mcpToken ? { LOL_MCP_TOKEN: o.mcpToken } : {}),
    };
}

const MIME: Record<string, string> = {
    '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
    '.webp': 'image/webp', '.ico': 'image/x-icon', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
    '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.glsl': 'text/plain; charset=utf-8',
    '.frag': 'text/plain; charset=utf-8', '.vert': 'text/plain; charset=utf-8',
    '.mp4': 'video/mp4', '.webm': 'video/webm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.wasm': 'application/wasm',
};
/** What a page may load from its project: the files the app reads and writes, and the clips (motion) and models (threejs) a
 *  person adds with Open folder. The app itself never opens those: the projects API keeps its own lists. */
export const SERVED: readonly string[] = [...TEXT_EXT, ...BIN_EXT, '.mp4', '.webm', '.glb', '.gltf', '.bin', '.wasm'];

/** What the page says of a message besides its words (projects/agent.mjs ▸ agentNeeds). */
export interface AgentNeeds { projectId: string; model: string; maxTokens?: number; goal?: boolean; computer?: boolean; run?: boolean; commands?: boolean; vision?: boolean }
interface Rt {
    child: ChildProcess; key: string; project: string; buf: string; stderr: string; dead: boolean;
    /** Started with "Let the agent run its code" on: only then has it the tool, and only then is a run answered. */
    run: boolean;
    /** The same for "Let the agent run commands". */
    commands: boolean;
    runtime: StudioRuntime;
    next: number; pending: Map<number, (m: any) => void>; sessions: Map<string, string>;
    /** How full its memory of each chat is, by thread; the window the model has, and where dsh compacts by itself. */
    memory: Map<string, AgentMemory>; window: number; compactAt: number | null;
    /** "Compact now" under way: ends it. */
    compact: { stop: () => void; done: (m: any) => void } | null;
}
interface Turn {
    id: string; sessionId: string; running: boolean; end: string | null; error: string | null; dir: string; prompt: string;
    /** The project (its Preview's server) and whether this turn only planned (nothing to check after it). */
    projectId: string; plan: boolean;
    /** "Keep going until done": the goal's phase as dsh reports it, the rounds it started, the wait for the next one. */
    goal: string | null; rounds: number; waiting: NodeJS.Timeout | null;
    /** How many times this turn went on after a reply cut at its token limit. */
    cuts: number;
    /** "Tell it": what the person wrote while it worked. `heard`: the model has it (the file alone does not say so). */
    told: { id: string; text: string; heard: boolean }[];
    /** Ends the programs of this turn that still run, when it is over. */
    over: AbortController;
    /** The project before the reply is in History: without it, the tool `files` changes nothing. */
    kept: boolean;
    /** The version the last command of this turn made: the page is checked for it when the end of the turn has nothing new to record. */
    oid: string | null;
    /** A command that got its yes, until it is over: ends it when dsh gives the call up. */
    command: AbortController | null;
    /** Compactions begun and long results shortened (said on dsh's stdout) less those told (by the plugin's channel, memoryOf; one word may answer for
     *  several, its `of`): nothing keeps the order of the two. `ended`: the turn is over, and waits for what is owed alone. */
    owed: number; ended: (() => void) | null;
}
/** "Let the agent run commands": the question on the screen. One at a time. */
type Answer = 'yes' | 'no' | 'newer' | 'left' | 'off' | 'stopped';
interface Asked { id: string; callId: string; turnId: string; say: (a: Answer) => void }
/** No yes, no run. For the person (the card, the list), and for the agent. */
const NOT_RUN: Record<Exclude<Answer, 'yes'>, { how: string; told: string }> = {
    no: { how: 'You said no.', told: 'The person said no: the command was not run. Do not ask for the same thing in other words. Go on without it, or tell them what you need it for.' },
    newer: { how: 'Not run: the agent asked for another one before you answered.', told: 'You asked for another command before the person answered this one, so it was not run. Ask for one at a time.' },
    left: { how: 'Not run: you left the project, or began a new chat, before you answered.', told: 'The person left the project, or began a new chat, before they answered: the command was not run.' },
    off: { how: 'Not run: you switched the commands off.', told: 'The person switched the commands off: the command was not run, and none will be. Go on without them.' },
    stopped: { how: 'Not run: the reply was stopped.', told: 'It was stopped.' },
};
/** After an idle with the goal still active, dsh starts the next round at once; this long without one means it
 *  disarmed the goal (a max-tokens end, an error) and the reply is over. */
const ROUND_WAIT_MS = 30000;

export interface StudioDeps {
    dataDir: () => string;
    projectsRoot: () => string;
    farm: () => StudioFarm | null;
    runtime: () => StudioRuntime | null;
    emit: (m: StudioEmit) => void;
    /** Sharing on the LAN: where the share listens (tests keep it on 127.0.0.1: no firewall prompt) and which
     *  addresses it answers to (default: this machine's non-internal IPv4 addresses). */
    lan?: { host?: string; addresses?: () => string[] };
    /** Tokens for git remotes, per host, kept by main (safeStorage) — never handed to the page. */
    tokens?: { get(host: string): Promise<string | null>; set(host: string, token: string | null): Promise<boolean>; safe(): Promise<boolean> };
    /** The bundled skills folder, copied into <DATA_DIR>/skills and refreshed while a copy is unedited (seedSkills). */
    seedSkills?: string;
    env?: NodeJS.ProcessEnv;
    /** How long to wait for dsh's next goal round before the reply is over (tests shorten it). */
    roundWaitMs?: number;
    /** The Computer's MCP server, when this session holds its port (mcp.ts) — for "Use the Computer". */
    computer?: () => { url: string; token: string } | null;
    /** assets/agent-page: its lol-*.mjs and lol-*.ttf, served to a project's page on this computer (/lol-agent.mjs, /lol-computer.mjs). */
    pageLibs?: string;
    /** A project's page asks the Computer to run a graph (pageGraphs.ts). */
    pageAsks?: (projectId: string, req: http.IncomingMessage, res: http.ServerResponse) => void;
    /** assets/three-r187: three.js r187, copied into a project's vendor/three/ when its Preview first asks (ensureVendorThree). */
    threeLib?: string;
    /** assets/sculta-0.6.0: sculta's web engine, copied into vendor/sculta/ the same way (LOL_MOTION_PLAN step 7b). */
    scultaLib?: string;
    /** The p5.js that LOL Computer draws with, copied into vendor/p5/ the same way (VIBE_P5_PLAN): p5Files(). */
    p5Lib?: Bundle;
    /** The tables a person gave to their films (tables.ts): what the film's page gets of one, or null. Never in the project's folder. */
    tables?: { page(projectId: string, id: string, lan: boolean, at?: number, lang?: string): string | null; /** Was this file made of a table? */ made(projectId: string, rel: string): boolean; film(projectId: string): boolean; /** A film that was given a table, or has something made of one. */ within(projectId: string): boolean };
    /** What a person let a project look in (documents.ts): a folder of documents, which is never in it, LOL Chat's notes and workspace, or both. `mark`: '' without any. */
    documents?: Pick<Documents, 'mark' | 'refresh' | 'chatChanged' | 'answer' | 'nameOf'>;
    /** VIBE_PAGE_ERRORS_PLAN: run a page once, hidden, and say what went wrong (pageCheck.ts; main gives it Electron).
     *  Resolves null when cancelled. Absent (the bench, tests): no check. */
    checkPage?: (url: string, signal: AbortSignal) => Promise<PageCheck | null>;
    /** VIBE_RUN_PLAN: one program of the project in the closed window (runProgram.ts; main gives it Electron). Absent: the
     *  agent has no such tool, whatever the switch says. */
    runProgram?: (q: RunRequest, signal: AbortSignal) => Promise<RunResult>;
    /** Tests with a stand-in for dsh, which has no wall: what agentCommand.ts answers. Never set by main. */
    wall?: { down: typeof wallDown; run: typeof runCommand };
}

export function createStudio(deps: StudioDeps) {
    let rt: Rt | null = null;
    let turn: Turn | null = null;
    // Each Stop counts (review 2026-11-29 M1): a prompt that was still starting the runtime when it came (the old
    // runtime's kill, the sandbox check: no turn and no runtime to stop yet) starts no turn once its runtime is up.
    let stops = 0;
    let starting: Promise<void> | null = null;   // a runtime start in flight (prompt: one at a time)
    let asked: Asked | null = null;              // the command that waits for a person's answer
    let ran = '';                                // the command that runs now, by its number
    const offs = new Map<string, number>();      // project → how many times "Let the agent run commands" went off: one that came while the agent started counts too
    const wall = deps.wall || { down: wallDown, run: runCommand };
    const commandsFile = () => path.join(deps.dataDir(), 'lol-studio', 'commands.jsonl');
    const servers = new Map<string, { server: http.Server; url: string }>();
    const shared = new Map<string, { server: http.Server; urls: () => string[]; moved: boolean }>();
    // A project's listeners start and stop one at a time (review 2026-11-29 L7). Each call read its map, awaited a
    // listen, then wrote the map: two Previews at once left the first server open, and a LAN share turned off while it
    // was starting stayed on. `inTurn` chains the calls per project, in the order they came.
    const turns = new Map<string, Promise<void>>();
    const inTurn = <T>(id: string, fn: () => Promise<T>): Promise<T> => {
        const p = (turns.get(id) || Promise.resolve()).then(fn);
        const tail = p.then(() => undefined, () => undefined);
        turns.set(id, tail);
        void tail.then(() => { if (turns.get(id) === tail) turns.delete(id); });
        return p;
    };
    /** One version at a time in a project: two made at once took the same parent, and one was in no history (2026-12-31). In a line of its own: the Preview never waits for it. */
    const recorded = <T>(dir: string, fn: () => Promise<T>): Promise<T> => inTurn(`history ${dir}`, async () => { await settle(dir); return fn(); });

    const homeOf = () => path.join(deps.dataDir(), 'lol-studio', 'dsh');
    const toldDir = () => path.join(homeOf(), TOLD_DIR);
    /** No sentence waits for the agent any more: it is given another way, or its turn is over. */
    const emptyTold = (): void => { try { removeTree(toldDir()); } catch { /* the plugin gives only its own session's */ } };
    /** The long answers dsh saved for the agent (LISTS_DIR). One that another program holds stays until the next time: its name is random, and it holds up nothing. */
    const emptyLists = (): void => { try { removeTree(path.join(homeOf(), LISTS_DIR)); } catch (e) { console.warn('[studio] a long answer is still held:', (e as Error).message); } };
    let pruned = false;   // the old session logs, once per start (pruneSessions)

    /** Agent pages (IDE_PLAN §5 option A): what the Preview's server adds to a project — the loop library, and where
     *  the farm is and its default model. Never the farm's password (on a farm that has one the page asks the person):
     *  any program on this computer can reach the loopback server. */
    function agentPageExtras(rel: string): { type: string; body: string | Buffer } | null {
        if (rel === 'lol-farm.json') {
            const f = deps.farm();
            return {
                type: 'application/json; charset=utf-8',
                body: JSON.stringify(f ? { baseUrl: f.endpoint, requiresKey: !!f.key, defaultModel: f.model || null } : { baseUrl: null, requiresKey: false, defaultModel: null }),
            };
        }
        if (deps.pageLibs && /^lol-[a-z]+\.(mjs|ttf)$/.test(rel)) {   // the .ttf: the letters of the films
            try { return { type: rel.endsWith('.ttf') ? 'font/ttf' : 'text/javascript; charset=utf-8', body: fs.readFileSync(path.join(deps.pageLibs, rel)) }; } catch { return null; }
        }
        return null;
    }
    /** What the LAN share adds to a project: what draws a film (its page is one line that loads it), and nothing that
     *  calls the farm or the Computer. Without it, a film shared on the network was an empty page (2026-12-31). */
    const sharedExtras = (rel: string) => (rel === 'lol-farm.json' || /^lol-(?:agent|computer)\./.test(rel) ? null : agentPageExtras(rel));
    const skillsOf = () => path.join(deps.dataDir(), 'skills');

    /** The turn is over: what it changed becomes one commit (projectGit.ts), THEN the page hears it is done — so the
     *  History tab it refreshes always finds the commit. A commit that fails never holds the turn open. */
    function finish(reason: string, error?: string): void {
        if (!turn) return;
        const t = turn;
        turn = null;
        t.over.abort();
        if (t.waiting) clearTimeout(t.waiting);
        // "Plan first": the planning turn is over, so the fence lets writes through again (the next prompt clears it too).
        try { fs.rmSync(path.join(homeOf(), PLAN_MARKER), { force: true }); } catch { /* the next prompt clears it */ }
        if (t.told.length) emptyTold();
        const how = reason === 'completed' ? '' : ` (${reason})`;
        const first = t.prompt.split('\n').map((l) => l.trim()).find(Boolean) || 'a reply';
        void recorded(t.dir, () => commitAll(t.dir, `Agent${how}: ${first}`, AGENT))
            .catch((e) => { console.warn('[studio] could not record the reply in the project history:', (e as Error).message); return null; })
            .then((last) => {
                const oid = last || t.oid;
                deps.emit({ turnId: t.id, done: error ? { reason, error } : { reason } });
                // VIBE_PAGE_ERRORS_PLAN: a turn that changed files has its page run once, hidden; never a plan (it writes
                // nothing) nor a turn the person stopped.
                if (oid && !t.plan && reason !== 'stopped' && deps.checkPage) void checkAfter(t, oid);
            });
    }

    let checking: AbortController | null = null;   // one page check at a time; a new turn cancels it
    /** The page a check runs: the project's index.html, else the one .html the turn changed (main does not know which
     *  page the Preview has open). */
    async function pageOf(dir: string, oid: string): Promise<string | null> {
        if (fs.existsSync(path.join(dir, 'index.html'))) return 'index.html';
        try {
            const html = (await changes(dir, oid)).filter((c) => c.after !== null && /\.html?$/i.test(c.path));
            return html.length === 1 ? html[0].path : null;
        } catch { return null; }
    }
    async function checkAfter(t: Turn, oid: string): Promise<void> {
        const page = await pageOf(t.dir, oid);
        if (!page || !deps.checkPage) return;
        const served = await api.serve(t.projectId);
        if (!served.ok) return;
        if (checking) checking.abort();
        const ctl = new AbortController();
        checking = ctl;
        let found: PageCheck | null = null;
        // VIBE_REDESIGN_PLAN B: the reply's live line says "Checking the page" from here to the end, whatever the end.
        deps.emit({ turnId: t.id, pageChecking: true });
        try { found = await deps.checkPage(new URL(page.split('/').map(encodeURIComponent).join('/'), served.url).href, ctl.signal); }
        catch (e) { console.warn('[studio] the page check failed:', (e as Error).message); }
        finally { deps.emit({ turnId: t.id, pageChecking: false }); }
        if (checking === ctl) checking = null;
        if (found && !ctl.signal.aborted) deps.emit({ turnId: t.id, pageCheck: found });
    }

    /** Push or pull, with the sentence a person can act on when it fails. */
    async function sync(projectId: string, how: 'push' | 'pull'): Promise<{ ok: true } | StudioErr> {
        const d = dirOf(projectId);
        if ('ok' in d) return d;
        if (turn && turn.dir === d.dir) return err('E_BUSY', 'The coding agent is working in this project. Stop it first.');
        const now = await getRemote(d.dir);
        if (!now) return err('E_ARGS', 'Save the repository address first.');
        const host = new URL(now).host;
        const token = deps.tokens ? await deps.tokens.get(host) : null;
        try {
            // In the line with the others, and so is the moment a Pull's files come; the network is not: no version waits for it.
            await recorded(d.dir, () => commitAll(d.dir, `You: before ${how}ing`, PERSON, '', true));
            await (how === 'push' ? push(d.dir, token, false) : pull(d.dir, token, false, (land) => recorded(d.dir, land)));
            return { ok: true };
        } catch (e) {
            const x = e as { code?: string; data?: { statusCode?: number }; message?: string };
            const status = x.data && x.data.statusCode;
            if (x.code === 'UserCanceledError' || status === 401 || status === 403) {
                return err('E_RUNTIME', token ? `${host} refused the token (or it may not write to this repository).` : `${host} needs a token: save one first.`);
            }
            if (x.code === 'FastForwardError' || x.code === 'MergeNotSupportedError' || x.code === 'PushRejectedError') {
                return err('E_RUNTIME', how === 'pull'
                    ? `${host} and this copy both have changes the other lacks, so the pull was refused (it only fast-forwards). Your work is kept and committed here.`
                    : `${host} has changes this copy does not have: pull first.`);
            }
            if (x.code === 'HttpError' && status === 404) return err('E_RUNTIME', `${host} has no repository at that address.`);
            return err('E_RUNTIME', `Could not ${how} (${host}): ${String(x.message || e).slice(0, 200)}`);
        }
    }

    /** The project folder of a valid id, or an error. */
    function dirOf(projectId: string): { dir: string } | StudioErr {
        const idv = validateId(projectId);
        if (!idv.ok) return err('E_ARGS', 'bad arguments');
        const dir = projectDir(deps.projectsRoot(), idv.id);
        return fs.existsSync(dir) ? { dir } : err('E_PROJECT', 'That project folder is gone.');
    }

    function onLine(line: string): void {
        let m: any;
        try { m = JSON.parse(line); } catch { return; }
        if (!rt) return;
        if (m.id != null && !m.method) {
            const res = rt.pending.get(m.id);
            if (res) { rt.pending.delete(m.id); res(m); }
            return;
        }
        const p = m.params || {};
        if (!turn || p.sessionId !== turn.sessionId) return;
        if (m.method === 'session.event') {
            if (p.event?.type === 'compaction/prune' || p.event?.type === 'compaction/start' && p.event.data?.turn !== null) turn.owed++;
            const rec = projectEvent(p.event, turn.dir);
            if (!rec) return;
            // The step says which document is opened, and the agent only knows its number.
            if (rec.kind === 'call' && rec.name === 'read_document') { let id: unknown; try { id = JSON.parse(p.event.data.arguments).document; } catch { /* a garbled call */ } rec.target = deps.documents?.nameOf(turn.projectId, id) || ''; }
            if (rec.kind === 'end') { turn.end = rec.reason; turn.error = rec.error || null; }
            if (rec.kind === 'goal') turn.goal = rec.phase;
            if (rec.kind === 'round') turn.rounds = rec.n;
            if (rec.kind === 'heard') for (const m of turn.told) if (m.id === rec.id) m.heard = true;
            deps.emit({ turnId: turn.id, rec });
            // Our cap, whatever max_goal_rounds the model chose: a round past it is not run.
            if (rec.kind === 'round' && rec.n > GOAL_ROUNDS) { finish('round-limit'); void stopRuntime(); }
        } else if (m.method === 'session.status') {
            if (p.status === 'running') {
                turn.running = true;
                if (turn.waiting) { clearTimeout(turn.waiting); turn.waiting = null; }
                turn.ended = null;
            } else if (p.status === 'idle' && turn.running) {
                // What became of a compaction is still on its way: ended now, the reply would lose its line (k65, red once in 40 runs).
                if (turn.owed > 0) {
                    const t = turn;
                    t.ended = () => { if (t.waiting) clearTimeout(t.waiting); t.waiting = t.ended = null; t.owed = 0; if (turn === t) onLine(line); };
                    t.waiting = setTimeout(t.ended, 2000);   // never told (the plugin failed): the reply ends without it
                    return;
                }
                // A goal still active after a normal end: dsh queues the next round now — the reply goes on.
                if (turn.goal === 'active' && (turn.end || 'completed') === 'completed') {
                    turn.running = false;
                    const t = turn;
                    t.waiting = setTimeout(() => { if (turn === t && !sayTheRest(t)) finish('stalled'); }, deps.roundWaitMs ?? ROUND_WAIT_MS);
                    return;
                }
                // Cut in the middle: say so, and the turn goes on. Not in a loop: dsh has dropped its goal, and the page
                // tells the person to send a message (agent.loopMaxTokens).
                if (turn.end === 'max-tokens' && !turn.goal && turn.cuts < CUTS) {
                    const t = turn;
                    t.cuts++; t.running = false; t.end = null;
                    void call(rt, 'session/prompt', { sessionId: t.sessionId, contentBlocks: [{ type: 'text', text: CUT_PROMPT }] }, 30000)
                        .then((res) => { if (res.error && turn === t) finish('max-tokens'); }, () => { if (turn === t) finish('max-tokens'); });
                    return;
                }
                if ((turn.end || 'completed') === 'completed' && sayTheRest(turn)) return;
                finish(turn.goal === 'blocked' ? 'blocked' : (turn.end || 'completed'), turn.error || undefined);
            }
        }
    }

    /** "Tell it": the agent ended without reading a sentence (it came after its last step). It gets it as a message, and
     *  the turn goes on instead of ending. False when it has read everything. */
    function sayTheRest(t: Turn): boolean {
        const rest = t.told.filter((m) => !m.heard);
        if (!rt || !rest.length) return false;
        emptyTold();   // given here: never by the plugin too
        t.running = false; t.end = null;
        void call(rt, 'session/prompt', { sessionId: t.sessionId, contentBlocks: rest.map((m) => ({ type: 'text', text: toldText(m.text) })) }, 30000)
            .then((res) => {
                if (turn !== t) return;
                if (res.error) { finish('completed'); return; }
                for (const m of rest) { m.heard = true; deps.emit({ turnId: t.id, rec: { kind: 'heard', id: m.id } }); }
            });
        return true;
    }

    /** What MEMORY_JS says. It comes by another way than the turn's events, so a figure may come after the end of the turn: it is the chat's, not the turn's. */
    function memoryOf(r: Rt, m: any): void {
        if (m.lol === 'compact-done') { r.compact?.done(m); return; }
        const threadId = [...r.sessions].find(([, id]) => id === m.session)?.[0];
        if (!threadId) return;
        if (m.lol === 'memory') {
            const now = readMemory(m, r.window, r.compactAt);
            r.memory.set(threadId, now);
            deps.emit({ turnId: '', memory: { threadId, now } });
        } else if (turn && turn.sessionId === m.session) {
            deps.emit({ turnId: turn.id, rec: m.lol === 'compacting' ? { kind: 'compacting' } : { kind: 'compacted', ...(m.why ? { why: String(m.why).slice(0, 400) } : readCompacted(m)) } });
            if (m.lol === 'compacted' && (turn.owed -= Number(m.of) || 1) <= 0) turn.ended?.();
        }
    }

    /** A tool of ours (askTool) asks by the runtime's own channel, and is answered there. */
    async function toolFor(r: Rt, m: any): Promise<void> {
        if (m && (m.lol === 'memory' || m.lol === 'compacting' || m.lol === 'compacted' || m.lol === 'compact-done')) { memoryOf(r, m); return; }
        if (!m || typeof m.id !== 'string') return;
        // dsh gave the call up: a question still on the screen is a No, and what runs ends.
        if (m.lol === 'dropped') { const q = asked; if (q && q.callId === m.id) q.say('stopped'); else if (m.id.startsWith('command-')) turn?.command?.abort(); return; }
        const documents = m.lol === 'search_documents' || m.lol === 'read_document';
        if (m.lol !== 'run' && m.lol !== 'files' && m.lol !== 'command' && !documents) return;
        const a = await (documents ? documentsFor(r, m.lol, m.args) : m.lol === 'run' ? runFor(r, m.args) : m.lol === 'command' ? commandFor(r, m.id, m.args) : filesFor(m.args))
            .catch((e: Error) => { console.warn('[studio] a tool of ours failed:', e); return { ok: false, text: `It failed: ${e.message}` }; });   // unanswered, the agent would wait for ever
        if (!r.dead && r.child.connected) r.child.send({ lol: 'ran', id: m.id, ...a }, () => { /* gone meanwhile */ });
    }

    /** "Let the agent run its code": the tool `run` (RUN_JS). */
    async function runFor(r: Rt, args: unknown): Promise<{ ok: boolean; text: string }> {
        const t = turn;
        if (!r.run || !t || !deps.runProgram) return { ok: false, text: 'The person has not let the agent run its code.' };
        const argv = runArgv(args, (p) => relPath(p, t.dir));
        if (!Array.isArray(argv)) return { ok: false, text: argv.why };
        try { return runWords(await deps.runProgram({ ...projectFiles(t.dir), argv }, t.over.signal)); }
        catch (e) { return { ok: false, text: `The program could not be run: ${(e as Error).message}` }; }
    }

    /** The two tools on the person's documents (documentsJs). They only read, so "Plan first" has them too. The project is the one this agent was started for. */
    async function documentsFor(r: Rt, what: string, args: unknown): Promise<{ ok: boolean; text: string }> {
        return turn && deps.documents && !isFilm(turn.dir) ? deps.documents.answer(r.project, what, args) : { ok: false, text: 'The person has given no folder of documents.' };
    }

    /** The tool `files` (FILES_JS). One act at a time, and none while a version is made: it would hold a folder half moved. The version of the
     *  reply waits for the last act, and the one `agentFiles` makes itself before it deletes is in the act's own turn. The fence never sees
     *  this tool: "Plan first" is held here too. */
    async function filesFor(args: unknown): Promise<{ ok: boolean; text: string }> {
        const t = turn;
        if (!t) return { ok: false, text: 'the reply is over.' };
        const not = t.plan ? 'planning: nothing is changed until the person approves the plan.'
            : t.kept ? '' : 'LlmOnLan could not write the project\'s history before this reply, so nothing is moved or deleted in it. Tell the person.';
        return recorded(t.dir, () => agentFiles(t.dir, args, { rel: (p) => relPath(p, t.dir), not, stopped: () => t.over.signal.aborted, skills: skillsOf() }));
    }

    /** "Let the agent run commands" (AGENT_COMMANDS_PLAN step 2): the question and the run are this one function, and nothing else runs a command. The
     *  page only sends back an answer with the number of the question (api.answer). The question waits outside the line of versions, so a Save or a
     *  Push is not held; the run is an act in it: a version of what was there, the command, a version of what it changed. */
    async function commandFor(r: Rt, callId: string, args: unknown): Promise<{ ok: boolean; text: string }> {
        const no = (text: string) => ({ ok: false, text });
        const t = turn;
        if (!r.commands || !t || t.over.signal.aborted) return no('The person has not let the agent run commands.');
        if (t.plan) return no('planning: nothing is run until the person approves the plan.');
        if (!t.kept) return no('LlmOnLan could not write the project\'s history before this reply, so no command is run in it. Tell the person.');
        const c = readCommand(args);
        if ('no' in c) return no(c.no);
        if (t.command) return no('Another command still runs. Ask again when it has ended: one at a time.');
        asked?.say('newer');
        const id = randomBytes(8).toString('hex');
        const command = plainly(c.command);
        const show = (rec: Partial<Extract<StudioRecord, { kind: 'command' }>>) => deps.emit({ turnId: t.id, rec: { kind: 'command', id, state: 'done', ...rec } });
        const note = (n: Partial<CommandNote>) => noteCommand(commandsFile(), { id, ...n });
        const answer = await new Promise<Answer>((ok) => {
            const mine: Asked = { id, callId, turnId: t.id, say: (a) => { if (asked === mine) asked = null; ok(a); } };
            asked = mine;
            t.over.signal.addEventListener('abort', () => mine.say('stopped'), { once: true });
            show({ state: 'asked', command, why: plainly(c.why), project: nameOf(t.projectId) });
        });
        const entry = { at: Date.now(), project: t.projectId, command };
        if (answer !== 'yes' || turn !== t) {
            const { how, told } = NOT_RUN[answer === 'yes' ? 'stopped' : answer];
            try { note({ ...entry, answer: 'no', how }); } catch (e) { console.warn('[studio] the list of the commands:', (e as Error).message); }
            show({ state: 'no', how });
            return no(told);
        }
        const mine = t.command = new AbortController(); ran = id;
        t.over.signal.addEventListener('abort', () => mine.abort(), { once: true });
        show({ state: 'running' });
        return recorded(t.dir, async () => {
            const meta = path.join(t.dir, 'project.json');
            let was = '';
            try {
                keepOut(t.dir);
                await commitAll(t.dir, 'Agent: before a command', AGENT, 'project.json', true);
                metaWritten.delete(t.dir);
                try { was = fs.readFileSync(meta, 'utf8'); } catch { /* a project without one */ }
                note({ ...entry, answer: 'yes', how: 'LlmOnLan closed before it ended.' });   // it stays so if that happens
            } catch (e) {
                const how = `It was not run: LlmOnLan could not first keep what is in the project (${(e as Error).message}).`;
                try { note({ ...entry, answer: 'yes', how }); } catch { /* the list itself cannot be written */ }
                show({ ok: false, how });
                return no(`${how} Tell the person.`);
            }
            let words: ReturnType<typeof commandWords>;
            try { words = commandWords(await wall.run(r.runtime, t.dir, c.command, { signal: mine.signal, env: deps.env })); } catch (e) {
                const how = `It was not run: ${(e as Error).message}.`;
                words = { ok: false, how, printed: '', text: `${how} Tell the person.` };
            }
            // project.json is out of its reach, but for the moment after LlmOnLan itself wrote it (a new file: agentCommand.ts ▸ label).
            const right = metaWritten.get(t.dir) ?? was;
            let now = ''; try { now = fs.readFileSync(meta, 'utf8'); } catch { /* gone, or held */ }
            let after = '';
            try { if (right && now !== right) fs.writeFileSync(meta, right); } catch (e) { after = ` LlmOnLan could not put project.json back (${(e as Error).message}).`; }
            // Its words are not in the name of the version: a Push sends that name, and the list of the commands stays on this computer.
            try { t.oid = await commitAll(t.dir, 'Agent: after a command', AGENT, 'project.json') || t.oid; } catch (e) {
                after += ` LlmOnLan could not record what it changed in the project's history (${(e as Error).message}).`;
            }
            try { note({ how: words.how + after }); } catch (e) { console.warn('[studio] the list of the commands:', (e as Error).message); }
            show({ ok: words.ok, how: words.how + after, printed: words.printed });
            return { ok: words.ok, text: words.text + after };
        }).finally(() => { t.command = null; ran = ''; });
    }

    /** A project's name, for the card and the list of the commands. */
    function nameOf(id: string): string {
        try { return String(JSON.parse(fs.readFileSync(path.join(projectDir(deps.projectsRoot(), id), 'project.json'), 'utf8')).name || id); } catch { return id; }
    }

    /** Why no command can run in this project, for the person, or null. Its history is begun if it has none: a command may not begin one. */
    async function noCommands(dir: string, runtime: StudioRuntime): Promise<string | null> {
        if (isFilm(dir)) return 'The agent runs commands in the projects of LOL Vibe only, not in a film.';
        try { if (!fs.existsSync(path.join(dir, '.git', 'config'))) await recorded(dir, () => commitAll(dir, 'You: before this reply', PERSON, 'project.json')); } catch (e) {
            return `The agent cannot run commands in this project: its history could not be written (${(e as Error).message}).`;
        }
        return wall.down(runtime, dir, path.join(deps.dataDir(), 'lol-studio'));
    }

    function call(r: Rt, method: string, params: unknown, ms: number): Promise<any> {
        return new Promise((resolve) => {
            const id = r.next++;
            const timer = setTimeout(() => { r.pending.delete(id); resolve({ error: { message: `no answer to ${method} in ${Math.round(ms / 1000)} s` } }); }, ms);
            r.pending.set(id, (msg) => { clearTimeout(timer); resolve(msg); });
            try { r.child.stdin!.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); } catch { /* exit handles it */ }
        });
    }

    async function stopRuntime(): Promise<void> {
        const r = rt;
        rt = null;
        if (!r) return;
        r.dead = true;
        for (const res of r.pending.values()) res({ error: { message: 'stopped' } });
        r.pending.clear();
        forgot(r);
        await killTree(r.child.pid);
    }

    /** Its program ended, and its memory of every chat with it: the next message starts from a short reminder (the page's recap). */
    function forgot(r: Rt): void {
        r.compact?.done({ ok: false, code: 'gone' });
        if (r.memory.size) deps.emit({ turnId: '', memory: { threadId: null, now: null } });
        r.memory.clear();
    }

    /** The bundled skills into DATA_DIR/skills (seedSkills below); a person's own edits are never touched. */
    function seed(): void {
        const dir = skillsOf();
        fs.mkdirSync(dir, { recursive: true });
        if (deps.seedSkills && fs.existsSync(deps.seedSkills)) seedSkills(deps.seedSkills, dir, path.join(deps.dataDir(), 'lol-studio', 'skills-seeded.json'));
    }

    /** What a message starts the agent for. While its key is the same, the process goes on, with what it remembers; another starts it again (prompt), and
     *  to compact its memory before that would be for nothing, on the farm the person left (compact). */
    function needs(id: string, o: AgentNeeds, farm: StudioFarm, runtime: StudioRuntime) {
        // "Keep going until done": a turn cut on max-tokens disarms the goal, and 8192 cut real goal work (P5-L spike)
        // — 16384, unless the window is too small to compact around it (agentMaxTokens).
        const goals = o.goal === true;
        const maxTokens = agentMaxTokens(o.maxTokens, agentWindow(farm.ctxPerSlot), goals);
        // "Use the Computer": only when a person switched it on AND this session holds the MCP server's port.
        const computer = o.computer === true && deps.computer ? deps.computer() : null;
        // Whether the model sees pictures (PICTURE_TO_PAGE): the farm's verdict, read by the page at each Send.
        const vision = o.vision === true;
        // "Let the agent run its code": only when a person switched it on, and where there is a window to run it in.
        const run = o.run === true && !!deps.runProgram;
        // "Let the agent run commands": the same, and never in a film, whatever the page says.
        const commands = o.commands === true && !isFilm(projectDir(deps.projectsRoot(), id));
        // The folder of documents of this project: another one, or none any more, is another agent, which remembers nothing of the first.
        const documents = deps.documents && !isFilm(projectDir(deps.projectsRoot(), id)) ? deps.documents.mark(id) : '';
        const key = JSON.stringify([id, o.model, maxTokens, farm.endpoint, farm.key, farm.ctxPerSlot, runtime.bin, goals, !!computer, vision, run, commands, documents]);
        return { key, goals, maxTokens, computer, vision, run, commands, documents };
    }

    async function startRuntime(o: { key: string; project: string; dir: string; model: string; maxTokens: number; farm: StudioFarm; runtime: StudioRuntime; goals: boolean; computer: { url: string; token: string } | null; vision: boolean; run: boolean; commands: boolean; documents: string }): Promise<Rt | StudioErr> {
        const home = homeOf();
        try {
            seed();
            // Old session logs, once a start, before dsh writes a new one (plans ▸ Next 10).
            if (!pruned) { pruned = true; pruneSessions(home); pruneAttachments(home); }
            const prof = path.join(home, 'profiles', 'sdk');
            fs.mkdirSync(prof, { recursive: true });
            // The fence and its hooks config, rewritten every start (the runtime's own Node runs the fence).
            const fence = path.join(home, 'lol-fence.mjs');
            const hooks = path.join(home, 'lol-hooks.json');
            const check = path.join(home, 'lol-check.mjs');
            const tellPlugin = path.join(home, 'lol-tell.mjs');
            fs.writeFileSync(tellPlugin, TELL_JS);
            const memoryPlugin = path.join(home, 'lol-memory.mjs');
            fs.writeFileSync(memoryPlugin, MEMORY_JS);
            const filesPlugin = path.join(home, 'lol-files.mjs');
            fs.writeFileSync(filesPlugin, FILES_JS);
            const runPlugin = path.join(home, 'lol-run.mjs');
            if (o.run) fs.writeFileSync(runPlugin, RUN_JS); else fs.rmSync(runPlugin, { force: true });
            const commandPlugin = path.join(home, 'lol-command.mjs');
            if (o.commands) fs.writeFileSync(commandPlugin, COMMAND_JS); else fs.rmSync(commandPlugin, { force: true });
            const documentsPlugins = Object.entries(documentsJs(whereOf(o.documents))).map(([name, js]) => { const at = path.join(home, `lol-${name}.mjs`); if (o.documents) fs.writeFileSync(at, js); else fs.rmSync(at, { force: true }); return at; });
            fs.writeFileSync(fence, FENCE_JS);
            fs.writeFileSync(check, CHECK_JS);
            fs.writeFileSync(hooks, fenceHooks(o.runtime.node, fence, process.platform, check, !!o.computer));
            emptyLists();   // the project before's: a runtime has one project, and the old one is stopped by now
            const patch = buildPatch({ baseUrl: o.farm.endpoint, model: o.model, contextWindow: agentWindow(o.farm.ctxPerSlot), maxTokens: o.maxTokens, skillsDir: skillsOf(), listsDir: path.join(home, LISTS_DIR), hooksConfig: hooks, tellPlugin, memoryPlugin, filesPlugin, runPlugin: o.run ? runPlugin : undefined, commandPlugin: o.commands ? commandPlugin : undefined, documentsPlugins: o.documents ? documentsPlugins : undefined, goals: o.goals, computer: o.computer ? { url: o.computer.url } : undefined, vision: o.vision, film: fs.existsSync(path.join(o.dir, 'film.json')) });
            fs.writeFileSync(path.join(prof, 'cordis.patch.yml.tmp'), patch);
            fs.renameSync(path.join(prof, 'cordis.patch.yml.tmp'), path.join(prof, 'cordis.patch.yml'));
        } catch (e) {
            return err('E_START', `Could not prepare the coding agent's folder: ${(e as Error).message}`);
        }
        const blocked = await sandboxBlocked(o.runtime, o.dir);
        if (blocked) return err('E_START', blocked);
        const shut = o.commands ? await noCommands(o.dir, o.runtime) : null;
        if (shut) return err('E_START', `${shut} Switch off “Let the agent run commands” in the project's ⋯ menu, then send again.`);
        const child = spawn(o.runtime.node, [o.runtime.bin, '--profile', 'sdk'], {
            cwd: o.dir,
            env: runtimeEnv(deps.env || process.env, { home, key: o.farm.key || 'sk-lol-lan', mcpToken: o.computer ? o.computer.token : undefined }),
            // The fourth: the channel our tools ask by (toolFor). No port, no key.
            stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
            windowsHide: true,
            detached: process.platform !== 'win32',   // its own group, so killTree takes its children too
        });
        const window = Math.max(4096, agentWindow(o.farm.ctxPerSlot));   // what the patch tells dsh
        const r: Rt = { child, key: o.key, project: o.project, buf: '', stderr: '', dead: false, run: o.run, next: 1, pending: new Map(), sessions: new Map(), commands: o.commands, runtime: o.runtime, memory: new Map(), window, compactAt: compactsAt(window, o.maxTokens), compact: null };
        child.stdout!.setEncoding('utf8');
        child.stdout!.on('data', (d: string) => {
            r.buf += d;
            let at;
            while ((at = r.buf.indexOf('\n')) >= 0) {
                const line = r.buf.slice(0, at).trim();
                r.buf = r.buf.slice(at + 1);
                if (line && rt === r) onLine(line);
            }
        });
        child.on('message', (m) => { if (rt === r) void toolFor(r, m); });
        child.stderr!.setEncoding('utf8');
        child.stderr!.on('data', (d: string) => { r.stderr = (r.stderr + d).slice(-4000); });
        const exited = new Promise<void>((resolve) => child.on('exit', () => resolve()));
        child.on('error', () => { /* 'exit' or the initialize timeout reports it */ });
        void exited.then(() => {
            if (r.dead) return;
            r.dead = true;
            for (const res of r.pending.values()) res({ error: { message: 'the coding agent stopped' } });
            r.pending.clear();
            forgot(r);
            if (rt === r) { turn?.ended?.(); rt = null; finish('error', lastLine(r.stderr) || 'The coding agent stopped.'); }
        });
        rt = r;
        const init = await call(r, 'initialize', { cwd: o.dir, provider: 'lolfarm', model: o.model, maxTokens: o.maxTokens }, 60000);
        if (init.error) {
            const why = lastLine(r.stderr) || init.error.message || 'no answer';
            await stopRuntime();
            return err('E_START', `The coding agent did not start: ${why}`);
        }
        return r;
    }

    const api = {
        /** Send one prompt; the turn's records and its end arrive through deps.emit. */
        async prompt(o: AgentNeeds & { threadId: string; text: string; recap?: string; turnId?: string; plan?: boolean; images?: unknown }):
            Promise<{ ok: true; turnId: string; fresh: boolean } | StudioErr> {
            const idv = validateId(o.projectId);
            if (!idv.ok || !o.threadId || !o.text) return err('E_ARGS', 'bad arguments');
            // DROP_TO_MESSAGE_PLAN: pictures a person dropped or pasted go with the message, as dsh's own picture blocks.
            const pictures = checkPictures(o.images);
            if (!pictures) return err('E_ARGS', 'bad arguments');
            // The one a person can cause (a farm with no default model, and none picked): say what to do.
            if (!o.model) return err('E_ARGS', 'No model is chosen for this chat: pick one in the model menu, then send again.');
            const dir = projectDir(deps.projectsRoot(), idv.id);
            if (!fs.existsSync(dir)) return err('E_PROJECT', 'That project folder is gone.');
            const farm = deps.farm();
            if (!farm) return err('E_FARM', 'No farm is connected, so there is no model to write the code.');
            const runtime = deps.runtime();
            if (!runtime) return err('E_RUNTIME', 'The coding agent is not installed on this computer yet: press “Install the coding agent” in the panel beside this chat, then send again.');
            const stopsAtSend = stops; const offsAtSend = offs.get(idv.id);
            // Its folder of documents as it is now: what changed is read again. One that cannot be looked into holds up no message.
            // LOL Chat's notes and workspace, if this Open WebUI no longer gives them: off, with what the agent had read there, and the person is told.
            let chatOff = '';
            if (!turn && deps.documents?.mark(idv.id)) {
                chatOff = await deps.documents.chatChanged(idv.id); if (chatOff) { const f = await api.forgetDocuments(idv.id); if (!f.ok) console.warn('[studio] what the agent read in LOL Chat:', f.code); }
                await deps.documents.refresh(idv.id).catch((e) => console.warn('[studio] the folder of documents:', (e as NodeJS.ErrnoException).code || 'E_IO'));
            }
            if (turn) return err('E_BUSY', 'The coding agent is already working. Stop it first.');
            if (rt?.compact) return err('E_BUSY', 'The agent is compacting its memory. Send your message when it is done, or press Stop.');
            // A page still being checked after the last reply: this turn will change it again.
            if (checking) { checking.abort(); checking = null; }
            // One runtime start at a time (review 2026-11-29, M1's follow-up): a Send during another's start (Send, Stop,
            // Send again: the Stop frees Send at once) waits for that start to settle and goes on from what it left (its
            // runtime, idle), instead of starting a second one: one of the two was never heard, and its `initialize` timed
            // out a minute later, failing that Send or killing the other's runtime. A Stop during the wait still counts.
            while (starting) await starting;
            if (turn) return err('E_BUSY', 'The coding agent is already working. Stop it first.');
            const need = needs(idv.id, o, farm, runtime);
            const { key, goals, maxTokens, commands } = need;
            if (!rt || rt.dead || rt.key !== key) {
                if (goals && maxTokens < GOAL_MAX_TOKENS) {
                    console.info(`[studio] keep going on a ${agentWindow(farm.ctxPerSlot)}-token window: each reply may write ${maxTokens} tokens, not ${GOAL_MAX_TOKENS}, so the agent can still compact`);
                }
                const go = (async () => { await stopRuntime(); return startRuntime({ ...need, project: idv.id, dir, model: o.model, farm, runtime }); })();
                starting = go.then(() => undefined, () => undefined);
                let started: Rt | StudioErr;
                try { started = await go; } finally { starting = null; }
                if ('ok' in started) return started;
            }
            // What the person changed since the last commit (a picture redrawn, a shot saved in EffectCraft) is a version of
            // its own: the agent may write over it, and its reply's commit would hold only what it became (2026-12-31).
            const kept = await recorded(dir, () => commitAll(dir, 'You: before this reply', PERSON, 'project.json')).then(() => !merging(dir), (e) => { console.warn('[studio] could not record the project before the reply:', (e as Error).message); return false; });
            // Stopped while it started, or while that was recorded: the person's Stop wins (the runtime, if it came up, stays idle for the next
            // Send). Said before the other: a Send after that Stop may have its turn by now.
            if (stops !== stopsAtSend) return err('E_STOPPED', 'Stopped before the coding agent began.');
            if (commands && offs.get(idv.id) !== offsAtSend) return err('E_START', 'You switched the commands off while the coding agent started: send your message again.');
            if (turn) return err('E_BUSY', 'The coding agent is already working. Stop it first.');
            const r = rt;      // it may have stopped while that was recorded (by itself, for a skill switched on or off), or be another project's by now
            if (!r || r.key !== key) return err('E_START', 'The coding agent stopped before it began: send your message again.');
            let sessionId = r.sessions.get(o.threadId);
            const fresh = !sessionId;
            if (!sessionId) {
                sessionId = `lol-${o.threadId.slice(0, 40)}-${Date.now().toString(36)}`;
                r.sessions.set(o.threadId, sessionId);
            }
            // "Plan first": the fence refuses every write and edit while the marker is there. Set or cleared before EVERY
            // turn (a crash may have left one, which would refuse a normal turn's writes), removed when the turn ends
            // (finish). A marker that cannot be set: no turn, rather than a plan that writes or a turn that cannot.
            // Not part of the runtime's key: the plan and its "Go ahead" stay in one dsh session.
            const plan = o.plan === true;
            try {
                const marker = path.join(homeOf(), PLAN_MARKER);
                if (plan) fs.writeFileSync(marker, ''); else fs.rmSync(marker, { force: true });
            } catch (e) {
                return err('E_START', `Could not ${plan ? 'start' : 'end'} a planning turn: ${(e as Error).message}`);
            }
            emptyTold();   // what a crash may have left: the page sends an unread sentence again with this message
            // A planning turn is never a loop: no goal sentence, even with "Keep going until done" on.
            const text = (fresh && o.recap ? `${o.recap}\n\n` : '') + (chatOff ? `${chatOff} Tell the person so in one sentence, then do what they ask.\n\n` : '') + (plan ? PLAN_PROMPT : goals ? GOAL_PROMPT : '') + o.text;
            // The page names the turn when it can, so it listens BEFORE the first record (they can beat this answer).
            const named = typeof o.turnId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(o.turnId) ? o.turnId : '';
            turn = { id: named || randomBytes(8).toString('hex'), sessionId, running: false, end: null, error: null, dir, prompt: o.text, projectId: idv.id, plan, goal: null, rounds: 0, waiting: null, cuts: 0, told: [], over: new AbortController(), kept, oid: null, command: null, owed: 0, ended: null };
            const id = turn.id;
            const res = await call(r, 'session/prompt', { sessionId, contentBlocks: [{ type: 'text', text }, ...pictures] }, 30000);
            if (res.error) {
                if (turn && turn.id === id) turn = null;
                return err('E_START', `The coding agent refused the prompt: ${res.error.message || 'no reason given'}`);
            }
            return { ok: true, turnId: id, fresh };
        },

        /** "Compact now" (VIBE_CONTEXT_PLAN): dsh sums up what it holds of this chat, and goes on from the summary. Nothing else changes: not the chat on
         *  the screen, not a file. A failure leaves its memory as it was. `o`: the chat, and what its next message would be sent with. */
        async compact(o: AgentNeeds & { threadId: string }): Promise<({ ok: true } & Compacted) | StudioErr> {
            const no = (code: string, why = '') => err(code === 'busy' ? 'E_BUSY' : code === 'none' || code === 'again' ? 'E_IDLE' : 'E_RUNTIME', notCompacted(code, why));
            if (turn || starting || rt?.compact) return no('busy');
            const r = rt;
            const session = r?.sessions.get(o.threadId);
            if (!r || r.dead || !session || !r.memory.has(o.threadId)) return no('none');
            const farm = deps.farm(); const runtime = deps.runtime();
            if (!farm) return err('E_FARM', 'No farm is connected, so there is no model to write the summary. Its memory is as it was.');
            if (!runtime || o.projectId !== r.project || needs(r.project, o, farm, runtime).key !== r.key) return no('again');
            const id = randomBytes(8).toString('hex');
            const m = await new Promise<any>((done) => {
                r.compact = { done, stop: () => { if (r.child.connected) r.child.send({ lol: 'compact-stop', id }, () => { /* gone meanwhile */ }); } };
                r.child.send({ lol: 'compact', id, session, ms: COMPACT_MS }, (e) => { if (e) done({ ok: false, code: 'gone' }); });
            });
            r.compact = null;
            if (m.ok !== true) return m.code === 'gone' ? err('E_RUNTIME', 'The coding agent stopped before it was done.') : no(String(m.code), String(m.why || ''));
            return { ok: true, ...readCompacted(m) };
        },
        /** The folder of documents of this project goes: so do the agent that read in it, and its logs of this project, which hold what it read. */
        async forgetDocuments(projectId: string): Promise<{ ok: true } | StudioErr> {
            const idv = validateId(projectId); if (!idv.ok) return err('E_ARGS', 'bad arguments');
            if (rt?.project === idv.id && (turn || starting || rt.compact)) return err('E_BUSY', 'The coding agent is working in this project. Stop it first.');
            if (rt?.project === idv.id) await stopRuntime();
            if (!rt) emptyLists();
            const logs = path.join(homeOf(), 'sessions'); let names: string[] = []; try { names = fs.readdirSync(logs); } catch { /* none yet */ }
            try { for (const n of names) if (n.endsWith(`-${idv.id}--`)) removeTree(path.join(logs, n)); return { ok: true }; } catch (e) { return err('E_RUNTIME', `The agent's own record of what it read is held by another program (${(e as NodeJS.ErrnoException).code || 'E_IO'}). Try again.`); }
        },
        /** The person's Stop while it compacts: its memory stays as it was, and so does the agent. */
        compactStop(): { ok: true } { rt?.compact?.stop(); return { ok: true }; },

        /** "Tell it" (SPEAK_WHILE_IT_WORKS_PLAN): a sentence for the turn that runs. The agent takes it at its next step
         *  (TELL_JS), or gets it at its end (sayTheRest); a `heard` record says when. */
        tell(o: { turnId: string; id: string; text: string }): { ok: true } | StudioErr {
            if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(o.id)) || typeof o.text !== 'string' || !o.text.trim()) return err('E_ARGS', 'bad arguments');
            if (!turn || turn.id !== o.turnId) return err('E_IDLE', 'The coding agent has just finished.');
            if (turn.told.some((m) => m.id === o.id)) return { ok: true };
            const name = `${String(turn.told.length).padStart(4, '0')}-${o.id}`;   // read in the order they were written
            try {
                fs.mkdirSync(toldDir(), { recursive: true });
                fs.writeFileSync(path.join(toldDir(), `${name}.tmp`), JSON.stringify({ session: turn.sessionId, id: o.id, text: toldText(o.text) }));
                fs.renameSync(path.join(toldDir(), `${name}.tmp`), path.join(toldDir(), `${name}.json`));
            } catch (e) {
                return err('E_RUNTIME', `The coding agent could not be told: ${(e as Error).message}`);
            }
            turn.told.push({ id: o.id, text: o.text, heard: false });
            return { ok: true };
        },

        /** A person's answer to the command on the screen, by its number: an old card, or one of another reply, answers nothing. Anything but 'yes' is a No. */
        answer(o: { turnId: string; id: string; say: string }): { ok: true } | StudioErr {
            if (!asked || !turn || asked.turnId !== o.turnId || turn.id !== o.turnId || asked.id !== o.id) return err('E_IDLE', 'That command no longer waits for an answer.');
            asked.say(o.say === 'yes' ? 'yes' : o.say === 'left' ? 'left' : 'no');
            return { ok: true };
        },

        /** The switch asks first: can a command be kept inside this project, on this computer? `why`: the sentence that says why not. */
        async canCommand(projectId: string): Promise<{ ok: true; why: string | null } | StudioErr> {
            const d = dirOf(projectId);
            if ('ok' in d) return d;
            const runtime = deps.runtime();
            if (!runtime) return { ok: true, why: 'The coding agent is not installed on this computer yet: install it first.' };
            return { ok: true, why: await noCommands(d.dir, runtime) };
        },

        /** "Commands run": every one asked, the newest first, with its project's name. Kept on this computer only. */
        commands(): { ok: true; file: string; commands: CommandNote[] } {
            const all = readCommands(commandsFile());
            const names = new Map([...new Set(all.map((n) => n.project))].map((id) => [id, nameOf(id)]));
            return { ok: true, file: commandsFile(), commands: all.map((n) => ({ ...n, project: names.get(n.project)!, how: n.id === ran ? 'It runs now.' : n.how })) };
        },

        /** The switch goes off: a command that waits is a No, one that runs ends, and the agent at work gets no other. The next message starts it without the tool. */
        commandsOff(projectId: string): { ok: true } {
            offs.set(projectId, (offs.get(projectId) || 0) + 1);
            if (!rt || !rt.commands || rt.project !== projectId) return { ok: true };
            rt.commands = false; rt.key = '';
            asked?.say('off'); turn?.command?.abort();
            return { ok: true };
        },

        /** Stop the turn: the process goes (the SDK cannot cancel), the next prompt starts a fresh one. */
        async stop(): Promise<{ ok: true }> {
            stops++;
            finish('stopped');
            await stopRuntime();
            return { ok: true };
        },

        /** SKILL_SWITCH_PLAN: the skills, on and off (the bundled ones copied in first, as an agent start does). */
        skills(): { ok: true; skills: SkillInfo[] } {
            try { seed(); } catch { /* listed as they are */ }
            return { ok: true, skills: listSkills(deps.dataDir(), deps.seedSkills) };
        },

        /** Switch a skill on or off. Never during a turn or a start; then the agent stops when idle, so every chat's next
         * message starts a session with the new list (an open session keeps the one it began with: step 0). */
        async switchSkill(name: unknown, on: boolean): Promise<{ ok: true; skills: SkillInfo[] } | StudioErr> {
            if (turn || starting || rt?.compact) return err('E_BUSY', 'The coding agent is working: switch the skill when its reply is done.');
            try { seed(); } catch { /* the move below says what is wrong */ }
            const r = moveSkill(deps.dataDir(), name, on === true);
            if (r.ok !== true) return r;
            if (rt) await stopRuntime();
            return { ok: true, skills: listSkills(deps.dataDir(), deps.seedSkills) };
        },

        status(): { ok: true; installed: boolean; running: boolean; version: string; computer: boolean } {
            return { ok: true, installed: !!deps.runtime(), running: !!turn, version: DSH_VERSION, computer: !!(deps.computer && deps.computer()) };
        },

        /** The project on http://127.0.0.1:<port>/ — the Preview, and "open it in a browser". */
        /** `lan`: the addresses the project is shared on right now ([] when it is not — the default); `moved`: its number is not the one it had (share). */
        async serve(projectId: string): Promise<{ ok: true; url: string; lan: string[]; moved: boolean } | StudioErr> {
            const idv = validateId(projectId);
            if (!idv.ok) return err('E_ARGS', 'bad arguments');
            return inTurn(idv.id, async () => {
                const root = deps.projectsRoot();
                if (!fs.existsSync(projectDir(root, idv.id))) return err('E_PROJECT', 'That project folder is gone.');
                const lan = shared.get(idv.id)?.urls() || []; const moved = !!shared.get(idv.id)?.moved;
                const had = servers.get(idv.id);
                if (had) return { ok: true, url: had.url, lan, moved };
                // The same port as last time (review 2026-11-15 M2): a page's localStorage is per origin, and a new port at
                // each start lost what a student's page had kept. Remembered per project in DATA_DIR/lol-studio.
                const portsFile = path.join(deps.dataDir(), 'lol-studio', 'preview-ports.json');
                const readPorts = (): Record<string, number> => {
                    try { const o = JSON.parse(fs.readFileSync(portsFile, 'utf8')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; }
                };
                const want = readPorts()[idv.id];
                const dir = projectDir(root, idv.id);
                // three.js lands in the project the first time its page (or the page check, which uses this server) asks.
                const extras = (rel: string) => { ensureVendorThree(dir, rel, deps.threeLib); ensureVendor(dir, rel, VENDOR_SCULTA, deps.scultaLib); ensureVendor(dir, rel, VENDOR_P5, deps.p5Lib); return agentPageExtras(rel); };
                const { server, port } = await fileServer(root, idv.id, '127.0.0.1', () => [], extras, [want], false, deps.pageAsks && ((req, res) => deps.pageAsks!(idv.id, req, res)), deps.tables);
                if (want !== port) {
                    // Read again after the await: another project's Preview may have written its own port meanwhile.
                    // Beside it, then in its place: half a list would give every page a new address, without what it had kept.
                    try { fs.mkdirSync(path.dirname(portsFile), { recursive: true }); fs.writeFileSync(`${portsFile}.tmp`, JSON.stringify({ ...readPorts(), [idv.id]: port }), { flush: true }); fs.renameSync(`${portsFile}.tmp`, portsFile); } catch { /* the next start picks a port again */ }
                }
                const url = `http://127.0.0.1:${port}/`;
                servers.set(idv.id, { server, url });
                return { ok: true as const, url, lan, moved };
            });
        },

        /**
         * Share a project on the LAN (owner, 2026-09-28: a per-project toggle, off by default, never on by itself): a
         * second listener on every interface, read-only like the Preview's, that answers to this machine's own LAN
         * addresses. Off closes it, and a visitor's connection with it; a restart forgets it. The first share may raise the OS firewall prompt.
         * Its number (the port) is kept (owner, 2027-01-01: an address typed in a headset is typed once), in
         * DATA_DIR/lol-studio/share-ports.json: { project: [every number it was given, the last one last] }. None is ever given to
         * another project, so an old link opens its own project, while it is shared, or nothing. `moved`: another program holds it, this is a new one.
         */
        async share(projectId: string, on: boolean): Promise<{ ok: true; urls: string[]; moved?: boolean } | StudioErr> {
            const idv = validateId(projectId);
            if (!idv.ok) return err('E_ARGS', 'bad arguments');
            return inTurn(idv.id, async () => {
                const had = shared.get(idv.id);
                if (!on) {
                    if (had) { shared.delete(idv.id); shut(had.server); }
                    return { ok: true as const, urls: [] as string[] };
                }
                const root = deps.projectsRoot();
                if (!fs.existsSync(projectDir(root, idv.id))) return err('E_PROJECT', 'That project folder is gone.');
                if (had) return { ok: true as const, urls: had.urls(), moved: had.moved };
                const addresses = deps.lan?.addresses || lanAddresses;
                const portsFile = path.join(deps.dataDir(), 'lol-studio', 'share-ports.json');
                const readPorts = (): Record<string, number[]> => {
                    let text = ''; try { text = fs.readFileSync(portsFile, 'utf8'); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
                    try { return Object.fromEntries(Object.entries(JSON.parse(text)).map(([k, l]) => [k, Array.isArray(l) ? l.filter(Number.isInteger) : []])); } catch { return {}; }
                };
                // Not read is not "none": a new number would be a new address on each device, with nobody told, and every other project's would be written over.
                let kept: Record<string, number[]>; try { kept = readPorts(); } catch { return err('E_RUNTIME', 'The address this project had cannot be read: another program holds lol-studio/share-ports.json, in your data folder. Press again in a moment.'); }
                const mine = kept[idv.id] || []; const last = mine[mine.length - 1];
                const given = new Set(Object.values(kept).flat()); const free: number[] = [];
                for (let p = SHARE_PORTS[0]; p <= SHARE_PORTS[1]; p++) if (!given.has(p)) free.push(p);
                const tries = [...mine].reverse();
                for (let i = 0; i < 20 && free.length; i++) tries.push(free.splice(randomInt(free.length), 1)[0]);
                const { server, port } = await fileServer(root, idv.id, deps.lan?.host || '0.0.0.0', addresses, sharedExtras, tries, true, undefined, deps.tables);
                const moved = last !== undefined && port !== last;
                if (port !== last) {
                    // Read again after the await, as for the Preview: another project may have been given its own meanwhile.
                    // Beside it, then in its place: half a list would be no list.
                    try { fs.mkdirSync(path.dirname(portsFile), { recursive: true }); fs.writeFileSync(`${portsFile}.tmp`, JSON.stringify({ ...readPorts(), [idv.id]: [...mine.filter((p) => p !== port), port] }), { flush: true }); fs.renameSync(`${portsFile}.tmp`, portsFile); } catch { /* the next share picks a number again */ }
                }
                const urls = () => addresses().map((a) => `http://${a}:${port}/`);
                shared.set(idv.id, { server, urls, moved });
                return { ok: true as const, urls: urls(), moved };
            });
        },


        // ---- the project's history (projectGit.ts) ----
        async history(projectId: string): Promise<{ ok: true; commits: Commit[] } | StudioErr> {
            const d = dirOf(projectId);
            if ('ok' in d) return d;
            return { ok: true, commits: await history(d.dir) };
        },
        async changes(projectId: string, oid: string): Promise<{ ok: true; files: FileChange[] } | StudioErr> {
            const d = dirOf(projectId);
            if ('ok' in d) return d;
            if (!OID_RE.test(String(oid))) return err('E_ARGS', 'bad arguments');
            try { return { ok: true, files: await changes(d.dir, oid) }; } catch (e) { return err('E_PROJECT', `That change is not in this project: ${(e as Error).message}`); }
        },
        /** A person's own change (a Save in the Code tab) as one commit. */
        async commit(projectId: string, message: string): Promise<{ ok: true; oid: string | null } | StudioErr> {
            const d = dirOf(projectId);
            if ('ok' in d) return d;
            return { ok: true, oid: await recorded(d.dir, () => commitAll(d.dir, `You: ${String(message || 'a change').slice(0, 160)}`, PERSON)) };
        },
        /** Put the files back as they were at `oid`, as a new commit. Never while the agent is working. `left`: the links that are not as they were. */
        async restore(projectId: string, oid: string): Promise<{ ok: true; oid: string | null; left: string[] } | StudioErr> {
            const d = dirOf(projectId);
            if ('ok' in d) return d;
            if (!OID_RE.test(String(oid))) return err('E_ARGS', 'bad arguments');
            if (turn && turn.dir === d.dir) return err('E_BUSY', 'The coding agent is working in this project. Stop it first.');
            const left = new Set<string>();
            try { return { ok: true, oid: await recorded(d.dir, () => restore(d.dir, oid, left)), left: [...left] }; } catch (e) { return err('E_PROJECT', `Could not go back: ${(e as Error).message}`); }
        },

        // ---- the project's remote: push and pull (owner: GitHub, not a priority; any HTTPS git server) ----
        /** The remote and whether a token is kept for its host; with `url`, set the remote first (HTTPS only). */
        async remote(projectId: string, url?: string): Promise<{ ok: true; url: string | null; token: { saved: boolean; safe: boolean } } | StudioErr> {
            const d = dirOf(projectId);
            if ('ok' in d) return d;
            if (url !== undefined) {
                const u = remoteUrl(url);
                if (!u) return err('E_ARGS', 'Type the https:// address of the repository (like https://github.com/you/project.git), without a password in it.');
                await setRemote(d.dir, u);
            }
            const now = await getRemote(d.dir);
            const host = now ? new URL(now).host : '';
            return { ok: true, url: now, token: { saved: !!(host && deps.tokens && await deps.tokens.get(host)), safe: !!(deps.tokens && await deps.tokens.safe()) } };
        },
        /** Keep (or forget, with null) the token for this project's remote host. It never comes back to the page. */
        async token(projectId: string, token: string | null): Promise<{ ok: true } | StudioErr> {
            const d = dirOf(projectId);
            if ('ok' in d) return d;
            const now = await getRemote(d.dir);
            if (!now) return err('E_ARGS', 'Save the repository address first.');
            if (!deps.tokens || (token && !(await deps.tokens.safe()))) return err('E_RUNTIME', 'This computer cannot keep a token encrypted, so it keeps none.');
            if (token !== null && (token.length < 8 || token.length > 400 || /\s/.test(token))) return err('E_ARGS', 'That does not look like a token.');
            await deps.tokens.set(new URL(now).host, token);
            return { ok: true };
        },
        async push(projectId: string): Promise<{ ok: true } | StudioErr> { return sync(projectId, 'push'); },
        async pull(projectId: string): Promise<{ ok: true } | StudioErr> { return sync(projectId, 'pull'); },

        /** Is `url` on one of the projects this app serves? (main's frame veto lets the Preview through.) */
        serves(url: string): boolean {
            let origin = '';
            try { origin = new URL(url).origin; } catch { return false; }
            for (const s of servers.values()) if (new URL(s.url).origin === origin) return true;
            return false;
        },

        /** The window is going (reload or quit): no agent outlives it, no server either. */
        async dispose(): Promise<void> {
            stops++;   // a Send whose agent still starts becomes no turn: nobody would be there to stop it
            if (checking) { checking.abort(); checking = null; }
            finish('stopped');
            await stopRuntime();
            emptyLists();
            await Promise.all(turns.values());   // a listener still starting lands first, then goes with the rest; and the version of the last reply
            for (const s of servers.values()) s.server.close();
            servers.clear();
            for (const s of shared.values()) shut(s.server);
            shared.clear();
        },
    };
    return api;
}

export type Studio = ReturnType<typeof createStudio>;

/** The long answers dsh saves for the agent to read again, beside the fence; emptied at each start of the agent, and when LlmOnLan closes. */
const LISTS_DIR = 'lol-lists';

/**
 * The project fence (2026-09-28): dsh confines WRITES to the workspace but not reads ("preserving the local
 * filesystem's read behavior" — its dsh-fs-sandbox README), so the agent could read any file of this account and
 * hand it to the model. This PreToolUse hook (dsh-hooks-claude-code, Claude Code's hook protocol: the call as JSON
 * on stdin, exit 2 = refused, stderr = what the model reads) refuses every file tool whose path — after links — is
 * outside the project, a glob that climbs out, and any request for wider sandbox rights. The bridge FAILS OPEN on a
 * crash, so this script denies whenever it is unsure. (The one backslash in it, in the glob check, is doubled for
 * this template string.)
 */
export const FENCE_JS = `// LlmOnLan: the IDE's coding agent reads and changes files ONLY inside its project (a dsh PreToolUse hook).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const WIN = process.platform === 'win32';
const fold = (p) => (WIN ? p.toLowerCase() : p);
const deny = (why) => { process.stderr.write('LOL Vibe: ' + why); process.exit(2); };
// "Plan first": the shell puts this file beside the fence while a planning turn runs (PLAN_MARKER in studio.ts).
const PLANNING = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lol-planning');
// Where dsh saves an answer too long for one message (buildPatch, spill-local): the agent may read it there, nothing else.
const LISTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '${LISTS_DIR}');
// The digests of what was made of a person's table, beside the fence's own folder (tables.ts).
const MADE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'made-of-tables');
/** The real path of p, or of its nearest existing parent joined with the rest (a file about to be made). */
function real(p) {
  let cur = path.resolve(p);
  const rest = [];
  for (;;) {
    try { return path.join(fs.realpathSync.native(cur), ...rest); } catch { /* not there yet */ }
    const parent = path.dirname(cur);
    if (parent === cur) return path.resolve(p);
    rest.unshift(path.basename(cur));
    cur = parent;
  }
}
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => { raw += d; });
process.stdin.on('end', () => {
  let input;
  try { input = JSON.parse(raw); } catch { deny('this tool call could not be checked, so it was refused.'); }
  const args = (input && input.tool_input) || {};
  const name = String((input && input.tool_name) || '');
  // "Plan first": nothing is changed until the person approves — no write or edit, none of the Computer's tools.
  // Reading the project stays allowed, so the plan rests on what is there. The Computer's tools pass this fence only
  // for that: the project's path checks below are about files.
  const planning = fs.existsSync(PLANNING);
  if (name.startsWith('mcp__')) { if (planning) deny('planning: nothing is changed until the person approves the plan.'); process.exit(0); }
  if (planning && (name === 'write' || name === 'edit')) deny('planning: nothing is changed until the person approves the plan. Read what you need, then answer with the plan.');
  // With "Keep going until done" on, a plan never starts a loop (its rounds would all be refused).
  if (planning && name === 'create_goal') deny('planning: no goal while a plan is asked for. Answer with the plan; the person approves it.');
  // The mode it already runs in is no request for more: dsh treats it as the standing policy (no approval), and Flint
  // names it on most writes (sandbox_permissions "workspace-write", 2026-10-23). Anything else is wider and refused.
  if (args.sandbox_permissions && args.sandbox_permissions !== 'workspace-write') deny('the agent works only inside this project; it gets no wider access.');
  const root = real(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  const inside = (p) => { const a = fold(real(path.resolve(root, p))); const r = fold(root); return a === r || a.startsWith(r + path.sep); };
  const listed = (p) => (name === 'read' || name === 'grep') && fold(real(path.resolve(root, p))).startsWith(fold(real(LISTS)) + path.sep);
  for (const p of [args.file_path, args.path]) {
    if (typeof p === 'string' && p && !inside(p) && !listed(p)) deny('only files inside this project can be read or changed (' + p + ' is outside).');
  }
  // A Blender file of the person's stays on this computer (ownBlend.ts): the model gets the list beside it, never the file, nor its copy half made.
  for (const p of [args.file_path, args.path]) {
    if (typeof p === 'string' && real(path.resolve(root, p)).toLowerCase().match(/\\.blend(\\.[0-9a-f]{8}\\.tmp)?$/)) deny('a Blender file is not read here, nor changed: read the list beside it (the same name, .md).');
  }
  // A picture or a clip made of a table of the person's shows its rows: it is known by its bytes, under any name (tables.ts ▸ mark). No list yet: none was made.
  if (name === 'read_image' || name === 'read') for (const p of [args.file_path, args.path]) if (typeof p === 'string' && p) {
    const at = real(path.resolve(root, p)); let list = null; let shows = false;
    try { list = fs.readFileSync(MADE, 'utf8'); } catch (e) { if (e.code === 'ENOENT') list = ''; }
    if (list === null || !/^(\\d+ [0-9a-f]{64}\\n)*$/.test(list)) shows = /\\.(png|jpe?g|webp|gif|avif|bmp|mp4|m4v|mov|webm|mkv)$/i.test(at);      // it cannot be known: counted as such
    else try { const n = fs.statSync(at).size + ' '; shows = list.includes(n) && list.includes(n + createHash('sha256').update(fs.readFileSync(at)).digest('hex')); } catch { /* no such file: the tool says it */ }
    if (shows) deny('this file was made of a table of the person: its rows can be read on it, so it is not looked at. The film plays it, and the person sees it.');
  }
  // A table of the person's (tables.ts) is drawn by LlmOnLan from the film's list. A program that asked for it would put its rows in a picture or an error, which go to the model.
  if ((name === 'write' || name === 'edit') && /lol-table\\/|lol-studio[\\\\/]+tables/i.test(JSON.stringify(args))) deny('a program never reads a table of the person: a chart is a line of film.json ("chart"), and LlmOnLan draws it.');
  // The project's history and its settings are LlmOnLan's: .git/config holds the remote a person's Push sends to (with
  // the token kept for its host), project.json the project's settings. Read them, never change them.
  if (input.tool_name === 'write' || input.tool_name === 'edit') {
    for (const p of [args.file_path, args.path]) {
      if (typeof p !== 'string' || !p) continue;
      const rel = fold(path.relative(root, real(path.resolve(root, p))));
      if (rel === 'project.json' || rel === '.git' || rel.startsWith('.git' + path.sep)) {
        deny('the project\\'s history (.git) and its settings (project.json) are kept by LlmOnLan: the agent can read them, not change them.');
      }
    }
  }
  const pat = typeof args.pattern === 'string' ? args.pattern : '';
  if (input.tool_name === 'glob' && (path.isAbsolute(pat) || pat.split(/[\\\\/]/).includes('..'))) {
    deny('a search must stay inside this project (' + pat + ').');
  }
  process.exit(0);
});
`;

/**
 * After the agent writes or edits a file, a JavaScript syntax check (a dsh PostToolUse hook: exit 2 = the stderr is the
 * tool's result the model reads). A page whose script does not parse runs NOTHING and says nothing where a person
 * looks — the real run of an agent page (2026-09-30) wrote `cond ? a : throw …` and the page sat dead. Parsed (never
 * run) with node:vm on the runtime's own Node — dsh's hook sandbox forbids temp files and child processes: a
 * .js/.mjs/.cjs file, or each inline <script> of an .html (external and non-JavaScript scripts skipped), lines mapped
 * back to the file. Anything it cannot read passes (it only ever helps).
 * And a page that asks with prompt(), which Electron has not: the Preview's button did nothing (a month page, 2027-01-01). Only in what this
 * act wrote, and never for the word "prompt()" alone, which a comment of the agent's may hold; not for a file with a prompt of its own.
 * (Its backslashes are doubled for this template string.)
 */
export const CHECK_JS = `// LlmOnLan: a JavaScript syntax check after the coding agent writes a file (a dsh PostToolUse hook).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => { raw += d; });
process.stdin.on('end', () => {
  let input = {};
  try { input = JSON.parse(raw); } catch { process.exit(0); }
  const args = (input && input.tool_input) || {};
  if (typeof args.file_path !== 'string' || !args.file_path) process.exit(0);
  const file = path.resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd(), args.file_path);
  const ext = path.extname(file).toLowerCase();
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { process.exit(0); }
  const blocks = [];
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') {
    blocks.push({ code: text, line: 0, module: ext === '.mjs' || (ext === '.js' && /^\\s*(import|export)\\s/m.test(text)) });
  } else if (ext === '.html' || ext === '.htm') {
    const re = /<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi;
    let m;
    while ((m = re.exec(text))) {
      const attrs = m[1] || '';
      const type = (/type\\s*=\\s*["']?([^"'\\s>]+)/i.exec(attrs) || [])[1] || '';
      if (/\\bsrc\\s*=/i.test(attrs) || (type && !/^(module|text\\/javascript|application\\/javascript)$/i.test(type))) continue;
      const opened = text.slice(0, m.index + m[0].indexOf('>') + 1);
      blocks.push({ code: m[2], line: opened.split('\\n').length - 1, module: /^module$/i.test(type) });
    }
  } else process.exit(0);
  // Parsed here, never run (constructing a vm.Script or vm.SourceTextModule compiles only). Not with node --check: dsh
  // runs hooks in a sandbox that forbids both writing outside the project and starting another process (EPERM) — each
  // made the check pass silently on the real runtime (2026-09-30).
  const lineOf = (e) => { const at = /:(\\d+)\\r?\\n/.exec(String(e && e.stack)); return at ? Number(at[1]) : 0; };
  // A module's SyntaxError carries no line: the same code as a script (imports blanked, export dropped, top-level
  // await wrapped — every line kept where it was) usually fails at the same place, and gives it.
  const asScript = (code) => '(async () => {' + code
    .replace(/^[ \\t]*(import|export)\\b[^;]*?\\bfrom\\s*['"][^'"\\n]*['"][ \\t]*;?/gm, (m) => m.replace(/[^\\n]/g, ' '))
    .replace(/^[ \\t]*import\\s*['"][^'"\\n]*['"][ \\t]*;?/gm, (m) => m.replace(/[^\\n]/g, ' '))
    .replace(/\\bimport\\.meta\\b/g, '({})')
    .replace(/^([ \\t]*)export\\s+(default\\s+)?/gm, '$1') + '\\n})';
  const problems = [];
  for (const b of blocks) {
    try {
      if (!b.module) new vm.Script(b.code);
      else if (typeof vm.SourceTextModule === 'function') new vm.SourceTextModule(b.code);
    } catch (e) {
      if (!e || e.name !== 'SyntaxError') continue;
      let line = b.module ? 0 : lineOf(e);
      if (b.module) { try { new vm.Script(asScript(b.code)); } catch (e2) { line = lineOf(e2); } }
      problems.push('line ' + (line ? b.line + line : '?') + ': SyntaxError: ' + e.message);
    }
  }
  const said = [];
  if (problems.length) said.push('its JavaScript does not parse, so the page will not run at all — ' + problems.join('; '));
  if (/(?:^|[^\\w$.]|\\bwindow\\.)prompt\\(\\s*[^\\s)]/.test(String(args.content || args.new_string || ''))
    && !/\\b(?:function|const|let|var|import)\\s+prompt\\b|[{,]\\s*prompt\\s*[,}]|\\bprompt\\s*(?:=[^=]|:)|\\bprompt\\([^()]*\\)\\s*\\{/.test(text)) {
    said.push('it calls prompt(), which the Preview of LlmOnLan does not have: the code stops there and nothing opens. Ask in the page itself, with a field or a <dialog>');
  }
  if (!said.length) process.exit(0);
  process.stderr.write('LlmOnLan checked ' + path.basename(file) + ': ' + said.join('. And ') + '. Fix it with edit, then carry on.');
  process.exit(2);
});
`;

/**
 * "Tell it" (SPEAK_WHILE_IT_WORKS_PLAN): a plugin of dsh, loaded by the profile patch. Before each step of the agent it
 * takes the sentences the person wrote since the last one (TOLD_DIR) and puts them after the tools' results, as the
 * person's own message. Not a command hook, as the plan first had it (measured 2026-12-30 on the real runtime): a hook on
 * every tool costs 0.4 s each time, and dsh's sandbox refuses it any change beside the fence, so it said the sentence
 * again at every tool. This one runs inside dsh: no time, and a file is gone before its words are given.
 */
export const TELL_JS = `// LlmOnLan: what the person writes while the coding agent works, given to it at its next step (a dsh plugin).
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const BOX = path.join(path.dirname(fileURLToPath(import.meta.url)), '${TOLD_DIR}');
function take(session) {
  let names = [];
  try { names = fs.readdirSync(BOX).filter((n) => n.endsWith('.json')).sort(); } catch { return []; }
  const out = [];
  for (const n of names) {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(BOX, n), 'utf8'));
      if (m.session !== session) continue;
      fs.rmSync(path.join(BOX, n));
      out.push({ id: randomUUID(), role: 'user', source: { kind: 'lol-tell', id: m.id }, content: [{ type: 'text', text: m.text }] });
    } catch { /* held by another program: the next step takes it, or LlmOnLan gives it at the end */ }
  }
  return out;
}
export const name = 'lol-tell';
export function apply(ctx) {
  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const step = await next();
    if (step.kind !== 'enter') return step;
    const told = take(String(agent.session.id));
    return told.length ? { ...step, messages: [...step.messages, ...told] } : step;
  });
}
`;

/**
 * A tool of ours for the coding agent, as a plugin of dsh. It does nothing itself: it hands the request to LlmOnLan by the
 * channel between the two processes and waits for the answer (toolFor above). What went wrong is an error of the tool, so
 * the step log never shows it as done. dsh checks no argument of a tool registered this way: the side that answers does.
 */
const askTool = (about: string, tool: { name: string; description: string; parameters: object; timeoutMs?: number }): string => `// LlmOnLan: ${about} (a dsh plugin).
const tool = ${JSON.stringify(tool)};
const waiting = new Map();
let n = 0;
process.on('message', (m) => {
  if (!m || m.lol !== 'ran' || !waiting.has(m.id)) return;
  const { ok, no } = waiting.get(m.id);
  waiting.delete(m.id);
  if (m.ok) ok(String(m.text)); else no(new Error(String(m.text)));
});
// The agent ends when LlmOnLan closes its input, not when this channel does.
if (process.channel) process.channel.unref();
export const name = 'lol-' + tool.name;
export const inject = ['tools'];
export function apply(ctx) {
  ctx.tools.register({
    ...tool,
    output: { schema: { type: 'string' }, render: (_args, text) => [{ type: 'text', text }] },
    execute(args, exec) {
      return new Promise((ok, no) => {
        const id = tool.name + '-' + (++n);
        waiting.set(id, { ok, no });
        const signal = exec && exec.signal;
        if (signal) signal.addEventListener('abort', () => { if (waiting.delete(id)) { if (process.connected) process.send({ lol: 'dropped', id }); no(new Error('It was stopped.')); } }, { once: true });
        process.send({ lol: tool.name, id, args });
      });
    },
  });
}
`;

/** The agent looks after the project's files (AGENT_COMMANDS_PLAN step 1): always there; agentFiles.ts does it, and refuses. */
export const FILES_JS = askTool('the tool "files" of the coding agent', {
    name: 'files',
    description: 'The files of this project: list them, make a folder, move or rename, copy, delete. One act a call; for several, make several calls in one answer. '
        + 'list gives the folders, the sizes and the dates under path (the whole project without path). folder makes path. move (also to rename) and copy take path and to. delete takes path, a file or a whole folder. '
        + 'A name already taken is never written over. After a move or a rename, correct the files that name it: grep the old name. What is deleted stays in the History of the project, for the person.',
    parameters: { type: 'object', additionalProperties: false, required: ['action'], properties: {
        action: { type: 'string', enum: ['list', 'folder', 'move', 'copy', 'delete'], description: 'What to do' },
        path: { type: 'string', description: 'The file or the folder, from the project folder: photos/a.jpg' },
        to: { type: 'string', description: 'For move and copy: the new path, or the folder it goes into, ending in /' },
    } },
    timeoutMs: 120000,
});

/** Without it the agent, asked to add a line to a note, looked for the note as a file; told only that a note can be read, it made a file and called it the note (EXPLORE_DOCUMENTS_PLAN, step 4). */
const ONLY_READ = 'When the person speaks of their notes, their documents or their knowledge, look here first. What is in LOL Chat can only be read: asked to write, change or delete a note, say that no tool of yours can (a file of the project is no note of theirs), and give the words for the person to put in themselves. ';
/** The person's documents (EXPLORE_DOCUMENTS_PLAN steps 1 and 4): loaded only for a project that may look in a folder of theirs, or in LOL Chat's notes and workspace. documents.ts answers; a document is named
 *  by its number. Without LOL Chat the words are those the plan's benches were run with (test/chat/unit/studio.test.mjs). */
export const documentsJs = ({ folder, chat }: { folder: boolean; chat: boolean }): Record<string, string> => ({
    search_documents: askTool('the tool "search_documents" of the coding agent, there only when the person gave the project a folder of documents', {
        name: 'search_documents',
        description: (folder || !chat ? 'Search the person\'s own folder of documents by words, in French or in English; accents, capitals and plurals do not matter. That folder is not in the project: glob, grep and read do not see it. '
            + 'Gives the best passages, each with the number and the name of its document, its own number, and the headings above it. It knows no synonyms: if the answer is not there, search again with other words that the document itself could use. Without query: the list of the documents. '
                + (chat ? 'It searches the person\'s notes and workspace in LOL Chat at the same time: "(LOL Chat, note)" or "(LOL Chat, workspace)" after a name says so. In those notes accents and plurals count: search again with one word, as the note would write it. ' + ONLY_READ : '')
            : 'Search the person\'s own notes, and the documents of their workspace, in LOL Chat, by words, in French or in English. They are not in the project: glob, grep and read do not see them. ' + ONLY_READ
                + 'Gives the notes that hold the words, and the passages of the workspace nearest to them, each with the number and the name of its document. In the notes accents and plurals count: if the answer is not there, search again with one word, as the note would write it. Without query: the list of the notes and documents. ')
            + 'Say in your answer which document each fact comes from, by its name, and its page if it has one; if the documents do not say it, say so.',
        parameters: { type: 'object', additionalProperties: false, properties: {
            query: { type: 'string', description: 'A few words that the document itself could use' },
            document: { type: 'integer', description: 'Only in this document, by its number' },
        } },
        timeoutMs: 120000,
    }),
    read_document: askTool('the tool "read_document" of the coding agent, there only when the person gave the project a folder of documents', {
        name: 'read_document',
        description: 'Read around a passage that search_documents gave: with passage, that one and the two before and after it. Without passage, the whole document when it is short, else its beginning and its headings with their passage numbers.'
            + (chat ? ' What is in LOL Chat comes without a passage number: read it without passage first.' : ''),
        parameters: { type: 'object', additionalProperties: false, required: ['document'], properties: {
            document: { type: 'integer', description: 'The number of the document' },
            passage: { type: 'integer', description: 'The number of the passage' },
            before: { type: 'integer', description: 'How many passages before it (2; 6 at most)' },
            after: { type: 'integer', description: 'How many after it (2; 6 at most)' },
        } },
        timeoutMs: 120000,
    }),
});

/** "Let the agent run its code" (VIBE_RUN_PLAN step 2): loaded only when a person switched it on. runArgv reads what it asks,
 *  runProgram.ts's closed window runs it. */
export const RUN_JS = askTool('the tool "run" of the coding agent, there only while a person lets it run its code', {
  name: 'run',
  description: 'Run JavaScript of this project as node would, and read what it prints. Use it to check what you wrote before you say it is done, and correct what it shows. '
    + 'Give one of these: tests: true (every test file, like node --test; add file for one of them); file (a .js, .mjs or .cjs file of the project, with its args); '
    + 'code (a few lines to try: require("./file.js") starts from the project folder). '
    + 'It sees the text files of the project, with assert, node:test, path, util, events, and fs on those files. There is no network, no package, no page (document, window) and no other program. '
    + 'It is stopped after 10 seconds. What it writes or deletes there changes nothing in the project: make its files with write, and try things with code, not with a file you would then want to delete.',
  parameters: { type: 'object', additionalProperties: false, properties: {
    tests: { type: 'boolean', description: 'Run the tests of the project: every file named like colours.test.js, in any folder, and every .js file in a folder named test' },
    file: { type: 'string', description: 'A JavaScript file of the project, from its folder: tools/count.js' },
    args: { type: 'array', items: { type: 'string' }, description: 'What the file gets in process.argv, after its name' },
    code: { type: 'string', description: 'A few lines of JavaScript to try; print with console.log' },
  } },
  timeoutMs: 120000,
});

/** "Let the agent run commands" (AGENT_COMMANDS_PLAN step 2): loaded only when a person switched it on. It runs nothing: commandFor asks the person, and
 *  agentCommand.ts runs it. No time limit of dsh's: a person may take an hour to answer. */
export const COMMAND_JS = askTool('the tool "command" of the coding agent, there only while a person lets it run commands', {
    name: 'command',
    description: commandAbout(),
    parameters: { type: 'object', additionalProperties: false, required: ['command', 'why'], properties: {
        command: { type: 'string', description: 'The whole command, as the shell takes it' },
        why: { type: 'string', description: 'What it is for, in a few words, in the language of the person\'s message: they read it before they say yes' },
    } },
});

/**
 * The hooks config dsh reads (Claude Code's format): the fence before every file tool. dsh runs a hook command
 * through its shell layer — `bash -c` on POSIX, PowerShell on Windows — and PowerShell reads two quoted paths as two
 * strings, not a command (a parse error = exit 1 = "pass": the fence silently off; seen on the real runtime,
 * 2026-09-28). So on Windows the call operator `&` leads, and `exit $LASTEXITCODE` hands on the fence's own code:
 * PowerShell otherwise turns a program's exit 2 (block) into its own 1 (pass).
 */
export function fenceHooks(node: string, fence: string, platform: string = process.platform, check?: string, computer = false): string {
    const q = (s: string) => `"${s}"`;
    const run = (script: string, flags = '') => (platform === 'win32' ? `& ${q(node)} ${flags}${q(script)}; exit $LASTEXITCODE` : `${q(node)} ${flags}${q(script)}`);
    return JSON.stringify({
        hooks: {
            PreToolUse: [{
                // create_goal ("Keep going until done"): only so "Plan first" can refuse it; it has no path to check.
                matcher: 'read|glob|grep|read_image|write|edit|create_goal',
                hooks: [{ type: 'command', command: run(fence), timeout: 10 }],
            },
            // "Use the Computer": its MCP tools (mcp__computer__<name>) through the fence too, which refuses them only
            // during "Plan first". Not a word-only matcher, so dsh reads it as a regex (dsh-hook-protocol matchesMatcher).
            ...(computer ? [{ matcher: '^mcp__computer__', hooks: [{ type: 'command', command: run(fence), timeout: 10 }] }] : [])],
            // The syntax check (CHECK_JS) after every write and edit.
            // (vm.SourceTextModule, to parse a module without running it, still sits behind this flag.)
            ...(check ? { PostToolUse: [{ matcher: 'write|edit', hooks: [{ type: 'command', command: run(check, '--no-warnings --experimental-vm-modules '), timeout: 20 }] }] } : {}),
        },
    }, null, 2);
}

/** A remote a person typed: https only, a host, no user or password inside (a token is kept apart). */
export function remoteUrl(raw: unknown): string | null {
    if (typeof raw !== 'string' || raw.length > 300) return null;
    let u: URL;
    try { u = new URL(raw.trim()); } catch { return null; }
    if (u.protocol !== 'https:' || !u.hostname || u.username || u.password || u.search || u.hash) return null;
    return u.toString();
}

/**
 * Copy a folder with the calls Electron's asar support covers (readdir, stat, read, write). The bundled skills live
 * INSIDE app.asar in an installed app, and `fs.cpSync` fails there with ENOENT (probed on a real asar, 2026-09-28) —
 * which would have stopped the coding agent from starting at all in every installed client.
 */
export function copyTree(from: string, to: string): void {
    fs.mkdirSync(to, { recursive: true });
    for (const name of fs.readdirSync(from)) {
        const src = path.join(from, name);
        const dest = path.join(to, name);
        if (fs.statSync(src).isDirectory()) copyTree(src, dest);
        else fs.writeFileSync(dest, fs.readFileSync(src));
    }
}

/** Files an OS writes into a folder a person only looked at (Finder, a Mac on a non-Mac disk, Explorer): not an edit. */
const OS_FILES = /^(\.DS_Store|\._.*|Thumbs\.db|desktop\.ini)$/i;

/** A folder's file names and bytes, hashed (the same asar-safe calls as copyTree), leaving out OS_FILES. */
export function treeHash(dir: string): string {
    const h = createHash('sha256');
    const walk = (d: string, rel: string): void => {
        for (const name of fs.readdirSync(d).sort()) {
            if (OS_FILES.test(name)) continue;
            const p = path.join(d, name);
            if (fs.statSync(p).isDirectory()) walk(p, `${rel}${name}/`);
            else h.update(`${rel}${name}\n${createHash('sha256').update(fs.readFileSync(p)).digest('hex')}\n`);
        }
    };
    walk(dir, '');
    return h.digest('hex');
}

/** Copies that installs made before skills-seeded.json existed: still LlmOnLan's own, so a newer bundled skill
 *  replaces them. Only agent-page changed since (ponytail and graphify still match), and every seed since keeps a
 *  stamp, so this never grows. */
const SEEDED_BEFORE_STAMPS = new Set([
    '1605f0cefb089d47cef06f7b423de36bcefa307a0cab9f7bff2f5479d38f8735',   // agent-page as v0.2.6–v0.2.7 shipped it (blob 71bfb95)
]);

/**
 * Each bundled skill into a person's skills folder: copied when they have none by that name (a new one reaches an old
 * install too), and replaced by a newer bundled one while their copy is still exactly what was copied last (its hash,
 * stamped in `stampFile`). A copy a person changed, or a folder of their own by that name, is never touched.
 */
export function seedSkills(bundled: string, dir: string, stampFile: string): void {
    let stamps: Record<string, string> = {};
    try { stamps = JSON.parse(fs.readFileSync(stampFile, 'utf8')) || {}; } catch { /* none yet */ }
    const before = JSON.stringify(stamps);
    const off = path.join(path.dirname(dir), SKILLS_OFF);
    for (const name of fs.readdirSync(bundled)) {
        // SKILL_SWITCH_PLAN: a bundled skill the person switched off stays off (its folder waits in skills.off).
        if (fs.existsSync(path.join(off, name))) continue;
        const from = path.join(bundled, name);
        const to = path.join(dir, name);
        const now = treeHash(from);
        const next = `${to}.lol-new`;
        try {
            if (fs.existsSync(to)) {
                let theirs = '';
                try { theirs = treeHash(to); } catch { /* not a folder we can read: theirs, left alone */ }
                if (theirs !== now) {
                    if (theirs !== stamps[name] && !SEEDED_BEFORE_STAMPS.has(theirs)) continue;
                    // Copy beside, then swap: a file locked part-way (Windows EBUSY/EPERM) must not leave half a skill.
                    removeTree(next);
                    copyTree(from, next);
                    removeTree(to);
                    fs.renameSync(next, to);
                }
            } else copyTree(from, to);
            stamps[name] = now;
        } catch {
            // Seeding never stops the coding agent from starting. Put the bundled copy back over whatever is left and
            // stamp what is there as ours, so the next start replaces it cleanly instead of taking it for a person's edit.
            try { copyTree(from, to); stamps[name] = treeHash(to); } catch { /* left as it is; tried again next start */ }
            try { removeTree(next); } catch { /* a leftover beside it is harmless */ }
        }
    }
    if (JSON.stringify(stamps) === before) return;
    fs.mkdirSync(path.dirname(stampFile), { recursive: true });
    fs.writeFileSync(stampFile, JSON.stringify(stamps));
}

/** Where a project's page finds three.js (LOLVIBE_SKILLS_PLAN step 2): its import map names ./vendor/three/. */
export const VENDOR_THREE = 'vendor/three';
/** And sculta, for solid objects and parts to print: ./vendor/sculta/solid.mjs. */
export const VENDOR_SCULTA = 'vendor/sculta';
/** And p5.js: ./vendor/p5/p5.min.js (P5_LINE). */
export const VENDOR_P5 = 'vendor/p5';
/** A library to copy: a folder, whole, or its files one by one: { the name in the project: where it is }. */
export type Bundle = string | Record<string, string>;
/** p5.js and its licence, out of the folder where the Computer's four libraries lie: nothing is added to the installer. `chat`: renderer/chat. */
export const p5Files = (chat: string): Record<string, string> => ({ 'p5.min.js': path.join(chat, 'sandbox', 'lib', 'p5.min.js'), LICENSE: path.join(chat, 'sandbox', 'lib', 'p5.LICENSE.txt') });

/**
 * A bundled library (three.js r187, sculta, p5.js) into a project's vendor/<name>/, when a request under it names a file the
 * project lacks (LOLVIBE_SKILLS_PLAN step 2). From then on the files are the project's: committed, shared, pushed. The request only
 * decides WHETHER to copy; the files written are the bundle's own list. Only missing files, created with 'wx', so a
 * person's edit is never replaced. Synchronous: the server answers one request at a time while this runs, so a page
 * asking for the module and its addons at once never gets half a file. A link anywhere from the project to the file
 * (a pulled repository can carry one) stops the copy: nothing is written outside the project. Never throws (it runs in
 * the server's handler). Returns how many files were written.
 */
export function ensureVendor(project: string, rel: string, vendor: string, bundle: Bundle | undefined): number {
    if (!bundle || !rel.startsWith(vendor + '/') || rel.includes('\\') || rel.split('/').some((p) => p === '..' || p === '.' || p === '')) return 0;
    let written = 0;
    try {
        if (fs.existsSync(path.join(project, ...rel.split('/')))) return 0;
        const top = fs.realpathSync.native(project);
        const files: Record<string, string> = typeof bundle === 'string' ? {} : bundle;
        const walk = (dir: string, pre: string): void => {
            for (const name of fs.readdirSync(dir)) {
                const abs = path.join(dir, name);
                if (fs.statSync(abs).isDirectory()) walk(abs, `${pre}${name}/`);
                else files[pre + name] = abs;
            }
        };
        if (typeof bundle === 'string') walk(bundle, '');
        // Each folder from the project down: made here, or a real folder inside the project — never a link.
        const folder = (parts: string[]): boolean => {
            let at = project;
            for (const p of parts) {
                at = path.join(at, p);
                let st: fs.Stats | null = null;
                try { st = fs.lstatSync(at); } catch { /* absent */ }
                if (!st) fs.mkdirSync(at);
                else if (st.isSymbolicLink() || !st.isDirectory()) return false;
                const real = fs.realpathSync.native(at);
                const fold = (x: string) => (process.platform === 'win32' ? x.toLowerCase() : x);
                if (!fold(real).startsWith(fold(top) + path.sep)) return false;
            }
            return true;
        };
        for (const [f, from] of Object.entries(files)) {
            const parts = [...vendor.split('/'), ...f.split('/')];
            if (!folder(parts.slice(0, -1))) { console.warn(`[studio] ${vendor} not copied: it is a link or leaves the project`); return written; }
            const target = path.join(project, ...parts);
            if (fs.existsSync(target)) continue;
            try { fs.writeFileSync(target, fs.readFileSync(from), { flag: 'wx' }); written++; }
            catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
        }
        if (written) console.info(`[studio] a project was given its ${vendor} (${written} files)`);
    } catch (e) {
        console.warn(`[studio] ${vendor} not copied:`, (e as Error).message);
    }
    return written;
}
/** three.js, the first of them. */
export const ensureVendorThree = (project: string, rel: string, bundle: string | undefined): number => ensureVendor(project, rel, VENDOR_THREE, bundle);

/** Where the number of a share is chosen: below the numbers a system hands out by itself (from 32768 on Linux, 49152 on Windows and a Mac),
 *  so that none of them has it the next day; above the last one a browser refuses (10080); and none of the farm's or ComfyQ's is there. */
const SHARE_PORTS = [20000, 32767];

/** No new visitor, and nobody goes on: `close` alone answers a connection that was in the middle of a file for as long as it lasts. */
function shut(server: http.Server): void { server.close(); server.closeAllConnections(); }

/** Is this number another program's, on one of these addresses? Windows lets us listen on all of them beside it: a visitor then gets that program's page, or that program loses its own visitors. */
async function heldElsewhere(port: number, addresses: string[]): Promise<boolean> {
    for (const a of addresses) {
        if (await new Promise<boolean>((done) => {
            const s = net.createServer();
            s.once('error', (e: NodeJS.ErrnoException) => done(e.code === 'EADDRINUSE' || e.code === 'EACCES'));
            s.listen(port, a, () => s.close(() => done(false)));
        })) return true;
    }
    return false;
}

/** This machine's non-internal IPv4 addresses (what a person on the LAN types). */
export function lanAddresses(): string[] {
    const out: string[] = [];
    for (const list of Object.values(os.networkInterfaces())) {
        for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
    }
    return out;
}

/**
 * What the page of a film with a table of the person's may ask for: its own server, and nothing else. A program that came with somebody's film reads
 * what the charts draw, for it runs in the same page. A policy does not stop a page that goes to another address: in LlmOnLan's window
 * `frameAllowed` (pageWindow.ts) does, and the frame opens no window (renderer/chat/sandbox/host.mjs); an ordinary browser does not.
 */
const OWN_ONLY = ["default-src 'self' data: blob:", "script-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:", "style-src 'self' 'unsafe-inline' data: blob:", INSIDE, "object-src 'none'", "frame-src 'none'", 'worker-src blob:', "base-uri 'self'", "form-action 'self'"].join('; ');
/**
 * One project's files over HTTP: GET/HEAD only, the project folder only (resolveIn), no listing, no-store. A request
 * must name the server by 127.0.0.1/localhost or one of `addresses()` (a DNS-rebinding guard). `lan`: the share's
 * listener, which never serves refs/ (what a person gave the coding agent). `asks`: the one POST it answers.
 * `tables`: a film's tables, at /lol-table/<id>.json (tables.ts), on both. A file of a film that was made of a table is at
 * /lol-table/<its place> and refused at its own: lol-film.mjs plays it and knows what it is, and no program of the agent draws
 * it (the fence lets none name /lol-table/), whatever name the file has by now. On this computer both are for a page that
 * holds a key (/lol-table/<key>/...): it gets one as it is opened, and gives it back before it loads the program of a shot (lol-film.mjs).
 */
function fileServer(root: string, id: string, host: string, addresses: () => string[],
    extras?: (rel: string) => { type: string; body: string | Buffer } | null, wanted: number[] = [], lan = false,
    asks?: (req: http.IncomingMessage, res: http.ServerResponse) => void, tables?: StudioDeps['tables']): Promise<{ server: http.Server; port: number }> {
    let port = 0; const keys = new Set<string>();
    const server = http.createServer((req, res) => {
        const named = String(req.headers.host || '');
        const ok = named === `127.0.0.1:${port}` || named === `localhost:${port}` || addresses().some((a) => named === `${a}:${port}`);
        if (!ok) { res.writeHead(403).end(); return; }
        const closed = !!tables && tables.within(id); if (closed) res.setHeader('content-security-policy', OWN_ONLY);
        // The page runs a graph of the Computer (pageGraphs.ts): the Preview's server only. A graph asks the farm's model: not for a film with a table.
        if (asks && req.method === 'POST' && req.url === PAGE_GRAPHS_PATH) { if (closed) res.writeHead(403, { 'content-type': 'application/json' }).end('{"error":"A film with a table of the person\'s runs no graph."}'); else asks(req, res); return; }
        if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { allow: 'GET, HEAD' }).end(); return; }
        let rel = ''; let query = new URLSearchParams();
        try { const u = new URL(req.url || '/', 'http://x'); query = u.searchParams; rel = decodeURIComponent(u.pathname).replace(/^\/+/, ''); } catch { res.writeHead(400).end(); return; }
        if (rel === '' || rel.endsWith('/')) rel += 'index.html';
        if (!lan && /^lol-table(?:\/|$)/i.test(rel)) {
            const [, key, what] = /^lol-table\/([0-9a-f]{32})\/(.+)$/.exec(rel) || []; if (!key || !keys.has(key)) { res.writeHead(404).end(); return; }
            if (what === 'read') { keys.delete(key); res.writeHead(204).end(); return; } rel = `lol-table/${what}`;
        }
        // A table is answered here or not at all: a file that the agent wrote under that name would pass for the person's figures.
        const film = !!tables && tables.film(id); const asked = film ? /^lol-table\/(?!table-\d+\.json$)(.+\.\w+)$/.exec(rel) : null;
        if (asked) rel = asked[1];
        else if (/^lol-table(?:\/|$)/i.test(rel)) {
            const table = tables ? tables.page(id, /^lol-table\/(.*)\.json$/.exec(rel)?.[1] || '', lan, Number(query.get('shot') ?? -1), String(query.get('lang') || '')) : null;
            if (!table) { res.writeHead(404).end(); return; }
            res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
            res.end(req.method === 'HEAD' ? undefined : table); return;
        }
        // A page that is opened, and not one that a program reads: it could take a key of its own. A browser that does not say which is trusted.
        if (closed && !lan && /\.html$/i.test(rel) && /^(?:document|iframe|)$/.test(String(req.headers['sec-fetch-dest'] || ''))) { const key = randomBytes(16).toString('hex'); keys.add(key); res.setHeader('server-timing', `lol;desc="${key}"`); }
        // The files of LlmOnLan that a page loads: agentPageExtras on the Preview, sharedExtras on the LAN share.
        const extra = extras && !asked ? extras(rel) : null;
        if (extra) {
            res.writeHead(200, { 'content-type': extra.type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
            res.end(req.method === 'HEAD' ? undefined : extra.body);
            return;
        }
        const r = resolveIn(root, id, rel, { exts: SERVED });
        if (!r.ok) { res.writeHead(404).end(); return; }
        // resolveIn judges the path as written; a link in the project (a pulled repository can carry one) would still
        // be followed out of it — to any file of this account, served to the LAN. So the REAL path must be inside too.
        let real = '';
        let inside = '';   // the real path from the project's real folder, case folded on Windows
        try {
            const fold = (p: string) => (process.platform === 'win32' ? p.toLowerCase() : p);
            real = fs.realpathSync.native(r.abs);
            const top = fs.realpathSync.native(projectDir(root, id));
            if (!fold(real).startsWith(fold(top) + path.sep)) real = '';
            else inside = fold(path.relative(top, real));
        } catch { real = ''; }
        if (!real) { res.writeHead(404).end(); return; }
        // The share serves the page, never what a person gave the coding agent (review 2026-12-03 M2, the owner's
        // "2 yes"): refs/ holds pasted pictures and marked screenshots. Judged on the real path, however the URL wrote it.
        if (lan && inside.split(path.sep)[0] === 'refs') { res.writeHead(404).end(); return; }
        const made = film && tables!.made(id, inside); if (made !== !!asked) { res.writeHead(made ? 403 : 404).end(); return; }
        fs.stat(real, (e, st) => {
            if (e || !st.isFile()) { res.writeHead(404).end(); return; }
            res.writeHead(200, {
                'content-type': MIME[r.ext] || 'application/octet-stream', 'content-length': st.size,
                'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
            });
            if (req.method === 'HEAD') { res.end(); return; }
            sendFile(res, real);
        });
    });
    // `wanted`: the ports to try in this order, the one this project had last time first (its page keeps its origin); all taken or refused → any free one.
    const ports = wanted.filter((p) => Number.isInteger(p) && p >= 1024 && p <= 65535);
    return new Promise((resolve, reject) => {
        const listen = async (): Promise<void> => {
            const p = ports.shift() || 0;
            if (p && lan && await heldElsewhere(p, [...addresses(), ...(host === '0.0.0.0' ? ['::'] : [])])) return listen();
            const failed = (e: Error) => { if (p !== 0) void listen(); else reject(e); };
            server.once('error', failed);
            server.listen(p, host, () => {
                server.removeListener('error', failed);
                port = (server.address() as { port: number }).port;
                resolve({ server, port });
            });
        };
        void listen();
    });
}

function lastLine(s: string): string {
    const lines = s.split('\n').map((l) => l.trim()).filter(Boolean);
    const fatal = lines.find((l) => /fatal|error/i.test(l));
    return clip(fatal || lines[lines.length - 1] || '', 300);
}
