/* ============================================================
   FOLIO — twelve works drawn in code
   Every piece is a small program that renders SVG at runtime.
   ============================================================ */

"use strict";

/* ---------- Seeded random (mulberry32) so pieces are stable ---------- */

function rng(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Palette helpers ---------- */

const PALETTES = [
  ["#e0a458", "#c97b4a", "#8fb1c2", "#dcd2c0"],
  ["#7fd1ae", "#f2e9dc", "#e06d53", "#3e5c76"],
  ["#f4f1ea", "#222230", "#8f6ed5", "#57b8a2"],
  ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff"],
];

const S = 400; // artwork viewBox size (square)

function svgWrap(inner, bg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" role="img">` +
    `<rect width="${S}" height="${S}" fill="${bg || "#17171c"}"/>${inner}</svg>`;
}

/* ---------- The twelve generators ---------- */

const GENERATORS = [
  {
    title: "Concentric",
    year: 2026,
    desc: "Rings offset by a drifting centre — one seed, four hundred points of orbit.",
    draw(rand) {
      let out = "";
      const cx = 160 + rand() * 80, cy = 160 + rand() * 80;
      for (let i = 1; i <= 22; i++) {
        out += `<circle cx="${cx}" cy="${cy}" r="${i * 9}" fill="none" stroke="${PALETTES[0][i % 4]}" stroke-width="1.4" opacity="${1 - i / 30}"/>`;
      }
      return svgWrap(out);
    },
  },
  {
    title: "Recursion No. 3",
    year: 2026,
    desc: "Squares inside squares until the depth runs out.",
    draw(rand) {
      let out = "";
      function split(x, y, s, d) {
        if (d === 0 || s < 14) return;
        const c = PALETTES[1][d % 4];
        out += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="none" stroke="${c}" stroke-width="1.2"/>`;
        const cut = s * (0.3 + rand() * 0.4);
        if (rand() > 0.5) { split(x, y, cut, d - 1); split(x + cut, y, s - cut, d - 1); }
        else { split(x, y, s, d - 1); }
      }
      split(20, 20, S - 40, 6);
      return svgWrap(out);
    },
  },
  {
    title: "Sine Field",
    year: 2025,
    desc: "A grid of dashes bent by overlapping sine waves.",
    draw(rand) {
      let out = "";
      const p1 = rand() * 6.28, p2 = rand() * 6.28;
      for (let y = 30; y < S; y += 24) {
        for (let x = 30; x < S; x += 24) {
          const a = Math.sin(x / 45 + p1) + Math.cos(y / 60 + p2);
          const len = 8 + a * 4;
          out += `<line x1="${x - len}" y1="${y}" x2="${x + len}" y2="${y}" stroke="${PALETTES[2][Math.abs(Math.round(a)) % 4]}" stroke-width="2" stroke-linecap="round" opacity="0.85"/>`;
        }
      }
      return svgWrap(out, "#101014");
    },
  },
  {
    title: "Half-tone Bloom",
    year: 2025,
    desc: "Polar dots whose radius swells with a petal function.",
    draw(rand) {
      let out = "";
      const k = 3 + Math.floor(rand() * 5);
      for (let ring = 1; ring <= 9; ring++) {
        const count = ring * 8;
        for (let i = 0; i < count; i++) {
          const t = (i / count) * Math.PI * 2;
          const r = ring * 20 + Math.sin(t * k) * 14;
          const x = S / 2 + Math.cos(t) * r, y = S / 2 + Math.sin(t) * r;
          out += `<circle cx="${x}" cy="${y}" r="${1.5 + rand() * 3}" fill="${PALETTES[0][ring % 4]}" opacity="0.9"/>`;
        }
      }
      return svgWrap(out);
    },
  },
  {
    title: "Fault Lines",
    year: 2024,
    desc: "A plane shattered by recursive straight-line cuts.",
    draw(rand) {
      let out = "";
      for (let i = 0; i < 26; i++) {
        const x1 = rand() * S, y1 = rand() * S;
        const ang = rand() * Math.PI * 2, len = 60 + rand() * 220;
        out += `<line x1="${x1}" y1="${y1}" x2="${x1 + Math.cos(ang) * len}" y2="${y1 + Math.sin(ang) * len}" stroke="${PALETTES[1][i % 4]}" stroke-width="${0.6 + rand() * 2.2}"/>`;
      }
      return svgWrap(out, "#131318");
    },
  },
  {
    title: "Packing",
    year: 2024,
    desc: "Circles scattered until they refuse to overlap.",
    draw(rand) {
      const pts = [];
      let out = "";
      for (let attempt = 0; attempt < 900 && pts.length < 60; attempt++) {
        const r = 6 + rand() * 26;
        const x = r + rand() * (S - 2 * r), y = r + rand() * (S - 2 * r);
        if (pts.every(p => Math.hypot(p.x - x, p.y - y) > p.r + r + 3)) {
          pts.push({ x, y, r });
          out += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${PALETTES[2][pts.length % 4]}" stroke-width="1.6"/>`;
        }
      }
      return svgWrap(out);
    },
  },
  {
    title: "Terra",
    year: 2023,
    desc: "Contour lines from a sum of sines — a landscape that exists nowhere.",
    draw(rand) {
      let out = "";
      const f1 = 1 + rand() * 3, f2 = 1 + rand() * 3;
      for (let level = 0; level < 16; level++) {
        const pts = [];
        for (let x = 0; x <= S; x += 8) {
          const y = 40 + level * 22 + Math.sin(x / 50 * f1 + level * 0.7) * 14 + Math.cos(x / 33 * f2) * 8;
          pts.push(`${x},${y.toFixed(1)}`);
        }
        out += `<polyline points="${pts.join(" ")}" fill="none" stroke="${PALETTES[3][level % 4]}" stroke-width="1.3" opacity="0.8"/>`;
      }
      return svgWrap(out, "#12121a");
    },
  },
  {
    title: "Weave",
    year: 2023,
    desc: "Two combs of horizontal and vertical threads, interlaced.",
    draw(rand) {
      let out = "";
      const off = rand() * 10;
      for (let i = 0; i < 14; i++) {
        const p = 20 + i * ((S - 40) / 13);
        out += `<line x1="${p}" y1="16" x2="${p + (rand() - 0.5) * off * 4}" y2="${S - 16}" stroke="${PALETTES[0][i % 4]}" stroke-width="7" opacity="0.75"/>`;
        out += `<line x1="16" y1="${p}" x2="${S - 16}" y2="${p + (rand() - 0.5) * off * 4}" stroke="${PALETTES[2][i % 4]}" stroke-width="7" opacity="0.75"/>`;
      }
      return svgWrap(out);
    },
  },
  {
    title: "Drift",
    year: 2022,
    desc: "A flow field of short strokes following an invisible river.",
    draw(rand) {
      let out = "";
      const p = rand() * 6.28;
      for (let y = 16; y < S; y += 14) {
        for (let x = 16; x < S; x += 14) {
          const a = Math.sin((x + p * 40) / 70) * 2.2 + Math.cos(y / 90) * 1.6;
          const len = 6;
          out += `<line x1="${x}" y1="${y}" x2="${x + Math.cos(a) * len}" y2="${y + Math.sin(a) * len}" stroke="#c8c3b8" stroke-width="1.3" opacity="0.7"/>`;
        }
      }
      return svgWrap(out, "#191922");
    },
  },
  {
    title: "Quadrature",
    year: 2022,
    desc: "A grid of squares, each rotated by its distance from centre.",
    draw(rand) {
      let out = "";
      const cell = 40;
      for (let gy = 0; gy < S / cell; gy++) {
        for (let gx = 0; gx < S / cell; gx++) {
          const cx = gx * cell + cell / 2, cy = gy * cell + cell / 2;
          const d = Math.hypot(cx - S / 2, cy - S / 2) / (S / 2);
          const size = (cell / 2.6) * (1.3 - d * 0.7);
          if (size <= 1) continue;
          out += `<rect x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" fill="none" stroke="${PALETTES[1][(gx + gy) % 4]}" stroke-width="1.4" transform="rotate(${(d * 90).toFixed(1)} ${cx} ${cy})"/>`;
        }
      }
      return svgWrap(out);
    },
  },
  {
    title: "Static Bloom",
    year: 2021,
    desc: "Random points weighted toward the centre, like noise learning to behave.",
    draw(rand) {
      let out = "";
      for (let i = 0; i < 700; i++) {
        const t = rand() * Math.PI * 2;
        const r = Math.pow(rand(), 0.5) * 180;
        const x = S / 2 + Math.cos(t) * r, y = S / 2 + Math.sin(t) * r;
        out += `<circle cx="${x}" cy="${y}" r="${rand() * 1.8 + 0.4}" fill="${PALETTES[3][i % 4]}" opacity="${0.35 + rand() * 0.6}"/>`;
      }
      return svgWrap(out, "#0f0f14");
    },
  },
  {
    title: "Bridge",
    year: 2021,
    desc: "Arcs suspended from a line, load-bearing and imaginary.",
    draw(rand) {
      let out = "";
      const n = 7;
      for (let i = 0; i < n; i++) {
        const x1 = 30 + i * ((S - 60) / n);
        const x2 = x1 + (S - 60) / n;
        const h = 40 + rand() * 200;
        out += `<path d="M ${x1} ${S - 40} Q ${(x1 + x2) / 2} ${S - 40 - h} ${x2} ${S - 40}" fill="none" stroke="${PALETTES[2][i % 4]}" stroke-width="2"/>`;
        out += `<line x1="${x1}" y1="${S - 40}" x2="${x2}" y2="${S - 40}" stroke="#6b675f" stroke-width="2"/>`;
      }
      out += `<line x1="20" y1="40" x2="${S - 20}" y2="40" stroke="#e8e6e1" stroke-width="1.6"/>`;
      return svgWrap(out);
    },
  },
];

/* Deterministic seed per work so each render is identical */
GENERATORS.forEach((w, i) => { w.seed = 1234 + i * 777; });

function renderWork(work) {
  // fresh RNG seeded per piece (draw() may consume extra values between renders)
  return work.draw(rng(work.seed));
}

/* ---------- Build the grid & filters ---------- */

const gridEl = document.getElementById("grid");
const filtersEl = document.getElementById("filters");
let activeYear = "all";

function buildCards() {
  GENERATORS.forEach((w, i) => {
    const card = document.createElement("button");
    card.className = "work-card";
    card.dataset.index = i;
    card.dataset.year = w.year;
    card.setAttribute("aria-label", `Open ${w.title}, ${w.year}`);
    card.innerHTML = renderWork(w) +
      `<span class="work-meta"><span class="work-title">${w.title}</span>` +
      `<span class="work-year">${w.year}</span></span>`;
    card.addEventListener("click", () => openLightbox(i));
    gridEl.appendChild(card);
  });
}

function buildFilters() {
  const years = [...new Set(GENERATORS.map(w => w.year))].sort((a, b) => b - a);
  const mkBtn = (label, year) => {
    const b = document.createElement("button");
    b.className = "filter-btn" + (year === activeYear ? " active" : "");
    b.textContent = label;
    b.addEventListener("click", () => setFilter(year));
    filtersEl.appendChild(b);
  };
  mkBtn("All", "all");
  years.forEach(y => mkBtn(String(y), y));
}

function setFilter(year) {
  activeYear = year;
  [...filtersEl.children].forEach((b, idx) => {
    b.classList.toggle("active", b.textContent === (year === "all" ? "All" : String(year)));
  });
  [...gridEl.children].forEach(card => {
    const show = year === "all" || Number(card.dataset.year) === Number(year);
    card.style.display = show ? "" : "none";
  });
}

/* Visible works in current filter order, for lightbox navigation */
function visibleIndices() {
  return [...gridEl.children]
    .map(c => Number(c.dataset.index))
    .filter(i => gridEl.children[i].style.display !== "none");
}

/* ---------- Lightbox ---------- */

const lightbox = document.getElementById("lightbox");
const lbArt = document.getElementById("lbArt");
const lbTitle = document.getElementById("lbTitle");
const lbYear = document.getElementById("lbYear");
const lbDesc = document.getElementById("lbDesc");
let current = -1;
let lastFocused = null;

function openLightbox(index) {
  current = index;
  lastFocused = document.activeElement;
  showCurrent();
  lightbox.hidden = false;
  document.body.style.overflow = "hidden";
  document.getElementById("lbClose").focus();
}

function showCurrent() {
  const w = GENERATORS[current];
  lbArt.innerHTML = renderWork(w);
  lbTitle.textContent = w.title;
  lbYear.textContent = w.year;
  lbDesc.textContent = w.desc;
}

function closeLightbox() {
  lightbox.hidden = true;
  document.body.style.overflow = "";
  current = -1;
  if (lastFocused) lastFocused.focus();
}

/* Arrows walk through the works currently visible under the filter */
function step(dir) {
  const vis = visibleIndices();
  if (!vis.length) return;
  const pos = vis.indexOf(current);
  const next = vis[(pos + dir + vis.length) % vis.length];
  current = next;
  showCurrent();
}

document.getElementById("lbClose").addEventListener("click", closeLightbox);
document.getElementById("lbPrev").addEventListener("click", () => step(-1));
document.getElementById("lbNext").addEventListener("click", () => step(1));

lightbox.addEventListener("click", e => {
  if (e.target === lightbox) closeLightbox(); // click outside the figure
});

document.addEventListener("keydown", e => {
  if (lightbox.hidden) return;
  if (e.key === "Escape") closeLightbox();
  else if (e.key === "ArrowRight") step(1);
  else if (e.key === "ArrowLeft") step(-1);
});

/* ---------- Mobile menu ---------- */

const menuToggle = document.getElementById("menuToggle");
const siteNav = document.getElementById("siteNav");

menuToggle.addEventListener("click", () => {
  const open = siteNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
});

// close the menu after picking a link (phone only behaviour)
siteNav.addEventListener("click", e => {
  if (e.target.tagName === "A") {
    siteNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
});

/* ---------- Go ---------- */

buildCards();
buildFilters();