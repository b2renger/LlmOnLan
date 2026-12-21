// @ts-check
// ComfyQ through the farm (COMFYQ_PLAN step 2) — the ONE network door for it (chat-lint rule 11 allow-lists this file).
//
// The contract (farm/src/selfServer.js, open and read-only like /lol/self, on the farm's own server):
//   GET {selfUrl}/lol/comfyq                          → 200 {machines: [{key, name, models: [{id, title, summary, kind, seconds, busy}]}]}
//                                                       404 {error} when the farm's ComfyQ plugin is off
//   GET {selfUrl}/lol/comfyq/guide?machine=&model=    → 200 {machine, model, title, summary, description, kind, seconds,
//                                                       guides: [{label, url|null, tip}], inputs: [{key, type, label, required, default, options}]}
//                                                       404 {error} when that machine or model is not listed now
// The farm asks only machines its plugin listed; nothing about a person is sent by these two.

/**
 * GET one of the two. Never rejects: a network failure is `{status: 0, json: null, error}`.
 * @param {string} url @returns {Promise<{status: number, json: any, error?: string}>}
 */
export async function getComfyq(url) {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    let json = null;
    try { json = await r.json(); } catch { json = null; }
    return { status: r.status, json };
  } catch (e) {
    return { status: 0, json: null, error: String((e && /** @type {any} */ (e).message) || e).slice(0, 120) };
  }
}
