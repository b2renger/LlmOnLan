// Resolve filesystem paths the shell needs: the Open WebUI sidecar executable,
// and the default local DATA_DIR. Handles dev (the repo's sidecar/.venv) vs a
// packaged build (the sidecar DOWNLOADED to userData/sidecar on first run — it is
// no longer bundled in the installer; see sidecarManager.ts).

import { app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

const isWin = process.platform === 'win32';
const EXE = isWin ? 'open-webui.exe' : 'open-webui';

// Where the downloaded OWUI sidecar lives in a packaged build (relocatable
// standalone CPython + launcher.py + OPENWEBUI_VERSION, extracted here on first run).
export function sidecarRoot(): string {
    return path.join(app.getPath('userData'), 'sidecar');
}

// The Open WebUI sidecar command + args. Order of resolution:
//   1. $LOL_SIDECAR_CMD — explicit override (an executable path; e.g. a venv's
//      open-webui console script). args defaults to ['serve'].
//   2. Packaged: the standalone Python + launcher.py under userData/sidecar/
//      (downloaded by sidecarManager — NOT bundled in the installer).
//   3. Dev: the repo's sidecar/.venv console script.
// `args` is the leading args BEFORE the supervisor appends --host/--port.
export function resolveSidecarCommand(resources = process.resourcesPath): { command: string; args: string[]; source: string } {
    const override = process.env.LOL_SIDECAR_CMD;
    if (override) return { command: override, args: ['serve'], source: 'env' };

    if (app.isPackaged) {
        // Downloaded to userData/sidecar on first run. Run it as
        //   <python> launcher.py serve --host --port
        const root = sidecarRoot();
        const py = isWin ? path.join(root, 'python', 'python.exe') : path.join(root, 'python', 'bin', 'python3');
        // Our own few lines, as this version of the app has them (electron-builder.yml, extraResources); the bundle's are those of the day it was built.
        const own = path.join(resources, 'launcher.py');
        return { command: py, args: [fs.existsSync(own) ? own : path.join(root, 'launcher.py'), 'serve'], source: 'downloaded' };
    }

    // Dev: the repo's venv console script. shell/ is app.getAppPath().
    const repoRoot = path.join(app.getAppPath(), '..');
    const devScript = isWin
        ? path.join(repoRoot, 'sidecar', '.venv', 'Scripts', EXE)
        : path.join(repoRoot, 'sidecar', '.venv', 'bin', EXE);
    return { command: devScript, args: ['serve'], source: 'dev-venv' };
}

// True if the resolved sidecar is actually present on disk (used to decide whether
// the first-run download is needed in a packaged build).
export function sidecarInstalled(): boolean {
    return sidecarExists(resolveSidecarCommand().command);
}

// True if the resolved sidecar command actually exists on disk (a bare PATH name
// can't be stat-checked, so we treat those as present).
export function sidecarExists(command: string): boolean {
    if (!command.includes('/') && !command.includes('\\')) return true; // PATH lookup
    try { return fs.existsSync(command); } catch { return false; }
}

// The base Python interpreter (WITH pip) we build the MCP-tools venv from. It's
// the same relocatable standalone CPython the OWUI sidecar runs on (packaged), or
// the repo's sidecar venv (dev) — both ship pip, so `-m venv` + `-m pip install`
// work with no system Python. Returns the path even if not-yet-present (the caller
// checks existence and falls back to a PATH python). $LOL_MCP_PYTHON overrides.
export function resolveSidecarPython(): string {
    if (process.env.LOL_MCP_PYTHON) return process.env.LOL_MCP_PYTHON;
    if (app.isPackaged) {
        const root = sidecarRoot();
        return isWin ? path.join(root, 'python', 'python.exe') : path.join(root, 'python', 'bin', 'python3');
    }
    const repoRoot = path.join(app.getAppPath(), '..');
    return isWin
        ? path.join(repoRoot, 'sidecar', '.venv', 'Scripts', 'python.exe')
        : path.join(repoRoot, 'sidecar', '.venv', 'bin', 'python');
}

// Where the client-side MCP tooling lives: a dedicated venv (mcpo + the Blender
// MCP server) + an install marker, kept OUT of the OWUI sidecar's env so it can't
// perturb OWUI's deps. `rm -rf` this dir is a full uninstall. Per-user + writable.
export function mcpToolsDir(): string {
    return path.join(app.getPath('userData'), 'mcp-tools');
}

// A file the app ships, as a path another program can open (BLENDER_LAB_MCP_PLAN). Packaged, app.getAppPath() is
// resources/app.asar, which only Electron's own fs reads inside; electron-builder.yml's `asarUnpack` puts such files in
// app.asar.unpacked, the same path one folder name apart. In development there is no archive and nothing changes.
export function unpackedPath(p: string): string {
    return p.replace(/([\\/])app\.asar([\\/])/, '$1app.asar.unpacked$2');
}

// Blender Lab's MCP server wheel, shipped in assets/blender-mcp (its SOURCE.md says how it was built).
export function blenderWheelPath(file: string): string {
    return unpackedPath(path.join(app.getAppPath(), 'assets', 'blender-mcp', file));
}

// Default per-user DATA_DIR (all OWUI user data lives here unless the user picks
// another folder). Under Electron's userData so it's per-user + writable.
export function defaultDataDir(): string {
    return path.join(app.getPath('userData'), 'owui-data');
}

// The shell-settings JSON file location.
export function settingsFile(): string {
    return path.join(app.getPath('userData'), 'shell-settings.json');
}

// Which build of the bundle is installed (sidecar/BUNDLE_REV, raised by hand when a bundle must replace an installed one of
// the same Open WebUI version). '1' = a bundle from before the file existed.
export function bundledRev(): string {
    try { return fs.readFileSync(path.join(sidecarRoot(), 'BUNDLE_REV'), 'utf8').trim() || '1'; } catch { return '1'; }
}

// The installed Open WebUI version (the pin), read from OPENWEBUI_VERSION. Dev:
// the repo's sidecar/. Packaged: the downloaded userData/sidecar/. Returns
// 'unknown' if the sidecar isn't installed yet (pre-first-run download).
export function bundledOwuiVersion(): string {
    const candidates = app.isPackaged
        ? [path.join(sidecarRoot(), 'OPENWEBUI_VERSION')]
        : [path.join(app.getAppPath(), '..', 'sidecar', 'OPENWEBUI_VERSION')];
    for (const c of candidates) {
        try { const v = fs.readFileSync(c, 'utf8').trim(); if (v) return v; } catch { /* next */ }
    }
    return 'unknown';
}
