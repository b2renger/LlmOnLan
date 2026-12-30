// A picture made to fit a ComfyQ card's box (src/main/pictureFit.ts, COMFYQ_FROM_CHAT_PLAN step 2), in the app's own page
// under its real rules (CSP): too large, either way round, a phone's photo with its turn written beside it, one that fits,
// and a file that is no picture.
import { createRequire } from 'node:module';
const { fitPicture } = createRequire(import.meta.url)('../../../build/main/pictureFit.js');
const BOX = { long: 1920, short: 1080 };

/** A picture made in the page: its left half red, its right half blue. */
const make = (/** @type {any} */ h, /** @type {number} */ w, /** @type {number} */ t, /** @type {string} */ type) => h.eval(async (ww, hh, ty) => {
    const c = new OffscreenCanvas(ww, hh); const d = c.getContext('2d'); d.fillStyle = 'red'; d.fillRect(0, 0, ww / 2, hh); d.fillStyle = 'blue'; d.fillRect(ww / 2, 0, ww / 2, hh);
    const b = new Uint8Array(await (await c.convertToBlob({ type: ty })).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s);
}, w, t, type).then((/** @type {string} */ s) => Buffer.from(s, 'base64'));
/** Its size as a person sees it, and the colour at its top. */
const look = (/** @type {any} */ h, /** @type {Buffer} */ b) => h.eval(async (s) => {
    const i = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))])); const c = new OffscreenCanvas(i.width, i.height); const d = c.getContext('2d'); d.drawImage(i, 0, 0);
    const p = d.getImageData(Math.floor(i.width / 2) + 9, 9, 1, 1).data; return { w: i.width, h: i.height, top: p[0] > p[2] ? 'red' : 'blue' };
}, b.toString('base64'));
/** The same JPEG with "turn me a quarter" (orientation 6) in its EXIF, as a phone writes it. */
const turned = (/** @type {Buffer} */ jpg) => {
    const tiff = Buffer.from('49492a0008000000010012010300010000000600000000000000', 'hex'); const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
    const head = Buffer.alloc(4); head.writeUInt16BE(0xffe1, 0); head.writeUInt16BE(body.length + 2, 2); return Buffer.concat([jpg.subarray(0, 2), head, body, jpg.subarray(2)]);
};

export default [{
    name: 'k52-picture-fit-a-card-s-box-in-the-app-s-own-page',
    timeoutMs: 60000,
    run: async (/** @type {any} */ h) => {
        await h.fresh();
        const page = { executeJavaScript: (/** @type {string} */ code) => h.eval(`() => ${code}`) };
        const wide = await fitPicture(page, await make(h, 4000, 3000, 'image/png'), 'png', BOX); const a = await look(h, wide.bytes);
        h.assert(wide.ext === 'png' && a.w === 1440 && a.h === 1080, `a large picture is made smaller: ${JSON.stringify(a)}`);
        const tall = await fitPicture(page, await make(h, 3000, 4000, 'image/webp'), 'webp', BOX); const b = await look(h, tall.bytes);
        h.assert(tall.ext === 'png' && b.w === 1080 && b.h === 1440, `either way round, a WebP too: ${JSON.stringify([tall.ext, b])}`);
        const phone = await fitPicture(page, turned(await make(h, 4000, 3000, 'image/jpeg')), 'JPG'.toLowerCase(), BOX); const c = await look(h, phone.bytes);
        h.assert(phone.ext === 'jpg' && c.w === 1080 && c.h === 1440 && c.top === 'red', `a phone's photo stays the right way up: ${JSON.stringify([phone.ext, c])}`);
        const small = await make(h, 800, 600, 'image/jpeg'); const same = await fitPicture(page, small, 'jpeg', BOX);
        h.assert(same.bytes.equals(small) && same.ext === 'jpeg', 'one that fits is sent as it is');
        h.assert(JSON.stringify([wide.size, tall.size, phone.size, same.size]) === '[[1440,1080],[1080,1440],[1080,1440],[800,600]]', `the size it says, the right way up: ${JSON.stringify([wide.size, tall.size, phone.size, same.size])}`);
        h.assert(await fitPicture(page, Buffer.from('not a picture'), 'png', BOX) === null, 'a file that is no picture is refused');
    },
}];
