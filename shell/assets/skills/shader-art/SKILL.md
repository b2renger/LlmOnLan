---
name: shader-art
description: >
  Animated GLSL fragment shaders in a page: procedural backgrounds, skies and sunsets, sea, clouds, fire, plasma,
  patterns, generative art (WebGL2, a Shadertoy-style mainImage). Use when the user asks for a shader, GLSL, or a
  procedural or generative animated background. En français : un shader, un fond animé procédural ou génératif, un
  ciel, un coucher de soleil, la mer, des nuages, du feu en GLSL. Not for a CSS gradient or a three.js scene.
license: MIT
---

# Shader art

Adapted from gokayfem/shader-skills `shader-art-coding` (MIT): its workflow, its rules and a few functions of its
library, for one page in this project. No library and nothing from the internet: the page runs in the Preview and on a
closed network.

## Workflow

1. **Target.** Say the image in one line: subject, framing, main forms, colours, light, motion.
2. **Route.** The smallest model that makes it:
   - flat shapes, a sun disc, a horizon, posters, patterns: 2D distance fields and `smoothstep` edges;
   - clouds, water, fire, smoke, hills, marble: `fbm` noise, often warped (`fbm(p + fbm(p, 4), 5)`);
   - a 3D object: raymarching, only when the request needs depth.
3. **First image fast.** Coordinates, background, one shape, one light.
4. **Refine in order:** proportions, composition, colour, light, motion, antialiasing (`smoothstep` over one pixel,
   `float px = 2.0 / iResolution.y;`), speed.
5. **Check.** You cannot run the page. Read your GLSL once more, line by line, against the hard rules below. If the
   page stays black, the runner writes the compiler's error on it, with the line it points at: fix that line.

## The page

One `index.html`. Write the art in the `frag` script, ending with `mainImage`. Leave the runner as it is, the last
thing in the page, after the `frag` script: it reads that script when it runs.

```html
<!doctype html>
<meta charset="utf-8">
<title>Shader</title>
<style>html, body { margin: 0; height: 100%; background: #000; } canvas { display: block; width: 100vw; height: 100vh; }
#err { position: fixed; top: 0; left: 0; margin: 0; padding: 8px; color: #f88; background: #000c; font: 13px monospace; white-space: pre-wrap; }
#err:empty { display: none; }</style>
<canvas id="c"></canvas>
<pre id="err"></pre>
<script id="frag" type="x-shader/x-fragment">
const float SPEED = 0.5;
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (2.0 * fragCoord - iResolution.xy) / iResolution.y;
  vec3 col = 0.5 + 0.5 * cos(SPEED * iTime + uv.xyx + vec3(0.0, 2.0, 4.0));
  fragColor = vec4(col, 1.0);
}
</script>
<script>
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2');
const say = (m) => { console.error(m); document.getElementById('err').textContent += m + '\n'; };
if (!gl) { say('This page needs WebGL2.'); throw new Error('no WebGL2'); }
const head = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 iResolution;
uniform float iTime;
uniform int iFrame;
uniform vec4 iMouse;
out vec4 lolColor;
`;
function shader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const lines = src.split('\n');
    say(gl.getShaderInfoLog(s).replace(/ERROR: 0:(\d+):.*/g, (e, n) => `${e}\n  at: ${(lines[n - 1] || '').trim()}`));
  }
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, shader(gl.VERTEX_SHADER, `#version 300 es
layout(location = 0) in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`));
gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, head + document.getElementById('frag').textContent + `
void main() { mainImage(lolColor, gl_FragCoord.xy); lolColor.a = 1.0; }`));
gl.linkProgram(prog);
gl.useProgram(prog);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const at = (n) => gl.getUniformLocation(prog, n);
let mouse = [0, 0, 0, 0], frame = 0;
addEventListener('pointermove', (e) => {
  const r = canvas.width / canvas.clientWidth;
  mouse = [e.clientX * r, (canvas.clientHeight - e.clientY) * r, e.buttons ? 1 : 0, 0];
});
function draw(ms) {
  const r = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  gl.uniform3f(at('iResolution'), w, h, 1);
  gl.uniform1f(at('iTime'), ms / 1000);
  gl.uniform1i(at('iFrame'), frame++);
  gl.uniform4fv(at('iMouse'), mouse);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
</script>
```

As a background behind a page's content: give the canvas `position: fixed; inset: 0; z-index: -1;`, keep the
content after it, as it was, and the `frag` script and the runner after the content.

## Conventions

- `uv = (2.0 * fragCoord - iResolution.xy) / iResolution.y`: y up, the short side from -1 to 1. `iTime` is in seconds,
  `iMouse.xy` the pointer in pixels.
- The art controls are constants at the top (`const float SPEED`, colours as `vec3`), so a person can tune them.
- Light and mix colours in linear. For glows, suns and fire, put `const float EXPOSURE = 1.0;` with the constants and end with
  `col = tonemapAgX(col * EXPOSURE);`, then `fragColor = vec4(linearToSrgb(col), 1.0);` once.

## Hard rules (GLSL ES 3.00; each one breaks the page)

- Every function you call is written above the line that calls it. Copy a library block whole, in the order below.
- Types never change by themselves: `floor`, `fract`, `abs`, `mix` of a `vec2` give a `vec2`; a `vec3` never goes
  into a `vec2` or a `float`. Float literals in float maths: `const float N = 6.0;` (never `= 6;`), `2.0 * PI`;
  `int` and `float` never mix (`float(i)`).
- No `fract(sin(...) * 43758.5453)` hash: its pattern changes from one GPU to another. Call `hash12(vec2)`.
- No `#version` in your part (the runner has it), no `gl_FragColor`, `texture2D`, `iGlobalTime`, no textures.
- Guard NaN: `atan(0.0, 0.0)`, `pow` or `sqrt` of a negative, `normalize(vec3(0.0))`.
- Loops have a constant bound; `break` inside for a variable count. No `?:` on structs.

## Library: copy only the blocks you need, each one whole, in this order, above `mainImage`

A flat image (a sky, a sea seen from the side, a background) needs Noise, Shapes and Colour; Raymarching is only for a
3D object, and then only with your own `map`.

```glsl
// == Noise. hash12: a random value in [0,1) per integer cell. valueNoise and fbm: smooth, in [0,1].
uint pcgHash(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
float uintToUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }
float hash12(vec2 p) { uvec2 q = uvec2(ivec2(floor(p))); return uintToUnit(pcgHash(q.x + pcgHash(q.y))); }
float valueNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p, int octaves) {
  const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
  float sum = 0.0, amp = 0.5, norm = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    sum += amp * valueNoise(p);
    norm += amp;
    amp *= 0.5;
    p = 2.01 * (turn * p) + vec2(17.13, -3.71);
  }
  return sum / norm;
}

// == Shapes: distances, negative inside; smin joins two over k.
float sdCircle(vec2 p, float r) { return length(p) - r; }
float sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// == Raymarching, for a 3D object only: you write vec2 map(vec3 p) (distance, materialId) anywhere in the shader.
// raymarch returns vec3(t, materialId, steps); t is -1.0 on a miss.
vec2 map(vec3 p);
vec3 raymarch(vec3 ro, vec3 rd, float tmin, float tmax) {
  float t = tmin;
  for (int i = 0; i < 200; i++) {
    vec2 h = map(ro + rd * t);
    if (abs(h.x) < max(0.0002 * t, 1e-5)) return vec3(t, h.y, float(i));
    t += h.x;
    if (t > tmax) break;
  }
  return vec3(-1.0, -1.0, 200.0);
}
vec3 calcNormal(vec3 p, float eps) {
  vec2 e = vec2(1.0, -1.0) * 0.5773 * eps;
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}

// == Colour: AgX tonemap (linear in, linear out), then sRGB once at the end.
vec3 tonemapAgX(vec3 c) {
  const mat3 inset = mat3(0.842479, 0.042328, 0.042376, 0.078434, 0.878469, 0.078434, 0.079224, 0.079166, 0.879143);
  const mat3 outset = mat3(1.196879, -0.052897, -0.052972, -0.098021, 1.151903, -0.098043, -0.099030, -0.098961, 1.151074);
  c = inset * max(c, 0.0);
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  return pow(max(outset * c, 0.0), vec3(2.2));
}
vec3 linearToSrgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
```

## When you finish

Say in a few lines what the image is, and which constants tune its scale, softness, colours, light and motion.
