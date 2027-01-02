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

/**
 * Printed tags (AprilTag's family 36h11), read by OpenCV: which one, its corners in the picture, its place and its angle.
 * Measured on drawn films whose truth is known: docs/spike/results/teach-2027-01-01, which runs this very text in Node.
 * @returns {(grey: any, focal: number, at: number) => {id: number, corners: number[][], R: number[], t: number[]}[]} `grey` is a
 *   cv.Mat; R and t as eyePose says, in sides of the tag.
 */
function eyeTags(cv) {
  var asked = new cv.aruco_DetectorParameters();
  // A hand that moves blurs the picture by a cell of the tag and more. Only the heart of each cell is read, and the black
  // squares are looked for at three scales: read in 85 pictures of 100 in place of 42 on the film of a fast move.
  asked.perspectiveRemoveIgnoredMarginPerCell = 0.4;
  asked.perspectiveRemovePixelPerCell = 8;
  asked.adaptiveThreshWinSizeMin = 5;
  asked.adaptiveThreshWinSizeMax = 45;
  asked.adaptiveThreshWinSizeStep = 20;
  var reader = new cv.aruco_ArucoDetector(cv.getPredefinedDictionary(cv.DICT_APRILTAG_36h11), asked, new cv.aruco_RefineParameters(10, 3, true));
  var found = new cv.MatVector(), others = new cv.MatVector(), ids = new cv.Mat();
  var known = new Map();
  var far = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  var cornersOf = function (list, i) { var m = list.get(i), d = m.data32F, c = [0, 1, 2, 3].map(function (k) { return [d[k * 2], d[k * 2 + 1]]; }); m.delete(); return c; };

  return function (grey, focal, at) {
    reader.detectMarkers(grey, found, ids, others);
    var seen = [];
    for (var i = 0; i < ids.rows; i++) {
      var c = cornersOf(found, i);
      seen.push({ id: ids.data32S[i], corners: eyeEdges(grey, c) || c, read: at });
    }
    // Too blurred to be read, and still a black square just where a tag read a moment ago was going: it is that tag.
    known.forEach(function (was, id) {
      if (at - was.read > 250 || seen.some(function (s) { return s.id === id; })) return;
      var going = was.corners.map(function (p, k) { return [p[0] + was.speed[k][0] * (at - was.at), p[1] + was.speed[k][1] * (at - was.at)]; });
      var best = null, least = 0.25 * far(going[0], going[1]);
      for (var j = 0; j < others.size(); j++) {
        var q = cornersOf(others, j);
        for (var o = 0; o < 4; o++) {
          var turned = q.slice(o).concat(q.slice(0, o)), off = Math.max.apply(null, turned.map(function (p, k) { return far(p, going[k]); }));
          if (off < least) { least = off; best = turned; }
        }
      }
      var sharp = best && eyeEdges(grey, best);
      if (sharp) seen.push({ id: id, corners: sharp, read: was.read });
    });
    return seen.map(function (s) {
      var was = known.get(s.id), gone = was ? at - was.at : 0;
      known.set(s.id, { corners: s.corners, at: at, read: s.read, speed: s.corners.map(function (p, k) { return gone > 0 && gone < 250 ? [(p[0] - was.corners[k][0]) / gone, (p[1] - was.corners[k][1]) / gone] : [0, 0]; }) });
      return Object.assign({ id: s.id, corners: s.corners }, eyePose(cv, s.corners, 1, focal, grey.cols, grey.rows));
    });
  };
}

/** Where a flat thing is and how it is turned, from its four corners in the picture (top left first, clockwise).
 * R (nine numbers, by rows) and t are OpenCV's: x right, y down, z away from the camera; t is in widths of the thing.
 * @param {number} tall its height for a width of 1 @param {number} focal in points of the picture `w` by `h` */
function eyePose(cv, corners, tall, focal, w, h) {
  var side = cv.matFromArray(4, 1, cv.CV_32FC3, [-0.5, tall / 2, 0, 0.5, tall / 2, 0, 0.5, -tall / 2, 0, -0.5, -tall / 2, 0]);
  var points = cv.matFromArray(4, 1, cv.CV_32FC2, corners.flat()), K = cv.matFromArray(3, 3, cv.CV_64F, [focal, 0, (w - 1) / 2, 0, focal, (h - 1) / 2, 0, 0, 1]);
  var lens = cv.Mat.zeros(4, 1, cv.CV_64F), turn = new cv.Mat(), place = new cv.Mat(), R = new cv.Mat();
  cv.solvePnP(side, points, K, lens, turn, place, false, cv.SOLVEPNP_IPPE);
  cv.Rodrigues(turn, R);
  var out = { R: Array.from(R.data64F), t: Array.from(place.data64F) };
  [side, points, K, lens, turn, place, R].forEach(function (m) { m.delete(); });
  return out;
}

/** A black square's corners, to a tenth of a point: each side is a line through the places where black turns white, and the
 * corners are where the lines cross. OpenCV's own corners are ten times less exact, and its exact way takes 260 ms on a grainy
 * picture. The turning place is half the LIGHT: a camera's numbers are not light, so half the number lies inside the square.
 * @returns {number[][]|null} null when a side does not go from black to white */
function eyeEdges(grey, corners) {
  var d = grey.data, W = grey.cols, H = grey.rows, c = corners;
  var value = function (x, y) {
    var a = Math.max(0, Math.min(W - 2, Math.floor(x))), b = Math.max(0, Math.min(H - 2, Math.floor(y))), u = x - a, v = y - b, i = b * W + a;
    return (d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + W] * (1 - u) + d[i + W + 1] * u) * v;
  };
  /** The line nearest to points: one of its points, and the direction across it. */
  var through = function (p) {
    var mx = 0, my = 0, xx = 0, xy = 0, yy = 0;
    p.forEach(function (q) { mx += q[0] / p.length; my += q[1] / p.length; });
    p.forEach(function (q) { xx += (q[0] - mx) * (q[0] - mx); xy += (q[0] - mx) * (q[1] - my); yy += (q[1] - my) * (q[1] - my); });
    var a = 0.5 * Math.atan2(2 * xy, xx - yy);
    return [-Math.sin(a), Math.cos(a), -Math.sin(a) * mx + Math.cos(a) * my];
  };
  for (var round = 0; round < 2; round++) {
    var lines = [];
    for (var i = 0; i < 4; i++) {
      var a = c[i], b = c[(i + 1) % 4], long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uy = (b[1] - a[1]) / long;
      var reach = Math.min(8, Math.max(2.5, long / 8 * (round ? 0.6 : 0.9))), n = Math.min(40, Math.max(8, Math.round(long / 2))), points = [];
      for (var k = 0; k < n; k++) {
        var along = long * (0.08 + 0.84 * (k + 0.5) / n), x = a[0] + ux * along, y = a[1] + uy * along;      // (uy, -ux) points outside
        var black = value(x - uy * reach, y + ux * reach), white = value(x + uy * reach, y - ux * reach);
        if (white - black < 15) continue;
        var half = Math.pow((Math.pow(black, 2.2) + Math.pow(white, 2.2)) / 2, 1 / 2.2), last = black, hit = null;
        for (var s = 0.5 - reach; s <= reach; s += 0.5) {
          var now = value(x + uy * s, y - ux * s);
          if (last < half && now >= half) { var here = s - 0.5 + 0.5 * (half - last) / (now - last); if (hit === null || Math.abs(here) < Math.abs(hit)) hit = here; }
          last = now;
        }
        if (hit !== null) points.push([x + uy * hit, y - ux * hit]);
      }
      if (points.length < 5) return null;
      var line = through(points), off = points.map(function (p) { return Math.abs(p[0] * line[0] + p[1] * line[1] - line[2]); });
      var usual = off.slice().sort(function (p, q) { return p - q; })[off.length >> 1];
      var kept = points.filter(function (_, j) { return off[j] <= Math.max(0.15, 2.5 * usual); });
      lines.push(kept.length < 5 ? line : through(kept));
    }
    var next = lines.map(function (m, j) {
      var l = lines[(j + 3) % 4], det = l[0] * m[1] - l[1] * m[0];
      return [(l[2] * m[1] - m[2] * l[1]) / det, (l[0] * m[2] - m[0] * l[2]) / det];
    });
    if (next.some(function (p, j) { return !(Math.hypot(p[0] - c[j][0], p[1] - c[j][1]) < 12); })) return null;
    c = next;
  }
  return c;
}

/**
 * One flat picture a person gave (a poster, a card), followed in the camera's. Found by its details (ORB), then held: the picture
 * is drawn as it should look by now, and only the small way to where it really is is measured, so it never drifts. Either
 * way it must LOOK like the picture once put flat again, piece by piece: another poster does not.
 * @param {any} cv @param {any} given grey, a cv.Mat (kept)
 * @returns {{dots: number[][], look: (grey: any) => null|{corners: number[][], sure: number}, trial: () => number}} `dots`: the details it holds on to, 0 to 1
 */
function eyePicture(cv, given) {
  var LONG = 512, k = LONG / Math.max(given.cols, given.rows), w = Math.round(given.cols * k), h = Math.round(given.rows * k);
  var sized = function (by) { var m = new cv.Mat(); cv.resize(given, m, new cv.Size(Math.round(w * by), Math.round(h * by)), 0, 0, cv.INTER_AREA); return m; };
  var ref = sized(1), refs = [ref, sized(0.5), sized(0.25)];
  var EDGE = [[-0.5, -0.5], [w - 0.5, -0.5], [w - 0.5, h - 0.5], [-0.5, h - 0.5]];
  var none = new cv.Mat(), match = new cv.BFMatcher(cv.NORM_HAMMING, false);
  var finder = function (n) { return new cv.ORB(n, 1.2, 8, 15, 0, 2, cv.ORB_HARRIS_SCORE, 31, 8); };
  var detail = function (orb, grey) {
    var points = new cv.KeyPointVector(), marks = new cv.Mat(), at = [];
    orb.detectAndCompute(grey, none, points, marks);
    for (var i = 0; i < points.size(); i++) { var p = points.get(i).pt; at.push([p.x, p.y]); }
    points.delete();
    return { at: at, marks: marks };
  };
  /** Nine numbers, and a point through them. */
  var through = function (m, p) { var z = m[6] * p[0] + m[7] * p[1] + m[8]; return [(m[0] * p[0] + m[1] * p[1] + m[2]) / z, (m[3] * p[0] + m[4] * p[1] + m[5]) / z]; };
  var matOf = function (m) { return cv.matFromArray(3, 3, cv.CV_64F, m); };
  var flat = function (list) { return cv.matFromArray(list.length, 1, cv.CV_32FC2, list.flat()); };
  var across = function (from, to, off) {
    if (from.length < 8) return null;
    var a = flat(from), b = flat(to), kept = new cv.Mat(), m = cv.findHomography(a, b, cv.RANSAC, off, kept), n = cv.countNonZero(kept);
    var out = m.rows ? { m: Array.from(m.data64F), n: n } : null;
    [a, b, kept, m].forEach(function (x) { x.delete(); });
    return out;
  };

  // The picture as it looks from the front, and turned away by about 53 degrees in four directions: details change with the angle.
  var few = finder(500), views = [null, 0, 45, 90, 135].map(function (turned) {
    if (turned === null) return detail(few, ref);
    var a = turned * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), q = 0.6, m = [c * c * q + s * s, c * s * (q - 1), 0, c * s * (q - 1), s * s * q + c * c, 0, 0, 0, 1];
    var ends = [[0, 0], [w, 0], [w, h], [0, h]].map(function (p) { return through(m, p); }), x0 = Math.min.apply(null, ends.map(function (p) { return p[0]; })), y0 = Math.min.apply(null, ends.map(function (p) { return p[1]; }));
    m[2] = 20 - x0; m[5] = 20 - y0;
    var size = new cv.Size(Math.ceil(Math.max.apply(null, ends.map(function (p) { return p[0]; })) - x0 + 40), Math.ceil(Math.max.apply(null, ends.map(function (p) { return p[1]; })) - y0 + 40));
    var M = matOf(m), back = M.inv(cv.DECOMP_LU), view = new cv.Mat();
    cv.warpPerspective(ref, view, M, size, cv.INTER_AREA, cv.BORDER_REPLICATE);
    var d = detail(few, view), b = Array.from(back.data64F);
    d.at = d.at.map(function (p) { return through(b, p); });
    [M, back, view].forEach(function (x) { x.delete(); });
    return d;
  });
  var strong = new cv.Mat();
  cv.goodFeaturesToTrack(ref, strong, 150, 0.01, LONG / 40, none, 5);
  var hold = [];
  for (var i = 0; i < strong.rows; i++) hold.push([strong.data32F[i * 2], strong.data32F[i * 2 + 1]]);

  // To compare: both pictures small, cut in pieces; a piece with nothing in it says nothing.
  var SIDE = 16, cw = Math.round(w * 160 / LONG), ch = Math.round(h * 160 / LONG), small = new cv.Mat(), soft = new cv.Size(3, 3);
  cv.resize(ref, small, new cv.Size(cw, ch), 0, 0, cv.INTER_AREA);
  cv.GaussianBlur(small, small, soft, 0);
  var pieces = [];
  for (var y = 0; y + SIDE <= ch; y += SIDE) for (var x = 0; x + SIDE <= cw; x += SIDE) { var sum = piece(small.data, small.data, x, y); if (sum.spread > 6) pieces.push([x, y]); }
  function piece(a, b, x, y) {
    var ma = 0, mb = 0, aa = 0, bb = 0, ab = 0, n = SIDE * SIDE;
    for (var j = 0; j < SIDE; j++) for (var i = 0; i < SIDE; i++) { var p = a[(y + j) * cw + x + i], q = b[(y + j) * cw + x + i]; ma += p; mb += q; aa += p * p; bb += q * q; ab += p * q; }
    var va = aa / n - ma * ma / n / n, vb = bb / n - mb * mb / n / n;
    return { spread: Math.sqrt(Math.max(0, va)), like: va > 0 && vb > 1 ? (ab / n - ma * mb / n / n) / Math.sqrt(va * vb) : 0 };
  }
  /** The part of the picture's pieces that look alike, 0 to 1. */
  var alike = function (grey, m) {
    var f = LONG / 160, M = matOf([m[0] * f, m[1] * f, m[2], m[3] * f, m[4] * f, m[5], m[6] * f, m[7] * f, m[8]]), now = new cv.Mat();
    cv.warpPerspective(grey, now, M, new cv.Size(cw, ch), cv.INTER_LINEAR | cv.WARP_INVERSE_MAP, cv.BORDER_CONSTANT);
    var n = pieces.filter(function (p) { return piece(small.data, now.data, p[0], p[1]).like > 0.6; }).length;
    M.delete(); now.delete();
    return n / Math.max(1, pieces.length);
  };
  /** Four corners that a flat sheet can have: turning the same way, and not a crumb. */
  var sheet = function (m, grey) {
    var c = EDGE.map(function (p) { return through(m, p); }), area = 0, same = true;
    c.forEach(function (p, i) { var q = c[(i + 1) % 4], r = c[(i + 2) % 4]; area += p[0] * q[1] - q[0] * p[1]; same = same && (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) > 0; });
    return same && area / 2 > grey.cols * grey.rows / 400 ? c : null;
  };
  var many = finder(900);
  /** By its details, wherever it is. */
  var find = function (grey) {
    var d = detail(many, grey), from = [], to = [];
    if (d.at.length > 8) views.forEach(function (v) {
      if (v.at.length < 8) return;
      var pairs = new cv.DMatchVectorVector();
      match.knnMatch(d.marks, v.marks, pairs, 2);
      for (var i = 0; i < pairs.size(); i++) { var two = pairs.get(i), a = two.size() > 1 && two.get(0), b = a && two.get(1); if (a && a.distance < 0.78 * b.distance && a.distance < 64) { from.push(v.at[a.trainIdx]); to.push(d.at[a.queryIdx]); } two.delete(); }
      pairs.delete();
    });
    d.marks.delete();
    return across(from, to, 4);
  };
  /** From where it should be: the picture drawn there, in the light of now, and the small way from that drawing to the camera's. */
  var step = function (grey, m) {
    var c = sheet(m, grey);
    if (!c) return null;
    // Drawn from the copy nearest in size (a large one made small in one go flickers), over the camera's own picture: an edge
    // of ours around it would be followed too.
    var wide = Math.max(Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), Math.hypot(c[2][0] - c[3][0], c[2][1] - c[3][1])), high = Math.max(Math.hypot(c[3][0] - c[0][0], c[3][1] - c[0][1]), Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1]));
    var big = Math.max(wide / w, high / h), r = refs[big > 0.5 ? 0 : big > 0.25 ? 1 : 2], f = w / r.cols, e = h / r.rows, size = new cv.Size(grey.cols, grey.rows);
    var M = matOf([m[0] * f, m[1] * e, m[2] + (m[0] * (f - 1) + m[1] * (e - 1)) / 2, m[3] * f, m[4] * e, m[5] + (m[3] * (f - 1) + m[4] * (e - 1)) / 2, m[6] * f, m[7] * e, m[8] + (m[6] * (f - 1) + m[7] * (e - 1)) / 2]);
    var drawn = new cv.Mat(), whole = new cv.Mat(r.rows, r.cols, cv.CV_8U, new cv.Scalar(255)), mask = new cv.Mat(), all = new cv.Mat();
    grey.copyTo(all);
    cv.warpPerspective(r, drawn, M, size, cv.INTER_LINEAR, cv.BORDER_REPLICATE);
    cv.warpPerspective(whole, mask, M, size, cv.INTER_NEAREST, cv.BORDER_CONSTANT);
    var ma = new cv.Mat(), sa = new cv.Mat(), mb = new cv.Mat(), sb = new cv.Mat();
    cv.meanStdDev(drawn, ma, sa, mask); cv.meanStdDev(grey, mb, sb, mask);
    var gain = sb.data64F[0] / Math.max(1, sa.data64F[0]);
    drawn.convertTo(drawn, -1, gain, mb.data64F[0] - gain * ma.data64F[0]);
    drawn.copyTo(all, mask);
    var on = hold.map(function (p) { return { p: p, q: through(m, p) }; }).filter(function (o) { return o.q[0] > 4 && o.q[1] > 4 && o.q[0] < grey.cols - 4 && o.q[1] < grey.rows - 4; });
    var out = null;
    if (on.length >= 8) {
      var a = flat(on.map(function (o) { return o.q; })), b = new cv.Mat(), ok = new cv.Mat(), off = new cv.Mat();
      cv.calcOpticalFlowPyrLK(all, grey, a, b, ok, off, new cv.Size(15, 15), 2);
      var from = [], to = [];
      on.forEach(function (o, i) { if (ok.data[i]) { from.push(o.p); to.push([b.data32F[i * 2], b.data32F[i * 2 + 1]]); } });
      out = across(from, to, 2);
      [a, b, ok, off].forEach(function (x) { x.delete(); });
    }
    [M, drawn, whole, mask, all, ma, sa, mb, sb].forEach(function (x) { x.delete(); });
    return out;
  };

  var was = null, before = null;
  /** Where it should be by now: each corner goes on as it went. */
  var going = function () {
    if (!before) return was.m;
    var a = flat(EDGE), b = flat(was.c.map(function (p, i) { return [2 * p[0] - before[i][0], 2 * p[1] - before[i][1]]; })), M = cv.getPerspectiveTransform(a, b), m = Array.from(M.data64F);
    [a, b, M].forEach(function (x) { x.delete(); });
    return m;
  };
  var look = function (grey) {
    for (var how of was ? [step, find] : [find]) {
      var r = how === step ? step(grey, going()) : find(grey);
      if (r && r.n >= 10) r = step(grey, r.m) || r;       // a second time, from the right place: to a part of a point
      var c = r && r.n >= 10 && sheet(r.m, grey);
      if (!c) continue;
      var sure = alike(grey, r.m);
      if (sure >= (how === step ? 0.35 : 0.5)) { before = how === step ? was.c : null; was = { m: r.m, c: c }; return { corners: c, sure: sure }; }
    }
    was = before = null;
    return null;
  };
  /** Can it be followed at all? It is tried on itself, before any camera: drawn small, turned and tilted in eight ways, with
   * grain, each looked for from nothing. The part of the eight that was found in its place, 0 to 1. `room`: what is behind it. */
  var tried = function (room) {
    var good = 0, seed = 7, rough = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    for (var i = 0; i < 8; i++) {
      var tall = h > w ? 170 : 170 * h / w, wide = tall * w / h, turned = i * 50 * Math.PI / 180, c = Math.cos(turned), n = Math.sin(turned), low = i % 2 ? 0.68 : 1, near = i % 2 ? 0.18 : 0;
      // Seen from the front, then tilted by 47 degrees: one way shorter, and its far side smaller.
      var ends = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (p) { var x = p[0] * wide / 2, y = p[1] * tall / 2, u = x * c - y * n, v = x * n + y * c, k = 1 + near * v / tall; return [320 + u * k, 180 + v * low * k]; });
      var a = flat(EDGE), b = flat(ends), M = cv.getPerspectiveTransform(a, b), scene = room ? room.clone() : new cv.Mat(360, 640, cv.CV_8U, new cv.Scalar(128)), by = refs[1].cols / w;
      var m = Array.from(M.data64F), m2 = matOf([m[0] / by, m[1] / by, m[2], m[3] / by, m[4] / by, m[5], m[6] / by, m[7] / by, m[8]]);
      cv.warpPerspective(refs[1], scene, m2, new cv.Size(640, 360), cv.INTER_LINEAR, room ? cv.BORDER_TRANSPARENT : cv.BORDER_CONSTANT, new cv.Scalar(128));
      for (var j = 0; j < scene.data.length; j++) scene.data[j] = Math.max(0, Math.min(255, scene.data[j] + 14 * rough()));
      was = before = null;
      var r = look(scene);
      if (r && r.corners.every(function (p, k) { return Math.hypot(p[0] - ends[k][0], p[1] - ends[k][1]) <= 5; })) good++;
      [a, b, M, m2, scene].forEach(function (x) { x.delete(); });
    }
    was = before = null;
    return good / 8;
  };
  /** In front of nothing first: under a half it is refused. Then in front of 400 things, for the finder keeps the 900 strongest
   * details of what it sees, and those of a drawn hand are lost among a shelf of books. What is lost there is weak, not good. */
  var trial = function () {
    var bare = tried(null);
    if (bare < 0.85) return bare;
    var room = new cv.Mat(360, 640, cv.CV_8U, new cv.Scalar(128)), seed = 11, next = function (n) { seed = (seed * 16807) % 2147483647; return seed % n; };
    for (var i = 0; i < 400; i++) { var x = next(640), y = next(360); cv.rectangle(room, new cv.Point(x, y), new cv.Point(x + 4 + next(30), y + 4 + next(30)), new cv.Scalar(next(256)), -1); }
    var full = tried(room);
    room.delete();
    return Math.max(0.5, Math.min(bare, full));
  };
  return { dots: hold.map(function (p) { return [p[0] / w, p[1] / h]; }), look: look, trial: trial };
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
        out.seen = await see(m.frame, m.at, m.view);
        out.ms = performance.now() - t0;
        m.frame.close();
      }
      out.asked = self.lolAsked;
      self.postMessage(out);
    } catch (err) { self.postMessage({ error: String((err && err.message) || err), asked: self.lolAsked }); }
  };

  async function open(m) {
    if (m.job === 'tags' || m.job === 'picture') return flat(m);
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

  // OpenCV 4.14.0: one file with its WebAssembly inside, which runs on the processor only. `view`: the camera's angle from its
  // left edge to its right one, in degrees: what makes a size in the picture a distance.
  async function flat(m) {
    await new Promise(function (ok) { self.cv.then(function () { ok(); }); });      // it is a promise to itself: never returned bare
    var cv = self.cv, canvas = new OffscreenCanvas(1, 1), g = canvas.getContext('2d', { willReadFrequently: true }), grey = new cv.Mat(), tall = 1;
    var greyOf = function (frame) {
      if (canvas.width !== frame.width || canvas.height !== frame.height) { canvas.width = frame.width; canvas.height = frame.height; }
      g.drawImage(frame, 0, 0);
      var px = cv.matFromImageData(g.getImageData(0, 0, frame.width, frame.height));
      cv.cvtColor(px, grey, cv.COLOR_RGBA2GRAY);
      px.delete();
      return grey;
    };
    var tags = m.job === 'tags' ? eyeTags(cv) : null, out = { on: 'cpu', why: '' }, held = null;
    if (!tags) {
      held = eyePicture(cv, greyOf(m.picture));
      tall = m.picture.height / m.picture.width;
      out.dots = held.dots.map(function (p) { return p.map(r4); });
      out.trial = held.trial();
    }
    see = function (frame, at, view) {
      var focal = frame.width / 2 / Math.tan((view || 65) * Math.PI / 360), now = greyOf(frame), found;
      if (tags) found = tags(now, focal, at);
      else { var p = held.look(now); found = p ? [Object.assign(p, eyePose(cv, p.corners, tall, focal, now.cols, now.rows))] : []; }
      return found.map(function (f) {
        return Object.assign({}, f, { corners: f.corners.map(function (p) { return [r4((p[0] + 0.5) / frame.width), r4((p[1] + 0.5) / frame.height)]; }), R: f.R.map(r4), t: f.t.map(r4) });
      });
    };
    return out;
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
