// ---------------------------------------------------------------------------
// The furniture of the room, kept quiet behind the subject
// ---------------------------------------------------------------------------
import { fadedIn, muted } from "./scene-kit.js";

// Its drawing: `{day|night}` where the two differ. In full colour here, muted towards the wall by decorSvg(). The same
// rooms are drawn by the other ha-* cards.
export const DECOR_PARTS = {
  garage: `<g transform="translate(-852 0)">
    <path d="M1110 0 V4" stroke="{#8b95a5|#7a849a}" stroke-width="1.2"/>
    <path d="M1101 11 Q1110 0 1119 11Z" fill="{#bfc5cf|#5d6479}"/>
    <rect x="968" y="56" width="84" height="5" rx="1" fill="{#a48764|#5e4c3b}"/>
    <g transform="translate(1080 79) scale(2.1)">
    <path d="M0 -6 Q1 -11 8 -12 L14 -16 H26 L33 -12 Q40 -11 40 -6 V-2 H0Z" fill="{#9aa7ba|#5e6b80}"/>
    <path d="M15 -15 H25 L30 -12 H11Z" fill="{#c9d6e6|#4a5368}"/>
    <circle cx="9" cy="-2" r="3.4" fill="{#3a3f47|#0f1115}"/>
    <circle cx="31" cy="-2" r="3.4" fill="{#3a3f47|#0f1115}"/>
    <g fill="{#c9d6e6|#4a5368}">
    <circle cx="9" cy="-2" r="1.7"/>
    <circle cx="31" cy="-2" r="1.7"/></g>
    <path d="M20 -15V-3 M12 -4H28 M16 -10H18 M25 -10H27" stroke="{#3a3f47|#0f1115}" stroke-width=".65" opacity=".45"/>
    <path d="M1 -7H4" stroke="#fd897c" stroke-width="1.4"/>
    <path d="M36 -7H39" stroke="#fff4cc" stroke-width="1.4"/>
    <path d="M2 -9Q8 -11 14 -11H32L37 -9 M13 -5H27 M15 -14l-2 2 M16 -14l-2 2 M23 -14l-2 2" fill="none" stroke="#fff" stroke-width=".55" opacity=".62"/>
    <path d="M11 -11L13 -7V-4 M30 -11L28 -7V-4 M1 -4H5 M35 -4H39 M5 -2a4 4 0 0 1 8 0 M27 -2a4 4 0 0 1 8 0" fill="none" stroke="{#3a3f47|#0f1115}" stroke-width=".55" opacity=".62"/>
    <g stroke="{#3a3f47|#0f1115}" stroke-width=".4">
    <path d="M9 -3.7v3.4 M7.5 -2.9l3 1.8 M7.5 -1.1l3 -1.8 M31 -3.7v3.4 M29.5 -2.9l3 1.8 M29.5 -1.1l3 -1.8"/></g>
    <path d="M28 -11h2" stroke="{#3a3f47|#0f1115}" stroke-linecap="round"/></g>
    <rect x="1206" y="14" width="96" height="66" fill="{#464c5a|#1e2126}"/>
    <rect x="1212" y="18" width="84" height="62" fill="{#bcdcf5|#16223a}"/>
    <rect x="1212" y="66" width="84" height="14" fill="{#86a97b|#3d4a3f}"/>
    <rect x="1204" y="12" width="100" height="4" fill="{#8b93a1|#798295}"/>
    <circle cx="1310" cy="22" r="2.4" fill="{#2459bd|#79a6f6}"/></g>`,
};

// The furniture of a room, muted, fading in after the text.
export const decorSvg = (k, name) => {
  const parts = DECOR_PARTS[name].replace(/\{([^{}|]*)\|([^{}|]*)\}/g, k("$1", "$2"));
  return fadedIn(muted(k, parts, k(0.34, 0.38)));
};
