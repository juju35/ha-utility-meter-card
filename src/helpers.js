// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
import { DEFAULT_LEAK, HOUR } from "./core.js";
import { STRINGS } from "./i18n/strings.js";

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const lang = (hass, config) => {
  const l = config?.language || (hass && (hass.locale?.language || hass.language)) || "en";
  return STRINGS[l] ? l : STRINGS[l.split("-")[0]] ? l.split("-")[0] : "en";
};

// Locale for Intl: the card's language option, else Home Assistant's full locale (keeps its region, e.g. pt-BR,
// de-CH) when its base matches the card language. A bare "pt" (European Portuguese) becomes "pt-PT".
export const intlLocale = (hass, config) => {
  const l = lang(hass, config);
  const src = config?.language || (hass && (hass.locale?.language || hass.language)) || "";
  const out = src && src.split("-")[0] === l.split("-")[0] ? src : l;
  return out === "pt" ? "pt-PT" : out;
};

export const t = (hass, config, key, vars = {}) =>
  String(STRINGS[lang(hass, config)][key] ?? STRINGS.en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

export const valid = (s) => !!s && !["unknown", "unavailable", ""].includes(s.state);
export const num = (s) => {
  if (!valid(s)) return null;
  const v = parseFloat(s.state);
  return Number.isFinite(v) ? v : null;
};

export const svgIcon = (path, cls = "") => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

// Units: volumes in liters, energies in kWh, so that a value can be moved from one unit to another.
export const UNIT_ALIASES = { m3: "m³", l: "L", ft3: "ft³", ccf: "CCF", kwh: "kWh", wh: "Wh", mwh: "MWh", mj: "MJ", gj: "GJ", ml: "mL", gal: "gal" };
export const normUnit = (u) => {
  const s = String(u ?? "").trim();
  return UNIT_ALIASES[s.toLowerCase()] || s;
};
export const VOLUME_L = { mL: 0.001, L: 1, "m³": 1000, gal: 3.78541, "ft³": 28.3168, CCF: 2831.68 };
export const ENERGY_KWH = { Wh: 0.001, kWh: 1, MWh: 1000, MJ: 1 / 3.6, GJ: 1000 / 3.6 };
export const convert = (v, from, to) => {
  const f = normUnit(from);
  const tu = normUnit(to);
  if (v === null || v === undefined || f === tu) return v;
  if (f in VOLUME_L && tu in VOLUME_L) return (v * VOLUME_L[f]) / VOLUME_L[tu];
  if (f in ENERGY_KWH && tu in ENERGY_KWH) return (v * ENERGY_KWH[f]) / ENERGY_KWH[tu];
  return v;
};
export const isMetricVolume = (u) => ["mL", "L", "m³"].includes(normUnit(u));
export const isEnergy = (u) => normUnit(u) in ENERGY_KWH;

// The kind of meter: `meter_type` when set, else the sensor's device_class, else its unit — a Modbus or template
// sensor often has no device_class: Wh / kWh / MWh is electricity, MJ / GJ gas, a volume water.
export const meterType = (st, cfgType) => {
  if (cfgType === "water" || cfgType === "gas" || cfgType === "electricity") return cfgType;
  const a = st?.attributes || {};
  if (a.device_class === "gas") return "gas";
  if (a.device_class === "energy") return "electricity";
  if (a.device_class === "water") return "water";
  const u = normUnit(a.unit_of_measurement);
  if (u === "Wh" || u === "kWh" || u === "MWh") return "electricity";
  if (u === "MJ" || u === "GJ") return "gas";
  return "water";
};

export const NUM_FMT = {};
export const fmtNum = (v, locale, digits = 2, min = 0) =>
  (NUM_FMT[`${locale}|${digits}|${min}`] ??= new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: min })).format(v);

// Fraction digits of a consumption: fewer as the value grows, none for liters.
export const digitsFor = (v, unit) => {
  const a = Math.abs(v);
  const u = normUnit(unit);
  if (u === "L" || u === "mL" || u === "Wh") return 0;
  if (isEnergy(u)) return a < 10 ? 1 : 0;
  return a < 10 ? 2 : a < 100 ? 1 : 0;
};

// A consumption with its unit. Metric water volumes read in liters below 1 m³ and in m³ from 1000 L (`liters: false`
// keeps the sensor's unit).
export const fmtAmount = (v, unit, locale, { water = false, liters = true } = {}) => {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  let u = normUnit(unit);
  let x = v;
  if (water && liters && isMetricVolume(u)) {
    const l = convert(v, u, "L");
    if (Math.abs(l) < 1000) [x, u] = [l, "L"];
    else [x, u] = [convert(v, u, "m³"), "m³"];
  }
  return `${fmtNum(x, locale, digitsFor(x, u))}${u ? ` ${u}` : ""}`;
};

export const indexDigits = (unit, config) => {
  // 0 to 6 decimals: Intl throws past 100, and a negative count is no count.
  const d = config?.index_decimals;
  if (Number.isInteger(d) && d >= 0 && d <= 6) return d;
  const u = normUnit(unit);
  return u === "m³" ? 3 : u === "ft³" || u === "CCF" || u === "gal" ? 1 : 0;
};

export const PCT_FMT = {};
export const fmtPct = (v, locale) =>
  (PCT_FMT[locale] ??= new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" })).format(v);

// With the currency's own decimals: two for the euro, none for the yen.
export const MONEY_FMT = {};
export const fmtMoney = (v, currency, locale) => {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  try {
    return (MONEY_FMT[`${locale}|${currency}`] ??= new Intl.NumberFormat(locale, { style: "currency", currency })).format(v);
  } catch (_err) {
    return `${fmtNum(v, locale, 2, 2)} ${currency}`;
  }
};

// "HH:MM" or "HH:MM:SS" (time selector) → minutes after midnight.
export const parseTime = (s, fallback) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(s ?? ""));
  if (!m || +m[1] > 23 || +m[2] > 59) return parseTime(fallback, "00:00");
  return +m[1] * 60 + +m[2];
};

// Local calendar arithmetic (the browser's time zone, the one Home Assistant's frontend shows).
export const startOfDay = (ms) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
export const addDays = (ms, n) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes()).getTime();
};
export const atMinutes = (dayMs, minutes) => {
  const d = new Date(dayMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, minutes).getTime();
};
export const startOfMonth = (ms, n = 0) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime();
};
export const startOfYear = (ms, n = 0) => new Date(new Date(ms).getFullYear() + n, 0, 1).getTime();
export const startOfWeek = (ms, firstDay = 1) => {
  const day = startOfDay(ms);
  return addDays(day, -((new Date(day).getDay() - firstDay + 7) % 7));
};
export const FIRST_WEEKDAY = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
// Home Assistant's first day of the week; "language" (its default) follows the locale (Sunday for en-US…).
export const firstWeekday = (hass) => {
  const fw = FIRST_WEEKDAY[hass?.locale?.first_weekday];
  if (fw !== undefined) return fw;
  try {
    const loc = new Intl.Locale(hass?.locale?.language || hass?.language || "en");
    const day = (loc.getWeekInfo?.() ?? loc.weekInfo)?.firstDay;
    return Number.isInteger(day) ? day % 7 : 1;
  } catch (_err) {
    return 1;
  }
};

export const periodStart = (kind, now, fw) =>
  kind === "day" ? startOfDay(now) : kind === "week" ? startOfWeek(now, fw) : kind === "month" ? startOfMonth(now) : startOfYear(now);
export const shiftPeriod = (kind, start, n) =>
  kind === "day" ? addDays(start, n) : kind === "week" ? addDays(start, 7 * n) : kind === "month" ? startOfMonth(start, n) : startOfYear(start, n);

// Statistics rows as { s, e, v }: start and end in ms, `change` as v. Home Assistant sends ms (2023.3+) or ISO strings.
export const toMs = (x) => (typeof x === "number" ? (x < 1e11 ? x * 1000 : x) : Date.parse(x));
// `daily`: Home Assistant cuts days at the server's midnight; each daily row is moved to the browser's day holding its
// middle, so that days, weeks and months stay right when the browser is in another time zone than the server.
export const statRows = (list, daily = false) =>
  (Array.isArray(list) ? list : [])
    .map((r) => ({ s: toMs(r.start), e: toMs(r.end), v: r.change === null || r.change === undefined ? Number.NaN : Number(r.change) }))
    .filter((r) => Number.isFinite(r.s) && Number.isFinite(r.v))
    .map((r) => {
      const e = Number.isFinite(r.e) && r.e > r.s ? r.e : r.s + (daily ? 24 * HOUR : HOUR);
      if (!daily) return { ...r, e };
      const s = startOfDay((r.s + e) / 2);
      return { ...r, s, e: addDays(s, 1) };
    })
    .sort((a, b) => a.s - b.s);

// End of the data the statistics hold: the last hourly row (a day for an import of daily values at midnight, as
// Suez's or Gazpar's), else the last daily row, never after now. Hourly statistics are compiled after each hour and
// imported ones can be days late, so "so far" means up to there.
export const coverageEnd = (stats, now) => {
  const h = stats.hourly;
  if (h.length) {
    const last = h[h.length - 1];
    const before = h[h.length - 2];
    const dayImport = last.s === startOfDay(last.s) && (!before || last.s - before.s >= 23 * HOUR);
    return Math.min(now, dayImport ? addDays(last.s, 1) : last.e);
  }
  return stats.daily.length ? Math.min(now, stats.daily[stats.daily.length - 1].e) : now;
};

// WebSocket answers shared for 30 seconds by the cards of one Home Assistant connection (a card and its mini card on
// the same meter ask once).
export const WS_CACHE = new WeakMap();
export const sharedWS = (hass, msg) => {
  const owner = hass.connection || hass;
  const cache = WS_CACHE.get(owner) || new Map();
  WS_CACHE.set(owner, cache);
  const key = JSON.stringify(msg);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30000) return hit.promise;
  const promise = hass.callWS(msg);
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => cache.delete(key));
  for (const [k, v] of cache) if (Date.now() - v.at >= 30000) cache.delete(k);
  return promise;
};

// Rows that start in [from, to), counted whole.
export const sumFrom = (rows, from, to) => rows.reduce((a, r) => (r.s >= from && r.s < to ? a + r.v : a), 0);
export const anyFrom = (rows, from, to) => rows.some((r) => r.s >= from && r.s < to);
// Rows overlapping [from, to), each counted for the share of its span inside.
export const sumOverlap = (rows, from, to) =>
  rows.reduce((a, r) => {
    const o = Math.min(r.e, to) - Math.max(r.s, from);
    return o > 0 ? a + r.v * Math.min(1, o / (r.e - r.s)) : a;
  }, 0);

// Consumption of today (hourly rows, else the daily row of today).
export const todayOf = (stats, now) => {
  const day = startOfDay(now);
  return stats.hourly.length ? sumFrom(stats.hourly, day, Infinity) : sumFrom(stats.daily, day, Infinity);
};

// A span [from, to) has data when a row of the statistics starts in it. One without any row has no value (null, shown
// as "—"), not 0: a source imported a day late (Enedis through HA Linky, Gazpar, Suez) has nothing for today yet. A real
// zero still comes as a row with a change of 0. The one exception is a span that started less than 1 h 30 ago on a
// source that is up to date (its data reaches the span's start): the recorder compiles an hour only once it is over.
export const STAT_GRACE = 1.5 * HOUR;
export const hasData = (stats, rows, from, to, now) =>
  anyFrom(rows, from, to) || (now - from < STAT_GRACE && from <= now && coverageEnd(stats, now) >= from);

// Current period so far and the previous one up to the same point: the same time elapsed since its start as the
// current period's data covers (up to now with `live`, when the current value comes from a live helper), never past
// the previous period's own end (31 March against February).
export const periodValues = (stats, kind, now, fw, live = false) => {
  const start = periodStart(kind, now, fw);
  const prev = shiftPeriod(kind, start, -1);
  const day = startOfDay(now);
  const today = todayOf(stats, now);
  const fine = kind === "day" && stats.hourly.length ? stats.hourly : stats.daily;
  const todayRows = stats.hourly.length ? stats.hourly : stats.daily;
  const seen = kind === "day" ? hasData(stats, todayRows, day, Infinity, now) : anyFrom(stats.daily, start, day) || hasData(stats, todayRows, day, Infinity, now);
  const cur = !seen ? null : kind === "day" ? today : sumFrom(stats.daily, start, day) + today;
  const elapsed = (live ? now : coverageEnd(stats, now)) - start;
  const has = elapsed > 0 && anyFrom(fine, prev, start);
  return { cur, prev: has ? sumOverlap(fine, prev, Math.min(start, prev + elapsed)) : null, start };
};

// Bars of the history chart: the slots of the current period (hours, days or months) with the same slot of the
// previous period. A slot still to come has no value (null).
export const chartSlots = (stats, kind, now, fw) => {
  const start = periodStart(kind, now, fw);
  const day = startOfDay(now);
  const today = todayOf(stats, now);
  const todayRows = stats.hourly.length ? stats.hourly : stats.daily;
  const slots = [];
  // A slot without any row has no value (see hasData): no bar, "—" in its label.
  const seen = (from, to) => anyFrom(stats.daily, from, Math.min(to, day)) || (day >= from && day < to && hasData(stats, todayRows, day, Infinity, now));
  const cur = (from, to) => (from > now || !seen(from, to) ? null : sumFrom(stats.daily, from, Math.min(to, day)) + (day >= from && day < to ? today : 0));
  const past = (rows, from, to) => (anyFrom(rows, from, to) ? sumFrom(rows, from, to) : null);
  if (kind === "day") {
    for (let h = 0; h < 24; h++) {
      const from = start + h * HOUR;
      const value = from > now || !hasData(stats, stats.hourly, from, from + HOUR, now) ? null : sumFrom(stats.hourly, from, from + HOUR);
      const p = addDays(from, -1);
      slots.push({ from, to: from + HOUR, value, prev: past(stats.hourly, p, p + HOUR) });
    }
  } else if (kind === "week") {
    for (let i = 0; i < 7; i++) {
      const from = addDays(start, i);
      const to = addDays(start, i + 1);
      slots.push({ from, to, value: cur(from, to), prev: past(stats.daily, addDays(from, -7), addDays(from, -6)) });
    }
  } else if (kind === "month") {
    const end = startOfMonth(start, 1);
    const prevStart = startOfMonth(start, -1);
    for (let from = start, i = 0; from < end; from = addDays(start, ++i)) {
      const to = addDays(start, i + 1);
      const p = addDays(prevStart, i);
      slots.push({ from, to, value: cur(from, to), prev: p < start ? past(stats.daily, p, addDays(prevStart, i + 1)) : null });
    }
  } else {
    for (let m = 0; m < 12; m++) {
      const from = startOfMonth(start, m);
      const to = startOfMonth(start, m + 1);
      slots.push({ from, to, value: cur(from, to), prev: past(stats.daily, startOfMonth(start, m - 12), startOfMonth(start, m - 11)) });
    }
  }
  return slots;
};

// Price tiers: [{ up_to, price }] sorted by `up_to` (Infinity for the open one, the last), in the billed quantity (kWh, m³…).
// `up_to_kwh` is read as `up_to`; an entry without a finite price of 0 or more, or with an `up_to` that is set but not
// a number above 0, is left out. Nothing left: null.
const tierNumber = (x) => (x === null || x === undefined || x === "" || typeof x === "boolean" ? Number.NaN : Number(x));
export const normTiers = (list) => {
  if (!Array.isArray(list)) return null;
  const tiers = [];
  for (const e of list) {
    if (!e || typeof e !== "object") continue;
    const price = tierNumber(e.price);
    const raw = e.up_to ?? e.up_to_kwh;
    const upTo = raw === null || raw === undefined || raw === "" ? Number.POSITIVE_INFINITY : tierNumber(raw);
    if (Number.isFinite(price) && price >= 0 && upTo > 0 && !Number.isNaN(upTo)) tiers.push({ up_to: upTo, price });
  }
  tiers.sort((a, b) => (a.up_to === b.up_to ? 0 : a.up_to < b.up_to ? -1 : 1));
  // Past the first open tier nothing is reached.
  const open = tiers.findIndex((x) => x.up_to === Number.POSITIVE_INFINITY);
  if (open >= 0) tiers.length = open + 1;
  return tiers.length ? tiers : null;
};

// Cost of the quantity from the monthly total `from` up to `to`; the last tier goes on past its limit.
export const tierCost = (tiers, from, to) => {
  let cost = 0;
  let low = 0;
  tiers.forEach((x, i) => {
    const high = i === tiers.length - 1 ? Number.POSITIVE_INFINITY : x.up_to;
    const span = Math.min(to, high) - Math.max(from, low);
    if (span > 0) cost += span * x.price;
    low = high;
  });
  return cost;
};

// Price of the next unit once `at` has been used this month.
export const tierPriceAt = (tiers, at) => tiers.find((x, i) => at < x.up_to || i === tiers.length - 1).price;

// Billing day of the month: 1 to 28 (1 when missing or invalid).
export const billingDay = (x) => {
  const d = Math.trunc(tierNumber(x));
  return d >= 1 && d <= 28 ? d : 1;
};
// Start (local time) of the billing month holding `ms`.
export const billingStart = (ms, day = 1) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth() - (d.getDate() < day ? 1 : 0), day).getTime();
};

// The rows the cost walks through: the days before today, then today's hours (or its daily row), as todayOf does.
export const costRows = (stats, now) => {
  const day = startOfDay(now);
  return [...stats.daily.filter((r) => r.s < day), ...(stats.hourly.length ? stats.hourly : stats.daily).filter((r) => r.s >= day)];
};

// Cost of the rows starting in [from, to), sorted: the monthly total starts from zero at each billing start and is
// first carried from the one before `from` up to it. `scale` turns a row's value into the billed quantity. A negative
// change counts for nothing. Returns the cost, the quantity of the interval and the monthly total at its end.
export const intervalCost = (rows, tiers, from, to, day, scale = 1) => {
  let cycle = billingStart(from, day);
  let total = 0;
  let cost = 0;
  let used = 0;
  for (const r of rows) {
    if (r.s < cycle || r.s >= to) continue;
    const q = Math.max(0, r.v * scale);
    if (r.s >= from) {
      const start = billingStart(r.s, day);
      if (start > cycle) {
        cycle = start;
        total = 0;
      }
      cost += tierCost(tiers, total, total + q);
      used += q;
    }
    total += q;
  }
  return { cost, used, total };
};

// Night window that ended last: [start, end) in ms, crossing midnight when it starts after it ends (23:00 → 05:00).
export const nightWindow = (now, startStr, endStr) => {
  const sm = parseTime(startStr, DEFAULT_LEAK.start);
  const em = parseTime(endStr, DEFAULT_LEAK.end);
  let end = atMinutes(startOfDay(now), em);
  if (end > now) end = atMinutes(addDays(startOfDay(now), -1), em);
  let start = atMinutes(startOfDay(end), sm);
  if (start >= end) start = atMinutes(addDays(startOfDay(end), -1), sm);
  return { start, end };
};

// Leak check on the last night: every hour of the window used at least `threshold` (sensor unit per hour).
// null when the hourly statistics do not cover the window: its first and last hours must have a row (not compiled yet,
// imported data a day late, or daily values only).
export const nightCheck = (stats, now, startStr, endStr, threshold) => {
  const { start, end } = nightWindow(now, startStr, endStr);
  if (!stats.hourly.length || stats.hourly[0].s > start) return null;
  if (!anyFrom(stats.hourly, start, start + HOUR) || !anyFrom(stats.hourly, end - HOUR, end)) return null;
  const hours = [];
  for (let h = start; h < end; h += HOUR) hours.push(sumFrom(stats.hourly, h, h + HOUR));
  if (!hours.length) return null;
  const lowest = Math.min(...hours);
  return { start, end, hours, lowest, leak: lowest >= threshold && lowest > 0 };
};

// The flow that has not stopped up to the last complete hour: how many whole hours in a row used at least `threshold`,
// since when, and the lowest of them. Null without hourly statistics up to the last hour.
export const flowRun = (stats, now, threshold) => {
  const rows = stats?.hourly || [];
  const last = Math.floor(now / HOUR) * HOUR;
  if (!rows.length || !anyFrom(rows, last - HOUR, last)) return null;
  let hours = 0;
  let lowest = Infinity;
  for (let h = last - HOUR; h >= rows[0].s; h -= HOUR) {
    const v = sumFrom(rows, h, h + HOUR);
    if (!(v >= threshold && v > 0)) break;
    hours++;
    lowest = Math.min(lowest, v);
  }
  return { hours, since: last - hours * HOUR, lowest: hours ? lowest : 0 };
};

// Today's use so far (the current hour's partial statistics included, as the Today tile counts it) against the usual by
// the same time: the average of the same hours of the `days` days before, with the share of the hour gone by of their
// next hour (the days the statistics cover in full). Null early in the day (before 03:00) or without them.
export const usualCheck = (stats, now, days) => {
  const rows = stats?.hourly || [];
  const day = startOfDay(now);
  const last = Math.floor(now / HOUR) * HOUR;
  if (!rows.length || last - day < 3 * HOUR || !anyFrom(rows, last - HOUR, last)) return null;
  const past = [];
  for (let d = 1; d <= days; d++) {
    const from = addDays(day, -d);
    const to = from + (last - day);
    if (anyFrom(rows, from, from + HOUR) && anyFrom(rows, to, to + HOUR)) past.push(sumFrom(rows, from, to) + ((now - last) / HOUR) * sumFrom(rows, to, to + HOUR));
  }
  if (past.length < 3) return null;
  const usual = past.reduce((a, b) => a + b, 0) / past.length;
  return { today: sumFrom(rows, day, Infinity), usual, at: now, days: past.length };
};

// Water threshold is given in L/h: moved to the sensor's unit. Gas: already in the sensor's unit per hour.
export const leakThreshold = (config, type, unit) => {
  const v = Number(config.leak_threshold ?? DEFAULT_LEAK[type]);
  const x = Number.isFinite(v) && v > 0 ? v : DEFAULT_LEAK[type];
  return type === "water" && normUnit(unit) in VOLUME_L ? convert(x, "L", unit) : x;
};

// An energy sensor is a meter only when it counts up (state_class total / total_increasing): plain `power` sensors in W
// are not, and `energy` sensors without a cumulative state_class (a rate, a daily reset helper's value) are skipped.
export const METER_DC = { water: 0, gas: 1, energy: 2 };
export const meterOf = (s) => {
  const dc = s?.attributes?.device_class;
  if (!s?.entity_id?.startsWith("sensor.") || !(dc in METER_DC)) return false;
  return dc !== "energy" || ["total", "total_increasing"].includes(s.attributes.state_class);
};
// Meters first: a cumulative sensor (state_class total / total_increasing), then water, gas, electricity.
export const listMeters = (hass) =>
  Object.values(hass?.states || {})
    .filter(meterOf)
    .sort((a, b) => {
      const rank = (s) => (["total", "total_increasing"].includes(s.attributes.state_class) ? 0 : 6) + METER_DC[s.attributes.device_class];
      return rank(a) - rank(b) || a.entity_id.localeCompare(b.entity_id);
    });

// An imported statistic of daily volumes (Veolia Compteur, Suez, SEDIF…) keeps one row a day in the hourly table, at
// the same hour (local midnight, or the portal's reading time): not hourly data (no Day tab, no hourly leak checks).
// A sensor's own statistics are always hourly.
export const dailyOnly = (rows, imported) => {
  if (!imported || !rows.length) return rows;
  const hour = new Date(rows[0].s).getHours();
  const days = new Set(rows.map((r) => startOfDay(r.s)));
  return days.size === rows.length && rows.every((r) => new Date(r.s).getHours() === hour) ? [] : rows;
};

// Integrations whose readings come as an imported statistic dated on the day of use, where their sensors' own
// statistics fall on the day the portal published (or have none), by platform: the statistic id around the contract
// ("prefix|suffix", in order of preference), the translation keys of the sensors the card reads on their device,
// `contractId: false` when the device identifier is not the contract (the only statistic is then taken) and
// `index: false` when no sensor holds the meter index.
export const IMPORTED = {
  veolia_compteur: { stats: ["veolia_compteur:eau_"], price: "water_price", overdue: "reading_overdue", date: "reading_date" },
  suez_water: { stats: ["suez_water:|_water_consumption_statistics"], price: "water_price", index: false },
  eauidf: { stats: ["eauidf:|_water_consumption"] },
  agur: { stats: ["agur:water_consumption_"], contractId: false },
  eaux_marseille: { stats: ["eaux_marseille:daily_consumption_"] },
  veolia_water: { stats: ["veolia_water:hourly_consumption_", "veolia_water:daily_consumption_"] },
  veolia: { stats: ["veolia:|_daily_consumption"] },
};

export const umSlug = (v) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

// The meter's integration, if it is one of them, and the other sensors of its device by translation key:
// { platform, keys: { water_price: entity_id, … } }, or null.
export const importedSiblings = (hass, entity) => {
  const reg = hass?.entities?.[entity];
  if (!Object.hasOwn(IMPORTED, reg?.platform || "") || !reg.device_id) return null;
  const keys = {};
  for (const e of Object.values(hass.entities)) {
    if (e.device_id === reg.device_id && e.platform === reg.platform && e.translation_key && !keys[e.translation_key]) keys[e.translation_key] = e.entity_id;
  }
  return { platform: reg.platform, keys };
};

// Its statistic among the recorder's: the one of the device's contract (in its identifiers, else as a word of its
// name), in order of preference; else, when the device does not tell its contract, the only one there is; else none.
export const importedStatistic = (ids, platform, device) => {
  const spec = IMPORTED[platform];
  if (!spec) return null;
  const known = spec.contractId !== false ? (device?.identifiers || []).filter((i) => i?.[0] === platform).map((i) => umSlug(i[1])) : [];
  const name = `_${umSlug(device?.name)}_`;
  const lists = spec.stats.map((pattern) => {
    const [prefix, suffix = ""] = pattern.split("|");
    return ids
      .filter((id) => id.startsWith(prefix) && id.endsWith(suffix) && id.length > prefix.length + suffix.length)
      .map((id) => ({ id, contract: id.slice(prefix.length, id.length - suffix.length) }));
  });
  for (const test of [(c) => known.includes(c), (c) => name.includes(`_${c}_`)]) {
    for (const list of lists) {
      const hit = list.find((x) => test(x.contract));
      if (hit) return hit.id;
    }
  }
  // A contract known and not found has no statistic (a meter read every quarter): never another contract's.
  if (known.length) return null;
  const first = lists.find((list) => list.length);
  return first?.length === 1 ? first[0].id : null;
};

// utility_meter helpers fed by this meter, by period: { day: entity_id, … }.
export const UM_PERIODS = { daily: "day", weekly: "week", monthly: "month", yearly: "year" };
export const utilityMeters = (hass, entity) => {
  const out = {};
  for (const s of Object.values(hass?.states || {})) {
    const a = s.attributes || {};
    const p = UM_PERIODS[a.meter_period];
    if (p && a.source === entity && s.entity_id.startsWith("sensor.") && !out[p]) out[p] = s.entity_id;
  }
  return out;
};

export const isOutside = (card, ev) => {
  const path = ev.composedPath();
  return !path.includes(card) && !path.some((n) => ["HA-MORE-INFO-DIALOG", "HA-DIALOG", "DIALOG"].includes(n.tagName));
};

// "A click elsewhere" is caught on the pointer, not only on the click event: on iOS (Safari and the companion app)
// a tap on something that is not clickable (the background, an empty spot, a card with no action) sends no click to
// the page. It counts when the press and the release are both outside the card (a slider dragged out of the card
// does not fold it), and a scroll does not count (the browser cancels the pointer). Keyboard clicks still go through
// the click event.
export const watchOutside = (card, handler) => {
  let downOutside = false;
  const onDown = (ev) => {
    downOutside = isOutside(card, ev);
  };
  const onUp = (ev) => {
    if (downOutside && isOutside(card, ev)) handler(ev);
    downOutside = false;
  };
  const onClick = (ev) => {
    if (ev.detail === 0 && isOutside(card, ev)) handler(ev);
  };
  return {
    on() {
      document.addEventListener("pointerdown", onDown, true);
      document.addEventListener("pointerup", onUp, true);
      document.addEventListener("click", onClick, true);
    },
    // A tap (press and release at the same spot), for the tests.
    tap(ev) {
      onDown(ev);
      onUp(ev);
    },
    off() {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("click", onClick, true);
    },
  };
};

// ---------------------------------------------------------------------------
// Drawn meters (inline SVG, so that their animations run in the card): a brass water meter on its pipe and a gas meter
// cabinet. `active`: water or gas flowing right now (the flow sensor, else the statistics of the current hour) — the
// water meter's star wheel spins and water ripples along the pipe, the gas meter's last digit rolls and its flame
// flickers. `leak`: drops fall from the pipe joint into a growing puddle, the meter pulses red.
// ---------------------------------------------------------------------------

export const digitsOf = (v, n) => (v === null ? "-".repeat(n) : String(Math.floor(Math.abs(v)) % 10 ** n).padStart(n, "0"));

export const waterArt = (index, uid = "") =>
  '<svg viewBox="0 0 80 88" aria-hidden="true"><defs>' +
  `<radialGradient id="um-brass${uid}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#f3d58a"/><stop offset=".55" stop-color="#c9973c"/><stop offset="1" stop-color="#8a6420"/></radialGradient>` +
  `<linearGradient id="um-pipe${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe4ea"/><stop offset=".5" stop-color="#aab3bd"/><stop offset="1" stop-color="#7d8792"/></linearGradient>` +
  `<radialGradient id="um-glass${uid}" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3e9ef"/></radialGradient></defs>` +
  '<ellipse class="puddle" cx="62" cy="84" rx="12" ry="2.6"/>' +
  `<rect x="0" y="58" width="80" height="12" rx="2" fill="url(#um-pipe${uid})"/>` +
  '<g class="ripples"><path d="M6 64h7M30 64h6M54 64h7"/></g>' +
  '<rect x="8" y="55" width="7" height="18" rx="1.5" fill="#c9973c" stroke="#8a6420" stroke-width=".6"/>' +
  '<rect x="65" y="55" width="7" height="18" rx="1.5" fill="#c9973c" stroke="#8a6420" stroke-width=".6"/>' +
  '<path class="drop" d="M62 72c0 0-2.2 3-2.2 4.4a2.2 2.2 0 0 0 4.4 0c0-1.4-2.2-4.4-2.2-4.4z"/>' +
  '<circle class="halo" cx="40" cy="34" r="30"/>' +
  `<circle cx="40" cy="34" r="27" fill="url(#um-brass${uid})" stroke="#7a5518" stroke-width="1"/>` +
  `<circle cx="40" cy="34" r="21" fill="url(#um-glass${uid})" stroke="#9aa5b1" stroke-width=".8"/>` +
  '<rect x="27" y="22" width="26" height="8" rx="1.5" fill="#1d2632"/>' +
  `<text class="digits" x="40" y="28.3" text-anchor="middle">${esc(digitsOf(index, 5))}</text>` +
  '<g stroke="#9aa5b1" stroke-width=".7"><path d="M40 14.5v2.5M40 51v2.5M20.5 34H23M57 34h2.5"/></g>' +
  '<g class="star" transform="translate(40 41)"><path d="M0-6 1.4-1.4 6 0 1.4 1.4 0 6-1.4 1.4-6 0-1.4-1.4z" fill="#e53935"/><circle r="1.3" fill="#fff"/></g>' +
  "</svg>";

export const gasArt = (index, uid = "") =>
  '<svg viewBox="0 0 80 88" aria-hidden="true"><defs>' +
  `<linearGradient id="um-box${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#ddd3bd"/></linearGradient>` +
  `<linearGradient id="um-gpipe${uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e2c25a"/><stop offset=".5" stop-color="#fbe58a"/><stop offset="1" stop-color="#c9a332"/></linearGradient>` +
  `<clipPath id="um-roll${uid}"><rect x="51" y="19" width="6" height="9"/></clipPath></defs>` +
  `<rect x="24" y="66" width="7" height="22" fill="url(#um-gpipe${uid})"/><rect x="49" y="66" width="7" height="22" fill="url(#um-gpipe${uid})"/>` +
  '<rect class="halo" x="7" y="1" width="66" height="70" rx="10"/>' +
  `<rect x="11" y="5" width="58" height="62" rx="7" fill="url(#um-box${uid})" stroke="#bfb397" stroke-width="1"/>` +
  '<rect x="17" y="15" width="46" height="17" rx="2.5" fill="#1d2632"/>' +
  `<text class="digits" x="34" y="26.2" text-anchor="middle">${esc(digitsOf(index, 5).slice(0, 4))}</text>` +
  `<g clip-path="url(#um-roll${uid})"><g class="roll"><text class="digits red" x="54" y="26.2" text-anchor="middle">${esc(digitsOf(index, 1))}</text><text class="digits red" x="54" y="35.2" text-anchor="middle">${esc(String((Math.floor(Math.abs(index ?? 0)) + 1) % 10))}</text></g></g>` +
  '<rect x="17" y="38" width="46" height="5" rx="2.5" fill="#cfc4aa"/>' +
  '<circle cx="54" cy="55" r="7" fill="#fff" stroke="#bfb397" stroke-width=".8"/>' +
  '<path class="flame" d="M54 49.5c.5 2.2-1 3.2-2 4.5-1 1.3-1.7 2.4-1.7 3.9 0 2.1 1.6 3.6 3.7 3.6s3.7-1.5 3.7-3.6c0-1.6-.7-2.7-1.4-3.7-.2.9-.6 1.6-1.3 1.9.2-1.9-.2-4.2-1-6.6z"/>' +
  '<rect x="19" y="50" width="22" height="2.4" rx="1.2" fill="#d9cfb7"/><rect x="19" y="55" width="16" height="2.4" rx="1.2" fill="#d9cfb7"/>' +
  "</svg>";

// Electricity meter, three drawings (`picture_style`): `digital` a wall smart meter (its index digits, a mains LED and a
// power bar), `disc` the classic Ferraris meter (an aluminium disc that spins the faster the more is drawn), `submeter`
// a module clamped on a wire (a current that runs along the wire, a power screen in W). `active`: power is being drawn
// now. `high`: above the daily limit — the meter pulses red and the disc or the current speeds up.
export const elecDigital = (index) =>
  '<rect x="31" y="70" width="18" height="18" fill="#9aa5b1"/>' +
  '<rect class="halo" x="12" y="4" width="56" height="70" rx="12"/>' +
  '<rect x="15" y="6" width="50" height="66" rx="9" fill="#eef2ea" stroke="#bcc6b4" stroke-width="1"/>' +
  '<path d="M15 15a9 9 0 0 1 9-9h32a9 9 0 0 1 9 9v3H15z" fill="#2e7d32"/>' +
  '<rect x="21" y="25" width="38" height="15" rx="2.5" fill="#10261a"/>' +
  `<text class="digits" x="40" y="35" text-anchor="middle">${esc(digitsOf(index, 6))}</text>` +
  '<rect class="elec-scan" x="22" y="26" width="5" height="13"/>' +
  '<text class="unit elec-unit" x="40" y="47" text-anchor="middle">kWh</text>' +
  '<circle class="elec-led" cx="27" cy="53" r="2"/><circle cx="34" cy="53" r="2" fill="#cfd8c8"/><circle cx="41" cy="53" r="2" fill="#cfd8c8"/>' +
  '<rect x="21" y="60" width="38" height="5" rx="2.5" fill="#d3dccb"/>' +
  '<rect class="elec-bar" x="21" y="60" width="38" height="5" rx="2.5"/>';

export const elecDisc = (index, uid = "") =>
  `<defs><radialGradient id="um-edome${uid}" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe6ee"/></radialGradient></defs>` +
  '<rect x="34" y="66" width="12" height="22" fill="#9aa5b1"/>' +
  '<circle class="halo" cx="40" cy="36" r="31"/>' +
  '<circle cx="40" cy="36" r="30" fill="#e9eef3" stroke="#b7c0ca" stroke-width="1.5"/>' +
  `<circle cx="40" cy="36" r="24.5" fill="url(#um-edome${uid})" stroke="#c3ccd6" stroke-width="1"/>` +
  '<rect x="26" y="19" width="28" height="9" rx="1.5" fill="#1d2632"/>' +
  `<text class="digits" x="40" y="26" text-anchor="middle">${esc(digitsOf(index, 5))}</text>` +
  '<ellipse cx="40" cy="45" rx="17" ry="6.5" fill="#cdd5dd" stroke="#aeb7c1" stroke-width=".8"/>' +
  '<g class="elec-disc"><rect x="39" y="38.5" width="2" height="13" rx="1" fill="#2b333c"/></g>' +
  '<text class="unit elec-unit" x="40" y="58.5" text-anchor="middle">kWh</text>';

export const elecSubmeter = (power) =>
  '<path d="M2 62 H78" stroke="#5b6670" stroke-width="6" fill="none" stroke-linecap="round"/>' +
  '<path class="elec-cur" d="M2 62 H78"/>' +
  '<path d="M62 54a8 8 0 1 0 0 16" fill="none" stroke="#9aa5b1" stroke-width="3.4" stroke-linecap="round"/>' +
  '<path d="M62 54a8 8 0 1 1 0 16" fill="none" stroke="#c2cad2" stroke-width="3.4" stroke-linecap="round" opacity=".5"/>' +
  '<rect class="halo" x="13" y="6" width="42" height="42" rx="9"/>' +
  '<rect x="15" y="8" width="38" height="38" rx="7" fill="#f3f6f1" stroke="#b7c0ca" stroke-width="1"/>' +
  '<rect x="15" y="8" width="38" height="8" rx="7" fill="#2e7d32"/><rect x="15" y="13" width="38" height="3" fill="#2e7d32"/>' +
  '<rect x="20" y="20" width="28" height="14" rx="2" fill="#10261a"/>' +
  `<text class="digits" style="font-size:5.4px" x="34" y="29.5" text-anchor="middle">${esc(power)}</text>` +
  '<text class="unit elec-unit" x="44" y="42" text-anchor="middle">W</text>' +
  '<circle class="elec-led" cx="22" cy="40" r="2.3"/>';

export const ELEC_ARTS = { digital: elecDigital, disc: elecDisc, submeter: elecSubmeter };
export const electricArt = (index, style, power, uid = "") =>
  `<svg viewBox="0 0 80 88" aria-hidden="true">${(ELEC_ARTS[style] || elecDigital)(style === "submeter" ? power : index, uid)}</svg>`;

export const ART_STYLE = `
  .picture { flex: none; display: flex; align-items: center; justify-content: center; }
  .picture svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 3px 6px rgba(0,0,0,.18)); }
  .picture .digits { font: 600 6.4px/1 ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; fill: #e8f1f8; letter-spacing: .4px; }
  .picture .digits.red { fill: #ff8a80; }
  .picture .ripples path { fill: none; stroke: #e3f2fd; stroke-width: 1.6; stroke-linecap: round; opacity: 0; }
  .picture .star { transform-box: view-box; }
  .picture .drop { fill: #4fc3f7; opacity: 0; }
  .picture .puddle { fill: #4fc3f7; opacity: 0; transform-box: fill-box; transform-origin: 50% 50%; }
  .picture .halo { fill: none; stroke: var(--um-crit); stroke-width: 2.5; opacity: 0; transform-box: fill-box; transform-origin: 50% 50%; }
  .picture .flame { fill: #b0bec5; transform-box: fill-box; transform-origin: 50% 100%; }
  .picture.active .ripples path { animation: um-ripple 1.5s linear infinite; }
  .picture.active .ripples path:nth-child(2) { animation-delay: -.5s; }
  .picture.active .ripples path:nth-child(3) { animation-delay: -1s; }
  .picture.active .star { animation: um-spin 1.5s linear infinite; }
  .picture.active .flame { fill: #ff9800; animation: um-flame 1s ease-in-out infinite; }
  .picture.active .roll { animation: um-roll 3s ease-in-out infinite; }
  .picture.leak .drop { animation: um-drip 1.5s ease-in infinite; }
  .picture.leak .puddle { animation: um-puddle 3s ease-in-out infinite; }
  .picture.leak .halo { animation: um-halo 1.5s ease-out infinite; }
  @keyframes um-ripple { 0% { opacity: 0; transform: translateX(-4px); } 25% { opacity: .9; } 75% { opacity: .9; } 100% { opacity: 0; transform: translateX(14px); } }
  @keyframes um-spin { from { transform: translate(40px, 41px) rotate(0deg); } to { transform: translate(40px, 41px) rotate(360deg); } }
  @keyframes um-flame { 0%, 100% { transform: scale(1, 1); } 30% { transform: scale(.9, 1.12); } 60% { transform: scale(1.06, .92); } }
  @keyframes um-roll { 0%, 40% { transform: translateY(0); } 60%, 100% { transform: translateY(-9px); } }
  @keyframes um-drip { 0% { opacity: 0; transform: translateY(-2px); } 15% { opacity: 1; } 85% { opacity: 1; transform: translateY(8px); } 100% { opacity: 0; transform: translateY(9px); } }
  @keyframes um-puddle { 0%, 100% { opacity: .45; transform: scale(.75, 1); } 50% { opacity: .7; transform: scale(1, 1); } }
  @keyframes um-halo { 0% { opacity: .8; transform: scale(.94); } 100% { opacity: 0; transform: scale(1.08); } }
  /* Electricity meters: digital (LED, power bar, screen sweep), disc (Ferraris), submeter (current along the wire). */
  .picture .elec-unit { fill: #8fb89a; }
  .picture .elec-led { fill: #9fb7a4; }
  .picture .elec-bar { fill: #43a047; transform-box: fill-box; transform-origin: 0 50%; transform: scaleX(.18); }
  .picture .elec-scan { fill: #8fffbf; opacity: 0; }
  .picture .elec-disc { transform-box: fill-box; transform-origin: 50% 50%; }
  .picture .elec-cur { fill: none; stroke: #66bb6a; stroke-width: 2.6; stroke-linecap: round; stroke-dasharray: 4 11; opacity: 0; }
  .picture.active .elec-led { fill: #43a047; animation: um-eblink 1.1s steps(1, end) infinite; }
  .picture.active .elec-bar { animation: um-ebar 2.6s ease-in-out infinite; }
  .picture.active .elec-scan { animation: um-escan 2.2s ease-in-out infinite; }
  .picture.active .elec-disc { animation: um-edisc 2s linear infinite; }
  .picture.active .elec-cur { opacity: 1; animation: um-eflow 1s linear infinite; }
  .picture.high .halo { animation: um-halo 1.5s ease-out infinite; }
  .picture.high .elec-disc { animation-duration: .7s; }
  .picture.high .elec-cur { stroke: #ffb199; animation-duration: .45s; }
  .picture.high .elec-led { fill: var(--um-crit); animation: um-eblink .5s steps(1, end) infinite; }
  .picture.high .elec-bar { fill: var(--um-crit); transform: scaleX(.92); }
  @keyframes um-eblink { 0%, 55% { opacity: 1; } 56%, 100% { opacity: .25; } }
  @keyframes um-ebar { 0%, 100% { transform: scaleX(.18); } 50% { transform: scaleX(.74); } }
  @keyframes um-escan { 0% { opacity: 0; transform: translateX(-6px); } 20% { opacity: .5; } 60% { opacity: .5; } 100% { opacity: 0; transform: translateX(26px); } }
  @keyframes um-edisc { to { transform: rotate(360deg); } }
  @keyframes um-eflow { to { stroke-dashoffset: -15; } }
`;

// ---------------------------------------------------------------------------
// Illustrated header: a 230 × 80 picture (x 200 to 430; 90 for water, down into the soil) at the right of a 90 px banner,
// over a 10 px ground strip edge to edge, fading in after the text, with the card's own meter drawn big in it. Each kind of
// meter has its own place: water in its pit in the garden, on the pipe running to the house; gas on the house front;
// electricity in the entrance beside the breaker panel (`digital`), on its wooden board in the cellar (`disc`) or on the
// rail of the panel with its clamp around the cable (`submeter`).
// `night`: the night version (the dark theme; `illustration_theme` forces one). No ids, so that two cards on a page never
// share one.
// ---------------------------------------------------------------------------

export const umShade = (night) => (day, dark) => (night ? dark : day);
export const umStars = (night) =>
  night ? `<g fill="#fff" opacity=".8">${[[208, 26], [222, 8], [256, 26], [284, 32], [300, 8], [330, 20], [352, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".7"/>`).join("")}</g>` : "";
// The joints of a brick wall.
export const umBricks = (x1, x2, color) =>
  `<path d="${Array.from({ length: 10 }, (_, i) => `M${x1} ${i * 8}H${x2}${Array.from({ length: Math.ceil((x2 - x1) / 20) }, (_, c) => x1 + 6 + c * 20 + (i % 2) * 10).filter((x) => x < x2).map((x) => `M${x} ${i * 8}v8`).join("")}`).join("")}" stroke="${color}" stroke-width=".8" fill="none"/>`;

// The place behind each meter.
export const UM_SCENES = {
  water: (night) => {
    const k = umShade(night);
    return `${umStars(night)}${night ? `<circle cx="238" cy="15" r="19.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="238" cy="15" r="6.5" fill="#f1ecd2"/><g fill="#d6cfae" opacity=".8"><circle cx="236" cy="13.5" r="1.56"/><circle cx="240.2" cy="16.4" r="1.95"/><circle cx="237.4" cy="18.4" r="0.97"/></g>` : `<circle cx="238" cy="15" r="22.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="238" cy="15" r="7.5" fill="#ffb400"/>`}<g transform="translate(272 14) scale(0.6)"><g fill="${k("#e7f0f9", "#485c7e")}"><circle cx="-17" cy="0" r="7.5"/><circle cx="-8" cy="-7" r="9.5"/><circle cx="5" cy="-10" r="12"/><circle cx="17" cy="-3" r="9"/><circle cx="25" cy="2" r="5.6"/><rect x="-25" y="-2" width="56" height="9.6" rx="4.8"/></g><path d="M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="${k("1", "0.22")}"/><path d="M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6" stroke="${k("#b7cfe6", "#2c3c5b")}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".75"/></g><path d="M200 38Q240 34 270 36T430 32V60H200Z" fill="${k("#b9e0a4", "#24524a")}"/><g transform="translate(222 46) scale(0.8)"><ellipse cx="0" cy="0" rx="13" ry="2" fill="#0b2239" opacity=".2"/><path d="M-1.8 0L-1.2 -17H1.2L1.8 0Z" fill="${k("#6e4027", "#4a3020")}"/><g fill="${k("#8cbf34", "#305b3d")}"><circle cx="-8" cy="-22" r="8"/><circle cx="8" cy="-21" r="8.5"/><circle cx="-4" cy="-31" r="9"/><circle cx="6" cy="-32" r="8"/><circle cx="0" cy="-24" r="9"/></g><path d="M0 -14V-28M0 -20L-5 -25M0 -22L5 -27" stroke="${k("#6e4027", "#4a3020")}" stroke-width="1.3" stroke-linecap="round"/><g fill="none" stroke="${k("#d3ea7a", "#5c8f60")}" stroke-width="1.2" stroke-linecap="round" opacity=".8"><path d="M-10 -34a7 7 0 0 1 5 -4.5M3 -38a6 6 0 0 1 6 0M-14 -25a6 6 0 0 1 2 -3"/></g></g><rect x="374" y="14" width="56" height="32" fill="${k("#f8e7c9", "#5d5545")}"/><path d="M366 17L402 -6L438 17Z" fill="${k("#4f8fb5", "#2f526b")}"/><rect x="382" y="24" width="12" height="12" fill="${k("#bfe2f7", "#ffd86b")}" rx="0.6" stroke="#fff" stroke-width="1.6"/><path d="M388 24V36M382 30H394" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="404" y="24" width="11" height="22" fill="${k("#d9574a", "#8a3a30")}" rx="1"/>
      <rect x="200" y="44" width="230" height="5" fill="${k("#6fbf4b", "#2a5f3d")}"/><rect x="200" y="49" width="230" height="41" fill="${k("#a9784c", "#4a3524")}"/><rect x="200" y="70" width="230" height="20" fill="${k("#8f623c", "#3a2a1d")}"/>
      <ellipse cx="212" cy="60" rx="5" ry="2.6" fill="${k("#c39d78", "#5f4732")}"/><ellipse cx="236" cy="76" rx="5" ry="2.6" fill="${k("#c39d78", "#5f4732")}"/><ellipse cx="262" cy="62" rx="5" ry="2.6" fill="${k("#c39d78", "#5f4732")}"/><ellipse cx="300" cy="84" rx="5" ry="2.6" fill="${k("#c39d78", "#5f4732")}"/><ellipse cx="372" cy="58" rx="5" ry="2.6" fill="${k("#c39d78", "#5f4732")}"/><ellipse cx="404" cy="78" rx="5" ry="2.6" fill="${k("#c39d78", "#5f4732")}"/><ellipse cx="424" cy="62" rx="5" ry="2.6" fill="${k("#c39d78", "#5f4732")}"/><ellipse cx="250" cy="85" rx="5" ry="2.6" fill="${k("#c39d78", "#5f4732")}"/>
      <path d="M190 74H410V44" stroke="${k("#2f7fd8", "#3f8fe8")}" stroke-width="6.5" fill="none" stroke-linejoin="round"/>
      <path class="um-flow" d="M200 73.500H409V46" stroke="${k("#bfe0ff", "#cfe5ff")}" stroke-width="1.6" fill="none" stroke-linejoin="round"/><g transform="translate(-48 0)"><path d="M354 46V34h-7v4" stroke="#8b98a8" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="354" cy="32" r="2" fill="#e5383b"/><path d="M347 40q2.5 3.5 0 4.6q-2.5 -1.1 0 -4.6" fill="#4aa8f0"/><rect x="340" y="42" width="13" height="6" fill="#8fa3b8" rx="1"/></g>
      <g class="um-leak"><ellipse class="um-puddle" cx="394" cy="87" rx="24" ry="3" fill="#6bbdf5"/><path d="M382 70l6 -3l-2 6l5 1l-9 5Z" fill="#dff2ff"/><g transform="translate(388 78)"><path class="um-drop" d="M0 -4q4.5 5.5 0 8q-4.5 -2.5 0 -8" fill="#3fa7ff"/></g><g transform="translate(394 83) scale(0.85)"><path class="um-drop" d="M0 -4q4.5 5.5 0 8q-4.5 -2.5 0 -8" fill="#3fa7ff"/></g><g transform="translate(383 84) scale(0.7)"><path class="um-drop" d="M0 -4q4.5 5.5 0 8q-4.5 -2.5 0 -8" fill="#3fa7ff"/></g><g transform="translate(406 60) scale(0.95)"><path d="M0 -8l9 15h-18Z" fill="#e5383b" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M0 -2.5v4.5M0 4.7v.1" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
  },
  gas: (night) => {
    const k = umShade(night);
    return `${umStars(night)}${night ? `<circle cx="238" cy="16" r="19.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="238" cy="16" r="6.5" fill="#f1ecd2"/><g fill="#d6cfae" opacity=".8"><circle cx="236" cy="14.5" r="1.56"/><circle cx="240.2" cy="17.4" r="1.95"/><circle cx="237.4" cy="19.4" r="0.97"/></g>` : `<circle cx="238" cy="16" r="22.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="238" cy="16" r="7.5" fill="#ffb400"/>`}<g transform="translate(262 22) scale(0.6)"><g fill="${k("#e7f0f9", "#485c7e")}"><circle cx="-17" cy="0" r="7.5"/><circle cx="-8" cy="-7" r="9.5"/><circle cx="5" cy="-10" r="12"/><circle cx="17" cy="-3" r="9"/><circle cx="25" cy="2" r="5.6"/><rect x="-25" y="-2" width="56" height="9.6" rx="4.8"/></g><path d="M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="${k("1", "0.22")}"/><path d="M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6" stroke="${k("#b7cfe6", "#2c3c5b")}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".75"/></g><path d="M200 66Q240 64 268 56T372 58V80H200Z" fill="${k("#b2daa4", "#214250")}"/><path d="M200 76T330 70V80H200Z" fill="${k("#85c366", "#1e4536")}"/><rect x="284" y="0" width="146" height="80" fill="${k("#f8e3c4", "#584f3f")}"/>${umBricks(284, 430, k("#e3c193", "#463e30"))}
      <g transform="translate(262 80) scale(1.15)" fill="${k("#73b22f", "#2b5539")}"><circle cx="-6" cy="-3.5" r="4.5"/><circle cx="0" cy="-6" r="5.5"/><circle cx="6.5" cy="-4" r="5"/><rect x="-10.5" y="-4" width="22" height="4" rx="2"/></g><path d="M240 81v-4" stroke="${k("#4d9438", "#3d7a55")}" stroke-width=".8"/><circle cx="240" cy="76.4" r="1.5" fill="#ff6f91" opacity="${k("1", "0.6")}"/><circle cx="240" cy="76.4" r=".55" fill="#fff3b0"/><path d="M247 81v-4" stroke="${k("#4d9438", "#3d7a55")}" stroke-width=".8"/><circle cx="247" cy="76.4" r="1.5" fill="#ffd166" opacity="${k("1", "0.6")}"/><circle cx="247" cy="76.4" r=".55" fill="#fff3b0"/><rect x="292" y="12" width="28" height="28" fill="${k("#bfe2f7", "#ffd86b")}" rx="0.6" stroke="#fff" stroke-width="1.6"/><path d="M306 12V40M292 26H320" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="288" y="42" width="36" height="4" fill="${k("#b98250", "#5b4130")}" rx="1"/><circle cx="297" cy="39" r="3.2" fill="#ff6f91"/><circle cx="306" cy="39" r="3.2" fill="#ffc531"/><circle cx="315" cy="39" r="3.2" fill="#ff8a5c"/><path d="M350 62V80M388 62V80" stroke="#f0c62e" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M349 62V80M387 62V80" stroke="#fff3b0" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="412" y="40" width="12" height="26" fill="${k("#d9443a", "#8a3a30")}" rx="1"/><text x="418" y="57" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">G</text>
      <path class="um-flow" d="M350 80V64M388 80V64" stroke="#fff" stroke-width="2" fill="none"/>`;
  },
  digital: (night) => {
    const k = umShade(night);
    // The breaker panel: three rows of five breakers, three of them off.
    const breaker = (i) => {
      const x = Math.round((300.5 + (i % 5) * 7.3) * 10) / 10;
      const y = 14 + Math.floor(i / 5) * 18;
      return `<rect x="${x}" y="${y}" width="6" height="13" rx=".8" fill="#fff" stroke="#b9c5d1" stroke-width=".5"/><rect x="${(x + 1.8).toFixed(1)}" y="${y + 2}" width="2.5" height="5" rx=".5" fill="${i % 6 ? "#1c9bea" : "#8b98a8"}"/>`;
    };
    return `<rect x="226" y="12" width="54" height="5" fill="${k("#a87447", "#6b4d35")}" rx="1"/><path d="M234 17v5q0 2 2 2" stroke="#59636f" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M247 17v5q0 2 2 2" stroke="#59636f" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M260 17v5q0 2 2 2" stroke="#59636f" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M273 17v5q0 2 2 2" stroke="#59636f" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M230 22q6 -4 12 0l4 34h-20Z" fill="#3f7fd0"/><path d="M258 22q6 -4 11 0l3 30h-17Z" fill="#e8892c"/><rect x="230" y="66" width="46" height="4" fill="${k("#c99a68", "#7a5a40")}" rx="1"/><path d="M235 70v10M271 70v10" stroke="${k("#a57a4e", "#5b4130")}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="294" y="6" width="48" height="68" fill="${k("#fff", "#8b98a8")}" rx="2" stroke="#c3ccd6"/><rect x="298" y="10" width="40" height="60" fill="${k("#eef2f5", "#59636f")}" rx="1"/>${Array.from({ length: 15 }, (_, i) => breaker(i)).join("")}<path d="M342 40H356" stroke="${k("#8b98a8", "#aeb8c4")}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path class="um-flow" d="M342 40H358" stroke="#ffb400" stroke-width="1.6" fill="none"/>`;
  },
  disc: (night) => {
    const k = umShade(night);
    return `<rect x="228" y="20" width="50" height="4" fill="${k("#a87447", "#6b4d35")}" rx="1"/><rect x="232" y="8" width="8" height="12" fill="#e2574c" rx="2" opacity=".9"/><rect x="232" y="6" width="8" height="3" fill="#59636f" rx="0.8"/><rect x="243" y="8" width="8" height="12" fill="#f2b03d" rx="2" opacity=".9"/><rect x="243" y="6" width="8" height="3" fill="#59636f" rx="0.8"/><rect x="254" y="8" width="8" height="12" fill="#6bb04f" rx="2" opacity=".9"/><rect x="254" y="6" width="8" height="3" fill="#59636f" rx="0.8"/><rect x="265" y="8" width="8" height="12" fill="#e08a3c" rx="2" opacity=".9"/><rect x="265" y="6" width="8" height="3" fill="#59636f" rx="0.8"/><path d="M236 80V52h32v28Z" fill="${k("#c99a68", "#7a5a40")}"/><path d="M236 61h32M236 70h32M252 52v28" stroke="${k("#a57a4e", "#5b4130")}" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(14 0)"><rect x="304" y="0" width="104" height="80" fill="${k("#a87447", "#5b4130")}" rx="1"/><rect x="308" y="4" width="96" height="72" fill="${k("#c08a58", "#6b4d35")}" rx="1"/></g>`;
  },
  submeter: (night) => {
    const k = umShade(night);
    return `<rect x="224" y="4" width="206" height="72" fill="${k("#fff", "#98a4b3")}" rx="3" stroke="#c3ccd6"/><rect x="229" y="8" width="196" height="64" fill="${k("#f2f5f8", "#4a5563")}" rx="2"/><rect x="229" y="30" width="196" height="8" fill="${k("#c3ccd6", "#7b8797")}"/><path d="M229 32.5H425" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/><rect x="234" y="16" width="12" height="36" fill="${k("#fff", "#aeb8c6")}" rx="1.5" stroke="#aab7c3" stroke-width=".7"/><rect x="237.5" y="24" width="5" height="10" fill="#1c9bea" rx="1"/><circle cx="240" cy="46" r="1.5" fill="#8b98a8"/><rect x="247" y="16" width="12" height="36" fill="${k("#fff", "#aeb8c6")}" rx="1.5" stroke="#aab7c3" stroke-width=".7"/><rect x="250.5" y="24" width="5" height="10" fill="#1c9bea" rx="1"/><circle cx="253" cy="46" r="1.5" fill="#8b98a8"/><rect x="260" y="16" width="12" height="36" fill="${k("#fff", "#aeb8c6")}" rx="1.5" stroke="#aab7c3" stroke-width=".7"/><rect x="263.5" y="24" width="5" height="10" fill="#1c9bea" rx="1"/><circle cx="266" cy="46" r="1.5" fill="#8b98a8"/><rect x="273" y="16" width="12" height="36" fill="${k("#fff", "#aeb8c6")}" rx="1.5" stroke="#aab7c3" stroke-width=".7"/><rect x="276.5" y="24" width="5" height="10" fill="#8b98a8" rx="1"/><circle cx="279" cy="46" r="1.5" fill="#8b98a8"/><rect x="286" y="16" width="12" height="36" fill="${k("#fff", "#aeb8c6")}" rx="1.5" stroke="#aab7c3" stroke-width=".7"/><rect x="289.5" y="24" width="5" height="10" fill="#1c9bea" rx="1"/><circle cx="292" cy="46" r="1.5" fill="#8b98a8"/>`;
  },
};
export const UM_GROUND = { water: "soil", gas: "lawn", digital: "wood", disc: "concrete", submeter: "steel" };

// The meter of the banner: its frame in the picture ([x, y, width, height], the part that answers a click) and its drawing,
// with the classes the animations use. Same figures as the classic header's meter: the index, or the power.
export const umDigits = (text, x, step, y, size, fill = () => "#fff") =>
  [...text].map((c, i) => `<text x="${Math.round((x + i * step) * 10) / 10}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${fill(i)}">${esc(c)}</text>`).join("");
export const UM_BANNER_ARTS = {
  water: {
    frame: [322, 43, 66, 44],
    draw: (k, index) => `<g transform="translate(40 0)"><rect x="286" y="46" width="58" height="40" fill="${k("#d5dbe1", "#6b7480")}" rx="1"/><rect x="290" y="50" width="50" height="33" fill="${k("#5b4634", "#1f1711")}"/><rect x="282" y="43" width="66" height="5" fill="#59636f" rx="1.5"/><rect x="290" y="71" width="50" height="6" fill="#2f7fd8"/><rect x="296" y="48.5" width="38" height="36" fill="#c49a32" rx="18"/><circle cx="315" cy="66.5" r="15" fill="#fff" stroke="#8a6210" stroke-width="1.2"/><rect x="303" y="58" width="24" height="9" fill="#24303d" rx="1"/><text x="315" y="65" text-anchor="middle" font-size="7.2" font-weight="700" fill="#fff">${esc(digitsOf(index, 5))}</text><path class="um-star" d="M315 69.500l1.4 3.4l3.4 1.4l-3.4 1.4l-1.4 3.4l-1.4 -3.4l-3.4 -1.4l3.4 -1.4Z" fill="#e5383b"/><circle class="halo" cx="315" cy="66" r="20"/></g>`,
  },
  gas: {
    frame: [334, 6, 72, 60],
    draw: (k, index) => {
      const next = String((Math.floor(Math.abs(index ?? 0)) + 1) % 10);
      const figures = digitsOf(index, 6);
      return `<rect class="halo" x="332" y="4" width="76" height="64" rx="8"/><rect x="334" y="6" width="72" height="60" fill="${k("#ede4d0", "#a49d8a")}" rx="6" stroke="#a8997a"/><rect x="341" y="14" width="58" height="16" fill="#1b2430" rx="1.5"/>${umDigits(figures.slice(0, 5), 345.8, 9.67, 26, 11)}<svg x="389.5" y="14.5" width="9.4" height="15" viewBox="389.5 14.5 9.4 15"><g class="um-roll">${umDigits(figures[5], 394.2, 0, 26, 11, () => "#ff6a5e")}${umDigits(next, 394.2, 0, 41, 11, () => "#ff6a5e")}</g></svg>
        <path d="M350.7 15v14M360.3 15v14M370 15v14M379.7 15v14M389.3 15v14" stroke="#fff" stroke-width=".4" opacity=".25"/><text x="370" y="38.5" text-anchor="middle" font-size="6" font-weight="600" fill="${k("#7a6a48", "#33302a")}">m³</text><rect x="341" y="43" width="30" height="4" fill="${k("#cbbd9b", "#79715d")}" rx="2"/><rect x="341" y="50" width="22" height="4" fill="${k("#cbbd9b", "#79715d")}" rx="2"/><circle cx="387" cy="49" r="10" fill="#fff" stroke="#a8997a"/><g class="um-glow"><ellipse cx="387" cy="49" rx="14" ry="14" fill="#3fa7ff" opacity="0.12"/></g><g class="flame"><path d="M387 41q1 4 4 7q3 5 0 8q-4 3 -8 0q-3 -4 1 -8q1 2 2 2q2 -4 1 -9Z" fill="#3fa7ff"/><path d="M387 50q3 3 1 6q-2 1 -3 -1q0 -2 2 -5" fill="#d8f0ff"/></g>`;
    },
  },
  digital: {
    frame: [358, 4, 56, 70],
    draw: (k, index) => `<rect class="halo" x="355" y="1" width="62" height="76" rx="10"/><rect x="358" y="4" width="56" height="70" fill="${k("#eff3eb", "#b1bba6")}" rx="8" stroke="#b3bfa6"/><path class="um-cap" d="M358 18V12q0 -8 8 -8h40q8 0 8 8v6Z" fill="#b5d334"/><text class="um-capt" x="386" y="14.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="#33421a">kWh</text><rect x="364" y="24" width="44" height="16" fill="#10261a" rx="2"/><text class="um-figures" x="386" y="35.5" text-anchor="middle" font-size="11" font-weight="700" fill="#9df0b0">${esc(digitsOf(index, 6))}</text><rect class="elec-scan" x="365" y="25" width="6" height="14"/><circle class="elec-led" cx="370" cy="48" r="2.4"/><circle cx="377" cy="48" r="2.2" fill="#c3cfb6"/><circle cx="384" cy="48" r="2.2" fill="#c3cfb6"/><rect x="364" y="56" width="44" height="7" fill="${k("#cfd9c2", "#6b775f")}" rx="3.5"/><rect class="elec-bar" x="364" y="56" width="44" height="7" rx="3.5"/>`,
  },
  disc: {
    frame: [336, 6, 68, 62],
    draw: (k, index) => `<g transform="translate(14 0)"><path d="M330 80V60M386 80V60" stroke="#33302a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle class="halo" cx="356" cy="37" r="33"/><rect x="322" y="6" width="68" height="62" fill="#2e3741" rx="31"/><circle cx="356" cy="37" r="27" fill="${k("#f4f7f9", "#dbe2e9")}" stroke="#8b98a8" stroke-width="1.5"/><rect x="338" y="18" width="36" height="11" fill="#1b2430" rx="1.5"/>${umDigits(digitsOf(index, 5), 341.6, 7.2, 26.7, 9)}<path d="M345.2 19v9M352.4 19v9M359.6 19v9M366.8 19v9" stroke="#fff" stroke-width=".4" opacity=".25"/><rect x="334" y="38" width="44" height="8" fill="${k("#c3ccd6", "#a9b4c0")}" rx="4" stroke="#8b98a8" stroke-width=".8"/><rect x="334" y="40.5" width="44" height="2" fill="#fff" rx="1" opacity=".75"/><rect class="elec-disc" x="362" y="38.5" width="5" height="7" fill="#e5383b" rx="1"/><text x="356" y="56" text-anchor="middle" font-size="6.5" font-weight="700" fill="#4a5563">kWh</text><path d="M383 42q5 -1 4 -6l3 2" fill="none" stroke="#8b98a8" stroke-width="1.3"/></g>`,
  },
  submeter: {
    frame: [310, 8, 108, 64],
    draw: (k, index, power) => `<g transform="translate(-62 0)"><path d="M390 8V72" stroke="#33302a" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M390 8V72" stroke="#ffb400" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5 5"/><rect x="374" y="24" width="32" height="30" fill="#3f7fd0" rx="7"/><rect x="383" y="31" width="14" height="16" fill="${k("#f2f5f8", "#4a5563")}" rx="3"/><path d="M390 30V48" stroke="#33302a" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path class="um-wire" d="M390 30V48" stroke="#ffb400" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5 5"/></g><path d="M344 40H366" stroke="#59636f" stroke-width="2"/><g transform="translate(355 26) scale(1.1)"><path class="um-bolt" d="M1.5 -7l-6 8h4l-1.5 6l6.5 -8.5h-4.2Z" fill="#ffb400"/></g><g transform="translate(60 0)"><rect class="halo" x="303" y="9" width="56" height="50" rx="5"/><rect x="306" y="12" width="50" height="44" fill="${k("#eff3f6", "#aeb9c6")}" rx="3" stroke="#aab7c3"/><rect x="311" y="17" width="40" height="18" fill="#10261a" rx="2"/><text class="um-figures" x="331" y="30" text-anchor="middle" font-size="${power.length > 5 ? 9.5 : 12}" font-weight="700" fill="#9df0b0">${esc(power)}</text><text x="331" y="44" text-anchor="middle" font-size="6.5" font-weight="700" fill="${k("#4a5563", "#24303d")}">W</text><circle class="elec-led" cx="315" cy="49" r="1.8"/><rect x="321" y="47" width="28" height="4" fill="${k("#d3dbe2", "#6b7786")}" rx="2"/><rect class="elec-bar" x="321" y="47" width="28" height="4" rx="2"/></g>`,
  },
};

export const umScene = (place, night) =>
  `<svg class="um-bg" viewBox="200 0 230 ${place === "water" ? 90 : 80}" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${UM_SCENES[place](night)}</svg>`;
// The meter's own picture over its place: its frame's position and size in % of the scene.
export const umBannerArt = (place, night, index, power) => {
  const { frame, draw } = UM_BANNER_ARTS[place];
  const [x, y, w, h] = frame;
  const height = place === "water" ? 90 : 80;
  const pct = (v, of) => `${+((v / of) * 100).toFixed(2)}%`;
  return {
    style: `left: ${pct(x - 200, 230)}; top: ${pct(y, height)}; width: ${pct(w, 230)}; height: ${pct(h, height)}`,
    svg: `<svg viewBox="${frame.join(" ")}" aria-hidden="true">${draw(umShade(night), index, power)}</svg>`,
  };
};


// The picture fades in right of the header's text, whatever its length and the card's width: --sf0 and --sf1 are where
// the fade starts and ends in the picture. `limit`: the share of the picture the text may cover at most.
export const fitScene = (root, text, limit) => {
  const banner = root?.querySelector?.(".banner");
  const box = banner?.querySelector?.(".um-scene")?.getBoundingClientRect?.();
  if (!box?.width || !banner.style?.setProperty) return;
  let end = 0;
  for (const n of banner.querySelectorAll(text)) {
    const range = document.createRange();
    range.selectNodeContents(n);
    end = Math.max(end, Math.min(n.getBoundingClientRect().right, range.getBoundingClientRect().right));
  }
  const from = Math.round(Math.min(Math.max(end - box.left - 4, 0), box.width * limit));
  banner.style.setProperty("--sf0", `${from}px`);
  banner.style.setProperty("--sf1", `${from + Math.round(box.width * 0.15)}px`);
};

// Night picture: forced by illustration_theme, else Home Assistant's dark theme alone (a light theme keeps the day
// picture after sunset).
// A dark theme picked as a plain theme (not through Home Assistant's dark mode) leaves themes.darkMode false: the
// theme's text colour then tells — light text is a dark theme. Reads #rgb, #rrggbb and rgb()/rgba().
export const isLightColor = (c) => {
  const s = String(c ?? "").trim();
  let rgb = null;
  const h = s.match(/^#([\da-f]{3}|[\da-f]{6})([\da-f]{2})?$/i);
  if (h) {
    const x = h[1].length === 3 ? [...h[1]].map((d) => d + d).join("") : h[1];
    rgb = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
  } else {
    const m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    if (m) rgb = m.slice(1, 4).map(Number);
  }
  return !!rgb && 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 140;
};
export const umIsNight = (hass, config, el) => {
  const theme = config?.illustration_theme;
  if (theme === "night") return true;
  if (theme === "day") return false;
  if (hass?.themes?.darkMode) return true;
  try {
    return !!el && typeof getComputedStyle === "function" && isLightColor(getComputedStyle(el).getPropertyValue("--primary-text-color"));
  } catch {
    return false;
  }
};

export const BANNER_STYLE = `
  /* The banner's own text colours (its background stays light by day, dark by night, whatever the theme). */
  .banner { position: relative; overflow: hidden; height: 90px; --primary-text-color: #0d2a45; color: var(--primary-text-color); --um-sky-muted: #3b5b78;
            background: linear-gradient(90deg, #f1f8ff 0%, #e2f1fd 34%, #b9def8 70%, #9fd0f3 100%); }
  .banner.night { --primary-text-color: #fff; --um-sky-muted: rgba(255,255,255,.78);
                  background: linear-gradient(90deg, #1b2f52 0%, #15284a 36%, #0f1f3d 72%, #0a1830 100%); }
  .banner:is(.p-water, .p-gas) { background: linear-gradient(#e3f2fd, #9fd0f5); }
  .banner.night:is(.p-water, .p-gas) { background: linear-gradient(#14233f, #294468); }
  .banner.p-digital { background: linear-gradient(#fff, #fff) 0 calc(100% - 10px) / 100% 6px no-repeat, repeating-linear-gradient(90deg, rgba(255,255,255,.4) 0 8px, transparent 8px 16px), linear-gradient(#f1f4ea, #dbe3cb); }
  .banner.night.p-digital { background: linear-gradient(#565d49, #565d49) 0 calc(100% - 10px) / 100% 6px no-repeat, repeating-linear-gradient(90deg, rgba(255,255,255,.025) 0 8px, transparent 8px 16px), linear-gradient(#2b3026, #3a4132); }
  .banner.p-disc { background: repeating-linear-gradient(rgba(120,90,50,.14) 0 1px, transparent 1px 8px), conic-gradient(at 1px 8px, transparent 75%, rgba(120,90,50,.14) 0) 0 0 / 20px 16px, conic-gradient(at 1px 8px, transparent 75%, rgba(120,90,50,.14) 0) 10px 8px / 20px 16px, linear-gradient(#ece4d6, #d2c5ae); }
  .banner.night.p-disc { background: repeating-linear-gradient(rgba(0,0,0,.2) 0 1px, transparent 1px 8px), conic-gradient(at 1px 8px, transparent 75%, rgba(0,0,0,.2) 0) 0 0 / 20px 16px, conic-gradient(at 1px 8px, transparent 75%, rgba(0,0,0,.2) 0) 10px 8px / 20px 16px, linear-gradient(#302c26, #403a31); }
  .banner.p-submeter { background: linear-gradient(#eef3f8, #d3dee9); }
  .banner.night.p-submeter { background: linear-gradient(#263241, #34455a); }
  /* The picture fades in after the text (--sf0, --sf1: see fitScene). */
  .um-scene { position: absolute; right: 0; bottom: 10px; width: 230px; height: 80px; overflow: hidden;
              -webkit-mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px), #000 calc(100% - var(--sf2, 0px)), transparent); mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px), #000 calc(100% - var(--sf2, 0px)), transparent); }
  .p-water .um-scene { bottom: 0; height: 90px; z-index: 1; }
  .um-bg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .um-scene .picture { position: absolute; display: block; }
  .um-scene .picture > svg { display: block; filter: none; }
  .um-scene .picture svg svg { overflow: hidden; filter: none; }
  /* The mini card's detail button sits at the top right (5 + 24 px): the whole scene steps left of it at full size. */
  .banner.has-zoom .um-scene { right: 26px; --sf2: 14px; }
  .banner.has-zoom .htext { right: calc(min(200px, 56cqw) * .55 + 34px); }
  /* Water, gas or current running along the pipes and the wire while the meter turns. */
  .um-flow { stroke-dasharray: 7 6; opacity: 0; }
  .banner.active .um-flow { opacity: 1; animation: um-fl 1.2s linear infinite; }
  .um-star, .um-bolt, .um-drop { transform-box: fill-box; transform-origin: 50% 50%; }
  .picture.active .um-star { animation: um-turn 1.5s linear infinite; }
  .picture.active .um-roll { animation: um-rollup 3s ease-in-out infinite; }
  .um-scene .picture .flame { filter: grayscale(1) opacity(.7); }
  .um-scene .picture.active .flame { filter: none; }
  .um-glow { opacity: 0; } .picture.active .um-glow { opacity: 1; }
  .um-scene .elec-disc { transform-box: fill-box; transform-origin: 50% 50%; }
  .um-scene .picture.active .elec-disc { animation-name: um-mark; }
  .um-wire { opacity: .45; } .um-bolt { opacity: 0; }
  .picture.active .um-wire { opacity: 1; animation: um-wire 1s linear infinite; }
  .picture.active .um-bolt { opacity: 1; }
  .picture.high .um-wire { animation-duration: .45s; }
  .um-cap { fill: #b5d334; } .picture.high .um-cap { fill: #d9443a; }
  .picture.high .um-capt { fill: #fff; }
  .picture.high .um-figures { fill: #ff9d8a; }
  .picture.high .um-bolt path, .picture.high path.um-bolt { fill: var(--um-crit); }
  /* A leak: the water out of the pipe, its puddle and a warning sign. */
  .um-leak { display: none; } .banner.leak .um-leak { display: inline; }
  .banner.leak .um-drop { animation: um-fall 1.2s ease-in infinite; }
  .um-puddle { opacity: .8; transform-box: fill-box; transform-origin: 50% 50%; }
  .banner.leak .um-puddle { animation: um-puddle 3s ease-in-out infinite; }
  @keyframes um-fl { to { stroke-dashoffset: -13; } }
  @keyframes um-turn { to { transform: rotate(360deg); } }
  @keyframes um-rollup { 0%, 40% { transform: translateY(0); } 60%, 100% { transform: translateY(-15px); } }
  @keyframes um-mark { 0% { opacity: 0; transform: translateX(-26px); } 12%, 88% { opacity: 1; } 100% { opacity: 0; transform: translateX(10px); } }
  @keyframes um-wire { to { stroke-dashoffset: -10; } }
  @keyframes um-fall { 0% { opacity: 0; transform: translateY(-5px); } 25%, 80% { opacity: 1; } 100% { opacity: 0; transform: translateY(4px); } }
  /* The 10 px ground strip, edge to edge, themed to the meter's place. */
  .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; }
  .g-soil { background: #8f623c; } .night .g-soil { background: #3a2a1d; }
  .g-lawn { background: repeating-linear-gradient(90deg, #6fbf4b 0 22px, #5fb03e 22px 44px); } .night .g-lawn { background: repeating-linear-gradient(90deg, #2a5f3d 0 22px, #245433 22px 44px); }
  .g-wood { background: linear-gradient(#b98a5c, #b98a5c) 0 0 / 100% 1px no-repeat, repeating-linear-gradient(90deg, #dcb077 0 40px, #c79a5f 40px 41px); }
  .night .g-wood { background: linear-gradient(#6b5335, #6b5335) 0 0 / 100% 1px no-repeat, repeating-linear-gradient(90deg, #5b4630 0 40px, #4a3825 40px 41px); }
  .g-concrete { background: linear-gradient(#8f8a80, #8f8a80) 0 0 / 100% 1px no-repeat, linear-gradient(#a9a397, #99938a); }
  .night .g-concrete { background: linear-gradient(#4b463d, #4b463d) 0 0 / 100% 1px no-repeat, linear-gradient(#3b372f, #2f2b25); }
  .g-steel { background: linear-gradient(#93a2b2, #93a2b2) 0 0 / 100% 1px no-repeat, linear-gradient(#b9c6d3, #a3b2c1); }
  .night .g-steel { background: linear-gradient(#46566a, #46566a) 0 0 / 100% 1px no-repeat, linear-gradient(#35455a, #2a3748); }
  /* The round icon and the titles on the left, over the background. The titles may run over the scene's left part, which
     fades out behind them: only its right part, where the meter is, is kept clear (#53). */
  .htext { position: absolute; z-index: 1; left: 0; top: 0; bottom: 10px; right: calc(min(200px, 56cqw) * .55); display: flex; align-items: center; gap: 10px;
           padding: 8px 8px 8px 14px; min-width: 0; }
  .htext .titles { display: flex; flex-direction: column; min-width: 0; }
  .htext .sub { font-size: 13px; color: var(--um-sky-muted); }
  .banner .type-icon { background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px rgba(47,128,237,.18); }
  .banner.night .type-icon { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
  .banner .type-icon.idle .icon { fill: #7d8792; }
  .banner.night .type-icon.on .icon { fill: var(--um-accent-hi); }
  .banner.night .type-icon.idle .icon { fill: #9aa3ae; }
  .banner .type-icon.warn .icon { fill: var(--um-warn); }
  .banner .type-icon.crit .icon { fill: var(--um-crit); animation: um-pulse 1.5s ease-in-out infinite; }
  /* The mini card's detail button: a frosted round button in the banner's top-right corner. */
  .banner .zoom { all: unset; position: absolute; z-index: 2; top: 5px; right: 5px; margin: 0; cursor: pointer; width: 24px; height: 24px;
                  border-radius: 50%; display: grid; place-items: center; box-sizing: border-box; color: #33506b; background: rgba(255,255,255,.55);
                  box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }
  .banner .zoom .icon { width: 16px; height: 16px; }
  .banner .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }
  .banner.night .zoom { color: #ffffff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
  .banner.night .zoom:hover { background: rgba(255,255,255,.22); color: #ffffff; }
  .banner .zoom:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
  .htext .titles { flex: 1 1 0; min-width: 0; align-self: stretch; display: flex; flex-direction: column; justify-content: center; }
  /* The status pill on the banner: the status colour on frosted glass. */
  .banner .chip { display: inline-flex; align-items: center; gap: 4px; flex: 0 0 auto; margin: 0; max-width: 51%; padding: 1px 8px; border-radius: 12px;
                  font-size: 11px; font-weight: 500; line-height: 16px; white-space: nowrap; overflow: hidden; box-sizing: border-box;
                  background: color-mix(in srgb, var(--c, var(--um-accent)) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c, var(--um-accent)) 45%, #0d2a45); }
  .banner.night .chip { background: color-mix(in srgb, var(--c, var(--um-accent)) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c, var(--um-accent)) 35%, #ffffff); }
  .banner .chip .dot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--c, var(--um-accent)); }
  .banner .chip .chip-text { display: inline; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .banner .chip.on { --c: var(--um-accent); }
  .banner + .content { padding-top: 12px; }
  /* A long meter name (a card in a grid of three columns) takes two lines in the banner, cut after the second; a word is
     cut only when it does not fit a line on its own. */
  .htext .name { white-space: normal; overflow-wrap: break-word; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  /* Narrow card: no room for the scene beside the text, the background alone stays. */
  @container um-card (max-width: 320px) { .um-scene { display: none; } .htext, .banner.has-zoom .htext { right: 32px; } }
`;

// #45: pass both series on the same Recorder grid, before moving daily rows to browser time.
// Keep a gap even when both sources are missing a slot. Boundaries are absolute instants,
// so a local day can span 23 or 25 hours. Reject duplicate rows instead of counting twice.
export const compareMeters = (primary, reference, boundaries, now) => {
  const unit = normUnit(reference.unit);
  const from = normUnit(primary.unit);
  if (![ENERGY_KWH, VOLUME_L].some((units) => Object.hasOwn(units, unit) && Object.hasOwn(units, from))) return null;
  if (!Number.isFinite(now) || boundaries.some((t, i) => !Number.isFinite(t) || (i && t <= boundaries[i - 1]))) return null;
  const index = (rows) => {
    const map = new Map();
    for (const row of rows) map.set(row.s, map.has(row.s) ? null : row);
    return map;
  };
  const a = index(primary.rows);
  const b = index(reference.rows);
  const slots = [];
  let total = 0;
  let base = 0;
  let end = null;
  let count = 0;
  for (let i = 1; i < boundaries.length && boundaries[i] <= now; i++) {
    const s = boundaries[i - 1];
    const e = boundaries[i];
    const x = a.get(s);
    const y = b.get(s);
    if (x?.e !== e || y?.e !== e || !Number.isFinite(x.v) || !Number.isFinite(y.v)) {
      slots.push({ s, e, primary: null, reference: null });
      continue;
    }
    const value = convert(x.v, from, unit);
    slots.push({ s, e, primary: value, reference: y.v });
    total += value;
    base += y.v;
    end = e;
    count++;
  }
  if (!count) return null;
  const delta = total - base;
  return { unit, primary: total, reference: base, delta, percent: base === 0 ? null : (100 * delta) / base, end, slots, count, partial: count < slots.length };
};
