// What runs INSIDE the closed page for a Watch box (docs/plans/COMPUTER_SENSES_PLAN.md): the picture goes in, points
// or boxes come out. This file is never loaded by the app itself: sandbox/libs.mjs reads it as text, graph/eye.mjs hands
// it to the guest (runner.html, connect-src 'none'), and it is used twice there:
//   - eyePage(inputs) runs in the guest's page: it makes ONE worker and passes pictures to it, so a model that takes a
//     quarter of a second on a slow computer never stops the ▶ Live sketch, which shares the page's thread;
//   - eyeDoor(), then the library's text, then eyeWorker() run in that worker.
// Nothing is asked of the network: the library, its WebAssembly and the model all arrive as bytes. The page's policy
// refuses any request; eyeDoor counts each attempt besides, and graph/parts/watch.mjs stops at the first one.
// (No 'use strict' at the top: MediaPipe's loader, further down the same worker script, sets names it never declares.)

/** In the guest's page. First call: {text, before, library, open}; its answer comes when the model is loaded. */
function eyePage(i) {
  var url = URL.createObjectURL(new Blob([i.text, '\neyeDoor();\n', i.library, '\neyeWorker();\n'], { type: 'text/javascript' }));
  var worker = new Worker(url);
  var wait = null;
  function settle(v) { var w = wait; wait = null; if (w) w(v); }
  worker.onmessage = function (e) { settle(e.data); };
  worker.onerror = function (e) { settle({ error: String(e.message || 'the worker did not start') }); };
  window.lolEye = function (m) {
    return new Promise(function (resolve) { wait = resolve; worker.postMessage(m, m.frame ? [m.frame] : []); });
  };
  return window.lolEye(i.open);
}

/** First thing in the worker, before the library's own first line: every way out is closed and counted. */
function eyeDoor() {
  self.lolAsked = [];
  var note = function (what) { if (self.lolAsked.length < 20) self.lolAsked.push(String(what).slice(0, 200)); };
  ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'importScripts'].forEach(function (name) {
    self[name] = function (where) { note(name + ' ' + where); throw new TypeError(name + ' is closed here'); };
  });
  self.addEventListener('securitypolicyviolation', function (e) { note(e.violatedDirective + ' ' + e.blockedURI); });
}

/** Last thing in the worker: load one job's model, then answer one picture at a time. */
function eyeWorker() {
  'use strict';
  var see = null;
  var r4 = function (n) { return Math.round(n * 1e4) / 1e4; };
  self.onmessage = async function (e) {
    var m = e.data;
    try {
      var out = {};
      if (m.job) out = await open(m);
      else {
        var t0 = performance.now();
        out.seen = await see(m.frame, m.at);
        out.ms = performance.now() - t0;
        m.frame.close();
      }
      out.asked = self.lolAsked;
      self.postMessage(out);
    } catch (err) { self.postMessage({ error: String((err && err.message) || err), asked: self.lolAsked }); }
  };

  async function open(m) {
    var make = m.job === 'objects' ? objects : tasks;
    // The graphics card first, the processor when there is none. The first picture is part of the try: some cards
    // load a model and fail on it.
    // A card imitated by the processor is no card: it works, and is slower than the processor asked directly (7 pictures
    // a second for hands against 15 and more, 2026-12-30).
    var card = !m.cpu && new OffscreenCanvas(1, 1).getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    var why = '';
    for (var on of card ? ['gpu', 'cpu'] : ['cpu']) {
      try {
        see = await make(m, on);
        var blank = new OffscreenCanvas(64, 48);
        blank.getContext('2d').fillRect(0, 0, 64, 48);
        await see(blank.transferToImageBitmap(), 1);
        return { on: on };
      } catch (err) { why = String((err && err.message) || err); }
    }
    throw new Error(why);
  }

  // MediaPipe 0.10.35, one of its three landmarkers. Its engine is handed over through the two globals it looks at
  // before it would fetch anything (self.ModuleFactory, self.Module); no face "blendshapes" are asked for, ever.
  async function tasks(m, on) {
    var kind = { body: 'PoseLandmarker', hands: 'HandLandmarker', face: 'FaceLandmarker' }[m.job];
    self.ModuleFactory = self.lolFactory;
    self.Module = { wasmBinary: m.wasm };
    var t = await self.lolLib[kind].createFromOptions({ wasmLoaderPath: '', wasmBinaryPath: 'none' }, {
      baseOptions: { modelAssetBuffer: m.model, delegate: on.toUpperCase() },
      runningMode: 'VIDEO',
      ...(m.job === 'hands' ? { numHands: 2 } : {}),
    });
    return function (frame, at) {
      var r = t.detectForVideo(frame, at);
      var sides = r.handedness || [];
      return (r.landmarks || r.faceLandmarks).map(function (points, k) {
        return { points: points.map(function (p) { return m.job === 'body' ? [r4(p.x), r4(p.y), r4(p.visibility)] : [r4(p.x), r4(p.y)]; }), side: sides[k] && sides[k][0] ? sides[k][0].categoryName : '' };
      });
    };
  }

  // LibreYOLO26, exported to ONNX by its own library: a square of 640 in, corners in that square's points out.
  async function objects(m, on) {
    var SIZE = 640, N = SIZE * SIZE;
    var url = URL.createObjectURL(new Blob([m.engine], { type: 'text/javascript' }));
    var ort = self.lolOrt || (self.lolOrt = await import(url));
    URL.revokeObjectURL(url);
    ort.env.wasm.wasmBinary = m.wasm;
    ort.env.wasm.numThreads = 1;
    ort.env.logLevel = 'error';
    var session = await ort.InferenceSession.create(m.model, { executionProviders: [on === 'gpu' ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all' });
    var canvas = new OffscreenCanvas(SIZE, SIZE);
    var g = canvas.getContext('2d', { willReadFrequently: true });
    var buf = new Float32Array(3 * N);
    return async function (frame) {
      var k = SIZE / Math.max(frame.width, frame.height), w = frame.width * k, h = frame.height * k, x0 = (SIZE - w) / 2, y0 = (SIZE - h) / 2;
      g.fillStyle = 'rgb(114,114,114)';
      g.fillRect(0, 0, SIZE, SIZE);
      g.drawImage(frame, x0, y0, w, h);
      var d = g.getImageData(0, 0, SIZE, SIZE).data;
      for (var i = 0; i < N; i++) { buf[i] = d[i * 4] / 255; buf[N + i] = d[i * 4 + 1] / 255; buf[2 * N + i] = d[i * 4 + 2] / 255; }
      var out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', buf, [1, 3, SIZE, SIZE]) });
      var B = await out.boxes.getData(), S = await out.scores.getData(), C = out.scores.dims[2], found = [];
      for (var a = 0; a < out.scores.dims[1]; a++) {
        var score = 0, c = 0;
        for (var j = 0; j < C; j++) if (S[a * C + j] > score) { score = S[a * C + j]; c = j; }
        if (score >= 0.4) found.push({ c: c, score: score, b: [B[a * 4], B[a * 4 + 1], B[a * 4 + 2], B[a * 4 + 3]] });
      }
      // The model proposes one thing many times over: the surest box of each stays.
      found.sort(function (p, q) { return q.score - p.score; });
      found = found.filter(function (f, i) { return !found.slice(0, i).some(function (g) { return !g.out && g.c === f.c && overlap(g.b, f.b) > 0.6 && (f.out = true); }); });
      return found.map(function (f) {
        var box = f.b;
        // Its colours, to know the same thing again (graph/watch.mjs). Never a person's: 0 is the class "person".
        return { c: f.c, score: r4(f.score), box: [(box[0] - x0) / w, (box[1] - y0) / h, (box[2] - x0) / w, (box[3] - y0) / h].map(r4), colours: f.c === 0 ? null : colours(d, box) };
      });
    };

    /** The shared part of two boxes over what they cover together. */
    function overlap(a, b) {
      var w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
      if (w <= 0 || h <= 0) return 0;
      return w * h / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - w * h);
    }

    /** How much of each of 32 colours the middle of a box holds: 8 hues at 3 strengths for what has a colour, 8 greys for
     * what has none. */
    function colours(d, b) {
      var out = new Array(32).fill(0), n = 0;
      var mx = (b[2] - b[0]) * 0.2, my = (b[3] - b[1]) * 0.2;
      var x1 = Math.max(0, Math.round(b[0] + mx)), x2 = Math.min(SIZE, Math.round(b[2] - mx));
      var y1 = Math.max(0, Math.round(b[1] + my)), y2 = Math.min(SIZE, Math.round(b[3] - my));
      for (var y = y1; y < y2; y += 2) for (var x = x1; x < x2; x += 2) {
        var p = (y * SIZE + x) * 4, r = d[p], gr = d[p + 1], bl = d[p + 2];
        var hi = Math.max(r, gr, bl), lo = Math.min(r, gr, bl), diff = hi - lo, sat = hi ? diff / hi : 0;
        n++;
        if (sat < 0.2 || hi < 40) { out[24 + Math.min(7, hi >> 5)]++; continue; }
        var hue = hi === r ? ((gr - bl) / diff + 6) % 6 : hi === gr ? (bl - r) / diff + 2 : (r - gr) / diff + 4;
        out[(Math.round(hue * 8 / 6) % 8) * 3 + (sat < 0.45 ? 0 : sat < 0.7 ? 1 : 2)]++;
      }
      return out.map(function (v) { return n ? Math.round(v / n * 1000) / 1000 : 0; });
    }
  }
}
