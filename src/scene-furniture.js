// ---------------------------------------------------------------------------
// The furniture of the room, kept quiet behind the subject
// ---------------------------------------------------------------------------
import { fadedIn, muted, nextId } from "./scene-kit.js";

// The furniture of each place, 230 × 80 (x 200 to 430): `{day|night}` where the two differ. Drawn in full colour here,
// muted towards the wall by decorSvg().
export const DECOR_PARTS = {
  d_hall: `<rect x="200" y="50" width="270" height="30" fill="{#f7f5ef|#46544c}"/>
    <rect x="226" y="16" width="72" height="5" fill="{#a87447|#6b4d35}" rx="1"/>
    <path d="M233 21v4q0 2 2 2" stroke="#59636f" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M247.5 21v4q0 2 2 2" stroke="#59636f" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M262 21v4q0 2 2 2" stroke="#59636f" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M276.5 21v4q0 2 2 2" stroke="#59636f" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M291 21v4q0 2 2 2" stroke="#59636f" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M228 26q6 -4 12 0l4 28h-20Z" fill="#d9574a"/>
    <path d="M234 25v28" stroke="#a93d32" stroke-width="0.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M243 27q5 -3 10 0l3 22h-16Z" fill="#3f7fd0"/>
    <path d="M264 26l8 0l-1 10h-6Z" fill="#f2b03d"/>
    <path d="M268 27V22" stroke="#59636f" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M284 24q8 10 2 26q-6 -14 -2 -26" stroke="#8f6bd0" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="228" y="66" width="68" height="4" fill="{#c99a68|#7a5a40}" rx="1"/>
    <path d="M233 70v10M291 70v10" stroke="{#a57a4e|#5b4130}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M240 80v-5h5l6 3q2 1 2 2Z" fill="#fff" stroke="#b9c5d1" stroke-width=".7"/>
    <path d="M258 80v-5h5l6 3q2 1 2 2Z" fill="#fff" stroke="#b9c5d1" stroke-width=".7"/>
    <path d="M276 80v-9h6v5l5 2q1 1 1 2Z" fill="#7a4e30"/>
    <path d="M408 60h14l-2 20h-10Z" fill="{#5a6f8c|#3d4d63}"/>
    <path d="M412 60L410 34q2 -4 4 0" stroke="#d9574a" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M418 60V36q2 -4 4 0" stroke="#24384f" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  laundry: `<rect x="224" y="40" width="31" height="40" fill="{#edf1f5|#95a0af}" rx="2.5" stroke="#b3bfca"/>
    <rect x="227" y="43" width="11" height="4" fill="#24303d" rx="1"/>
    <circle cx="249" cy="45" r="1.7" fill="#8b98a8"/>
    <circle cx="239.5" cy="63" r="10.5" fill="{#eef2f6|#c4cdd8}" stroke="#9fabb7" stroke-width="1.4"/>
    <circle cx="239.5" cy="63" r="7.5" fill="#24405f"/>
    <path d="M232 64q4 -3 7.5 0t7.5 0a7.5 7.5 0 0 1 -15 0Z" fill="#58c1ff"/>
    <rect x="258" y="40" width="31" height="40" fill="{#edf1f5|#95a0af}" rx="2.5" stroke="#b3bfca"/>
    <rect x="261" y="43" width="11" height="4" fill="#24303d" rx="1"/>
    <circle cx="283" cy="45" r="1.7" fill="#8b98a8"/>
    <circle cx="273.5" cy="63" r="10.5" fill="{#eef2f6|#c4cdd8}" stroke="#9fabb7" stroke-width="1.4"/>
    <circle cx="273.5" cy="63" r="7.5" fill="#24405f"/>
    <path d="M266 64q4 -3 7.5 0t7.5 0a7.5 7.5 0 0 1 -15 0Z" fill="#ffb36b"/>
    <rect x="222" y="22" width="70" height="3" fill="{#c99a68|#7a5a40}" rx="1"/>
    <rect x="228" y="10" width="9" height="12" fill="#3fb8e8" rx="2"/>
    <rect x="230.5" y="7" width="4" height="3" fill="#fff" rx="0.8"/>
    <rect x="240" y="10" width="9" height="12" fill="#ff7a90" rx="2"/>
    <rect x="242.5" y="7" width="4" height="3" fill="#fff" rx="0.8"/>
    <rect x="252" y="10" width="9" height="12" fill="#ffc531" rx="2"/>
    <rect x="254.5" y="7" width="4" height="3" fill="#fff" rx="0.8"/>
    <rect x="268" y="14" width="20" height="8" fill="#8fd0b0" rx="2"/>
    <path d="M296 62h28l-3 18h-22Z" fill="{#c99a68|#7a5a40}"/>
    <path d="M298 68h24M299 74h22" stroke="{#a57a4e|#5b4130}" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M298 62q2 -8 9 -5q4 -5 9 0q6 -1 6 5Z" fill="#fff"/>`,
  garage: `<rect x="222" y="14" width="78" height="3" fill="{#8b98a8|#59667a}" rx="1"/>
    <rect x="226" y="4" width="11" height="10" fill="#e2574c" rx="1"/>
    <rect x="240" y="4" width="11" height="10" fill="#f2b03d" rx="1"/>
    <rect x="254" y="4" width="11" height="10" fill="#4f86c6" rx="1"/>
    <path d="M272 14V6M280 14V4M288 14V7" stroke="#59636f" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="270" y="2" width="5" height="5" fill="#59636f" rx="1"/>
    <g transform="translate(218 80) scale(0.92)"><ellipse cx="52" cy="0" rx="54" ry="2.4" fill="#000" opacity=".28"/>
    <path d="{|M101 -17L142 -14V-1L103 -12Z" fill="#ffe9a8"/>
    <path d="}M14 -37.5H53" fill="none" stroke="{#5a6673|#8b98a8}" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M18 -37.5v2M49 -37.5v2" stroke="{#5a6673|#8b98a8}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M2 -8Q0 -9 .6 -13L2 -21Q2.5 -24 5 -26L10.5 -33.5Q12 -35.8 15.5 -36H50Q55 -36 59 -33L72.5 -23.5Q90 -22 97.5 -18.5Q102.5 -16 103 -11.5L103.2 -8Q103.2 -5.5 100.5 -5.5H4.5Q2 -5.5 2 -8Z" fill="{#3079b7|#2b6299}"/>
    <path d="M8.5 -24L13.5 -31.8Q14.3 -33 16 -33H28.5V-23.5H9.5Q8 -23.5 8.5 -24ZM30.8 -33H46.5V-23.5H30.8ZM48.8 -33H50.5Q54 -33 56.5 -31.2L66.5 -24Q66.8 -23.5 66 -23.5H48.8Z" fill="{#bad8ee|#ecc985}"/>
    <path d="M15 -33h5l-4 9.5h-5.5ZM37 -33h4.5l-4 9.5H33ZM53 -32.7l3.5 1.6l-3 7.6h-4Z" fill="#fff" opacity=".35"/>
    <path d="M4 -20.5Q50 -22.5 97 -17" stroke="#fff" stroke-width="0.9" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".4"/>
    <path d="M29.6 -23.5V-8M47.7 -23.5V-7.5M66 -23Q68 -16 66 -7.5" stroke="#08233f" stroke-width="0.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>
    <rect x="33" y="-19.3" width="5" height="1.5" fill="{#dfe9f2|#b9c7d6}" rx="0.7"/>
    <rect x="51" y="-19.3" width="5" height="1.5" fill="{#dfe9f2|#b9c7d6}" rx="0.7"/>
    <path d="M63 -25.5q4.5 -1.5 5 1.5q0 1.5 -1.5 1.5h-3.5Z" fill="{#164f86|#173e69}"/>
    <path d="M3 -10H101.5Q103.2 -9 103.2 -7.5Q103 -4.5 100 -4.5H5Q2 -4.5 2 -7.5Z" fill="#2a323c"/>
    <path d="M9 -5a11 11 0 0 1 22 0ZM73 -5a11 11 0 0 1 22 0Z" fill="#12171d"/>
    <path d="M94.5 -19.5q5.5 1.8 7.3 5.2l-7.8 -1.3q-2 -2.5 .5 -3.9Z" fill="{#fffbe6|#fff2b8}"/>
    <path d="M2 -21l4.5 .3q.8 2.7 -1.3 4l-4 .2Z" fill="#e5383b"/>
    <circle cx="20" cy="-8.5" r="8.5" fill="#1b2027"/>
    <circle cx="20" cy="-8.5" r="5.7" fill="{#d3dae1|#a3aebb}"/>
    <circle cx="20" cy="-8.5" r="4.6" fill="#4b5560"/>
    <rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(0 20 -8.5)"/>
    <rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(72 20 -8.5)"/>
    <rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(144 20 -8.5)"/>
    <rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(216 20 -8.5)"/>
    <rect x="19.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(288 20 -8.5)"/>
    <circle cx="20" cy="-8.5" r="1.5" fill="#59636f"/>
    <circle cx="84" cy="-8.5" r="8.5" fill="#1b2027"/>
    <circle cx="84" cy="-8.5" r="5.7" fill="{#d3dae1|#a3aebb}"/>
    <circle cx="84" cy="-8.5" r="4.6" fill="#4b5560"/>
    <rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(0 84 -8.5)"/>
    <rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(72 84 -8.5)"/>
    <rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(144 84 -8.5)"/>
    <rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(216 84 -8.5)"/>
    <rect x="83.1" y="-13.6" width="1.8" height="5" rx=".7" fill="{#e8edf1|#b9c3ce}" transform="rotate(288 84 -8.5)"/>
    <circle cx="84" cy="-8.5" r="1.5" fill="#59636f"/>
    </g><path d="M322 80V52M328 80V56" stroke="#8b98a8" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M316 52h12l-2 -8h-8Z" fill="#8b98a8"/>`,
};

// The furniture of a place, muted, fading in after the text (`fade`), with a clearing behind the subject (`clear`:
// x, y and the two radii).
export const decorSvg = (k, name, dx = 0, m = undefined, clear = [344, 36, 82, 38], fade = true) => {
  const parts = DECOR_PARTS[name].replace(/\{([^{}|]*)\|([^{}|]*)\}/g, k("$1", "$2"));
  let g = `<g transform="translate(${dx} 0)">${muted(k, parts, m ?? undefined)}</g>`;
  if (fade) g = fadedIn(g);
  if (!clear) return g;
  const id = nextId();
  const [x, y, rx, ry] = clear;
  return `${g}<radialGradient id="${id}"><stop offset="0" stop-color="${k.wall}" stop-opacity=".95"/><stop offset=".62" stop-color="${k.wall}" stop-opacity=".8"/><stop offset="1" stop-color="${k.wall}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;
};
