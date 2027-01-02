// TEACH_A_MODEL_PLAN step 0: the flat things of the films, drawn once as SVG: posters, a shelf of books, a page of text, a QR-like square, hands.
//   shell/node_modules/electron/dist/electron docs/spike/runs/drawn/el.cjs docs/spike/runs/teach/art.mjs <out folder> [fresh]     (unset ELECTRON_RUN_AS_NODE first)
// Writes <name>.rgba (raw, 4 bytes a point, its size in art.json) for film.mjs, and <name>.png to look at and to drop on the box; in <out folder>_kept, the small copies
// the box keeps. For the films of the fresh ones, put both sets in one folder with one art.json: the room of a film is made of the first set.
const fs = require('fs');
const rnd = (seed) => { let s = seed * 7919 + 17; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const say = (x, y, size, words, fill = '#111', font = 'Arial', more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" fill="${fill}" ${more}>${words}</text>`;
const WORDS = 'light paper ink atelier print studio workshop field colour letter open night river table glass thread plan line school museum garden metal stone wood sound image type film rope clay wind salt bridge map window desk lamp noon north'.split(' ');
const lines = (r, x, y, w, n, size, gap, fill = '#222') => Array.from({ length: n }, (_, i) => { let s = ''; while (s.length * size * 0.5 < w * (i === n - 1 ? 0.6 : 0.95)) s += `${WORDS[Math.floor(r() * WORDS.length)]} `; return say(x, y + i * gap, size, s.trim(), fill, 'Georgia'); }).join('');

/** A full poster: shapes, a title, a programme. `head` and `foot` are what two posters of one series share. */
function busy(seed, title, inks, head = '', foot = '') {
  const r = rnd(seed); let b = `<rect width="1000" height="1414" fill="${inks[0]}"/>`;
  for (let i = 0; i < 26; i++) {
    const x = r() * 1000, y = 150 + r() * 850, s = 40 + r() * 190, f = inks[1 + Math.floor(r() * (inks.length - 1))], a = r() * 180;
    b += r() < 0.35 ? `<circle cx="${x}" cy="${y}" r="${s / 2}" fill="${f}"/>` : r() < 0.5 ? `<path d="M${x} ${y}l${s} ${s * 0.3}l${-s * 0.7} ${s * 0.8}z" fill="${f}" transform="rotate(${a} ${x} ${y})"/>` : `<rect x="${x}" y="${y}" width="${s}" height="${s * (0.15 + r() * 0.5)}" fill="${f}" transform="rotate(${a} ${x} ${y})"/>`;
  }
  title.forEach((t, i) => { b += say(60, 250 + i * 190, 190, t, i % 2 ? inks[2] : '#14120f', 'Impact'); });
  b += `<rect y="1060" width="1000" height="354" fill="${inks[0]}"/>${lines(r, 60, 1110, 420, 8, 24, 32)}${lines(r, 540, 1110, 400, 8, 24, 32)}`;
  return svg(1000, 1414, b + head + foot);
}
const letters = (seed, words, head = '', foot = '') => { const r = rnd(seed); return svg(1000, 1414, `<rect width="1000" height="1414" fill="#f4f1e8"/>${words.map((t, i) => say(56, 330 + i * 215, 230, t, '#161616', 'Arial', 'font-weight="700" letter-spacing="-8"')).join('')}${lines(r, 60, 1200, 430, 5, 22, 30)}${head}${foot}`); };
const SCHOOL = say(60, 70, 34, 'ATELIER NUMERO 9 / SEASON 27', '#161616', 'Arial', 'font-weight="700"');
const FOOT = `<rect x="60" y="1360" width="880" height="4" fill="#161616"/>${say(60, 1396, 24, 'open every day from ten to six, free entrance, 12 river street', '#161616')}`;

function shelf() {
  const r = rnd(5); let b = '<rect width="2400" height="1500" fill="#cfc8ba"/>';
  for (let row = 0; row < 3; row++) {
    b += `<rect x="60" y="${420 + row * 400}" width="1250" height="26" fill="#7a5a3a"/>`;
    for (let x = 80; x < 1260;) { const w = 26 + r() * 52, h = 220 + r() * 130, c = `hsl(${r() * 360} ${20 + r() * 50}% ${25 + r() * 50}%)`; b += `<rect x="${x}" y="${420 + row * 400 - h}" width="${w}" height="${h}" fill="${c}"/><g transform="translate(${x + w * 0.66} ${400 + row * 400}) rotate(-90)">${say(0, 0, w * 0.5, `${WORDS[Math.floor(r() * WORDS.length)]} ${WORDS[Math.floor(r() * WORDS.length)]}`.toUpperCase(), r() < 0.5 ? '#fff' : '#111', 'Arial', 'font-weight="700"')}</g>`; x += w + 2; }
  }
  // a chessboard, black squares with a white edge, a window's blind, a keyboard, notes
  for (let i = 0; i < 64; i++) b += `<rect x="${1400 + (i % 8) * 34}" y="${100 + Math.floor(i / 8) * 34}" width="34" height="34" fill="${(i + Math.floor(i / 8)) % 2 ? '#111' : '#f5f5f2'}"/>`;
  for (let i = 0; i < 6; i++) b += `<rect x="${1740 + (i % 3) * 110}" y="${100 + Math.floor(i / 3) * 110}" width="96" height="96" fill="#fafafa"/><rect x="${1754 + (i % 3) * 110}" y="${114 + Math.floor(i / 3) * 110}" width="68" height="68" fill="#0c0c0c"/>`;
  for (let i = 0; i < 20; i++) b += `<rect x="1400" y="${420 + i * 22}" width="420" height="13" fill="#eceae2"/>`;
  for (let i = 0; i < 84; i++) b += `<rect x="${1880 + (i % 14) * 34}" y="${420 + Math.floor(i / 14) * 34}" width="28" height="28" rx="4" fill="#26262a"/>${say(1887 + (i % 14) * 34, 440 + Math.floor(i / 14) * 34, 15, String.fromCharCode(65 + (i % 26)), '#eee')}`;
  for (let i = 0; i < 9; i++) b += `<rect x="${1880 + (i % 3) * 160}" y="${680 + Math.floor(i / 3) * 130}" width="110" height="110" fill="${['#f6dc6a', '#f2a7a0', '#a7d3e8'][i % 3]}"/>${lines(r, 1890 + (i % 3) * 160, 710 + Math.floor(i / 3) * 130, 92, 3, 15, 22)}`;
  return svg(2400, 1500, b);
}
/** Like a tag and no tag: a square of random cells in a black frame, and a QR code's three corners. */
function code(seed, n, qr) {
  const r = rnd(seed), c = 800 / (n + 4); let b = '<rect width="800" height="800" fill="#fff"/>';
  if (!qr) b += `<rect x="${c}" y="${c}" width="${c * (n + 2)}" height="${c * (n + 2)}" fill="#000"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (r() < 0.5 !== !!qr) b += `<rect x="${(x + 2) * c}" y="${(y + 2) * c}" width="${c + 0.5}" height="${c + 0.5}" fill="${qr ? '#000' : '#fff'}"/>`;
  if (qr) for (const [x, y] of [[2, 2], [n - 5, 2], [2, n - 5]]) b += `<rect x="${(x - 1) * c}" y="${(y - 1) * c}" width="${9 * c}" height="${9 * c}" fill="#fff"/><rect x="${x * c}" y="${y * c}" width="${7 * c}" height="${7 * c}" fill="#000"/><rect x="${(x + 1) * c}" y="${(y + 1) * c}" width="${5 * c}" height="${5 * c}" fill="#fff"/><rect x="${(x + 2) * c}" y="${(y + 2) * c}" width="${3 * c}" height="${3 * c}" fill="#000"/>`;
  return svg(800, 800, b);
}
const ART = {
  busy: busy(3, ['NIGHT', 'OF THE', 'PAPER', 'BOATS'], ['#f3e3c3', '#e4572e', '#17627a', '#f2a541', '#1d1d24', '#8fb8a8'], SCHOOL, FOOT),
  other: busy(11, ['SUMMER', 'RADIO', 'GARDEN'], ['#e9eef0', '#3a5bc7', '#c43d5d', '#f4c430', '#14120f', '#4f9d69']),
  twin: busy(29, ['GLASS', 'AND', 'SALT'], ['#f3e3c3', '#e4572e', '#17627a', '#f2a541', '#1d1d24', '#8fb8a8'], SCHOOL, FOOT),       // the same series: head, foot, colours
  letters: letters(7, ['FORM', 'FOLLOWS', 'FICTION', '2027']),
  empty: svg(1000, 1414, `<rect width="1000" height="1414" fill="#f4f1e8"/><circle cx="640" cy="560" r="150" fill="#d8402c"/>${say(60, 1340, 26, 'silence, until the third of may', '#161616')}`),
  word: svg(1000, 1414, `<rect width="1000" height="1414" fill="#e8e4da"/>${say(60, 900, 420, 'noon', '#1a2f6b', 'Georgia')}${say(60, 1340, 30, 'a film by nobody, tonight at nine', '#1a2f6b', 'Georgia')}`),
  stripes: svg(1000, 1414, `<rect width="1000" height="1414" fill="#fff"/>${Array.from({ length: 24 }, (_, i) => `<rect y="${i * 60}" width="1000" height="30" fill="#111"/>`).join('')}`),
  grid: svg(1000, 1414, `<rect width="1000" height="1414" fill="#f6c915"/>${Array.from({ length: 70 }, (_, i) => `<circle cx="${100 + (i % 7) * 133}" cy="${100 + Math.floor(i / 7) * 135}" r="46" fill="#161616"/>`).join('')}`),
  shelf: shelf(),
  page: svg(1000, 1414, `<rect width="1000" height="1414" fill="#fdfdfb"/>${say(90, 140, 44, 'Notes on a room', '#111', 'Georgia', 'font-weight="700"')}${lines(rnd(21), 90, 210, 820, 34, 24, 33)}`),
  qr: code(13, 29, true),
  nearly: code(17, 6, false),
  hand: svg(900, 1100, '<g fill="#c98f6e"><rect x="250" y="420" width="420" height="700" rx="160"/><rect x="230" y="120" width="105" height="470" rx="52"/><rect x="345" y="40" width="108" height="520" rx="54"/><rect x="462" y="60" width="106" height="500" rx="53"/><rect x="576" y="140" width="96" height="460" rx="48"/><rect x="80" y="520" width="330" height="120" rx="60" transform="rotate(38 240 580)"/></g><g stroke="#a06a4e" stroke-width="5" fill="none"><path d="M240 330h85M355 290h88M472 300h86M586 350h76"/></g>'),
};
/** Twelve more, drawn on 2 January 2027 to judge the words good and weak: nothing was chosen on them. */
const R = rnd(101), pick = (l) => l[Math.floor(R() * l.length)], many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(''), P = (fill, body) => svg(1000, 1414, `<rect width="1000" height="1414" fill="${fill}"/>${body}`);
const FRESH = {
  f01_title: P('#ffffff', say(70, 420, 260, 'OPEN', '#c2261d', 'Impact') + say(70, 690, 260, 'DAYS', '#c2261d', 'Impact') + say(70, 1300, 40, 'saturday and sunday, from ten', '#222')),
  f02_portrait: P('#f7f3ea', '<g fill="none" stroke="#222" stroke-width="7"><path d="M300 620c-30-280 130-400 230-400s250 130 220 400c-20 180-120 300-220 300s-210-120-230-300z"/><path d="M390 560q55-50 110 0M560 560q55-50 110 0M530 580l-30 130h60M430 790q100 70 200 0"/><path d="M280 500c-60-300 180-420 290-400s270 130 200 420M420 920v140c-180 30-300 90-330 354M640 920v140c180 30 260 90 290 354"/></g>'),
  f03_gradient: svg(1000, 1414, '<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a5c"/><stop offset=".55" stop-color="#e9875b"/><stop offset="1" stop-color="#2a1c33"/></linearGradient></defs><rect width="1000" height="1414" fill="url(#a)"/><circle cx="690" cy="690" r="95" fill="#ffe2a8"/><path d="M0 980l180-130 150 90 220-210 190 170 260-120v634H0z" fill="#241a33"/>'),
  f04_diagram: P('#ffffff', many(12, (i) => `<rect x="${80 + (i % 3) * 300}" y="${160 + Math.floor(i / 3) * 290}" width="220" height="130" fill="${pick(['#dfeaf7', '#f9e6c8', '#e2f2df'])}" stroke="#333" stroke-width="4"/>${say(100 + (i % 3) * 300, 235 + Math.floor(i / 3) * 290, 34, pick(WORDS) + ' ' + pick(WORDS).slice(0, 4))}`) + many(8, (i) => `<path d="M${300 + (i % 2) * 300} ${225 + Math.floor(i / 2) * 290}h80" stroke="#333" stroke-width="5"/>`)),
  f05_map: P('#f2efe6', many(46, () => `<path d="M${R() * 1000} ${R() * 1414}L${R() * 1000} ${R() * 1414}" stroke="${pick(['#c9a24b', '#8d8d86', '#ffffff', '#6f9ec4'])}" stroke-width="${4 + R() * 16}"/>`) + many(18, () => say(R() * 800, 60 + R() * 1300, 30, pick(WORDS), '#333'))),
  f06_article: P('#fdfdfb', say(80, 190, 110, 'The night', '#111', 'Georgia') + say(80, 310, 110, 'of the kiln', '#111', 'Georgia') + `<rect x="80" y="380" width="840" height="420" fill="#9a5b3c"/><circle cx="360" cy="590" r="140" fill="#2d2a33"/><path d="M560 760l150-310 130 310z" fill="#e9c46a"/>` + lines(R, 80, 870, 400, 15, 24, 34) + lines(R, 520, 870, 400, 15, 24, 34)),
  f07_logo: P('#ffffff', '<path d="M500 420l230 400H270z" fill="#111"/><circle cx="500" cy="700" r="70" fill="#fff"/>' + say(330, 980, 90, 'triode', '#111', 'Arial', 'font-weight="700"')),
  f08_collage: P('#20242c', many(60, () => `<rect x="${R() * 900}" y="${R() * 1300}" width="${40 + R() * 200}" height="${30 + R() * 160}" fill="hsl(${R() * 360} 65% ${35 + R() * 40}%)" transform="rotate(${R() * 90} 500 700)"/>`)),
  f09_pale: P('#efece4', many(40, () => `<rect x="${R() * 900}" y="${R() * 1300}" width="${50 + R() * 190}" height="${30 + R() * 150}" fill="hsl(${R() * 60} 18% ${80 + R() * 9}%)"/>`) + say(70, 700, 150, 'quiet', '#d6d0c2', 'Georgia')),
  f10_type: P('#ffdf2b', ['RISO', 'PRINT', 'CLUB', 'THURS', 'DAYS'].map((t, i) => say(40, 270 + i * 230, 260, t, '#0b2d8a', 'Arial', 'font-weight="700"')).join('')),
  f11_photo: P('#8aa0a8', many(900, () => { const x = R() * 1000, y = R() * 1414; return `<circle cx="${x}" cy="${y}" r="${10 + R() * 34}" fill="hsl(${90 + 60 * y / 1414} ${15 + R() * 25}% ${18 + 45 * (1 - y / 1414) + R() * 14}%)"/>`; })),
  f12_form: P('#ffffff', say(80, 130, 52, 'Registration', '#111', 'Arial', 'font-weight="700"') + many(14, (i) => say(80, 230 + i * 82, 28, `${pick(WORDS)} ${pick(WORDS)}`, '#333') + `<rect x="420" y="${196 + i * 82}" width="500" height="48" fill="none" stroke="#555" stroke-width="3"/>`)),
};
export default async ([out, set]) => {
  fs.mkdirSync(out, { recursive: true }); const sizes = {};
  for (const [name, text] of Object.entries(set === 'fresh' ? FRESH : ART)) {
    const im = new Image(); im.src = `data:image/svg+xml;base64,${Buffer.from(text).toString('base64')}`; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    fs.writeFileSync(`${out}/${name}.rgba`, Buffer.from(g.getImageData(0, 0, c.width, c.height).data.buffer)); fs.writeFileSync(`${out}/${name}.png`, Buffer.from(c.toDataURL().split(',')[1], 'base64')); sizes[name] = [c.width, c.height];
  }
  // The copies the box keeps: 640 points at most, smoothed, on white, a JPEG of 0.85.
  fs.mkdirSync(`${out}_kept`, { recursive: true }); const small = {}; for (const name of Object.keys(sizes)) { const [w, h] = sizes[name], k = Math.min(1, 640 / Math.max(w, h)), c = new OffscreenCanvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d'), im = await createImageBitmap(new Blob([fs.readFileSync(`${out}/${name}.png`)])); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); g.drawImage(await createImageBitmap(await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 })), 0, 0); fs.writeFileSync(`${out}_kept/${name}.rgba`, Buffer.from(g.getImageData(0, 0, c.width, c.height).data.buffer)); small[name] = [c.width, c.height]; } fs.writeFileSync(`${out}_kept/art.json`, JSON.stringify(small));
  fs.writeFileSync(`${out}/art.json`, JSON.stringify(sizes)); console.log(Object.keys(sizes).join(' '));
};
