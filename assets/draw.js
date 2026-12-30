/* The drawing engine: turns plain boxes, rules, letters and pictures into pencil lines.
   Any element with data-drawn gets a wobbly SVG drawing laid behind it.
     data-drawn = box | rule | vrule | ring | loop | name | art
     data-art   = which picture (see ART below)
     data-fill  = solid | paper (box only)
     data-color = blue | red | locked (default is graphite)
   Same seed = same wobble, so a line looks the same on every visit. */

const FPS = 12;      // photos a second: the lines move in stop motion
const PAD = 16;      // room round each element for lines that run past it
const calm = matchMedia("(prefers-reduced-motion: reduce)");

function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* Joins points into one smooth path. */
function smooth(p) {
  const f = (n) => n.toFixed(1);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    d += ` Q${f(p[i][0])} ${f(p[i][1])} ${f((p[i][0] + p[i + 1][0]) / 2)} ${f((p[i][1] + p[i + 1][1]) / 2)}`;
  }
  const e = p[p.length - 1];
  return `${d} L${f(e[0])} ${f(e[1])}`;
}
/* A hand-drawn straight line. "amp" is how far it may drift sideways. */
function lineD(x1, y1, x2, y2, seed, amp, step = 36) {
  const rand = makeRandom(seed), len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const n = Math.max(2, Math.round(len / step)), nx = -(y2 - y1) / len, ny = (x2 - x1) / len, pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, off = (rand() - .5) * 2 * amp * (i === 0 || i === n ? .4 : 1);
    pts.push([x1 + (x2 - x1) * t + nx * off, y1 + (y2 - y1) * t + ny * off]);
  }
  return smooth(pts);
}
/* An oval drawn slightly more than once round, so the ends overlap. */
function ovalD(cx, cy, rx, ry, seed, amp, from = -Math.PI / 2, sweep = Math.PI * 2.08) {
  const rand = makeRandom(seed), pts = [];
  for (let i = 0; i <= 26; i++) {
    const a = from + sweep * i / 26, r = (rand() - .5) * 2 * amp;
    pts.push([cx + Math.cos(a) * (rx + r), cy + Math.sin(a) * (ry + r)]);
  }
  return smooth(pts);
}
/* One line of a drawing: the main pass, and a faint thin second pass. */
function pen(d, c, w, o = 1, ghost) {
  const p = (path, wt, op, g) => `<path class="${c}${g ? " ghost" : ""}" pathLength="1" d="${path}" stroke-width="${wt.toFixed(2)}"${op < 1 ? ` stroke-opacity="${op}"` : ""}/>`;
  return p(d, w, o) + (ghost ? p(ghost, w * .55, .45 * o, true) : "");
}

/* ---------- Pictures, on a grid 120 wide and 90 tall ---------- */
function sketchbook(seed) {
  let n = 0;
  const s = () => seed + ++n;
  const line = (x1, y1, x2, y2, c = "g", w = 1.7, o = 1) =>
    pen(lineD(x1, y1, x2, y2, s(), .5, 26), c, w, o, lineD(x1, y1, x2, y2, s(), .8, 26));
  /* A side that runs a little past both corners. */
  const side = (a, b, ...r) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(1.8, L * .07) / L, dx = (b[0] - a[0]) * k, dy = (b[1] - a[1]) * k;
    return line(a[0] - dx, a[1] - dy, b[0] + dx, b[1] + dy, ...r);
  };
  const poly = (pts, ...r) => pts.map((p, i) => side(p, pts[(i + 1) % pts.length], ...r)).join("");
  const box = (x, y, w, h, ...r) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], ...r);
  const oval = (x, y, rx, ry, c = "g", w = 1.7, o = 1) => pen(ovalD(x, y, rx, ry, s(), .35), c, w, o);
  const arc = (x, y, rx, ry, a, b, c = "g", w = 1.7, o = 1) => pen(ovalD(x, y, rx, ry, s(), .2, a, b - a), c, w, o);
  const curve = (pts, c = "g", w = 1.7, o = 1) => pen(smooth(pts), c, w, o);
  const bezier = (a, b, c, d) => Array.from({ length: 21 }, (_, i) => {
    const t = i / 20, u = 1 - t;
    return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
  });
  const dashes = (pts, c, w) => pts.slice(1).map((p, i) => i % 2 ? "" : curve([pts[i], p], c, w)).join("");
  return { line, side, poly, box, oval, arc, curve, bezier, dashes };
}

const ART = {
  /* A wide screen, and the timeline it is cut on. */
  "long-form": (k) =>
    k.box(14, 6, 92, 54) +
    k.curve([[16, 52], [30, 38], [40, 26], [50, 36], [58, 46]]) + k.curve([[52, 40], [64, 32], [74, 24], [88, 38], [104, 50]]) +
    k.oval(86, 17, 5, 5) +
    k.box(14, 70, 92, 13) + k.line(38, 70, 38, 83) + k.line(66, 70, 66, 83) + k.line(90, 70, 90, 83) +
    k.poly([[47, 63], [55, 63], [51, 68]], "b", 2.2) + k.line(51, 68, 51, 87, "b", 2.2),
  /* A phone, captions, and the swipe to the next video. */
  "short-form": (k) =>
    k.box(36, 4, 44, 82) + k.line(53, 9, 63, 9) + k.poly([[52, 28], [67, 37], [52, 46]]) +
    k.line(43, 63, 73, 63) + k.line(43, 70, 65, 70) + k.line(43, 77, 57, 77) +
    k.line(98, 68, 98, 24, "b", 2.2) + k.line(98, 24, 91, 33, "b", 2.2) + k.line(98, 24, 105, 33, "b", 2.2),
  /* Shapes changing as they travel along a path with handles. */
  "motion-graphics": (k) =>
    k.curve(k.bezier([18, 68], [38, -8], [74, 104], [102, 22]), "b", 2.2) +
    k.line(18, 68, 32, 18, "b", 1.1) + k.line(102, 22, 86, 72, "b", 1.1) + k.box(30, 13, 4, 4, "b", 1.3) + k.box(84, 72, 4, 4, "b", 1.3) +
    k.box(8, 58, 20, 20) + k.oval(60, 46, 12, 12) + k.poly([[102, 6], [115, 30], [89, 30]]),
  /* A bouncing ball: the path in blue, earlier positions left faint. */
  animation: (k) =>
    k.line(4, 82, 116, 82) +
    k.dashes(k.bezier([12, 24], [22, 34], [30, 52], [35, 70]), "b", 2) +
    k.dashes(k.bezier([39, 70], [48, 6], [84, -8], [98, 62]), "b", 2) +
    k.oval(10, 15, 8, 8, "g", 1.2, .45) + k.oval(37, 76, 12, 5.4, "g", 1.4, .75) + k.oval(69, 21, 8, 8, "g", 1.2, .6) +
    k.oval(98, 73, 9, 9, "g", 2) + k.arc(98, 73, 9, 3.4, 0, Math.PI, "g", 1.4),
  /* Headphones with a sound wave between the cups. */
  "sound-design": (k) =>
    k.arc(60, 46, 40, 38, Math.PI, Math.PI * 2) + k.arc(60, 46, 34, 32, Math.PI, Math.PI * 2) +
    k.box(14, 46, 14, 32) + k.box(92, 46, 14, 32) + k.line(28, 51, 32, 51) + k.line(32, 51, 32, 73) + k.line(32, 73, 28, 73) +
    k.line(92, 51, 88, 51) + k.line(88, 51, 88, 73) + k.line(88, 73, 92, 73) +
    [5, 11, 19, 9, 15, 7, 3].map((h, i) => k.line(42 + i * 6, 62 - h, 42 + i * 6, 62 + h, "b", 2.2)).join(""),
  /* A pencil at the end of the line it has just drawn. */
  pencil: (k) => {
    const T = [58, 78], u = [.55, -.835], n = [.835, .55], at = (d, r) => [T[0] + u[0] * d + n[0] * r, T[1] + u[1] * d + n[1] * r];
    const across = (d) => k.curve([at(d, -5), at(d + 1.6, 0), at(d, 5)]);
    return k.curve([[4, 70], [14, 58], [20, 66], [24, 78], [32, 74], [38, 62], [45, 66], [49, 78], [58, 78]], "b", 2.4) +
      k.side(at(14, -5), at(88, -5)) + k.side(at(14, 5), at(88, 5)) + k.side(at(14, -5), T) + k.side(at(14, 5), T) +
      across(14) + across(74) + across(79) + across(88) + k.line(...at(4.5, -1.6), ...at(4.5, 1.6));
  },
};

/* ---------- The big name: the outline of each letter, as strokes (x, y, x, y ...) ---------- */
const NAME = { w: 3120, h: 668, x: 172, letters: [[[[0,668,0,0],[0,0,514,0],[514,0,514,139],[514,139,158,139],[158,139,158,255],[158,255,375,255],[375,255,375,394],[375,394,158,394],[158,394,158,529],[158,529,514,529],[514,529,514,668],[514,668,0,668]]],[[[916,240,916,0],[916,0,1068,0],[1068,0,1068,474,1069,514,1072,562,1077,614,1085,668],[1085,668,940,668],[940,668,920,601],[920,601,886,638,848,662,806,676,765,680,724,676,686,666,652,648,621,624,595,593,574,556,558,514,549,468,546,416,549,365,558,318,574,278,595,242,621,213,652,189,686,172,724,161,765,158,806,163,849,178,887,204,916,240]],[[814,562,855,554,890,529,909,502,919,465,923,419,919,373,909,337,890,310,855,284,814,276,772,285,736,312,712,356,704,416,712,477,736,524,772,552,814,562]]],[[[1154,172,1306,172],[1306,172,1306,449,1311,506,1326,540],[1326,540,1351,556,1384,562,1423,554,1450,532],[1450,532,1465,492,1470,433,1470,172],[1470,172,1623,172],[1623,172,1623,668],[1623,668,1491,668],[1491,668,1470,598],[1470,598,1445,631,1416,658,1377,674,1326,680,1267,674,1222,656,1190,625,1170,584,1161,550,1156,512,1154,470,1154,172]]],[[[2013,358,2009,313,1996,283],[1996,283,1971,266,1930,261,1901,265,1876,276,1856,294,1844,320],[1844,320,1716,274],[1716,274,1736,243,1764,215,1800,191,1841,173,1889,162,1943,158,1993,161,2037,170,2074,184,2106,205,2131,233,2149,268,2159,313,2163,365,2163,474,2164,507,2165,543,2168,579,2171,613,2175,643,2180,668],[2180,668,2039,668],[2039,668,2021,608],[2021,608,1989,641,1950,664,1905,676,1855,680,1810,676,1769,662,1734,640,1707,612,1690,576,1684,534,1695,479,1726,437,1758,415,1797,397,1843,383,1881,375,1922,368,1966,362,2013,358]],[[1986,552,2008,517,2016,460,2016,448],[2016,448,1967,454,1924,461,1889,470,1853,490,1841,523],[1841,523,1846,545,1861,562,1884,572,1911,576,1952,570,1986,552]]],[[[2249,668,2249,172],[2249,172,2369,172],[2369,172,2396,263],[2396,263,2423,212,2459,179,2503,162,2556,158],[2556,158,2556,310],[2556,310,2545,308,2535,308,2526,307,2515,307,2466,314,2430,333,2408,367,2401,418,2401,668],[2401,668,2249,668]]],[[[2951,240,2951,0],[2951,0,3103,0],[3103,0,3103,474,3104,514,3106,562,3112,614,3120,668],[3120,668,2975,668],[2975,668,2955,601],[2955,601,2921,638,2882,662,2841,676,2800,680,2759,676,2721,666,2686,648,2656,624,2630,593,2609,556,2593,514,2584,468,2581,416,2584,365,2593,318,2609,278,2630,242,2656,213,2686,189,2721,172,2759,161,2800,158,2842,163,2884,178,2922,204,2951,240]],[[2849,562,2890,554,2926,529,2944,502,2954,465,2958,419,2954,373,2944,337,2926,310,2890,284,2849,276,2807,285,2772,312,2747,356,2739,416,2747,477,2772,524,2807,552,2849,562]]]] };

function drawName(w, seed) {
  const k = w / NAME.w, big = Math.max(1.5, w / 380), rnd = makeRandom(seed);
  const at = (s, i) => [s[i] * k, s[i + 1] * k];
  let defs = "", out = "";
  /* Construction lines first, in blue. */
  [0, NAME.x, NAME.h].forEach((y, i) => { out += pen(lineD(-10, y * k, w + 10, y * k, seed + i, 1), "b guide", Math.max(1.1, big * .5), .9); });
  NAME.letters.forEach((letter, li) => {
    let clip = "", ink = "", x0 = 1e9, x1 = 0, y0 = 1e9;
    letter.forEach((contour, ci) => {
      contour.forEach((s, si) => {
        const pts = [];
        for (let i = 0; i < s.length; i += 2) pts.push(at(s, i));
        clip += pts.map((p, i) => `${i || si ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("") + (si === contour.length - 1 ? "Z" : "");
        pts.forEach((p) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); });
        const id = seed + li * 97 + ci * 31 + si;
        if (pts.length === 2) {
          const [a, b] = pts, L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = Math.min(big * 2.2, L * .12) / L;
          const e = [a[0] - (b[0] - a[0]) * o, a[1] - (b[1] - a[1]) * o, b[0] + (b[0] - a[0]) * o, b[1] + (b[1] - a[1]) * o];
          ink += pen(lineD(...e, id, big * .45), "g", big, 1, lineD(...e, id + 500, big * .9));
        } else {
          const j = (amp) => pts.map((p) => [p[0] + (rnd() - .5) * amp, p[1] + (rnd() - .5) * amp]);
          ink += pen(smooth(j(big * .7)), "g", big, 1, smooth(j(big * 1.6)));
        }
      });
    });
    /* Then the shading: slanted strokes kept inside the letter. */
    const H = NAME.h * k + 4, gap = big * 2.05, lean = H * .5;
    let hatch = "", n = 0;
    for (let x = x0 - 4; x < x1 + lean; x += gap * (.8 + rnd() * .4)) {
      hatch += pen(lineD(x, y0 - 4, x - lean, H, seed + li * 211 + n++, big * .7, 60), "g hatch", big * (1.3 + rnd() * .6), .92);
    }
    defs += `<clipPath id="n${li}"><path clip-rule="evenodd" d="${clip}"/></clipPath>`;
    out += `<g data-letter="${li}">${ink}<g clip-path="url(#n${li})">${hatch}</g></g>`;
  });
  return `<defs>${defs}</defs>${out}`;
}

/* ---------- Draw one element ---------- */
function layer(el, cls) {
  let svg = el.querySelector(`:scope > svg.${cls}`);
  if (!svg) {
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", cls);
    svg.setAttribute("aria-hidden", "true");
    el.prepend(svg);
  }
  return svg;
}
let count = 0;
function draw(el, wobble = 0) {
  const w = el.offsetWidth, h = el.offsetHeight, kind = el.dataset.drawn;
  if (w < 3 || h < 3) return;
  el.drawnAt = `${w}x${h}`;
  el.drawnId ??= ++count;
  const seed = hash((el.dataset.art || kind) + el.drawnId) + wobble * 9001;
  const c = (el.dataset.color || "g")[0], wt = Number(el.dataset.weight || 1.6), amp = Math.min(.9, .35 + Math.min(w, h) / 30);
  let ink = "", fill = "", grain = 1, scale = 1;
  const two = (a, b, over = 3) => {
    const f = (s, m) => lineD(...a, ...b, s, amp * m);
    return pen(f(seed + hash(a + "," + b) % 999, 1), c, wt, 1, f(seed + 500 + hash(a + "," + b) % 999, 1.3));
  };
  if (kind === "box") {
    ink = two([-3, 0], [w + 3, 0]) + two([w, -3], [w, h + 3]) + two([w + 3, h], [-3, h]) + two([0, h + 3], [0, -3]);
    if (el.dataset.fill) {
      const r = makeRandom(seed + 77), j = () => (r() - .5) * 2.2;
      fill = `<path class="fill-${el.dataset.fill}" d="M${j()} ${j()}L${w + j()} ${j()}L${w + j()} ${h + j()}L${j()} ${h + j()}Z"/>`;
    }
    /* No video yet: the crossed-out panel of a storyboard. */
    if ("cross" in el.dataset) ink += two([0, 0], [w, h]) + two([w, 0], [0, h]);
  } else if (kind === "rule") ink = two([0, h / 2], [w, h / 2]);
  else if (kind === "vrule") ink = w > h ? two([0, h / 2], [w, h / 2]) : two([w / 2, 0], [w / 2, h]);
  else if (kind === "ring") ink = pen(ovalD(w / 2, h / 2, w / 2, h / 2, seed, 1), c, wt, 1, ovalD(w / 2, h / 2, w / 2 + 1, h / 2 + 1, seed + 500, 1.6, 1));
  else if (kind === "loop") ink = pen(ovalD(w / 2, h / 2, w / 2 + 10, h / 2 - 1, seed, 1.2, -2.2, Math.PI * 2.2), c, wt + .3);
  else if (kind === "name") { ink = drawName(w, seed); grain = Math.max(1, w / 700); }
  else if (kind === "art") { ink = ART[el.dataset.art](sketchbook(seed)); scale = w / 120; grain = Math.max(.8, scale); }

  if (fill) {
    const under = layer(el, "fill");
    under.setAttribute("viewBox", `0 0 ${w} ${h}`);
    under.innerHTML = fill;
  }
  const svg = layer(el, "ink");
  svg.setAttribute("viewBox", [-PAD, -PAD, w + PAD * 2, h + PAD * 2].map((v) => v / scale).join(" "));
  svg.style.cssText = `left:${-PAD}px;top:${-PAD}px;width:${w + PAD * 2}px;height:${h + PAD * 2}px;--grain:${200 * grain}px`;
  svg.innerHTML = ink;
}

/* ---------- Drawing it on, line by line ---------- */
function play(el) {
  if (calm.matches) return;
  const kind = el.dataset.drawn, svg = el.querySelector(":scope > svg.ink");
  if (!svg) return;
  const stroke = (p, at, secs) => {
    const n = Math.max(2, Math.round(secs * FPS)), dash = "1 1.3";
    p.animate(
      [{ strokeDasharray: dash, strokeDashoffset: 1, opacity: 0 }, { strokeDasharray: dash, strokeDashoffset: 1 - 1 / n, opacity: 1, offset: 1 / n }, { strokeDasharray: dash, strokeDashoffset: 0, opacity: 1 }],
      { delay: Math.round(at * FPS) / FPS * 1000, duration: n / FPS * 1000, easing: `steps(${n}, end)`, fill: "backwards" });
  };
  if (kind === "name") {
    svg.querySelectorAll(".guide").forEach((p, i) => stroke(p, i * .12, .4));
    svg.querySelectorAll("[data-letter]").forEach((g, i) => {
      const lines = g.querySelectorAll(":scope > path"), hatch = g.querySelectorAll(".hatch"), at = .4 + i * .14;
      lines.forEach((p, j) => stroke(p, at + j / lines.length * .5, .3));
      hatch.forEach((p, j) => stroke(p, at + .55 + j / hatch.length * .55, .25));
    });
    return;
  }
  const paths = svg.querySelectorAll("path"), art = kind === "art";
  const main = svg.querySelectorAll("path:not(.ghost)").length;
  const gap = art ? Math.min(.09, 1.4 / main) : .09;
  let i = -1;
  paths.forEach((p) => { if (!p.classList.contains("ghost")) i++; stroke(p, i * gap, art ? .3 : kind === "box" ? .25 : .5); });
}

/* A line that is being looked at trembles, like frames drawn one after another. */
function tremble(host) {
  const els = [host, ...host.querySelectorAll("[data-drawn]")].filter((e) => e.dataset.drawn && e.dataset.drawn !== "name");
  let timer = 0, n = 0;
  const start = () => {
    if (calm.matches || timer) return;
    timer = setInterval(() => { n = (n + 1) % 3; els.forEach((e) => e.isConnected && draw(e, n)); }, 1500 / FPS);
  };
  const stop = () => { clearInterval(timer); timer = 0; els.forEach((e) => e.isConnected && draw(e)); };
  host.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && start());
  host.addEventListener("pointerleave", stop);
}

const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  seen.unobserve(e.target);
  e.target.classList.add("on");
  play(e.target);
}), { rootMargin: "0px 0px -5% 0px" });
const sizes = new ResizeObserver((entries) => entries.forEach(({ target: t }) => {
  if (t.drawnAt !== `${t.offsetWidth}x${t.offsetHeight}`) draw(t);
}));

document.fonts.ready.then(() => {
  document.querySelectorAll("[data-drawn]").forEach((el) => { draw(el); sizes.observe(el); seen.observe(el); });
  document.querySelectorAll(".button, .frame, .worklist a").forEach(tremble);
});
