// A stand-in for a headset, for a page that uses WebXR through three.js (LOLVIBE_SKILLS_PLAN step 4; the skill webxr-quest).
// Loaded as a preload in the page's own world, before its scripts (xr-check.js). It plays navigator.xr, one session, two eyes
// drawn side by side in the page's canvas, two hands, a flat real wall 1.2 m away on the LEFT of the view (its depth is given
// as a Quest gives it: a texture array, near and far), a hit 1 m ahead and one plane. three.js's own code runs on it, unchanged.
//
// WHAT IT CANNOT PROVE: that Quest Browser grants a feature, what its depth is like, passthrough, comfort, speed, what a
// person sees. It follows the W3C texts where a page could trip: a session needs a click, a feature must have been asked for,
// a refused REQUIRED feature opens nothing, a reference space that was not asked for is refused.
(() => {
    const seen = { asked: [], errors: [], frames: 0, ended: 0, hasXr: true };
    window.__xr = seen;
    const mode = (process.argv.find((a) => a.startsWith('--xr-standin=')) || '=yes').split('=')[1];   // yes | nodepth (it gives no depth) | refuse (the person says no) | none (a computer without WebXR)
    if (mode === 'none') { try { Object.defineProperty(Navigator.prototype, 'xr', { value: undefined, configurable: true }); } catch { /* it was not there */ } seen.hasXr = false; return; }
    const KNOWN = ['viewer', 'local', 'local-floor', 'bounded-floor', 'unbounded', 'hand-tracking', 'depth-sensing', 'hit-test', 'anchors', 'plane-detection', 'layers', 'light-estimation'];
    const bad = (name, text) => new DOMException(text, name);
    const matrix = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
    const pose = (x, y, z, more) => ({ transform: { matrix: matrix(x, y, z), position: { x, y, z, w: 1 }, orientation: { x: 0, y: 0, z: 0, w: 1 } }, ...more });
    const JOINTS = ['wrist', ...['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'].flatMap((f) => (f === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']).map((p) => `${f}-${p}`))];

    class Session extends EventTarget {
        constructor(kind, features) {
            super();
            Object.assign(this, { kind, enabledFeatures: features, visibilityState: 'visible', environmentBlendMode: kind === 'immersive-ar' ? 'alpha-blend' : 'opaque', renderState: { depthNear: 0.1, depthFar: 1000, baseLayer: null } });
            if (features.includes('depth-sensing')) this.depthUsage = 'gpu-optimized';
            const hands = features.includes('hand-tracking');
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
    const projection = (near, far) => { const f = 1 / Math.tan(Math.PI / 4); return new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]); };
    function frame(session) {
        const has = (f) => session.enabledFeatures.includes(f);
        const f = {
            session, predictedDisplayTime: performance.now(),
            getViewerPose: () => pose(0.01, 1.6, 0.03, { views: ['left', 'right'].map((eye) => ({ eye, ...pose(0.01, 1.6, 0.03), projectionMatrix: projection(session.renderState.depthNear, session.renderState.depthFar) })) }),
            getPose: (s) => ('ray' in s ? pose(s.ray ? 0.25 : -0.25, 1.2, -0.3) : 'grip' in s ? pose(s.grip ? 0.25 : -0.25, 1.2, -0.25) : pose(0, 0, -1)),
            getJointPose: (j) => pose((j.hand ? 0.25 : -0.25) + (j.n % 5) * 0.02, 1.2, -0.35 - Math.floor(j.n / 5) * 0.03, { radius: 0.008 }),
            fillPoses: () => true, fillJointRadii: () => true,
            getHitTestResults: () => [{ getPose: () => pose(0, 0.7, -1), createAnchor: async () => ({ anchorSpace: {}, delete() {} }) }],
            createAnchor: async () => ({ anchorSpace: {}, delete() {} }),
        };
        if (has('plane-detection')) f.detectedPlanes = new Set([(session.plane ||= { planeSpace: {}, orientation: 'horizontal', semanticLabel: 'table', lastChangedTime: 0, polygon: [[-0.5, -0.3], [0.5, -0.3], [0.5, 0.3], [-0.5, 0.3]].map(([x, z]) => ({ x, y: 0, z, w: 1 })) })]);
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
            if (this.near !== near || this.far !== far) {   // the page sets near and far after its first frame: the same texture, filled again
                this.near = near; this.far = far;
                const gl = this.gl; const at = (d) => far / (far - near) - (far * near) / ((far - near) * d); const N = 64;
                const data = new Float32Array(N * N * 2); for (let i = 0; i < data.length; i += 1) data[i] = i % N < N / 2 ? at(1.2) : at(8);   // left half: a wall 1.2 m away; right half: the end of the room
                const was = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY); this.texture ||= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
                for (const p of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(p, false);
                gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R32F, N, N, 2, 0, gl.RED, gl.FLOAT, data);
                for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, gl.NEAREST);
                gl.bindTexture(gl.TEXTURE_2D_ARRAY, was);
            }
            return { isValid: true, texture: this.texture, textureType: 'texture-array', width: 64, height: 64, depthNear: near, depthFar: far, rawValueToMeters: 1 };
        }
    };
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
