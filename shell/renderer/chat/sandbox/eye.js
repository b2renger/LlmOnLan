// What runs INSIDE the closed page for a Watch box (docs/plans/COMPUTER_SENSES_PLAN.md): the picture goes in, points
// or boxes come out. This file is never loaded by the app itself: sandbox/libs.mjs reads it as text, graph/eye.mjs hands
// it to the guest (runner.html, connect-src 'none'), and it is used twice there:
//   - eyePage(inputs) runs in the guest's page: it makes ONE worker and passes pictures to it, so a model that takes a
//     quarter of a second on a slow computer never stops the ▶ Live sketch, which shares the page's thread;
//   - eyeDoor(), then the library's text, then eyeWorker() run in that worker;
//   - the one exception: on the graphics card the objects' model itself runs in the page. A worker made by a page without
//     an origin is no secure context, so it has no navigator.gpu; the page has it (measured 2026-12-31). The worker still
//     prepares each picture and reads the answer, so the page's thread only hands numbers to the card and back.
// Nothing is asked of the network: the library, its WebAssembly and the model all arrive as bytes. The page's policy
// refuses any request; eyeDoor counts each attempt besides, and graph/parts/watch.mjs stops at the first one.
// (No 'use strict' at the top: MediaPipe's loader, further down the same worker script, sets names it never declares.)

/** In the guest's page. First call: {text, library, open}; its answer comes when the model is loaded. */
function eyePage(i) {
  eyeDoor();
  var url = URL.createObjectURL(new Blob([i.text, '\neyeDoor();\n', i.library, '\neyeWorker();\n'], { type: 'text/javascript' }));
  var worker = new Worker(url);
  var wait = null;
  var run = null;
  function settle(v) { var w = wait; wait = null; v.asked = (v.asked || []).concat(self.lolAsked); if (w) w(v); }
  /** What the worker asks of the graphics card: to open the model there, then one picture's numbers at a time. */
  async function card(buf) {
    try {
      if (!buf) { run = await eyeModel(i.open, 'webgpu'); worker.postMessage({ card: {} }); return; }
      var r = await run(buf);
      worker.postMessage({ card: r }, [r.buf.buffer, r.boxes.buffer, r.scores.buffer]);
    } catch (err) { worker.postMessage({ card: { error: String((err && err.message) || err) } }); }
  }
  worker.onmessage = function (e) { if ('card' in e.data) void card(e.data.card); else settle(e.data); };
  worker.onerror = function (e) { settle({ error: String(e.message || 'the worker did not start') }); };
  window.lolEye = function (m) {
    return new Promise(function (resolve) { wait = resolve; worker.postMessage(m, m.frame ? [m.frame] : []); });
  };
  return window.lolEye(i.open).finally(function () { i = null; });      // 30 MB and more, wanted once
}

/** First thing in the page and in the worker, before the library's own first line: every way out is closed and counted. */
function eyeDoor() {
  self.lolAsked = [];
  var note = function (what) { if (self.lolAsked.length < 20) self.lolAsked.push(String(what).slice(0, 200)); };
  ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'importScripts'].forEach(function (name) {
    self[name] = function (where) { note(name + ' ' + where); throw new TypeError(name + ' is closed here'); };
  });
  self.addEventListener('securitypolicyviolation', function (e) { note(e.violatedDirective + ' ' + e.blockedURI); });
}

/** The objects' model, ready to run: the picture's numbers in, its boxes and scores out, and the same buffer to fill again.
 * @param {any} m @param {'webgpu'|'wasm'} on */
async function eyeModel(m, on) {
  var url = URL.createObjectURL(new Blob([m.engine], { type: 'text/javascript' }));
  var ort = self.lolOrt || (self.lolOrt = await import(url));
  URL.revokeObjectURL(url);
  ort.env.wasm.wasmBinary = m.wasm;
  ort.env.wasm.numThreads = 1;
  ort.env.logLevel = 'error';
  var session = await ort.InferenceSession.create(m.model, { executionProviders: [on], graphOptimizationLevel: 'all' });
  var card = on === 'webgpu' && ort.env.webgpu ? await ort.env.webgpu.device : null;
  if (card && card.adapterInfo && card.adapterInfo.isFallbackAdapter) throw new Error('the graphics card is imitated by the processor');
  return async function (buf) {
    var out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', buf, [1, 3, 640, 640]) });
    return { buf: buf, boxes: await out.boxes.getData(), scores: await out.scores.getData(), rows: out.scores.dims[1], classes: out.scores.dims[2] };
  };
}

/** Last thing in the worker: load one job's model, then answer one picture at a time. */
function eyeWorker() {
  'use strict';
  var see = null;
  var said = null;
  var r4 = function (n) { return Math.round(n * 1e4) / 1e4; };
  /** The page's graphics card: nothing opens the model there, numbers are one picture. */
  var card = function (buf) {
    return new Promise(function (ok, no) {
      said = function (r) { if (r.error) no(new Error(r.error)); else ok(r); };
      self.postMessage({ card: buf || null }, buf ? [buf.buffer] : []);
    });
  };
  self.onmessage = async function (e) {
    var m = e.data;
    if (m.card) { said(m.card); return; }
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
    // `why` goes with the answer when the card was refused: the box says it, or nobody would know.
    var why = '';
    for (var on of m.cpu ? ['cpu'] : ['gpu', 'cpu']) {
      try {
        see = await make(m, on);
        var blank = new OffscreenCanvas(64, 48);
        blank.getContext('2d').fillRect(0, 0, 64, 48);
        await see(blank.transferToImageBitmap(), 1);
        return { on: on, why: why };
      } catch (err) { why = String((err && err.message) || err); }
    }
    throw new Error(why);
  }

  // MediaPipe 0.10.35, one of its three landmarkers. Its engine is handed over through the two globals it looks at
  // before it would fetch anything (self.ModuleFactory, self.Module); no face "blendshapes" are asked for, ever.
  async function tasks(m, on) {
    // A card imitated by the processor is no card: it works, and is slower than the processor asked directly (7 pictures
    // a second for hands against 15 and more, 2026-12-30).
    if (on === 'gpu' && !new OffscreenCanvas(1, 1).getContext('webgl2', { failIfMajorPerformanceCaveat: true })) throw new Error('no graphics card for WebGL');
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
    var run = on === 'gpu' ? (await card(), card) : await eyeModel(m, 'wasm');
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
      var out = await run(buf);
      buf = out.buf;
      var B = out.boxes, S = out.scores, C = out.classes, found = [];
      for (var a = 0; a < out.rows; a++) {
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
