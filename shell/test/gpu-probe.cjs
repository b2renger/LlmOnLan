// electron test/gpu-probe.cjs: the graphics chip's name, and what one heavy picture costs on it (FILM_CRAFT_PLAN: the films of
// matter and light need a timing on a Mac). A fixed scene, ray-marched with a soft shadow, about as heavy as a picture of such
// a film: 1920 x 1080 and half of it, nine times each after two to warm up, the middle and the worst. It prints, and judges nothing.
'use strict';
const { app, BrowserWindow } = require('electron'); const os = require('os'); const path = require('path');
app.setPath('userData', path.join(os.tmpdir(), 'lol-gpu-probe'));
const FRAG = `#version 300 es
precision highp float; uniform vec2 R; uniform float T; out vec4 O;
float map(vec3 p){ float d = p.y + 1.; for (int i = 0; i < 14; i++) { float a = float(i) * 2.4 + T; vec3 c = vec3(cos(a) * 1.7, sin(a * 1.3) * .7, sin(a) * 1.7); float s = length(p - c) - .45; float h = clamp(.5 + .5 * (d - s) / .3, 0., 1.); d = mix(d, s, h) - .3 * h * (1. - h); } return d; }
vec3 look(vec2 at){ vec2 u = (2. * at - R) / R.y; vec3 o = vec3(0., 1.2, 5.), v = normalize(vec3(u * .6, -1.) + vec3(0., -.2, 0.)); float t = 0.; for (int i = 0; i < 110; i++) { float d = map(o + v * t); if (d < .0008 * t || t > 30.) break; t += d * .8; }
  vec3 p = o + v * t; vec2 e = vec2(.001, 0.); vec3 n = normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); vec3 l = normalize(vec3(.6, .9, .5)); float s = 1., k = .02; for (int i = 0; i < 48; i++) { float h = map(p + n * .01 + l * k); s = min(s, 9. * h / k); k += clamp(h, .02, .3); if (s < .01 || k > 6.) break; }
  return vec3(.9, .8, .7) * (.15 + .85 * max(dot(n, l), 0.) * clamp(s, 0., 1.)); }
// twelve looks a pixel, in the shader: twelve drawings one over the other would be thrown away by an Apple chip
void main(){ vec3 c = vec3(0.); for (int i = 0; i < 12; i++) c += look(gl_FragCoord.xy + vec2(float(i % 4) / 4., float(i / 4) / 3.) - .4); O = vec4(c / 12., 1.); }`;
const page = (frag) => { const c = document.createElement('canvas'); const g = c.getContext('webgl2', { preserveDrawingBuffer: true }); if (!g) return { chip: 'no WebGL2' };
  const info = g.getExtension('WEBGL_debug_renderer_info'); const out = { chip: g.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : g.RENDERER) }; const P = g.createProgram();
  for (const [k, src] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }'], [g.FRAGMENT_SHADER, frag]]) { const s = g.createShader(k); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) return { ...out, error: g.getShaderInfoLog(s) }; g.attachShader(P, s); }
  g.linkProgram(P); g.useProgram(P); const px = new Uint8Array(4);
  for (const [w, h] of [[960, 540], [1920, 1080]]) { c.width = w; c.height = h; g.viewport(0, 0, w, h); g.uniform2f(g.getUniformLocation(P, 'R'), w, h); const ms = [];
    for (let i = 0; i < 11; i++) { g.uniform1f(g.getUniformLocation(P, 'T'), i * 0.1); const t = performance.now(); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(w >> 1, h >> 1, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (i > 1) ms.push(performance.now() - t); }   // the read waits for the picture
    ms.sort((a, b) => a - b); out[`${w}x${h}`] = `${ms[4].toFixed(1)} ms, at worst ${ms[8].toFixed(1)}`; } return out; };
app.whenReady().then(async () => { const w = new BrowserWindow({ show: false }); await w.loadURL('about:blank'); console.log(`[gpu] ${process.platform} ${os.cpus()[0]?.model}`, JSON.stringify(await w.webContents.executeJavaScript(`(${page})(${JSON.stringify(FRAG)})`))); app.exit(0); }).catch((e) => { console.log('[gpu] failed', String(e)); app.exit(1); });
