// A person's picture made to fit the box a ComfyQ card takes (comfyqOwn.ts): ComfyQ resizes nothing a program sends it. Done in
// the app's own page, which reads PNG, JPEG, WebP, GIF and BMP and turns a phone's photo the right way up (Electron's
// nativeImage reads two of these, and drops the turn).
import type { WebContents } from 'electron';

export interface Box { long: number; short: number }
export interface Fitted { bytes: Buffer; ext: string; size: number[] }

/** Runs in the page: the size it will have, and its smaller copy in base64 ('' when it fits as it is). A picture it cannot read throws. */
/* c8 ignore next 14 */
const inPage = async (b64: string, long: number, short: number, jpeg: boolean): Promise<{ size: number[]; small: string }> => {
    const g: any = globalThis;
    const bmp = await g.createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c: string) => c.charCodeAt(0))]));
    const k = Math.min(1, long / Math.max(bmp.width, bmp.height), short / Math.min(bmp.width, bmp.height));
    if (k === 1) return { size: [bmp.width, bmp.height], small: '' };
    const c = new g.OffscreenCanvas(Math.max(1, Math.floor(bmp.width * k)), Math.max(1, Math.floor(bmp.height * k)));
    const d = c.getContext('2d'); d.imageSmoothingQuality = 'high'; d.drawImage(bmp, 0, 0, c.width, c.height);
    const out = new Uint8Array(await (await c.convertToBlob(jpeg ? { type: 'image/jpeg', quality: 0.92 } : { type: 'image/png' })).arrayBuffer());
    let s = ''; for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode(...out.subarray(i, i + 32768));
    return { size: [c.width, c.height], small: btoa(s) };
};

/** The bytes to send, their extension and the picture's size, the right way up; null when this computer cannot read it. */
export async function fitPicture(page: Pick<WebContents, 'executeJavaScript'>, bytes: Buffer, ext: string, box: Box): Promise<Fitted | null> {
    const jpeg = /^jpe?g$/.test(ext);
    try {
        const { size, small } = await page.executeJavaScript(`(${inPage.toString()})(${JSON.stringify(bytes.toString('base64'))},${Number(box.long)},${Number(box.short)},${jpeg})`);
        return small ? { bytes: Buffer.from(small, 'base64'), ext: jpeg ? 'jpg' : 'png', size } : { bytes, ext, size };
    } catch { return null; }
}
