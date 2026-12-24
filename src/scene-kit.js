// ---------------------------------------------------------------------------
// What the header is drawn with: shapes, lights, the wall and the floor.
// A scene is 256 × 90 (x 200 to 456), standing on the floor at y 80.
// ---------------------------------------------------------------------------
// Ids of the gradients and masks: counted again for each scene, so that the same scene always gives the same markup
// (a card lives in its own shadow root, where its ids cannot clash with another's). `prefix` tells its drawings apart.
let idPrefix = "";
let idCount = 0;
export const countIds = (prefix) => {
  idPrefix = prefix;
  idCount = 0;
};
export const nextId = () => `sc-${idPrefix}${++idCount}`;
export const seq = (a, b, step = 1) => {
  const [from, to] = b === undefined ? [0, a] : [a, b];
  return Array.from({ length: Math.max(0, Math.ceil((to - from) / step)) }, (_, i) => from + i * step);
};

// The day or night colours of a scene: called with the two values, it gives the one to use. `t`, `t2` and `hi` are quiet
// tones of the wall, for what must stay behind the subject.
export const scenePalette = ([day, dark, ground, darkGround], night) => {
  const k = (d, n) => (night ? n : d);
  k.n = night;
  k.wall = night ? dark : day;
  k.floor = night ? darkGround : ground;
  k.t = night ? mixHex(k.wall, "#ffffff", 0.075) : mixHex(k.wall, "#40526a", 0.115);
  k.t2 = night ? mixHex(k.wall, "#ffffff", 0.13) : mixHex(k.wall, "#40526a", 0.2);
  k.hi = night ? mixHex(k.wall, "#ffffff", 0.04) : mixHex(k.wall, "#ffffff", 0.55);
  return k;
};
export const mixHex = (a, b, t) => {
  const at = (c, i) => Number.parseInt(c.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, "0")).join("")}`;
};
const greyed = (c, t) => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16));
  const y = Math.round(0.3 * r + 0.59 * g + 0.11 * b).toString(16).padStart(2, "0");
  return mixHex(c, `#${y}${y}${y}`, t);
};

// Pulls every colour of a drawing towards the wall, `m` from 0 (as it is) to 1 (the wall).
export const muted = (k, svg, m = k(0.56, 0.6)) =>
  svg.replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi, (c) => {
    const full = c.length === 4 ? `#${[...c.slice(1)].map((x) => x + x).join("")}` : c;
    return full === "#000000" ? full : mixHex(greyed(full, 0.42), k.wall, m);
  });

// Shapes, as markup.
export const rectSvg = (x, y, w, h, f, rx = 0, e = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${rx ? ` rx="${rx}"` : ""} ${e}/>`;

// A shape filled with one colour fading from `o1` to `o2`: light spilling on the floor, a beam.
export const fadeSvg = (d, c, o1, o2, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => {
  const i = nextId();
  return `<linearGradient id="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${c}" stop-opacity="${o1}"/><stop offset="1" stop-color="${c}" stop-opacity="${o2}"/></linearGradient><path d="${d}" fill="url(#${i})"/>`;
};
export const dotSvg = (x, y, r, f, e = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
export const pathSvg = (d, f = "none", s = null, w = 2, e = "") =>
  `<path d="${d}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ""} ${e}/>`;

// Fades a drawing in from x `a` to x `b_`.
export const fadedIn = (g, a = 202, b_ = 262) => {
  const i = nextId();
  return `<linearGradient id="${i}l" gradientUnits="userSpaceOnUse" x1="${a}" y1="0" x2="${b_}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${i}" maskUnits="userSpaceOnUse" x="150" y="-20" width="320" height="120"><rect x="150" y="-20" width="320" height="120" fill="url(#${i}l)"/></mask><g mask="url(#${i})">${g}</g>`;
};
export const labelSvg = (x, y, t, sz, f, a = "middle", w = 700) =>
  `<text x="${x}" y="${y}" font-family="Roboto, sans-serif" font-size="${sz}" font-weight="${w}" fill="${f}" text-anchor="${a}">${t}</text>`;

// A halo around (x, y), in the colour of a light.
export const glowSvg = (x, y, r, c, o = 0.6, ry = null) => {
  const i = nextId();
  return `<radialGradient id="${i}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".45" stop-color="${c}" stop-opacity="${o * 0.45}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry || r}" fill="url(#${i})"/>`;
};
export const band = (y, h, c) =>
  rectSvg(-1200, y, 1656, h, c);
export const tiled = (w, h, inner, x, y, ww, hh, e = "") => {
  const i = nextId();
  return `<pattern id="${i}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${inner}</pattern><rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="url(#${i})" ${e}/>`;
};
export const cloudSvg = (x, y, z, k, o = 1) => {
  const c = k("#ffffff", "#3b4c6c");
  const d = k("#c3dcef", "#2a3a57");
  return `<g transform="translate(${x} ${y}) scale(${z})" opacity="${o}">` + [[-17, 0, 7.5], [-8, -7, 9.5], [5, -10, 12], [17, -3, 9], [25, 2, 5.6]].map(([a, b_, r]) => dotSvg(a, b_, r, c)).join("") +
    rectSvg(-25, -2, 56, 9.6, c, 4.8) + pathSvg("M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6", "none", d, 1.5) + pathSvg("M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4", "none", "#ffffff", 1.5, `opacity="${k(0.9, 0.2)}"`) +
    "</g>";
};
export const treeSvg = (x, y, z, k, kind = 0) => {
  const [a, b_, t] = [k("#86bd78", "#2a5a45"), k("#a3d093", "#356a52"), k("#a5815c", "#4b3d33")];
  if (kind) {
    return `<g transform="translate(${x} ${y}) scale(${z})">` + rectSvg(-1.5, -7, 3, 7, t) + [[20, 10, a], [27, 8, b_], [33, 5.6, a]].map(([h, w, c]) => pathSvg(`M0 ${-h}L${w} ${-h + 13}H${-w}Z`, c)).join("") +
      "</g>";
  }
  return `<g transform="translate(${x} ${y}) scale(${z})">` + rectSvg(-1.6, -12, 3.2, 12, t) + dotSvg(-6, -15, 7, a) +
    dotSvg(6, -15, 7, a) + dotSvg(0, -22, 9, a) + dotSvg(-3, -24, 5, b_) + dotSvg(4, -17, 3.4, b_) + "</g>";
};
export const tuftSvg = (x, y, c, z = 1) =>
  pathSvg(`M${x} ${y}q${-1 * z} ${-4 * z} ${-3 * z} ${-5 * z}M${x} ${y}v${-6.5 * z}M${x} ${y}q${1 * z} ${-4 * z} ${3 * z} ${-5 * z}`, "none", c, 1.1);
export const sheenSvg = (x, y, w, h, rx = 0, a = 0.3, b = 0.16) => {
  const i = nextId();
  return `<linearGradient id="${i}"><stop offset="0" stop-color="#fff" stop-opacity="${a}"/><stop offset=".22" stop-color="#fff" stop-opacity="${a * 0.35}"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${b}"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#${i})"/>`;
};
export const screwSvg = (x, y, r = 1.5) =>
  dotSvg(x, y, r, "#dfe5eb", 'stroke="#7a8594" stroke-width=".5"') + pathSvg(`M${x - r * 0.6} ${y - r * 0.6}l${r * 1.2} ${r * 1.2}`, "none", "#5b6778", 0.5);
export const houseSvg = (k, x, h, c = "#f0dfc0", rf = "#c8694c") => {
  const y = 80 - h;
  const g = rectSvg(x, y, 40, h, c) + pathSvg(`M${x - 6} ${y + 1}l26 -18l26 18Z`, rf) + pathSvg(seq(5).map((j) => `M${x + j * 9 - 2} ${y - 3 - 0 * j}l3 -2`).join(""), "none", "#9c4a34", 0.8) +
    rectSvg(x + 28, y - 16, 6, 9, "#b5694f") + rectSvg(x + 16, 80 - 17, 9, 17, "#7a5236", 0.6) + dotSvg(x + 23, 80 - 8, 0.8, "#ffd257") +
    [x + 5, x + 27].map((q) => rectSvg(q, y + 6, 8, 8, "#a9d3ee", 0.4, 'stroke="#ffffff" stroke-width="1.2"')).join("");
  return muted(k, g, k(0.5, 0.55));
};
export const facadeSvg = (k, win = true, x = 218) => {
  let g = "";
  if (win) {
    g += rectSvg(x + 10, 14, 30, 34, "#ffffff", 1, 'stroke="#b9a583" stroke-width="1"') + rectSvg(x + 13, 17, 11, 13, "#9fcdec") +
      rectSvg(x + 26, 17, 11, 13, "#9fcdec") + rectSvg(x + 13, 32, 11, 13, "#9fcdec") + rectSvg(x + 26, 32, 11, 13, "#9fcdec") +
      pathSvg(`M${x + 14} 28l7 -9M${x + 27} 28l7 -9`, "none", "#ffffff", 1.2);
    for (const q of [x - 2, x + 41]) {
      g += rectSvg(q, 13, 11, 36, "#3f8a6c", 0.8) + pathSvg(seq(8).map((i) => `M${q + 2} ${17 + i * 4}h7`).join(""), "none", "#2c6a51", 1);
    }
    g += rectSvg(x + 7, 49, 36, 3, "#c9b18c", 0.8) + rectSvg(x + 9, 52, 32, 6, "#b5663f", 1) + seq(6).map((i) => dotSvg(x + 12 + i * 5.2, 50.5 - i % 2 * 2, 2.5, ["#ff6f91", "#ffd166", "#ff8a5c"][i % 3])).join("") +
      pathSvg(seq(6).map((i) => `M${x + 11 + i * 5} 53q-1 -4 1 -6`).join(""), "none", "#4d9438", 1);
  }
  g += rectSvg(424, 0, 5, 80, "#d9c7a6") + pathSvg("M424 20h5M424 52h5", "none", "#a99470", 1) + pathSvg("M446 80q-5 -20 1 -34t-3 -30", "none", "#5d9a4c", 1.6) +
    [[-4, 70], [3, 62], [-5, 52], [4, 46], [-1, 36], [-6, 26], [2, 20]].map(([dx, y]) => pathSvg(`M${446 + dx} ${y}q-5 -4 0 -7q5 3 0 7Z`, "#6fae5d")).join("");
  return fadedIn(muted(k, g, k(0.48, 0.55)), 196, 240);
};

// Wall and floor, by day and by night.
export const WALLS = {
  water: ["#e3eef8", "#1a2738", "#9a6a42", "#4d3524"],
  gas: ["#fbdcae", "#3a3027", "#98a1ab", "#4b535e"],
  digital: ["#e6efe8", "#232d2b", "#b4bec8", "#46505c"],
  disc: ["#e6ecfa", "#1e2538", "#c99a68", "#5b4130"],
  submeter: ["#ece6fb", "#262040", "#c08a5b", "#59402c"],
};
const WALL_COVERS = { hall: "stripes", lilac: "stripes", front: "boards" };

// The wall (or the sky) of any width: the scene stands on its right edge (x 456), its textures repeat to the left.
export const wallSvg = (k, key) => {
  let j;
  const w = k.wall;
  let o = band(0, 80.5, w);
  if (key === "earth") {
    o += fadeSvg("M-1200 0H456V80H-1200Z", k("#8fc9f2", "#0c1730"), 0.75, 0);
    if (k.n) {
      o += tiled(290, 80, [[26, 10, 0.8, 0.8], [52, 22, 0.6, 0.6], [82, 7, 0.9, 0.9], [116, 18, 0.6, 0.6], [192, 9, 0.8, 0.8], [224, 24, 0.7, 0.7], [258, 12, 0.9, 0.9], [4, 30, 0.6, 0.5], [150, 8, 0.6, 0.4]].map(([x, y, r, a]) => dotSvg(x, y, r, "#fff", `opacity="${a}"`)).join(""), -1200, 0, 1656, 40);
    }
    o += cloudSvg(232, 17, 0.5, k, 0.9) + cloudSvg(424, 20, 0.62, k, 0.85);
    return o;
  }
  o += fadeSvg("M-1200 0H456V80H-1200Z", k("#6b5a48", "#000000"), 0, k(0.1, 0.22));
  const v = WALL_COVERS[key];
  if (v === "stripes") {
    o += tiled(16, 80, rectSvg(4, 0, 8, 80, "#ffffff"), -1200, 0, 1656, 74, `opacity="${k(0.3, 0.028)}"`);
  }
  if (v === "boards") {
    j = mixHex(w, k("#a9773a", "#000000"), k(0.26, 0.3));
    return o + tiled(240, 80, pathSvg("M0 8H240M0 16H240M0 24H240M0 32H240M0 40H240M0 48H240M0 56H240M0 64H240M0 72H240", "none", j, 1) + pathSvg("M0 9H240M0 17H240M0 25H240M0 33H240M0 41H240M0 49H240M0 57H240M0 65H240M0 73H240", "none", "#ffffff", 0.7, `opacity="${k(0.4, 0.05)}"`) + pathSvg("M6 8v8M62 32v8M214 16v8M38 56v8M200 48v8M120 64v8M150 16v8", "none", j, 1), -1200, 0, 1656, 80);
  }
  const sk = k("#ffffff", "#59616f");
  return o + band(73.5, 7, sk) + band(73.5, 1, mixHex(sk, "#5b6778", 0.22)) + band(78.6, 1.4, mixHex(sk, "#5b6778", 0.18));
};

// The 10 px of floor under it.
export const floorSvg = (k, key) => {
  const c = k.floor;
  const dk = mixHex(c, "#000000", 0.2);
  const hi = mixHex(c, "#ffffff", k(0.25, 0.12));
  const o = band(80, 10, c);
  if (key === "hall") {
    return o + tiled(24, 90, pathSvg("M12 80v10", "none", dk, 0.9), -1200, 80, 1656, 10) + band(80, 1.4, hi) + band(81.4, 0.8, dk);
  }
  if (key === "front") {
    return o + band(80, 3, hi) + band(83, 0.9, dk) + tiled(34, 90, pathSvg("M20 80v3", "none", dk, 0.8), -1200, 80, 1656, 3);
  }
  if (key === "earth") {
    return o + tiled(116, 90, pathSvg("M0 80H116v3q-15 2 -29 0t-29 0t-29 1t-29 -1Z", k("#6fae4e", "#2f5f42")) + dotSvg(40, 87, 1.6, hi) + dotSvg(98, 87, 1.6, hi), -1200, 80, 1656, 10);
  }
  return o + band(80, 1.3, hi) + band(81.3, 0.8, dk) + tiled(46, 90, pathSvg("M8 81v4.4M31 85.4v4.6", "none", dk, 0.9) + pathSvg("M18 83.2h11M38 87.6h8M0 87.6h1", "none", mixHex(c, "#000000", 0.09), 0.7), -1200, 80, 1656, 10) +
    band(85.2, 0.7, mixHex(c, "#000000", 0.13));
};
