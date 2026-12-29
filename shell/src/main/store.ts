// Shell settings store — a small JSON file in userData. We hand-roll this instead
// of electron-store to avoid its ESM-only friction in a CommonJS main process and
// keep the dependency surface tiny (mirrors ComfyQ's fleet-config.json approach).

import * as fs from 'fs';
import { settingsFile } from './paths';
import { ShellSettings } from './types';

const DEFAULTS: ShellSettings = {
    clientId: null,     // generated on first heartbeat (index.ts getClientId) and persisted
    dataDir: null,
    theme: 'system',
    manualPeers: [],
    autoScan: true,
    scanRange: null,
    selectedFarmId: null,
    lastEndpoint: null,
    lastFarmModel: null,
    lastFarmSearxng: null,
    lastFarmTts: null,
    lastFarmExtract: null,
    lastFarmEmbed: null,
    lastFarmStt: null,
    lastFarmCtxPerSlot: null,
    lastFarmComfyq: false,
    farmKeys: {},       // per-farm shared passwords (farm id → password)
    farmKeyHosts: {},   // farm id → the address that password was typed for
    knownFarms: {},     // farm id → the address of a farm this client trusts
    lastFarmKey: null,
    launchAtLogin: false,
    autoUpdate: true,
    blenderMcp: false,  // Blender assistant tools are OPT-IN (owner call 2026-07-05; was on by default before v0.1.24)
    blenderMcpUserSet: false, // true once the user toggled Blender explicitly → farm recommendations won't override
    blenderPort: 9876,  // Blender's MCP extension's default socket port (its preferences)
    twinmotionMcp: false,  // TWINMOTION_MCP_PLAN (the owner, 2026-12-23): off until a person turns it on
    twinmotionPort: 8100,  // Twinmotion's MCP server's default port (Epic's page, 2026-12-23)
    unrealMcp: false,      // UNREAL_MCP_PLAN (the owner, 2026-12-23): off until a person turns it on
    unrealPort: 8000,      // the Unreal Editor's MCP server's default port (Epic's page, UE 5.9)
    appsOn: [],            // APPS_DOOR_PLAN: each creative app is off until a person turns it on
    suggestApps: true,     // the owner's yes of 2026-12-29 20:22: on from the start, one switch turns it off
    pendingClientMove: null,          // a data-folder move of the client session, done at the next launch
    legacyClientDataImported: false,  // the one-time copy of a v0.1.x profile into DATA_DIR/lol-client
    legacyClientDataStamp: null,      // that old copy's fingerprint at the import (a later change is warned about)
    mcpToken: null,                   // the Computer's MCP server bearer, made at the first launch that serves it
    comfyqMachine: null,
    owuiPort: null,                   // Open WebUI's port, chosen at random at its first start (sidecar.ts owuiPortOf)
};

let cache: ShellSettings | null = null;

export function loadSettings(): ShellSettings {
    if (cache) return cache;
    let loaded: ShellSettings;
    try {
        const raw = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
        loaded = { ...DEFAULTS, ...raw };
    } catch {
        loaded = { ...DEFAULTS };
    }
    cache = loaded;
    return loaded;
}

// Written beside the file, flushed to the disk, then renamed over it: an app that dies or a
// computer that loses power mid-write leaves the old file whole. A cut-off file would load as
// the DEFAULTS above (no data folder, no farm passwords, no pending move), and the next save
// would make that for good.
export function saveSettings(next: ShellSettings): ShellSettings {
    cache = next;
    const file = settingsFile();
    const text = JSON.stringify(next, null, 2);
    try {
        const tmp = `${file}.tmp`;
        const fd = fs.openSync(tmp, 'w');
        try { fs.writeFileSync(fd, text, 'utf8'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
        try { fs.renameSync(tmp, file); }
        catch {
            // Windows refuses the rename while another program holds the file (a virus scanner):
            // write it in place, as before, rather than not at all.
            fs.writeFileSync(file, text, 'utf8');
            fs.rmSync(tmp, { force: true });
        }
    } catch (e) {
        console.warn('[store] could not save settings:', (e as Error).message);
    }
    return cache;
}

// Merge a partial update, persist, and return the new settings.
export function updateSettings(patch: Partial<ShellSettings>): ShellSettings {
    return saveSettings({ ...loadSettings(), ...patch });
}
