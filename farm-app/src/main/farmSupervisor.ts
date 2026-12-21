// FarmSupervisor — owns the `lol up` farm process lifecycle. A clone of the client
// shell's SidecarSupervisor, pointed at the farm instead of Open WebUI.
//
// It spawns the bundled farm's `bin/lol.js up` as an Electron-as-Node child
// (ELECTRON_RUN_AS_NODE=1 → process.execPath runs as plain Node), with the bundled
// Python + Ollama prepended to PATH and $LOL_PYTHON set so the farm's own supervision
// (LiteLLM, a spawned Ollama, SearXNG/OCR) uses the bundled runtime. Health = the
// farm's unicast discovery endpoint GET /lol/self returning 200. Bounded crash-restart
// self-heals a transient failure (the dead run's leftovers reaped first). Stop runs
// `lol down` first, which also stops the vLLM the farm runs; the tree-kill after it is
// a backstop (docs/archive/plans/VLLM_MANAGED_PLAN.md §3.12).

import { EventEmitter } from 'events';
import { app } from 'electron';
import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { farmRoot, lolEntry, bundledPython, pythonDir, ollamaDir } from './paths';
import { killTree, killOne, waitForHttp, httpGetJson } from './util';
import { reapStaleFarm, lolDown, runtimeFile } from './farmProcess';
import { appendFarmLog } from './farmLog';
import { FarmState } from './types';

// The farm's admin/discovery HTTP port (config.beacon.httpPort default). The farm
// binds it on proxy.host (0.0.0.0 shared, 127.0.0.1 private), so 127.0.0.1 reaches
// it locally either way.
const SELF_PORT = 41997;
const HOST = '127.0.0.1';
const MAX_CRASH_RESTARTS = 5;

interface SelfSnapshot { ips?: string[]; proxyPort?: number; httpPort?: number }

export class FarmSupervisor extends EventEmitter {
    private child: ChildProcess | null = null;
    private gen = 0;
    private crashRestarts = 0;
    private state: FarmState = { status: 'idle', adminUrl: null, selfUrl: null, lanUrls: [] };
    // Last time the child produced ANY output — the health-wait's liveness signal.
    private lastActivity = 0;
    // A `lol up` ran since the last stop: Quit and Stop then run `lol down` even when neither that child nor its
    // runtime file is left (crash restarts reap the file; a `lol up` that kept vLLM can die before writing one).
    private ranSinceStop = false;
    // The stop in progress: a Start waits for it, so it never boots a farm that keeps the vLLM `lol down` is stopping.
    private stopping: Promise<void> | null = null;

    getState(): FarmState { return this.state; }

    // Work done BEFORE the farm starts (the LiteLLM update after an app update, installer.ts refreshFarmCodeIfUpdated):
    // the window shows it as a start, so the spinner turns and the toggle (Stop) is greyed out instead of inviting a second start
    // beside pip (review 2026-11-15, H4). Only from rest: a farm that runs, or has a child, is never relabelled.
    // start() clears the message as it begins.
    announce(message: string): void {
        if (this.child || !['idle', 'stopped', 'error'].includes(this.state.status)) return;
        this.setState({ status: 'starting', message });
    }

    private setState(patch: Partial<FarmState>): void {
        this.state = { ...this.state, ...patch };
        this.emit('state', this.state);
    }

    // What `lol up` and `lol down` run with.
    private env(): NodeJS.ProcessEnv {
        const sep = path.delimiter;
        return {
            ...process.env,
            ELECTRON_RUN_AS_NODE: '1',
            LOL_PYTHON: bundledPython(),
            // The version the farm advertises (snapshot, `lol fleet`, client cards).
            // farm/package.json never moves, so without this every box said 0.1.0.
            LOL_FARM_VERSION: app.getVersion(),
            PATH: `${pythonDir()}${sep}${ollamaDir()}${sep}${process.env.PATH || ''}`,
            // The farm's LiteLLM/Ollama banners log Unicode → force UTF-8 so a Windows
            // cp1252 console can't crash them (same class of bug the farm guards on).
            PYTHONUTF8: '1',
            PYTHONIOENCODING: 'utf-8',
        };
    }

    private selfUrl(): string { return `http://${HOST}:${SELF_PORT}/lol/self`; }
    private adminUrl(): string { return `http://${HOST}:${SELF_PORT}/lol/admin`; }

    // Start (or no-op if already ready).
    async start(): Promise<void> {
        if (this.stopping) await this.stopping;
        if (this.state.status === 'ready' && this.child) return;
        const myGen = ++this.gen;

        // Reap any still-running child before spawning a new one.
        if (this.child) { const old = this.child; this.child = null; await killTree(old.pid); }
        if (myGen !== this.gen) return;

        this.setState({ status: 'starting', message: undefined });

        const env = this.env();
        // --no-pick → serve the configured catalog (gemma4:26b since 2026-11-10) with no prompt. (stdin
        // is already ignored so the picker's TTY check would skip too; --no-pick is
        // belt-and-suspenders.)
        const args = [lolEntry(), 'up', '--no-pick'];
        console.log(`[farm] spawning: node ${args.join(' ')}  (cwd=${farmRoot()})`);

        const child = spawn(process.execPath, args, {
            cwd: farmRoot(),
            env,
            windowsHide: true,
            detached: process.platform !== 'win32',
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        this.child = child;
        this.ranSinceStop = true;
        this.lastActivity = Date.now();
        child.stdout?.on('data', (d) => this.logChild(d));
        child.stderr?.on('data', (d) => this.logChild(d));
        child.on('error', (e) => this.setState({ status: 'error', message: `Failed to launch the farm: ${e.message}` }));
        child.on('exit', (code) => this.onChildExit(child, code));

        // Health-wait: /lol/self answers once the proxy is healthy + the discovery
        // server is up (near the end of `lol up`).
        //
        // ACTIVITY-aware, not a fixed timeout: the first `lol up` after an install or
        // update can legitimately run for tens of minutes — with the llama.cpp backend
        // it downloads the pinned build + CUDA runtime (~0.5 GB) and the model weights
        // (~10.6 GB) before the proxy can exist. The old fixed 3-minute wait branded
        // exactly that bootstrap "did not become healthy" while the child kept
        // downloading behind the error screen — and the overlay's "Start the farm"
        // button would then kill it and restart the download from zero. So: keep
        // waiting as long as the child keeps producing output (downloads print
        // per-percent progress); fail only after 5 SILENT minutes, or a 2 h hard cap.
        this.startedWaitAt = Date.now();
        const healthy = await this.waitHealthy(myGen);
        if (myGen !== this.gen) return; // superseded by a newer start()/stop()
        if (healthy) {
            this.crashRestarts = 0;
            const snap = await httpGetJson<SelfSnapshot>(this.selfUrl());
            const proxyPort = snap?.proxyPort || 4000;
            const lanUrls = (snap?.ips || []).map((ip) => `http://${ip}:${proxyPort}/v1`);
            this.setState({ status: 'ready', adminUrl: this.adminUrl(), selfUrl: this.selfUrl(), lanUrls, message: undefined });
            console.log(`[farm] ready — admin ${this.adminUrl()} · LAN ${lanUrls.join('  ') || '(no LAN address)'}`);
        } else {
            const capped = Date.now() - this.startedWaitAt > 2 * 60 * 60 * 1000 - 5000;
            this.setState({
                status: 'error',
                message: capped
                    ? 'The farm has been starting for 2 hours — something is wrong. See farm.log in the data folder (Settings ▸ Open data & logs folder).'
                    : 'The farm stopped making progress for 5 minutes. It may still recover — this screen clears itself if it does. See farm.log in the data folder. Restart the farm starts it over from the beginning.',
            });
            // Do NOT abandon the child: a farm that was merely slow used to become
            // healthy BEHIND this error screen, where the only button killed it and
            // restarted the multi-GB bootstrap from zero. Keep watching; self-clear.
            void this.watchForLateRecovery(myGen);
        }
    }

    private startedWaitAt = 0;

    // After the health-wait gave up: the child is still running on purpose.
    // If it turns healthy later, clear the error screen ourselves.
    private async watchForLateRecovery(myGen: number): Promise<void> {
        for (let i = 0; i < 60 * 60; i++) {   // up to another hour, 6 s cadence
            await new Promise((r) => setTimeout(r, 6000));
            if (myGen !== this.gen) return;              // superseded
            if (!this.child) return;                     // it exited — onChildExit owns it
            if (await waitForHttp(this.selfUrl(), { timeoutMs: 1500, intervalMs: 1500 })) {
                const snap = await httpGetJson<SelfSnapshot>(this.selfUrl());
                const proxyPort = snap?.proxyPort || 4000;
                const lanUrls = (snap?.ips || []).map((ip) => `http://${ip}:${proxyPort}/v1`);
                this.setState({ status: 'ready', adminUrl: this.adminUrl(), selfUrl: this.selfUrl(), lanUrls, message: undefined });
                return;
            }
        }
    }

    private async waitHealthy(myGen: number): Promise<boolean> {
        const INACTIVITY_MS = 5 * 60 * 1000;
        const deadline = Date.now() + 2 * 60 * 60 * 1000;
        while (Date.now() < deadline) {
            if (myGen !== this.gen) return false;
            if (await waitForHttp(this.selfUrl(), { timeoutMs: 1200, intervalMs: 1200 })) return true;
            if (Date.now() - this.lastActivity > INACTIVITY_MS) return false;
        }
        return false;
    }

    // Stop the farm (Quit, the Stop button). `lol down` FIRST: it stops LiteLLM, the plugins and the vLLM the farm
    // runs, and `lol up` then exits by itself. A tree-kill first would cut `lol up`'s own shutdown short and, on
    // Windows, end the wsl.exe vLLM runs under while vLLM itself lives on; here it is only a backstop. Then the
    // recorded PIDs are reaped: `lol up`'s plugins spawn detached, so a group-kill can miss them.
    // `keepEngine` (the share toggle, which starts the farm again at once): vLLM keeps running and the next `lol up`
    // keeps it (D4). So no `lol down`, and only `lol up` itself is killed (killOne), never its tree.
    // While it runs the state says 'stopping' (not with keepState: the toggle's restart follows at once), so the
    // window can say why Quit takes a while (vLLM frees the GPU) and Start waits for it.
    async stop(opts: { keepState?: boolean; keepEngine?: boolean } = {}): Promise<void> {
        if (this.stopping) await this.stopping;
        const run = this.doStop(opts);
        this.stopping = run;
        try { await run; } finally { if (this.stopping === run) this.stopping = null; }
    }
    private async doStop(opts: { keepState?: boolean; keepEngine?: boolean }): Promise<void> {
        this.gen++;                 // supersede any in-flight start()
        const child = this.child;
        this.child = null;          // null BEFORE killing so the exit event is ignored
        if (!opts.keepState) this.setState({ status: 'stopping', message: 'Stopping the farm… With vLLM this can take a minute, while it frees the GPU.' });
        if (!opts.keepEngine && (child || this.ranSinceStop || fs.existsSync(runtimeFile()))) {
            await lolDown(this.env());
            this.ranSinceStop = false;
        }
        if (child) await (opts.keepEngine ? killOne(child.pid) : killTree(child.pid));
        await reapStaleFarm();
        if (!opts.keepState) this.setState({ status: 'stopped', adminUrl: null, selfUrl: null, message: undefined });
    }

    // Refresh the LAN addresses from /lol/self (the machine may gain/lose an interface).
    async refreshLan(): Promise<void> {
        if (this.state.status !== 'ready') return;
        const snap = await httpGetJson<SelfSnapshot>(this.selfUrl());
        if (!snap) return;
        const proxyPort = snap.proxyPort || 4000;
        this.setState({ lanUrls: (snap.ips || []).map((ip) => `http://${ip}:${proxyPort}/v1`) });
    }

    private onChildExit(child: ChildProcess, code: number | null): void {
        if (child !== this.child) return; // an already-replaced/stopped child
        this.child = null;
        if (this.crashRestarts < MAX_CRASH_RESTARTS) {
            this.crashRestarts++;
            console.warn(`[farm] exited (code ${code}); restart ${this.crashRestarts}/${MAX_CRASH_RESTARTS}`);
            // Into the log people are sent to (review 2026-12-21 L10): the farm's own last lines say why it exited;
            // this one says that it did, with which code, and that the Farm app started it again.
            appendFarmLog(`The farm's process exited (code ${code}). The Farm app starts it again (${this.crashRestarts} of ${MAX_CRASH_RESTARTS}).\n`);
            this.setState({ status: 'restarting', message: `Farm restarted (${this.crashRestarts}/${MAX_CRASH_RESTARTS})` });
            // What the dead `lol up` recorded can outlive it (its LiteLLM on Windows, its detached plugins) and would
            // make the next one refuse to start ("Farm already running"): reap it first. vLLM is not among it: the
            // next `lol up` keeps it running.
            const gen = this.gen;
            void reapStaleFarm().then(() => { if (gen === this.gen && !this.child) return this.start(); });
        } else {
            appendFarmLog(`The farm's process exited (code ${code}) and is not started again: ${MAX_CRASH_RESTARTS} restarts are used up.\n`);
            this.setState({ status: 'error', message: `The farm keeps exiting (code ${code}). Check the log.` });
        }
    }

    private logChild(d: Buffer): void {
        this.lastActivity = Date.now();
        const text = d.toString();
        for (const line of text.split(/\r?\n/)) if (line.trim()) console.log(`[lol] ${line}`);
        // Into the REAL log file too — every error screen says "see the log", and
        // in a packaged app console.log goes nowhere. Settings ▸ Open data & logs
        // folder opens the directory this lands in (audit: operators dead-ended
        // with literally nothing to read or paste).
        appendFarmLog(text);
        // Surface what `lol up` is doing on the overlay while starting, so the user
        // can tell a working bootstrap from a hang:
        //   • download-progress lines — "[llama.cpp] model 43%", "[gemma4:12b]
        //     pulling … 45%", "[…] draft module 12%" (\r-updated; ANSI is stripped,
        //     though the pipe already disables color) — win when present;
        //   • otherwise the farm's own step lines — "lol › Starting LiteLLM …".
        // Without this the overlay says a bare "Starting…" through multi-GB
        // downloads, which reads as a dead farm.
        if (this.state.status !== 'starting' && this.state.status !== 'restarting') return;
        const plain = text.replace(/\x1b\[[0-9;]*m/g, '');
        let msg: string | null = null;
        const pcts = [...plain.matchAll(/\[([^\]\r\n]+)\]\s*([^\r\n]*?)\s*(\d{1,3})%/g)];
        const pct = pcts[pcts.length - 1];
        if (pct) {
            const what = pct[2].trim() === 'model' ? 'model weights' : pct[2].trim();
            msg = `${pct[1]}: ${what || 'downloading'} — ${pct[3]}%`;
        } else {
            const steps = [...plain.matchAll(/^lol\s+[›✓!✗]\s+(.+?)\s*$/gmu)];
            const st = steps[steps.length - 1];
            if (st) msg = st[1];
        }
        if (msg && msg !== this.state.message) this.setState({ message: msg });
    }
}
