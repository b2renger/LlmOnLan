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

// Step 3 (generating), the same door, the farm's password when it has one:
//   POST {selfUrl}/lol/comfyq/upload?machine=   body: a picture (png, jpeg, webp; 30 MB)  → {ok, file} | {ok: false, error}
//   POST {selfUrl}/lol/comfyq/book              {machine, model, prompt, params}        → {ok, job} | {ok: false, error}
//   GET  {selfUrl}/lol/comfyq/job?machine=&job=                                         → {status, phase, progress, startsAt, ahead, outputs, error}
//   POST {selfUrl}/lol/comfyq/cancel            {machine, job}                          → {ok}
//   GET  {selfUrl}/lol/comfyq/output?machine=&job=&file=                                → the result's bytes
// A job's state, cancel and results answer only the address that booked it (the farm's rule).

/** @param {string|null} key @returns {Record<string, string>} */
const auth = (key) => (key ? { authorization: `Bearer ${key}` } : {});

/** POST JSON or bytes; never rejects. @returns {Promise<{status: number, json: any, error?: string}>} */
export async function postComfyq(/** @type {string} */ url, /** @type {any} */ body, /** @type {string|null} */ key, /** @type {string} */ type = 'application/json') {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': type, ...auth(key) }, body: type === 'application/json' ? JSON.stringify(body) : body });
    let json = null;
    try { json = await r.json(); } catch { json = null; }
    return { status: r.status, json };
  } catch (e) {
    return { status: 0, json: null, error: String((e && /** @type {any} */ (e).message) || e).slice(0, 120) };
  }
}

/** GET with the farm's password; never rejects. */
export async function getComfyqAuth(/** @type {string} */ url, /** @type {string|null} */ key) {
  try {
    const r = await fetch(url, { cache: 'no-store', headers: auth(key) });
    let json = null;
    try { json = await r.json(); } catch { json = null; }
    return { status: r.status, json };
  } catch (e) {
    return { status: 0, json: null, error: String((e && /** @type {any} */ (e).message) || e).slice(0, 120) };
  }
}

/** A result's bytes as a Blob (its type the farm's), or null. Never rejects. */
export async function getComfyqBlob(/** @type {string} */ url, /** @type {string|null} */ key) {
  try {
    const r = await fetch(url, { cache: 'no-store', headers: auth(key) });
    return r.status === 200 ? await r.blob() : null;
  } catch { return null; }
}
