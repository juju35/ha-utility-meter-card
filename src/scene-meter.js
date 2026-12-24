// ---------------------------------------------------------------------------
// The picture of the header: the meter on its pipe or its wire, in front of its place
// ---------------------------------------------------------------------------
import { decorSvg } from "./scene-furniture.js";
import { dotSvg, facadeSvg, fadedIn, glowSvg, houseSvg, labelSvg, pathSvg, rectSvg, screwSvg, seq, sheenSvg } from "./scene-kit.js";

const METER_RED = "#e53935";
const screws = (list, r) => list.map(([x, y]) => screwSvg(x, y, r)).join("");

// A warning sign on a corner of the meter.
const warnSvg = (x, y) => dotSvg(x, y, 11, METER_RED, 'stroke="#fff" stroke-width="2"') + rectSvg(x - 1.4, y - 6.5, 2.8, 8, "#fff", 1.4) + dotSvg(x, y + 5, 1.7, "#fff");

// The figures of an index, the last one (the tenths, on water and gas) apart.
const split = (digits) => [digits.slice(0, -1), digits.slice(-1)];

// Each kind of meter: its frame in the picture ([x, y, width, height], the part that answers a click), its place, quiet, its
// pipe or its wire, and its drawing. `look`: active (it turns), alert (a leak, a load above the limit), digits, power.
export const METERS = {
  water: {
    frame: [276, 1, 108, 82],
    place: (k) => fadedIn(houseSvg(k, 214, 34), 198, 236),
    color: () => "#1e88e5",
    draw: (k, { alert, digits }, color) => {
      const [whole, tenth] = split(digits);
      const at = (a, r) => `${(330 + r * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(42 + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`;
      const ticks = pathSvg(seq(150, 391, 10).map((a) => `M${at(a, 30.6)}L${at(a, a % 30 ? 28 : 26)}`).join(""), "none", "#7a8594", 0.9);
      const star = pathSvg(seq(6).map((i) => `M330 61l${(9 * Math.cos(((20 + i * 60) * Math.PI) / 180)).toFixed(1)} ${(9 * Math.sin(((20 + i * 60) * Math.PI) / 180)).toFixed(1)}`).join(""), "none", color, 3.4);
      const drops = alert ? `<g class="um-leaks">${[[392, 66], [402, 70], [412, 66]].map(([x, y], i) => pathSvg(`M${x} ${y}q4 6 0 9q-4 -3 0 -9Z`, "#1e88e5", null, 1, `class="um-drop d${i}"`)).join("")}<ellipse class="um-puddle" cx="402" cy="81" rx="22" ry="2.6" fill="#4db2ff"/></g>` : "";
      return (
        rectSvg(120, 46, 162, 16, k("#9db4cc", "#41566f")) + rectSvg(378, 46, 110, 16, k("#9db4cc", "#41566f")) +
          `<path class="um-flow" d="M120 54H282M380 54H488" fill="none" stroke="#4db2ff" stroke-width="5" stroke-linecap="round"/>` +
          rectSvg(276, 41, 14, 26, "#b8903a", 2) + rectSvg(370, 41, 14, 26, "#b8903a", 2) +
        seq(4).map((i) => rectSvg([280, 286, 374, 380][i], 41, 1.4, 26, "#8d6a22")).join("") + dotSvg(330, 42, 40, "#c79b3f") +
          dotSvg(330, 42, 40, "none", 'stroke="#8d6a22" stroke-width="1.6"') + dotSvg(330, 42, 33.5, "#ffffff") + ticks + rectSvg(303, 22, 54, 17, "#1f2733", 3) +
          labelSvg(324, 35, whole, 14, "#fff") +
        rectSvg(346, 24, 9.5, 13, METER_RED, 1.5) + labelSvg(350.8, 35, tenth, 12, "#fff") + labelSvg(330, 50, "m³", 9, "#56637a") +
          `<g class="um-star">${star}${dotSvg(330, 61, 3, color)}</g>` + dotSvg(330, 42, 36.6, "none", 'stroke="#f3dd9c" stroke-width="1.4"') +
          pathSvg("M302 30a31 31 0 0 1 20 -18", "none", "#ffffff", 2.6, 'opacity=".75"') +
        screws([[283, 46], [283, 62], [377, 46], [377, 62]], 1.5) + drops + (alert ? warnSvg(372, 13) : "")
      );
    },
  },
  gas: {
    frame: [272, 6, 116, 70],
    place: (k) => facadeSvg(k),
    color: () => "#ef8a1a",
    draw: (k, { active, alert, digits }, color) => {
      const [whole, tenth] = split(digits);
      const next = String((Number(tenth) + 1) % 10).replace("NaN", "-");
      const flame = pathSvg("M330 40q13 12 11 22a11 11 0 0 1 -22 0q0 -5 4 -9q1 4 4 4q-1 -9 3 -17Z", active ? color : "#aab4c1") +
        pathSvg("M330 56q5 5 4 9a4 4 0 0 1 -8 0q0 -4 4 -9Z", active ? "#ffe27a" : "#dfe5eb");
      const roll = `<svg x="352" y="16" width="20" height="18" viewBox="352 16 20 18"><g class="um-roll">${labelSvg(362, 30, tenth, 14, "#fff")}${labelSvg(362, 45, next, 14, "#fff")}</g></svg>`;
      return (
        pathSvg("M120 66H274M386 66H488", "none", k("#d9b44a", "#a88a3a"), 8) + pathSvg("M120 64H274M386 64H488", "none", "#ffffff", 1.2, 'opacity=".45"') +
          `<path class="um-flow" d="M120 66H274M386 66H488" fill="none" stroke="#fff3c4" stroke-width="2.6" stroke-linecap="round"/>` +
          rectSvg(244, 58, 12, 16, "#b8903a", 2) + rectSvg(247, 50, 6, 9, "#8d6a22", 1) + rectSvg(238, 46, 24, 5, METER_RED, 2) +
        rectSvg(272, 6, 116, 70, k("#eceff3", "#aeb8c6"), 9, 'stroke="#8d98a6" stroke-width="1.6"') + sheenSvg(272, 6, 116, 70, 9, 0.5, 0.14) +
          pathSvg("M276 42q54 7 108 0", "none", "#aab4c1", 1) + screws([[278, 12], [382, 12], [278, 70], [382, 70]], 1.6) +
          dotSvg(292, 56, 8, "#ffffff", 'stroke="#8d98a6" stroke-width="1.2"') + pathSvg("M292 56l4 -5", "none", METER_RED, 1.4) +
          rectSvg(286, 67, 16, 4, "#5b6778", 1) +
        rectSvg(284, 14, 92, 22, "#1f2733", 3) + labelSvg(318, 31, whole, 17, "#fff") + rectSvg(352, 16, 20, 18, METER_RED, 2) +
          roll + `<g class="flame">${flame}</g>` + labelSvg(362, 64, "m³", 11, "#56637a") + (alert ? warnSvg(388, 12) : "")
      );
    },
  },
  digital: {
    frame: [286, 3, 88, 76],
    place: (k) => decorSvg(k, "d_hall", -8, undefined, [338, 38, 88, 44]),
    color: () => "#8bc34a",
    draw: (k, { active, alert, digits }, color) => {
      const wire = k("#39424e", "#8a93a3");
      const slots = pathSvg(seq(6).map((i) => `M${354 + i * 2} 47v3`).join(""), "none", "#5a6a18", 1);
      return (
        rectSvg(278, 0, 104, 80, k("#eef1f4", "#8b95a4"), 3, 'stroke="#aab4c1" stroke-width="1"') + pathSvg("M200 40H286M374 40H488", "none", wire, 5) +
          rectSvg(286, 3, 88, 76, k("#c6d93f", "#a3b53a"), 9, 'stroke="#7d8f22" stroke-width="1.6"') + sheenSvg(286, 3, 88, 76, 9, 0.4, 0.14) +
          screws([[291, 74], [369, 74]], 1.5) + slots +
        rectSvg(296, 12, 68, 32, "#17301c", 4) + labelSvg(330, 33, digits, 15, alert ? "#ffb0a8" : "#9dff8a") + rectSvg(296, 52, 68, 8, "#eef4c8", 4) +
          (active ? rectSvg(296, 52, alert ? 62 : 24, 8, alert ? METER_RED : "#2e9e44", 4) : "") + `<circle class="um-led" cx="302" cy="69" r="3.6" fill="${active ? METER_RED : "#8d9a4a"}"/>` +
          dotSvg(314, 69, 2.8, "#eef4c8", 'stroke="#7d8f22" stroke-width=".7"') +
        dotSvg(322, 69, 2.8, "#eef4c8", 'stroke="#7d8f22" stroke-width=".7"') + labelSvg(346, 73, "kWh", 10, "#3f4a12") +
          (active ? pathSvg("M250 22l-11 18h8l-4 14l13 -19h-8l5 -13Z", alert ? METER_RED : "#ffb300", null, 1, 'class="um-bolt"') : "")
      );
    },
  },
  disc: {
    frame: [280, 3, 100, 76],
    place: (k) => decorSvg(k, "laundry", -10, undefined, [338, 38, 84, 44]),
    color: () => "#1e88e5",
    draw: (k, { active, alert, digits }, color) =>
      rectSvg(266, 0, 128, 80, k("#c99a68", "#6b4d35"), 2) + pathSvg([272, 387].map((x) => `M${x} 0q2 20 0 40t0 40`).join(""), "none", k("#a57a4e", "#533b28"), 1.2) +
        screws([[272, 6], [388, 6], [272, 74], [388, 74]], 1.7) + rectSvg(280, 3, 100, 76, "#232a34", 10, 'stroke="#11161d" stroke-width="1.6"') +
        rectSvg(287, 9, 86, 64, k("#f4f6f8", "#c3ccd8"), 6) +
      rectSvg(297, 14, 66, 18, "#1f2733", 2) + labelSvg(330, 28, digits, 14, "#fff") + `<ellipse cx="330" cy="50" rx="36" ry="8" fill="#aab4c1"/><ellipse cx="330" cy="48" rx="36" ry="8" fill="#dfe5eb" stroke="#8d98a6" stroke-width="1"/>` +
        pathSvg("M338 53.500l12 -.6v2.800l-12 .6Z", METER_RED, null, 1, 'class="elec-disc"') +
      (active ? pathSvg("M306 47q24 -8 48 0", "none", alert ? METER_RED : "#1e88e5", 2.4) : pathSvg("M316 45.600q14 -3 28 0", "none", "#aab4c1", 2)) +
        labelSvg(330, 69, "kWh", 9, "#56637a") + pathSvg("M296 48h4M360 48h4", "none", "#5b6778", 1.6) + pathSvg("M292 60q4 8 12 10", "none", "#ffffff", 2, 'opacity=".9"') +
        rectSvg(287, 9, 86, 64, "none", 6, 'stroke="#ffffff" stroke-width="1.4" opacity=".7"') + (alert ? warnSvg(380, 13) : ""),
  },
  submeter: {
    frame: [294, 4, 62, 62],
    place: (k) => decorSvg(k, "garage", -6, k(0.6, 0.65), [338, 38, 84, 44]),
    color: () => "#8e6bd6",
    draw: (k, { active, alert, power }) =>
      rectSvg(214, 30, 204, 10, k("#aab4c1", "#66718c"), 1) + rectSvg(214, 31, 204, 1.4, "#ffffff", 0, 'opacity=".4"') +
        seq(14).map((i) => rectSvg(220 + i * 14, 34, 7, 2.4, k("#7a8594", "#3b4456"), 1)).join("") + rectSvg(262, 10, 28, 50, k("#f3f5f7", "#aeb8c6"), 3, 'stroke="#8d98a6" stroke-width="1"') +
        rectSvg(271, 26, 10, 18, "#39424e", 2) + rectSvg(272.5, 28, 7, 7, "#2e9e44", 1) +
      rectSvg(294, 4, 62, 62, k("#ffffff", "#c3ccd8"), 5, 'stroke="#8d98a6" stroke-width="1.6"') + rectSvg(301, 12, 48, 20, "#17301c", 2) +
        labelSvg(325, 27, `${power} W`, power.length > 4 ? 9.5 : 12.5, alert ? "#ffb0a8" : "#9dff8a") + rectSvg(301, 38, 48, 20, k("#e6eaef", "#a4afbf"), 2) +
        `<circle class="um-led" cx="310" cy="48" r="3.6" fill="${active ? "#8e6bd6" : "#aab4c1"}"/>` + labelSvg(332, 52, "kWh", 9.5, "#39424e") +
        sheenSvg(294, 4, 62, 62, 5, 0.35, 0.12) +
      seq(7).map((i) => dotSvg(300 + i * 8.4, 62.4, 1.6, "#39424e") + dotSvg(300 + i * 8.4, 7.6, 1.6, "#39424e")).join("") +
        pathSvg("M200 73H488", "none", alert ? METER_RED : "#c0392b", 6) + `<path class="um-flow" d="M200 73H488" fill="none" stroke="#ffe27a" stroke-width="2.4" stroke-linecap="round"/>` +
        rectSvg(380, 58, 26, 22, "#8e6bd6", 6) + dotSvg(393, 72, 5, k.wall) + pathSvg("M393 58q0 -14 -36 -14", "none", "#39424e", 2.2),
  },
};

// The header: the meter, large, on its pipe or its wire, in front of its place. `shift`: how far right it may stand, without
// a detail button in its corner; `meter`: false leaves the place alone.
export const meterScene = (k, look) => {
  const { kind, alert, active, shift, meter } = look;
  const { place, draw, color } = METERS[kind];
  if (!meter) return place(k);
  const c = alert ? METER_RED : color();
  return `${place(k)}<g transform="translate(${shift} 0)">${glowSvg(330, 40, 120, c, alert ? 0.42 : active ? 0.34 : 0.16, 78)}${draw(k, look, c)}</g>`;
};
