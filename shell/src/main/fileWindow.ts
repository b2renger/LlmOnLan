// The system's file window, opened for a tool of the chat (the creative apps, appsDoor.ts; a ComfyQ card, comfyqOwn.ts). One
// for both: the system shows one at a time. A model never has the person's file: only this window, and only what they pick.
//   - It cannot be closed from here, and Open WebUI drops a call at 300 s: a call that has waited `waitMs` answers "still
//     open", and a pick made after it is kept for the next call for the same thing.
//   - Another chat, or another card, that asks meanwhile is told to wait.
export const PICK_MS = 240_000;

/** `opens`: the extensions it proposes ([]: every file). */
export interface Wanted { title: string; opens: string[]; many?: boolean }
/** `key`: what the file is for. `then`: what is done with the paths picked ([] for Cancel). */
export type AskFile<T> = (key: string, what: Wanted, then: (files: string[]) => T | Promise<T>, gone?: AbortSignal) => Promise<T | 'open' | 'elsewhere'>;

export function makeFileWindow<T>(pick: (what: Wanted) => Promise<string[]>, waitMs = PICK_MS): AskFile<T> {
    let asking: { key: string; waiting: number; done: Promise<T> } | null = null;
    const late = new Map<string, T>();
    return async (key, what, then, gone) => {
        const had = late.get(key); if (had !== undefined) { late.delete(key); return had; }
        if (asking && asking.key !== key) return 'elsewhere';
        if (!asking) {
            const mine = { key, waiting: 0, done: pick(what).catch(() => [] as string[]).then(then) };
            const end = (): void => { if (asking === mine) asking = null; };
            asking = mine; void mine.done.then((out) => { if (!mine.waiting) late.set(key, out); end(); }, end);   // an error is the waiting call's
        }
        const w = asking; let t: NodeJS.Timeout | undefined;
        w.waiting++;
        try {
            return await Promise.race([w.done, new Promise<'open'>((r) => {
                t = setTimeout(() => r('open'), waitMs);
                if (gone?.aborted) r('open'); else gone?.addEventListener('abort', () => r('open'), { once: true });   // Stop in the chat: the file picked now is the next call's
            })]);
        } finally { w.waiting--; clearTimeout(t); }
    };
}
