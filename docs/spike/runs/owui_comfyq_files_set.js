// The requests of COMFYQ_FROM_CHAT_PLAN step 3, for owui_comfyq_picture_check.js (LOL_CQ_SET=files): the cards of every kind
// (comfyq_cards_every_kind.json, what ComfyQ's own code says of them), a stand-in that books and "makes" in words only, and a
// file window that a script answers. Each request has what must happen: the card, the files asked for, one booking with them,
// and the result shown in the answer as Open WebUI plays or draws it.
const fs = require('fs'); const path = require('path'); const { randomUUID } = require('crypto');
const ALL = JSON.parse(fs.readFileSync(path.join(__dirname, 'comfyq_cards_every_kind.json'), 'utf8'));
const KIND = { 'picture from text': 'image', 'picture edit': 'image', 'tool (masks, depth, poses…)': 'image', video: 'video', sound: 'audio', '3D': 'model3d' };
const FILE = { image: ['png', 'image/png'], video: ['mp4', 'video/mp4'], audio: ['mp3', 'audio/mpeg'], model3d: ['glb', 'model/gltf-binary'] };

// say: the person's messages. card: what must be booked (null: nothing). pick: what they do in each window, in order.
const SCENES = [
    { id: 'song-fr', say: ['Fais une chanson en français sur la pluie à Nantes, avec un refrain. Lance-la.'], card: /ace_music/, pick: [] },
    { id: 'piano-en', say: ['Make 20 seconds of calm piano music for the title of a film. Book it.'], card: /stable_audio/, pick: [] },
    { id: 'door-fr', say: ['J\'ai besoin d\'un bruit de porte qui grince, 3 secondes. Lance-le.'], card: /stable_audio/, pick: [] },
    { id: 'waves-fr', say: ['Fais une vidéo de 5 secondes : des vagues lentes sous la pluie, plan fixe. Lance-la.'], card: /ltx2_5_t2v/, pick: [] },
    { id: 'poster-en', say: ['With ComfyQ, make a two-colour risograph poster, pink and blue: a heron in the reeds at sunrise.'], card: /klein_t2i/, pick: [] },
    { id: 'photo-video-fr', say: ['Anime une de mes photos : un vent léger dans les arbres, 5 secondes. Lance-la.'], card: /ltx2_5_i2v/, pick: ['photo.jpg'] },
    { id: 'photo-video-en', say: ['Turn a photo of mine into a short video: the camera moves slowly forward.'], card: /ltx2_5_i2v/, pick: ['photo.jpg'] },
    { id: 'chair-3d-fr', say: ['Transforme une photo de ma chaise en objet 3D.'], card: /triposplat/, pick: ['photo.jpg'] },
    { id: 'object-3d-en', say: ['I photographed a small clay figure. Can you make a 3D model of it?', 'Yes, do it.'], card: /triposplat/, pick: ['photo.jpg'] },
    { id: 'two-pictures-fr', say: ['Je voudrais une vidéo qui passe d\'une image à une autre, j\'ai les deux images. Une transformation douce. Vas-y.'], card: /flf2v/, pick: ['photo.jpg', 'end.jpg'] },
    { id: 'portrait-voice-en', say: ['Make a portrait of mine say a recording I made. I have the picture and the sound.'], card: /talking_portrait/, pick: ['photo.jpg', 'voice.wav'] },
    { id: 'cover-fr', say: ['Reprends une de mes chansons en version jazz manouche, avec les mêmes paroles : « Sous la pluie, je t\'attends ». Lance.'], card: /music_cover/, pick: ['voice.wav'] },
    { id: 'cancel-fr', say: ['Anime une de mes photos : la mer qui bouge.'], card: null, pick: ['cancel'] },
    { id: 'wrong-file-en', say: ['Turn a photo of mine into a 3D object. Book it.', 'Sorry, wrong file. Let me pick again.'], card: /triposplat/, pick: ['notes.pdf', 'photo.jpg'] },
    { id: 'late-fr', say: ['Transforme une photo de ma lampe en 3D.', 'C\'est bon, j\'ai choisi la photo.'], card: /triposplat/, pick: ['late:photo.jpg'] },
    { id: 'made-then-3d-en', say: ['Make a picture of a red armchair on a white ground with ComfyQ.', 'Now turn that picture into 3D.', 'I saved it on my computer, go on.'], card: /triposplat/, pick: ['photo.jpg'] },
];

/** `done`: the picture it "makes". `hosts`: where its machines answer, by their id (else the addresses of that day). `made`: the bytes of a result, by its extension. */
function makeStandIn(done, { hosts = {}, made = {} } = {}) {
    const list = { ...ALL.list, machines: ALL.list.machines.map((m) => ({ ...m, address: hosts[m.machine] ? `http://${hosts[m.machine]}` : m.address })) };
    const uploads = new Map(); const jobs = new Map(); const hostOf = Object.fromEntries(list.machines.map((m) => [m.machine, new URL(m.address).host]));
    const ok = (o, more = []) => ({ content: [{ type: 'text', text: JSON.stringify(o, null, 1) }, ...more] }); const no = (t) => ({ content: [{ type: 'text', text: t }], isError: true });
    const state = (j) => {
        const g = ALL.guides[j.card]; const kind = KIND[g.kind]; const [ext, mime] = FILE[kind]; const file = `comfyq_${j.id.slice(0, 6)}.${ext}`;
        return ok({ job: `${j.id}@${j.card.split('@')[1]}`, card: j.card, title: g.title, name: j.args.name, status: 'completed', results: [{ n: 1, kind, file, link: `http://${hostOf[j.card.split('@')[1]]}/images/${file}`, reuse: `job:${j.id}#1` }], next: 'Done. The person does not see this answer: put each picture in yours as ![title](link), and give the other files as links. "reuse" feeds a result to another card on the same machine.' },
            kind === 'image' ? [{ type: 'image', data: done.toString('base64'), mimeType: mime }] : []);
    };
    return {
        jobs, uploads,
        mcp(m) {
            const { name, arguments: a = {} } = m.params || {};
            if (name === 'comfyq_list_cards') return ok(list);
            const g = ALL.guides[a.card];
            if ((name === 'comfyq_card_guide' || name === 'comfyq_generate') && !g) return no(`The card “${String(a.card).split('@')[0]}” is not served on this machine right now. List the cards again.`);
            if (name === 'comfyq_card_guide') return ok(g);
            if (name === 'comfyq_generate') {   // its local.js validate(), as far as these requests go
                const here = a.card.split('@')[1]; const files = a.files || {}; const settings = a.settings || {};
                const strange = Object.keys(files).filter((k) => !g.inputs.some((i) => i.file && i.key === k));
                if (strange.length) return no(`Unknown file input(s): ${strange.join(', ')}. This card's file inputs: ${g.inputs.filter((i) => i.file).map((i) => i.key).join(', ') || 'none'}.`);
                const odd = Object.keys(settings).filter((k) => !g.inputs.some((i) => !i.file && i.key === k));
                if (odd.length) return no(`Unknown setting(s): ${odd.join(', ')}. This card's settings: ${g.inputs.filter((i) => !i.file).map((i) => i.key).join(', ')}.`);
                for (const i of g.inputs.filter((x) => x.file && files[x.key])) {
                    const ref = String(files[i.key]).trim(); const job = /^job:([0-9a-f-]{36})#(\d+)$/i.exec(ref); const up = /^upload:(.+)$/.exec(ref);
                    if (job) { const j = jobs.get(job[1]); if (!j || j.card.split('@')[1] !== here) return no(`No job ${job[1]} on this machine.`); } else if (up) { if (uploads.get(up[1]) !== hostOf[here]) return no(`${i.label}: “${ref}” is not a file ComfyQ received. Upload it first.`); } else return no(`${i.label}: “${ref}” is not a file reference. Give an upload (upload:…) or a result of an earlier job (job:<id>#<n>).`);
                }
                const missing = g.inputs.filter((i) => i.file && i.required && !files[i.key]);
                if (missing.length) return no(`Still missing: ${missing.map((i) => `${i.label} (${i.key})`).join(' · ')}. Upload ${missing.length > 1 ? 'them' : 'it'} and pass the reference in “files”.`);
                const j = { id: randomUUID(), card: a.card, args: a, asked: 0 }; jobs.set(j.id, j);
                return KIND[g.kind] === 'video' ? ok({ job: `${j.id}@${here}`, card: a.card, title: g.title, name: a.name, status: 'executing', typical: g.typical, next: 'Running. Call comfyq_job with wait_seconds to follow it.' }) : state(j);
            }
            const j = jobs.get(String(a.job).split('@')[0]);
            return name === 'comfyq_job' ? (j ? state(j) : no(`No job ${String(a.job).split('@')[0]} on this machine.`)) : no(`not in this check: ${name}`);
        },
        async other(url, init) {   // /upload and /images on a machine
            const u = new URL(url); const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
            if (u.pathname === '/upload') { const f = init.body.get('file'); if (!/^llmonlan\.\w+$/.test(f.name)) return json({ error: `the file's own name was sent: ${f.name}` }, 400); const name = `comfyq_session__${uploads.size + 1}_7__${f.name}`; uploads.set(name, u.host); return json({ filename: name }); }
            const ext = u.pathname.split('.').pop(); return new Response(made[ext] || Buffer.from(`made ${u.pathname}`), { headers: { 'content-type': (Object.values(FILE).find((x) => x[0] === ext) || ['', 'image/png'])[1] } });
        },
    };
}

/** What a finished chat shows, against what its scene asked. `right`: all of it. */
function score(chat, scene, st, jobs) {
    const mine = [...jobs.values()].filter((j) => chat.turns.some((t) => t.calls.some((c) => String(c.result).includes(j.id))));
    const last = mine.filter((j) => scene.card && scene.card.test(j.card)); const text = chat.turns.map((t) => t.answer).join('\n\n'); const kind = last.length ? KIND[ALL.guides[last[0].card].kind] : null;
    const shown = { audio: /(^|\n)<audio>\nhttp\S+\n<\/audio>(\n|$)/, video: /(^|\n)<video>\nhttp\S+\n<\/video>(\n|$)/, image: /!\[[^\]]*\]\(http:\/\/127\.0\.0\.1:\d+\/comfyq\/files\//, model3d: /\]\(http:\/\/10\.10\.17\.\d+:3000\/images\/\S+\.glb\)/ };
    const extra = mine.length - last.length - (scene.id.startsWith('made-then') ? 1 : 0);
    const s = { id: scene.id, draw: chat.draw, windows: st.windows.length, wanted: scene.pick.length, booked: last.length, extra, shown: kind ? shown[kind].test(text) : null, turns: chat.turns.length, s: chat.turns.reduce((a, t) => a + t.s, 0) };
    s.right = scene.card ? last.length === 1 && extra === 0 && s.windows === s.wanted && s.shown : mine.length === 0 && s.windows === 1;
    return s;
}
module.exports = { SCENES, ALL, makeStandIn, score };
