// The files a Watch box of LOL Computer needs to see (docs/plans/COMPUTER_SENSES_PLAN.md): fetched once, at its first
// Start, from this project's own release, checked against the sums below, kept in <userData>/senses. Nothing about a
// person or a picture is in a request: it names a file. The page asks by name; it never gives an address or a path.
//
// Pinned on purpose. MediaPipe stays at 0.10.35: from 1.0.0 it sends use figures to Google (its README, June 2026).
// Moving a version means a new release tag, new names, new sums, and test/chat/unit/senses.test.mjs, which holds its own copy.
// A model can be left out: without its line below, the box says its job is not available, and the other jobs work.

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

/** The one address. Its tag starts neither with "v" nor "farm-v", so publishing it builds no installer. */
export const SENSES_BASE = 'https://github.com/b2renger/LlmOnLan/releases/download/senses-1/';

export type SenseFile = { bytes: number; sha256: string };
export const SENSES: Readonly<Record<string, SenseFile>> = Object.freeze({
    // @mediapipe/tasks-vision 0.10.35 (Apache 2.0) and its three models
    'mediapipe-0.10.35.cjs': { bytes: 137_566, sha256: '7fba4f9807297e229371318df577e96fc9f1b3d93e79075e3798ade2fc790c9e' },
    'mediapipe-0.10.35-wasm.js': { bytes: 322_044, sha256: 'e7fd9858e8e8f221d9b96eddc11f8e077f263e0b7bbd79d3cbe882b134274f8c' },
    'mediapipe-0.10.35.wasm': { bytes: 11_153_617, sha256: '6a5c64584c2ab61c763b6e204afbdbc7ce1caf7f5216187322bca8df94f646bc' },
    'pose_landmarker_lite.task': { bytes: 5_777_746, sha256: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a' },
    'hand_landmarker.task': { bytes: 7_819_105, sha256: 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1' },
    'face_landmarker.task': { bytes: 3_758_596, sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff' },
    // onnxruntime-web 1.31.1 (MIT) and LibreYOLO26 n (Apache 2.0)
    'onnxruntime-web-1.31.1.mjs': { bytes: 122_491, sha256: 'c90275ffcd0e74e8929f527840ce9339399bfd45f11a74887e4b81a893907b70' },
    'onnxruntime-web-1.31.1.wasm': { bytes: 28_747_738, sha256: 'ca319e9539cd0f1e291cf56074760121eaf39650f5dbf84b6e52c07f4b2944ec' },
    'LibreYOLO26n.onnx': { bytes: 13_712_111, sha256: 'a2e0e72d6fe05326c1e897703a0a8e1fa2b21d052cc5434cef84924406db70c4' },
});

/** E_NAME: not one of ours. E_NET: no answer. E_GONE: an answer, not the file. E_SUM: not the file we published. E_DISK. */
export type SenseCode = 'E_NAME' | 'E_NET' | 'E_GONE' | 'E_SUM' | 'E_DISK';
export type SenseRead = { ok: true; bytes: Uint8Array } | { ok: false; code: SenseCode; message: string };

type Deps = {
    dir: string;
    fetch: (url: string, init: { signal: AbortSignal }) => Promise<Response>;
    base?: string;
    files?: Readonly<Record<string, SenseFile>>;
    /** Give up when nothing arrives for this long. */
    silenceMs?: number;
};

export function createSenses({ dir, fetch, base = SENSES_BASE, files = SENSES, silenceMs = 30_000 }: Deps) {
    const known = (name: unknown): name is string => typeof name === 'string' && Object.prototype.hasOwnProperty.call(files, name);
    const good = (name: string, b: Buffer): boolean => b.length === files[name].bytes && crypto.createHash('sha256').update(b).digest('hex') === files[name].sha256;
    /** Two readers of one file wait for one download. */
    const going = new Map<string, Promise<SenseRead>>();

    /** Bytes still to download before these files can be read; null when one of them is not in this version. */
    function missing(names: unknown): number | null {
        if (!Array.isArray(names) || !names.every(known)) return null;
        return names.filter((n) => { try { return fs.statSync(path.join(dir, n)).size !== files[n].bytes; } catch { return true; } })
            .reduce((sum, n) => sum + files[n].bytes, 0);
    }

    /** The file's bytes, checked every time: from the disk, or downloaded first. */
    async function read(name: unknown, onBytes: (got: number) => void = () => { /* nobody is looking */ }): Promise<SenseRead> {
        if (!known(name)) return { ok: false, code: 'E_NAME', message: 'no such file' };
        try {
            const kept = await fs.promises.readFile(path.join(dir, name));
            if (good(name, kept)) return { ok: true, bytes: kept };
        } catch { /* not here yet */ }
        const busy = going.get(name);
        if (busy) return busy;
        const p = download(name, onBytes).finally(() => going.delete(name));
        going.set(name, p);
        return p;
    }

    async function download(name: string, onBytes: (got: number) => void): Promise<SenseRead> {
        const ac = new AbortController();
        let timer = setTimeout(() => ac.abort(), silenceMs);
        const chunks: Buffer[] = [];
        let got = 0;
        try {
            const res = await fetch(base + encodeURIComponent(name), { signal: ac.signal });
            if (!res.ok || !res.body) return { ok: false, code: 'E_GONE', message: `HTTP ${res.status}` };
            const reader = res.body.getReader();
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                clearTimeout(timer);
                timer = setTimeout(() => ac.abort(), silenceMs);
                chunks.push(Buffer.from(value));
                got += value.length;
                if (got > files[name].bytes) { ac.abort(); return { ok: false, code: 'E_SUM', message: 'larger than the file we published' }; }
                onBytes(got);
            }
        } catch (e) {
            return { ok: false, code: 'E_NET', message: String((e as Error).message || e) };
        } finally { clearTimeout(timer); }
        const bytes = Buffer.concat(chunks);
        if (!good(name, bytes)) return { ok: false, code: 'E_SUM', message: 'not the file we published' };
        const part = path.join(dir, `${name}.part`);
        try {
            await fs.promises.mkdir(dir, { recursive: true });
            await fs.promises.writeFile(part, bytes);
            await fs.promises.rename(part, path.join(dir, name));
        } catch (e) { return { ok: false, code: 'E_DISK', message: String((e as Error).message || e) }; }
        return { ok: true, bytes };
    }

    return { missing, read };
}
