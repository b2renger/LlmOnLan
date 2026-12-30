// The Docs tab in a window of its own (DOCUMENTATION_PLAN; the owner, 2026-12-30: "a docs tab in app that is detachable").
// A small window that stays in front, so a tutorial can be followed beside the app. index.ts builds it (same preload, same
// session, only its own page); this file checks who speaks and passes four words on:
//   the main window: {do:'open'}                                   the docs window: {do:'go', view} {do:'pin', on} {do:'back'}
//   the main window hears  docs-window {type:'open'|'closed'} and {type:'go', view}

import type { BrowserWindow, IpcMain, IpcMainInvokeEvent } from 'electron';
import { bringForward } from './util';

/** The tabs a tutorial may open. */
export const DOC_VIEWS = ['owui', 'motion', 'chat', 'computer'];

type Deps = { ipc: Pick<IpcMain, 'handle'>; mainWindow: () => BrowserWindow | null; createWindow: () => BrowserWindow };

export function installDocsWindow(d: Deps): { close: () => void; current: () => BrowserWindow | null } {
    let docs: BrowserWindow | null = null;
    const alive = (w: BrowserWindow | null): w is BrowserWindow => !!w && !w.isDestroyed();
    const tell = (ev: unknown) => { const m = d.mainWindow(); if (alive(m)) m.webContents.send('docs-window', ev); };
    const from = (e: IpcMainInvokeEvent, w: BrowserWindow | null) => alive(w) && e.sender === w.webContents;

    d.ipc.handle('docs-window', (e, raw) => {
        const m = (raw && typeof raw === 'object' ? raw : {}) as { do?: unknown; view?: unknown; on?: unknown };
        if (from(e, d.mainWindow()) && m.do === 'open') {
            if (!alive(docs)) {
                const w = d.createWindow();
                docs = w;
                w.on('closed', () => { if (docs === w) docs = null; tell({ type: 'closed' }); });
                tell({ type: 'open' });
            }
            return bringForward(docs);
        }
        if (!alive(docs) || !from(e, docs)) return false;
        if (m.do === 'pin') docs.setAlwaysOnTop(m.on === true);
        else if (m.do === 'go' && DOC_VIEWS.includes(String(m.view))) { bringForward(d.mainWindow()); tell({ type: 'go', view: m.view }); }
        else if (m.do === 'back') { tell({ type: 'go', view: 'docs' }); docs.close(); bringForward(d.mainWindow()); }
        else return false;
        return true;
    });
    return { close: () => { if (alive(docs)) docs.close(); }, current: () => (alive(docs) ? docs : null) };
}
