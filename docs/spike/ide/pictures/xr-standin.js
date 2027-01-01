// A stand-in for a headset, for a page that uses WebXR through three.js (LOLVIBE_SKILLS_PLAN step 4; the skill webxr-quest).
// Loaded as a preload in the page's own world, before its scripts (xr-check.js). It plays navigator.xr, one session, two eyes
// drawn side by side in the page's canvas, two hands, a flat real wall 1.2 m away on the LEFT of the view (its depth is given
// as a Quest gives it: a texture array, near and far), a hit 1 m ahead and one plane, a table. three.js's own code runs on it, unchanged.
// Since 2027-01-01 the hands move (xr-hands.js, xr-look.js): __xr.hands[0] is the left one, [1] the right one; __xr.to() carries them in
// some frames, __xr.pinch() closes or opens the fingers, which moves the joints and sends the events of `select`, as a headset does.
// __xr.head moves the head. __xr.real = 'table' gives the depth of a real table and of the two hands in place of the wall.
//
// WHAT IT CANNOT PROVE: that Quest Browser grants a feature, what its depth is like, passthrough, comfort, speed, what a
// person sees. It follows the W3C texts where a page could trip: a session needs a click, a feature must have been asked for,
// a refused REQUIRED feature opens nothing, a reference space that was not asked for is refused.
(() => {
    const seen = { asked: [], errors: [], frames: 0, ended: 0, hasXr: true };
    window.__xr = seen;
    window.__THREE_DEVTOOLS__ = new EventTarget(); seen.scenes = []; seen.renderers = [];   // three.js tells its developer tools what it makes: a check finds the things of any page
    window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => { const o = e.detail; if (o.isScene) seen.scenes.push(o); else if (o.render) { seen.renderers.push(o); const draw = o.render; o.render = function (scene, camera) { seen.drawn = { scene, camera, renderer: o }; return draw.call(this, scene, camera); }; } });
    const mode = (process.argv.find((a) => a.startsWith('--xr-standin=')) || '=yes').split('=')[1];   // yes | nodepth (it gives no depth) | controllers (no hands: two controllers) | refuse (the person says no) | none (a computer without WebXR)
    if (mode === 'none') { try { Object.defineProperty(Navigator.prototype, 'xr', { value: undefined, configurable: true }); } catch { /* it was not there */ } seen.hasXr = false; return; }
    const KNOWN = ['viewer', 'local', 'local-floor', 'bounded-floor', 'unbounded', 'hand-tracking', 'depth-sensing', 'hit-test', 'anchors', 'plane-detection', 'layers', 'light-estimation'];
    const bad = (name, text) => new DOMException(text, name);
    const matrix = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
    const pose = (x, y, z, more) => ({ transform: { matrix: matrix(x, y, z), position: { x, y, z, w: 1 }, orientation: { x: 0, y: 0, z: 0, w: 1 } }, ...more });
    /** The same, turned: about y (yaw, to the left), then the nose up (pitch). */
    const turned = (x, y, z, yaw, pitch, more) => {
        const [c, s, p, q] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]; const [a, b, d, e] = [Math.cos(yaw / 2), Math.sin(yaw / 2), Math.cos(pitch / 2), Math.sin(pitch / 2)];
        return { transform: { matrix: new Float32Array([c, 0, -s, 0, s * q, p, c * q, 0, s * p, -q, c * p, 0, x, y, z, 1]), position: { x, y, z, w: 1 }, orientation: { x: a * e, y: b * d, z: -b * e, w: a * d } }, ...more };
    };
    const JOINTS = ['wrist', ...['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'].flatMap((f) => (f === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']).map((p) => `${f}-${p}`))];

    // A right hand, its palm down and its fingers away from the person, in metres from the point between the thumb and the index when they close:
    // the 25 joints in the order of the W3C's list, open, then what a pinch changes. The left one is its mirror.
    const OPEN = [[.018, .03, .15], [-.006, .02, .122], [-.03, .008, .088], [-.034, -.004, .055], [-.032, -.014, .026],
        [.006, .034, .12], [0, .036, .066], [0, .031, .026], [0, .023, .002], [0, .013, -.02], [.022, .035, .12], [.022, .038, .062], [.022, .033, .018], [.022, .025, -.008], [.022, .014, -.03],
        [.036, .033, .122], [.042, .034, .066], [.043, .029, .026], [.043, .021, .002], [.043, .011, -.018], [.048, .029, .126], [.06, .027, .076], [.062, .022, .046], [.062, .015, .026], [.062, .006, .01]];
    const PINCHED = { 2: [-.026, .01, .088], 3: [-.016, -.002, .052], 4: [0, -.005, .008], 7: [0, .032, .03], 8: [0, .018, .006], 9: [0, .005, 0] };
    const RADIUS = [.02, .016, .014, .012, .009, .015, .011, .009, .008, .007, .015, .011, .009, .008, .007, .015, .011, .009, .008, .007, .014, .01, .008, .007, .006];
    seen.hands = [-.25, .25].map((x) => ({ x, y: 1.2, z: -.3, yaw: 0, closed: false }));
    seen.head = { x: .01, y: 1.6, z: .03, yaw: 0, pitch: 0, apart: 0, angle: 90 };   // straight ahead, both eyes at one place: see projection()
    seen.real = 'wall';
    seen.hide = [false, false];   // a hand that the headset has lost: no joint has a place
    /** A point of the hand i, given from its pinch, in the room. */
    const onHand = (i, [x, y, z]) => { const h = seen.hands[i]; const X = i ? x : -x; const [c, s] = [Math.cos(h.yaw), Math.sin(h.yaw)]; return [h.x + X * c + z * s, h.y + y, h.z - X * s + z * c]; };
    const joint = (i, n) => onHand(i, (seen.hands[i].closed && PINCHED[n]) || OPEN[n]);
    seen.joint = (i, name) => joint(i, JOINTS.indexOf(name));
    /** `n` frames of the session go by. */
    seen.pass = (n) => new Promise((ok) => { const until = seen.frames + n; const look = () => (seen.frames >= until || (seen.session && seen.session.over) ? ok() : setTimeout(look, 5)); look(); });
    /** The hands go there in `n` frames. places: { 0: {x, y, z, yaw}, 1: {…} }, of the pinch; only what is given changes. */
    seen.to = async (places, n = 10) => { const from = seen.hands.map((h) => ({ ...h })); for (let k = 1; k <= n; k += 1) { for (const i of Object.keys(places)) for (const [key, v] of Object.entries(places[i])) seen.hands[i][key] = from[i][key] + (v - from[i][key]) * k / n; await seen.pass(1); } };
    seen.pinch = async (i, closed, n = 3) => { const h = seen.hands[i]; if (h.closed === closed) return; h.closed = closed; await seen.pass(1); if (closed) seen.session.press(i, 'selectstart'); else { seen.session.press(i, 'select'); seen.session.press(i, 'selectend'); } await seen.pass(n); };

    class Session extends EventTarget {
        constructor(kind, features) {
            super();
            Object.assign(this, { kind, enabledFeatures: features, visibilityState: 'visible', environmentBlendMode: kind === 'immersive-ar' ? 'alpha-blend' : 'opaque', renderState: { depthNear: 0.1, depthFar: 1000, baseLayer: null } });
            if (features.includes('depth-sensing')) this.depthUsage = 'gpu-optimized';
            const hands = features.includes('hand-tracking') && mode !== 'controllers';
            this.inputSources = ['left', 'right'].map((handedness, i) => ({
                handedness, targetRayMode: 'tracked-pointer', profiles: hands ? ['generic-hand-select'] : ['meta-quest-touch-plus'], targetRaySpace: { ray: i }, gripSpace: { grip: i },
                gamepad: { axes: [0, 0, 0, 0], buttons: [{ pressed: false, value: 0 }], mapping: 'xr-standard' },
                hand: hands ? new Map(JOINTS.map((jointName, n) => [jointName, { jointName, hand: i, n }])) : null,
            }));
        }
        updateRenderState(s) { Object.assign(this.renderState, s); }
        async requestReferenceSpace(type) {
            if (!['viewer', 'local'].includes(type) && !this.enabledFeatures.includes(type)) throw bad('NotSupportedError', `reference space ${type} was not asked for`);
            const space = new EventTarget(); space.type = type; space.getOffsetReferenceSpace = () => space; return space;
        }
        async requestHitTestSource() { if (!this.enabledFeatures.includes('hit-test')) throw bad('NotSupportedError', 'hit-test was not asked for'); return { cancel() {} }; }
        async initiateRoomCapture() {}
        requestAnimationFrame(f) {
            return setTimeout(() => {
                if (this.over) return;
                const now = performance.now();
                if (!this.known) { this.known = true; const e = new Event('inputsourceschange'); Object.assign(e, { session: this, added: this.inputSources, removed: [] }); this.dispatchEvent(e); }
                seen.frames += 1; empty(this.renderState.baseLayer);
                if (seen.real !== 'wall') seen.eyes = eyes(this);
                try { f(now, frame(this)); } catch (e) { seen.errors.push(`in a frame: ${e.message}`); }
            }, 30);
        }
        cancelAnimationFrame(id) { clearTimeout(id); }
        async end() { if (this.over) throw bad('InvalidStateError', 'over'); this.over = true; seen.ended += 1; const e = new Event('end'); e.session = this; this.dispatchEvent(e); }
        /** What a pinch or a trigger sends, for the check. */
        press(i, type) { const e = new Event(type); Object.assign(e, { inputSource: this.inputSources[i], frame: frame(this) }); this.dispatchEvent(e); }
    }
    /** A headset gives each frame an empty picture (WebXR, "opaque framebuffer"): three.js counts on it when there is depth, and does not empty it. */
    function empty(layer) {
        const gl = layer && layer.gl; if (!gl) return;
        const [was, colour, mask, deep, cut] = [gl.getParameter(gl.FRAMEBUFFER_BINDING), gl.getParameter(gl.COLOR_CLEAR_VALUE), gl.getParameter(gl.COLOR_WRITEMASK), gl.getParameter(gl.DEPTH_WRITEMASK), gl.isEnabled(gl.SCISSOR_TEST)];
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.clearColor(...colour); gl.colorMask(...mask); gl.depthMask(deep); if (cut) gl.enable(gl.SCISSOR_TEST);
    }
    // Both eyes at the same place, 1.6 m high, looking straight ahead: what a point of the view shows can then be computed. A few centimetres
    // off the middle, as a person is: exactly above the centre of a round floor, one corner of its triangles has no depth and hid a table.
    const projection = (near, far) => { const f = 1 / Math.tan(seen.head.angle * Math.PI / 360); return new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]); };
    const eyeAt = (eye) => { const h = seen.head; const d = (eye === 'left' ? -1 : 1) * h.apart / 2; return [h.x + d * Math.cos(h.yaw), h.y, h.z - d * Math.sin(h.yaw), h.yaw, h.pitch]; };
    /** The real table: its top, in metres. A page finds it as a plane, a hit test falls on it. */
    const TABLE = seen.table = { x: 0, y: .7, z: -.8, wide: 1.2, deep: .7 };
    /** What a real room gives along a ray (a unit vector): [metres, what it is]. The hands are left to handsAt. */
    const roomAt = (o, d) => {
        let best = [6, 'far']; const hit = (t, what) => { if (t > 0 && t < best[0]) best = [t, what]; };
        if (d[1] < 0) { const t = (TABLE.y - o[1]) / d[1]; const [x, z] = [o[0] + t * d[0], o[2] + t * d[2]]; if (Math.abs(x - TABLE.x) < TABLE.wide / 2 && Math.abs(z - TABLE.z) < TABLE.deep / 2) hit(t, 'table'); hit(-o[1] / d[1], 'floor'); }
        if (d[2] < 0) hit((-2.6 - o[2]) / d[2], 'wall');
        return best;
    };
    /** The balls that make the two hands: along each bone, and from one finger to the next across the palm. */
    const BONES = [...OPEN.keys()].slice(1).map((n) => [n === 1 || n % 5 === 0 ? 0 : n - 1, n]).concat([[5, 10], [10, 15], [15, 20], [6, 11], [11, 16], [16, 21], [5, 11], [10, 16], [15, 21], [1, 5], [1, 6], [2, 6], [0, 11], [0, 16]]);
    const balls = () => [0, 1].flatMap((i) => (seen.hide[i] ? [] : BONES.flatMap(([m, n]) => { const a = joint(i, m); const b = joint(i, n); return Array.from({ length: 11 }, (_, k) => k / 10).map((t) => [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * t).concat(RADIUS[m] + (RADIUS[n] - RADIUS[m]) * t)); })));
    /** What is real before an eye, as a picture of N x N points: how far (along the view, as a depth is), what it is, and the slant of a ball. */
    seen.look = (eye, N) => {
        const [ox, oy, oz, yaw, pitch] = eyeAt(eye); const m = turned(0, 0, 0, yaw, pitch).transform.matrix; const k = Math.tan(seen.head.angle * Math.PI / 360);
        const far = new Float32Array(N * N); const what = new Array(N * N); const light = new Float32Array(N * N).fill(1);
        for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { const u = ((i + .5) / N * 2 - 1) * k; const v = ((j + .5) / N * 2 - 1) * k; const l = Math.hypot(u, v, 1); const d = [0, 1, 2].map((r) => (m[r] * u + m[4 + r] * v - m[8 + r]) / l); const [t, w] = roomAt([ox, oy, oz], d); far[j * N + i] = t / l; what[j * N + i] = w; }
        for (const [x, y, z, r] of balls()) {   // into the eye's own axes: x to the right, y up, z towards the person
            const p = [x - ox, y - oy, z - oz]; const [X, Y, Z] = [0, 4, 8].map((c) => m[c] * p[0] + m[c + 1] * p[1] + m[c + 2] * p[2]); if (Z > -.05) continue;
            const [ci, cj, cr] = [(X / -Z / k + 1) / 2 * N, (Y / -Z / k + 1) / 2 * N, r / -Z / k / 2 * N];
            for (let j = Math.max(0, Math.floor(cj - cr)); j < Math.min(N, cj + cr); j += 1) for (let i = Math.max(0, Math.floor(ci - cr)); i < Math.min(N, ci + cr); i += 1) { const q = ((i + .5 - ci) ** 2 + (j + .5 - cj) ** 2) / cr ** 2; if (q > 1) continue; const t = -Z - r * Math.sqrt(1 - q); const at = j * N + i; if (t < far[at]) { far[at] = t; what[at] = 'hand'; light[at] = .55 + .45 * Math.sqrt(1 - q); } }
        }
        return { far, what, light };
    };
    const eyes = () => ['left', 'right'].map((e) => seen.look(e, seen.fine || 96).far);
    function frame(session) {
        const has = (f) => session.enabledFeatures.includes(f);
        const f = {
            session, predictedDisplayTime: performance.now(),
            getViewerPose: () => turned(seen.head.x, seen.head.y, seen.head.z, seen.head.yaw, seen.head.pitch, { views: ['left', 'right'].map((eye) => ({ eye, ...turned(...eyeAt(eye)), projectionMatrix: projection(session.renderState.depthNear, session.renderState.depthFar) })) }),
            getPose: (s) => ('ray' in s ? turned(...onHand(s.ray, [0, 0, .01]), seen.hands[s.ray].yaw, 0) : 'grip' in s ? turned(...onHand(s.grip, [.02, .02, .09]), seen.hands[s.grip].yaw, 0) : 'table' in s ? pose(TABLE.x, TABLE.y, TABLE.z) : s.type === 'viewer' ? turned(seen.head.x, seen.head.y, seen.head.z, seen.head.yaw, seen.head.pitch) : pose(0, 0, -1)),
            getJointPose: (j) => (seen.hide[j.hand] ? null : turned(...joint(j.hand, j.n), seen.hands[j.hand].yaw, 0, { radius: RADIUS[j.n] })),
            fillPoses: () => true, fillJointRadii: () => true,
            getHitTestResults: () => [{ getPose: () => pose(0, 0.7, -1), createAnchor: async () => ({ anchorSpace: {}, delete() {} }) }],
            createAnchor: async () => ({ anchorSpace: {}, delete() {} }),
        };
        if (has('plane-detection')) f.detectedPlanes = new Set([(session.plane ||= { planeSpace: { table: true }, orientation: 'horizontal', semanticLabel: 'table', lastChangedTime: 0, polygon: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ({ x: x * TABLE.wide / 2, y: 0, z: z * TABLE.deep / 2, w: 1 })) })]);
        if (has('anchors')) f.trackedAnchors = new Set();
        return f;
    }
    // The picture goes to the page's own canvas: a layer whose framebuffer is the screen's.
    window.XRWebGLLayer = class { constructor(_s, gl) { this.gl = gl; this.framebuffer = null; this.framebufferWidth = gl.drawingBufferWidth; this.framebufferHeight = gl.drawingBufferHeight; this.ignoreDepthValues = false; this.fixedFoveation = 0; } getViewport(view) { const w = this.framebufferWidth / 2; return { x: view.eye === 'left' ? 0 : w, y: 0, width: w, height: this.framebufferHeight }; } };
    window.XRWebGLBinding = class {
        constructor(session, gl) { this.session = session; this.gl = gl; }
        getDepthInformation() {
            if (!this.session.enabledFeatures.includes('depth-sensing')) throw bad('InvalidStateError', 'depth-sensing was not asked for');
            const { depthNear: near, depthFar: far } = this.session.renderState;
            if (seen.real !== 'wall' && !(seen.blind && this.ours)) {   // a real table with the two hands over it, at each frame; the noise of a headset's depth is a centimetre or so
                const gl = this.gl; const N = seen.fine || 96; const at = (d) => far / (far - near) - (far * near) / ((far - near) * d); const data = new Float32Array(N * N * 2);
                (seen.eyes || eyes()).forEach((e, n) => { for (let i = 0; i < N * N; i += 1) data[n * N * N + i] = at(e[i] + (Math.random() - .5) * 2 * (seen.noise || 0)); });
                const was = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY); if (!this.ours) { this.ours = this.texture = gl.createTexture(); this.near = null; } gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
                const store = [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL].map((p) => [p, gl.getParameter(p)]); store.forEach(([p]) => gl.pixelStorei(p, false));
                gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R32F, N, N, 2, 0, gl.RED, gl.FLOAT, data);
                for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, gl.NEAREST);
                gl.bindTexture(gl.TEXTURE_2D_ARRAY, was); store.forEach(([p, v]) => gl.pixelStorei(p, v));   // three.js remembers what it had set
                return { isValid: true, texture: this.texture, textureType: 'texture-array', width: N, height: N, depthNear: near, depthFar: far, rawValueToMeters: 1 };
            }
            if (seen.real !== 'wall') return { isValid: true, texture: this.texture, textureType: 'texture-array', width: seen.fine || 96, height: seen.fine || 96, depthNear: near, depthFar: far, rawValueToMeters: 1 };
            if (this.near !== near || this.far !== far) {   // the page sets near and far after its first frame: the same texture, filled again
                this.near = near; this.far = far;
                const gl = this.gl; const at = (d) => far / (far - near) - (far * near) / ((far - near) * d); const N = 64;
                const data = new Float32Array(N * N * 2); for (let i = 0; i < data.length; i += 1) data[i] = i % N < N / 2 ? at(1.2) : at(8);   // left half: a wall 1.2 m away; right half: the end of the room
                const was = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY); this.texture ||= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
                const store = [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL].map((p) => [p, gl.getParameter(p)]); store.forEach(([p]) => gl.pixelStorei(p, false));
                gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R32F, N, N, 2, 0, gl.RED, gl.FLOAT, data);
                for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, gl.NEAREST);
                gl.bindTexture(gl.TEXTURE_2D_ARRAY, was); store.forEach(([p, v]) => gl.pixelStorei(p, v));   // three.js remembers what it had set
            }
            return { isValid: true, texture: this.texture, textureType: 'texture-array', width: 64, height: 64, depthNear: near, depthFar: far, rawValueToMeters: 1 };
        }
    };
    // __xr.blind: nothing is painted, for the gestures that are read in the scene and not seen (painting without a graphics card takes most of the time).
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const real = WebGL2RenderingContext.prototype[name]; WebGL2RenderingContext.prototype[name] = function (...a) { if (!seen.blind) real.apply(this, a); }; }
    WebGL2RenderingContext.prototype.makeXRCompatible = async () => {};
    const xr = new EventTarget();
    xr.isSessionSupported = async (kind) => ['immersive-ar', 'immersive-vr', 'inline'].includes(kind);
    xr.requestSession = async (kind, init = {}) => {
        const row = { mode: kind, required: init.requiredFeatures || [], optional: init.optionalFeatures || [], depthSensing: init.depthSensing || null, click: navigator.userActivation.isActive };
        seen.asked.push(row);
        if (!row.click) throw bad('SecurityError', 'no click');
        if (mode === 'refuse') throw bad('NotAllowedError', 'the person said no');
        const can = (f) => KNOWN.includes(f) && (f !== 'depth-sensing' || (mode !== 'nodepth' && kind === 'immersive-ar' && !!init.depthSensing && Array.isArray(init.depthSensing.usagePreference) && Array.isArray(init.depthSensing.dataFormatPreference)));
        const no = row.required.find((f) => !can(f)); if (no) throw bad('NotSupportedError', `required and not there: ${no}`);
        return (seen.session = new Session(kind, ['viewer', 'local', ...new Set([...row.required, ...row.optional].filter(can))]));
    };
    Object.defineProperty(Navigator.prototype, 'xr', { value: xr, configurable: true });
})();
