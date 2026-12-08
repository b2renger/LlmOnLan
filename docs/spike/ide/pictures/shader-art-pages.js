// LOLVIBE_SKILLS_PLAN step 1: the shader-art skill's own code, compiled for real before the agent copies it. Writes two
// pages from shell/assets/skills/shader-art/SKILL.md: the runner with its example as written (shader-art-runner.html),
// and the runner with the whole library and a mainImage that calls every function (shader-art-library.html). Then:
//   node docs/spike/ide/pictures/shader-art-pages.js
//   env -u ELECTRON_RUN_AS_NODE shell/node_modules/electron/dist/electron.exe docs/spike/ide/pictures/render.js <page> <png>
// render.js prints "[page] ..." for each console error: the runner's compile and link logs. None, and a picture, is a pass.
const fs = require('fs');
const path = require('path');
const md = fs.readFileSync(path.join(__dirname, '..', '..', '..', '..', 'shell', 'assets', 'skills', 'shader-art', 'SKILL.md'), 'utf8');
const block = (lang) => { const m = md.match(new RegExp('```' + lang + '\\n([\\s\\S]*?)```')); if (!m) throw new Error(`no ${lang} block`); return m[1]; };
const page = block('html');
const lib = block('glsl');
const frag = /(<script id="frag" type="x-shader\/x-fragment">)([\s\S]*?)(<\/script>)/;
if (!frag.test(page)) throw new Error('no frag script in the runner');

// map() goes where the skill says: above the raymarching functions.
const MAP = `vec2 map(vec3 p) {
  float d = smin(sdSphere(p, 0.7), sdBox(p - vec3(0.8, -0.2, 0.0), vec3(0.35)), 0.3);
  float g = p.y + 0.8;
  return d < g ? vec2(d, 1.0) : vec2(g, 2.0);
}
`;
const at = lib.indexOf('// == Raymarching');
if (at < 0) throw new Error('no raymarching part in the library');
const MAIN = `const float EXPOSURE = 1.2;
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (2.0 * fragCoord - iResolution.xy) / iResolution.y;
  vec3 col = mix(vec3(0.9, 0.35, 0.15), vec3(0.08, 0.15, 0.45), uv.y * 0.5 + 0.5);
  col *= 0.6 + 0.6 * fbm(uv * 3.0 + vec2(0.1 * iTime, 0.0), 5);
  col += vec3(3.0, 2.0, 0.8) * smoothstep(0.01, -0.01, sdCircle(uv - vec2(-1.1, 0.55), 0.18));
  col *= 1.0 - 0.4 * step(sdBox(uv - vec2(-1.2, -0.75), vec2(0.35, 0.08)), 0.0);
  vec3 ro = vec3(0.0, 0.2, 3.2);
  vec3 rd = normalize(vec3(uv - vec2(0.55, 0.0), -1.8));
  vec3 h = raymarch(ro, rd, 0.0, 20.0);
  if (h.x > 0.0) {
    vec3 n = calcNormal(ro + rd * h.x, 0.001);
    float lit = max(dot(n, normalize(vec3(0.8, 1.0, 0.6))), 0.05);
    col = (h.y < 1.5 ? vec3(0.5, 0.7, 1.0) : vec3(0.35, 0.3, 0.25)) * lit * 2.0;
  }
  fragColor = vec4(linearToSrgb(tonemapAgX(col * EXPOSURE)), 1.0);
}
`;
const withLib = page.replace(frag, (_, open, _body, close) => `${open}\n${lib.slice(0, at)}${MAP}${lib.slice(at)}${MAIN}${close}`);
fs.writeFileSync(path.join(__dirname, 'shader-art-runner.html'), page);
fs.writeFileSync(path.join(__dirname, 'shader-art-library.html'), withLib);
console.log('wrote shader-art-runner.html and shader-art-library.html');
