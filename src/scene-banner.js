// ---------------------------------------------------------------------------
// The picture of the header: its wall, its floor and its scene
// ---------------------------------------------------------------------------
import { WALLS, countIds, floorSvg, scenePalette, wallSvg } from "./scene-kit.js";

// How the wall and the floor of each place are covered.
const WALL_KINDS = { water: "earth", gas: "front", digital: "garage", disc: "garage", submeter: "garage" };
// A picture is drawn once for each state it is shown in: the cards are redrawn at every state change of the house.
const drawn = new Map();
const once = (layer, key, draw) => {
  if (!drawn.has(key)) {
    if (drawn.size > 60) drawn.clear();
    countIds(layer);
    // Half a hundredth of a pixel is enough.
    drawn.set(key, draw().replace(/-?\d*\.\d{3,}/g, (v) => String(Number(Number(v).toFixed(2)))));
  }
  return drawn.get(key);
};

// The wall and the floor over the banner's width, then the picture at its right edge. `state`: all that the picture
// depends on, `draw(k)` draws it; `marks`: HTML laid over it, placed with markAt().
export const bannerScene = ({ wall = "water", night, state, draw, marks = "" }) => {
  const k = scenePalette(WALLS[wall], night);
  const walls = once("w", `${wall} ${night}`, () => wallSvg(k, WALL_KINDS[wall]) + floorSvg(k, WALL_KINDS[wall]));
  const art = once("s", JSON.stringify([wall, night, state]), () => draw(k));
  return `<svg class="walls" width="100%" height="90" aria-hidden="true" focusable="false"><svg x="100%" overflow="visible"><g transform="translate(-456 0)">${walls}</g></svg></svg>
    <div class="scene"><svg aria-hidden="true" viewBox="200 -30 256 120" focusable="false">${art}</svg>${marks ? `<div class="marks">${marks}</div>` : ""}</div>`;
};

// The place of an HTML mark, centred on (x, y) of the picture.
export const markAt = (x, y) => `left:${(x - 200).toFixed(1)}px;top:${(y + 30).toFixed(1)}px`;

// The picture fades in right of the header's text, whatever its length and the card's width: --sf0 and --sf1 are where
// the fade starts and ends in the picture. `limit`: the share of the picture the text may cover at most.
export const fitScene = (root, text, limit) => {
  const banner = root?.querySelector?.(".banner");
  const box = banner?.querySelector?.(".scene")?.getBoundingClientRect?.();
  if (!box?.width || !banner.style?.setProperty) return;
  let end = 0;
  for (const n of banner.querySelectorAll(text)) {
    const range = document.createRange();
    range.selectNodeContents(n);
    end = Math.max(end, Math.min(n.getBoundingClientRect().right, range.getBoundingClientRect().right));
  }
  const to = Math.round(Math.min(Math.max(end - box.left + 14, 34), box.width * limit));
  banner.style.setProperty("--sf0", `${Math.max(0, to - 34)}px`);
  banner.style.setProperty("--sf1", `${to}px`);
};

export const SCENE_STYLES = `
  .banner .walls { position: absolute; inset: 0; }
  /* The picture (256 × 90, and 30 more above) fades in after the text; --sk is its scale, it stands on the floor's edge. */
  .banner .scene { position: absolute; right: 0; bottom: calc(10px * (1 - var(--sk, 1))); width: calc(256px * var(--sk, 1)); height: calc(120px * var(--sk, 1)); overflow: hidden;
                   -webkit-mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px)); mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px)); }
  .banner .scene > svg { display: block; width: 100%; height: 100%; }
  .banner .marks { position: absolute; left: 0; top: 0; width: 256px; height: 120px; transform: scale(var(--sk, 1)); transform-origin: 0 0; pointer-events: none; }
  .banner .marks > * { position: absolute; transform: translate(-50%, -50%); white-space: nowrap; line-height: 1; }
  .banner .marks > ha-icon { display: flex; }
`;
