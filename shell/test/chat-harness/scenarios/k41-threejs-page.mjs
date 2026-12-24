// @ts-check
// LOLVIBE_SKILLS_PLAN step 2 (the owner's "served by the Preview and exported with the project's code"), in the real
// page with the REAL runner over the mock dsh, the client's own page check, and the bundled three.js r187:
//   1. The agent writes a page that loads three.js the way the `threejs` skill teaches (an import map to
//      ./vendor/three/, an OrbitControls from three/addons/): the Preview, asking for vendor/three/ the first time,
//      gets r187 copied into the project, and the page DRAWS: right after a render it reads 256 of its own pixels
//      (readPixels, in the same frame) and tells the client window the revision and how many colours it saw.
//   2. The page check (a hidden window, offline, the same server) runs it too: no error under the reply, no offline
//      note, no "Try to fix". A hidden window without WebGL, or the offline note taking vendor/three for the web, would
//      put a false "Try to fix" under every 3D reply.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

/** The `threejs` skill's own first scene (its ```html block), on one line: what the skill teaches must run as is. */
const SKILL_PAGE = (() => {
    const md = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'skills', 'threejs', 'SKILL.md'), 'utf8');
    const m = md.match(/```html\n(<!doctype html>[\s\S]*?)```/);
    return m ? m[1].split('\n').map((l) => l.trim()).join(' ') : '';
})();

/** Send in the CURRENT thread (h.submit starts a new one, which would unbind the project). */
const send = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((v) => {
    const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
    const form = /** @type {HTMLFormElement} */ (document.getElementById('chat-form'));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if (setter && setter.set) setter.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.requestSubmit();
    return true;
}, text);

/** One line (the mock dsh writes what follows "write index.html: " up to the end of the line): an orange cube, lit,
 *  turning, on a dark blue background, with OrbitControls. */
const PAGE = '<!doctype html><html><head><meta charset="utf-8"><script type="importmap">{"imports":{"three":"./vendor/three/three.module.js","three/addons/":"./vendor/three/"}}</script></head>'
    + '<body style="margin:0"><script type="module">import * as THREE from "three";import { OrbitControls } from "three/addons/controls/OrbitControls.js";'
    + 'const r=new THREE.WebGLRenderer({antialias:true});r.setSize(innerWidth,innerHeight);document.body.appendChild(r.domElement);'
    + 'const s=new THREE.Scene();s.background=new THREE.Color(0x203040);const c=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,0.1,100);c.position.set(2,2,3);'
    + 'const o=new OrbitControls(c,r.domElement);s.add(new THREE.HemisphereLight(0xffffff,0x334455,3));const d=new THREE.DirectionalLight(0xffffff,2);d.position.set(3,4,2);s.add(d);'
    + 'const m=new THREE.Mesh(new THREE.BoxGeometry(1.6,1.6,1.6),new THREE.MeshStandardMaterial({color:0xff8800}));s.add(m);let n=0,best=0;'
    // The resize handler the skill teaches (rule 3): a Preview frame can load at 0 px (the panel still opening), and
    // without it the canvas stays 1 x 1 (the full run of 2026-12-11: page 558 x 298, buffer 1 x 1).
    + 'addEventListener("resize",()=>{c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();r.setSize(innerWidth,innerHeight)});'
    + 'r.setAnimationLoop(()=>{m.rotation.y+=0.02;o.update();r.render(s,c);n++;if(n===10||n===30||n===60){const g=r.getContext(),w=g.drawingBufferWidth,hh=g.drawingBufferHeight,px=new Uint8Array(4),seen=new Set();'
    + 'for(let i=0;i<16;i++)for(let j=0;j<16;j++){g.readPixels(Math.floor(w*(i+.5)/16),Math.floor(hh*(j+.5)/16),1,1,g.RGBA,g.UNSIGNED_BYTE,px);seen.add(px.join())}best=Math.max(best,seen.size);'
    + 'if(best>=3||n===60)parent.postMessage({lolThree:{rev:THREE.REVISION,colours:best,frame:n,lost:g.isContextLost(),controls:typeof o.update,size:[innerWidth,innerHeight,w,hh]}},"*")}});</script></body></html>';

export default [
    {
        name: 'k41-a-threejs-page-gets-r187-copied-draws-in-the-preview-and-the-page-check-finds-nothing',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => {
                /** @type {any} */ (window).__lolThree = [];
                addEventListener('message', (e) => { if (e.data && e.data.lolThree) /** @type {any} */ (window).__lolThree.push(e.data.lolThree); });
                window.LolChat.app.work.open('project');
                return true;
            });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'cube';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });

            await send(h, `write index.html: ${PAGE}`);
            await h.waitFor(() => { const r = document.querySelector('#lolchat .chat-msg.assistant'); return r && r.getAttribute('data-status') === 'done' ? true : null; }, { timeout: 20000 });
            // 1. The Preview draws it, from the r187 the project now holds.
            const drew = await h.waitFor(() => { const a = /** @type {any} */ (window).__lolThree; return document.querySelector('#lolchat .chat-proj-frame') && a.length ? a[0] : null; }, { timeout: 30000 });
            h.eq(drew.rev, '187', 'three.js r187, served from the project\'s vendor/three/');
            h.eq(drew.controls, 'function', 'OrbitControls from three/addons/ (the import map\'s second entry)');
            h.assert(drew.colours >= 3, `the page drew a scene, not one flat colour (${drew.colours} colours in 256 samples by frame ${drew.frame}; page and buffer ${drew.size}; context lost: ${drew.lost})`);
            const shot = await h.screenshot('k41-threejs-cube');
            if (shot) h.note(`screenshot ${shot}`);
            // Review 2026-12-21 L9: Files ▾ lists what the Preview copied (vendor/three/), with the panel left open; before,
            // it listed index.html alone until the panel was closed and opened again.
            const listed = await h.waitFor(() => {
                const names = [...document.querySelectorAll('#lolchat .chat-proj-file')].map((b) => String(b.textContent || ''));
                return names.includes('vendor/three/three.module.js') ? names : null;
            }, { timeout: 10000 });
            h.assert(listed.includes('index.html') && listed.some((n) => n.startsWith('vendor/three/addons/') || n.startsWith('vendor/three/controls/')), `Files ▾ lists the page and three.js's files (${listed.length}: ${listed.slice(0, 6).join(', ')})`);

            // 2. The page check ran it too: nothing under the reply. Judged once its live line ("Checking the page") is gone,
            //    so a note that came late cannot be missed.
            await h.waitFor(() => (/Checking the page/.test(document.querySelector('#lolchat .chat-msg.assistant')?.textContent || '') ? true : null), { timeout: 10000 });
            await h.waitFor(() => (/Checking the page/.test(document.querySelector('#lolchat .chat-msg.assistant')?.textContent || '') ? null : true), { timeout: 30000 });
            await h.sleep(500);
            const row = await h.eval(() => {
                const r = document.querySelector('#lolchat .chat-msg.assistant');
                const note = r && r.querySelector('.chat-msg-note');
                const fix = /** @type {HTMLElement|null} */ (r && r.querySelector("[data-action='page-fix']"));
                return { note: note && !note.classList.contains('hidden') ? note.textContent : '', fixShown: !!fix && getComputedStyle(fix).display !== 'none' };
            });
            h.eq(row.note, '', 'the page check found no error and no outside request: vendor/three is the project\'s own');
            h.eq(row.fixShown, false, 'no "Try to fix the errors" under a 3D reply that runs');

            // 3. The skill's own first scene, as the skill writes it: it runs, the page check finds nothing.
            h.assert(SKILL_PAGE.includes('"three": "./vendor/three/three.module.js"') && SKILL_PAGE.includes('OrbitControls'), 'the skill\'s first scene was found in its SKILL.md');
            await send(h, `write index.html: ${SKILL_PAGE}`);
            await h.waitFor(() => { const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[1]; return r && r.getAttribute('data-status') === 'done' ? true : null; }, { timeout: 20000 });
            await h.waitFor(() => (/Checking the page/.test(document.querySelectorAll('#lolchat .chat-msg.assistant')[1]?.textContent || '') ? true : null), { timeout: 10000 });
            await h.waitFor(() => (/Checking the page/.test(document.querySelectorAll('#lolchat .chat-msg.assistant')[1]?.textContent || '') ? null : true), { timeout: 30000 });
            await h.sleep(500);
            const skillRow = await h.eval(() => {
                const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[1];
                const note = r && r.querySelector('.chat-msg-note');
                return note && !note.classList.contains('hidden') ? note.textContent : '';
            });
            h.eq(skillRow, '', 'the skill\'s first scene runs with no error under the reply');
            const s2 = await h.screenshot('k41-threejs-skill-scene');
            if (s2) h.note(`screenshot ${s2}`);
        },
    },
];
