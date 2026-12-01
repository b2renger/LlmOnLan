// VIBE_ANNOTATE step 2 (the owner, 2026-11-27): a picture of the project's Preview with a person's marks over it, taken
// by main because a page cannot photograph a frame from another origin. A renderer may capture ONLY ITSELF (the
// IPC's sender), only a rectangle inside its own content, and a blank picture is refused rather than saved and sent
// as if it showed the marks. One module, imported by index.ts and the chat harness's main, so the harness tests this
// code and not a copy.
import type { WebContents } from 'electron';

export type CaptureOut = { ok: true; base64: string; width: number; height: number } | { ok: false; message: string };

/** The smallest and largest sides a capture may have, in the page's pixels. */
export const MIN_SIDE = 8;
export const MAX_SIDE = 4096;

/**
 * PURE: the rectangle a renderer asked for (CSS pixels from getBoundingClientRect), in the page's DIPs (times its zoom),
 * whole numbers, cut to its content. Null when it is not a rectangle, or nothing of it is left.
 */
export function captureRect(rect: unknown, zoom: number, content: { width: number; height: number }): { x: number; y: number; width: number; height: number } | null {
    if (!rect || typeof rect !== 'object') return null;
    const r = rect as Record<string, unknown>;
    const n = ['x', 'y', 'width', 'height'].map((k) => r[k]);
    if (!n.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
    const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
    const [x, y, w, h] = (n as number[]).map((v) => v * z);
    const left = Math.max(0, Math.round(x));
    const top = Math.max(0, Math.round(y));
    const right = Math.min(Math.floor(content.width), Math.round(x + w));
    const bottom = Math.min(Math.floor(content.height), Math.round(y + h));
    const width = right - left;
    const height = bottom - top;
    if (width < MIN_SIDE || height < MIN_SIDE || width > MAX_SIDE || height > MAX_SIDE) return null;
    return { x: left, y: top, width, height };
}

/** The asking renderer's own pixels in `rect`, as a PNG. */
export async function captureSelf(wc: WebContents, rect: unknown, content: { width: number; height: number }): Promise<CaptureOut> {
    const r = captureRect(rect, wc.getZoomFactor(), content);
    if (!r) return { ok: false, message: 'That part of the window cannot be pictured.' };
    const img = await wc.capturePage(r);
    if (img.isEmpty()) return { ok: false, message: 'The window showed nothing to picture: bring LlmOnLan to the front, then send again.' };
    const size = img.getSize();
    return { ok: true, base64: img.toPNG().toString('base64'), width: size.width, height: size.height };
}
