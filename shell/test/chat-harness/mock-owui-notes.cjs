'use strict';
// A stand-in for Open WebUI's page and its own tool server (`/api/v1/mcp`), with the shapes and the answers of 0.14.3 (tools/builtin.py, routers/mcp.py), for what
// src/main/chatDoor.ts asks there: two notes, one file in a knowledge base, and every request written down. Used by the units (chat-door.test.mjs) and by the
// harness (k74). The real one is asked by docs/spike/runs/owui_notes_door_check.js at each bump of its pin.
const id = (n) => `${String(n).padStart(8, '0')}-1111-4111-8111-111111111111`;
const props = (names, more = {}) => ({ type: 'object', properties: { ...Object.fromEntries(names.map((n) => [n, {}])), ...more } });
/** @returns {any[]} */ const TOOLS = () => [
    { name: 'search_notes', inputSchema: { ...props(['query', 'count', 'start_timestamp', 'end_timestamp']), required: ['query'] } },
    { name: 'manage_note', inputSchema: { ...props(['note_id', 'content', 'operations', 'title', 'page_id', 'folder', 'open'], { method: { type: 'string', enum: ['view', 'create', 'update'] } }), required: ['method'] } },
    { name: 'query_knowledge_files', inputSchema: { ...props(['query', 'knowledge_ids', 'count']), required: ['query'] } },
    { name: 'search_knowledge_files', inputSchema: props(['query', 'knowledge_id', 'count', 'skip']) },
    { name: 'view_file', inputSchema: { ...props(['file_id', 'offset', 'max_chars', 'line_numbers', 'start_line', 'end_line']), required: ['file_id'] } },
    { name: 'write_memory', inputSchema: props(['content']) },
];
const NOTES = [
    { id: id(1), title: 'Atelier sérigraphie', md: '# Atelier sérigraphie\n\nL\'atelier ouvre le mardi 19 janvier, en salle B204.\n\n---\n\nIl y a 8 places par séance.' },
    { id: id(2), title: 'Exposition de juin', md: '# Exposition de juin\n\nLe budget total est de 1 850 €.' },
];
const FILES = [{ id: id(7), filename: 'charte.pdf', text: `[Page 1]\nLe logotype.\n\n[Page 2]\nLa couleur est le PANTONE 2728. ${'mot '.repeat(40000)}` }];

/** `o` may change between two requests. `gone`: no page; `status`: it refuses; `tools`: its list; `say(name, args)`: another answer to a tool; `token`: what its page holds; `wrote(request)`. */
function owui(/** @type {any} */ o = {}) {
    /** @type {any[]} */ const sent = [];
    const notes = (/** @type {string} */ q) => NOTES.filter((n) => q.toLowerCase().split(/\s+/).every((w) => `${n.title} ${n.md}`.toLowerCase().includes(w))).map((n) => ({ id: n.id, title: n.title, snippet: n.md.slice(0, 150), page_id: 'p', url: '/notes' }));
    /** @type {Record<string, (a: any) => any>} */ const does = {
        search_notes: (a) => notes(a.query).slice(0, a.count),
        manage_note: (a) => { const n = NOTES.find((x) => x.id === a.note_id); return n ? { id: n.id, title: n.title, content: n.md, pages: [{}], updated_at: 1 } : { error: 'Note not found', code: 'not_found' }; },
        query_knowledge_files: (a) => (/couleur|pantone/i.test(a.query) ? [{ content: 'La couleur est le PANTONE 2728.', source: 'charte.pdf', name: 'charte.pdf', file_id: id(7), distance: 0.8 }] : []),
        search_knowledge_files: () => FILES.map((f) => ({ id: f.id, filename: f.filename, knowledge_id: 'k', knowledge_name: 'École' })),
        view_file: (a) => { const f = FILES.find((x) => x.id === a.file_id); if (!f) return { error: 'File not found' }; const content = f.text.slice(a.offset, a.offset + a.max_chars); const end = a.offset + content.length; return { id: f.id, filename: f.filename, content, ...(end < f.text.length ? { truncated: true, next_offset: end } : {}) }; },
    };
    const answer = (/** @type {any} */ m) => {
        if (m.method === 'tools/list') return { result: { tools: o.tools || TOOLS() } };
        const { name, arguments: a } = m.params; const said = o.say && o.say(name, a);
        if (said !== undefined) return said;
        return { result: { content: [{ type: 'text', text: JSON.stringify(does[name] ? does[name](a) : { error: 'no such tool' }) }], isError: false } };
    };
    const fetch = async (/** @type {string} */ url, /** @type {any} */ q) => {
        const m = JSON.parse(q.body); const one = { url, method: q.method, headers: q.headers, m }; sent.push(one); if (o.wrote) o.wrote(one);
        if (o.status) return { status: o.status, text: async () => '{"detail":"no"}' };
        return { status: 200, text: async () => JSON.stringify({ jsonrpc: '2.0', id: m.id, ...answer(m) }) };
    };
    const page = async (/** @type {string} */ js) => { if (o.gone) throw new Error('no page'); return new Function('window', 'fetch', `return ${js}`)({ localStorage: { token: o.token } }, fetch); };
    return { sent, page, o, calls: () => sent.filter((s) => s.m.method === 'tools/call').map((s) => s.m.params) };
}
module.exports = { owui, TOOLS, id };
