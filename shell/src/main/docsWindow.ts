// The Docs tab in a window of its own (DOCUMENTATION_PLAN; the owner, 2026-12-30: "a docs tab in app that is detachable").
// A small window that stays in front, so a tutorial can be followed beside the app. index.ts builds it (same preload, same
// session, only its own page); this file checks who speaks and passes four words on:
//   the main window: {do:'open'} {do:'ring', rect} {do:'answer', n, answer}
//   the docs window: {do:'go', view} {do:'show', at} {do:'ask', q, n} {do:'pin', on} {do:'back'}
//   the main window hears  docs-window {type:'open'|'closed'}, {type:'go', view}, {type:'show', at} and {type:'ask', q, n}; the docs window {type:'answer', n, answer}
// "Show me" (renderer/docs/show.mjs): `at` is a tutorial and a step's number, never the name of a button; `rect` is where the ring is, and the
// docs window, which stays in front, moves to the other side when it covers it.

import type { BrowserWindow, IpcMain, IpcMainInvokeEvent, Rectangle } from 'electron';
import { bringForward } from './util';

/** The tabs a tutorial may open. */
export const DOC_VIEWS = ['owui', 'motion', 'chat', 'computer'];

type Deps = { ipc: Pick<IpcMain, 'handle'>; mainWindow: () => BrowserWindow | null; createWindow: () => BrowserWindow; workArea?: (of: Rectangle) => Rectangle };

/** Where the docs window goes when it covers the ring: the far side first, at the same height; null when it covers nothing, or both sides would. */
export function aside(docs: Rectangle, ring: Rectangle, area: Rectangle): number | null {
    const covers = (x: number) => x < ring.x + ring.width + 8 && x + docs.width > ring.x - 8 && docs.y < ring.y + ring.height + 8 && docs.y + docs.height > ring.y - 8;
    if (!covers(docs.x)) return null;
    const sides = [area.x + 16, area.x + area.width - docs.width - 16].sort((a, b) => Math.abs(b - docs.x) - Math.abs(a - docs.x));
    return sides.find((x) => !covers(x)) ?? null;
}

export function installDocsWindow(d: Deps): { close: () => void; current: () => BrowserWindow | null } {
    let docs: BrowserWindow | null = null;
    const alive = (w: BrowserWindow | null): w is BrowserWindow => !!w && !w.isDestroyed();
    const tell = (ev: unknown) => { const m = d.mainWindow(); if (alive(m)) m.webContents.send('docs-window', ev); };
    const from = (e: IpcMainInvokeEvent, w: BrowserWindow | null) => alive(w) && e.sender === w.webContents;

    d.ipc.handle('docs-window', (e, raw) => {
        const m = (raw && typeof raw === 'object' ? raw : {}) as { do?: unknown; view?: unknown; on?: unknown; at?: unknown; rect?: unknown; q?: unknown; n?: unknown; answer?: unknown };
        if (from(e, d.mainWindow()) && m.do === 'open') {
            if (!alive(docs)) {
                const w = d.createWindow();
                docs = w;
                w.on('closed', () => { if (docs === w) docs = null; tell({ type: 'closed' }); });
                tell({ type: 'open' });
            }
            return bringForward(docs);
        }
        if (from(e, d.mainWindow()) && m.do === 'ring') {
            const main = d.mainWindow(); const r = Array.isArray(m.rect) && m.rect.length === 4 && m.rect.every(Number.isFinite) ? m.rect as number[] : null;
            if (!alive(docs) || !alive(main) || !r || !d.workArea) return false;
            const at = main.getContentBounds(); const k = main.webContents.getZoomFactor(); const b = docs.getBounds();
            const x = aside(b, { x: at.x + r[0] * k, y: at.y + r[1] * k, width: r[2] * k, height: r[3] * k }, d.workArea(b));
            if (x !== null) docs.setPosition(Math.round(x), b.y);
            return x !== null;
        }
        if (from(e, d.mainWindow()) && m.do === 'answer') {
            if (!alive(docs) || !Number.isSafeInteger(m.n)) return false;
            docs.webContents.send('docs-window', { type: 'answer', n: m.n, answer: m.answer && typeof m.answer === 'object' ? m.answer : {} });
            return true;
        }
        if (!alive(docs) || !from(e, docs)) return false;
        if (m.do === 'pin') docs.setAlwaysOnTop(m.on === true);
        else if (m.do === 'go' && DOC_VIEWS.includes(String(m.view))) { bringForward(d.mainWindow()); tell({ type: 'go', view: m.view }); }
        else if (m.do === 'show' && /^[a-z0-9-]{1,40}\.[1-6]$/.test(String(m.at))) { bringForward(d.mainWindow()); tell({ type: 'show', at: String(m.at) }); }
        else if (m.do === 'ask' && typeof m.q === 'string' && m.q.trim() && m.q.length <= 400 && Number.isSafeInteger(m.n)) tell({ type: 'ask', q: m.q, n: m.n });
        else if (m.do === 'back') { tell({ type: 'go', view: 'docs' }); docs.close(); bringForward(d.mainWindow()); }
        else return false;
        return true;
    });
    return { close: () => { if (alive(docs)) docs.close(); }, current: () => (alive(docs) ? docs : null) };
}
