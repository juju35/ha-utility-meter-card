import assert from "node:assert/strict";
import { test } from "node:test";
import { mockStatistics, NOW, states } from "../scripts/mock-states.mjs";
import { flush, load, makeHass } from "./load.mjs";

const um = load();
const HOUR = 3600000;
const now = Date.parse(NOW); // Thursday 12 November 2026, 14:30 UTC (the tests run with TZ=UTC)

// Statistics of a meter using `perHour` (sensor unit) every hour, the current hour partly, like the recorder.
const flat =
  (perHour, id = "sensor.water_meter") =>
  (msg) => {
    const start = Date.parse(msg.start_time);
    const end = Math.min(Date.parse(msg.end_time), now);
    const rows = [];
    const step = msg.period === "hour" ? HOUR : 24 * HOUR;
    for (let t = start; t < end; t += step) rows.push({ start: t, end: t + step, change: (perHour * Math.min(step, end - t)) / HOUR });
    return { [id]: rows };
  };

const clone = (o) => JSON.parse(JSON.stringify(o));
// Values from the card's sandbox (another realm) as plain values.
const plain = clone;

const newCard = async (config = {}, { st = clone(states), stats = mockStatistics, Card = um.Card, extra } = {}) => {
  const hass = makeHass(st, stats, extra);
  const card = new Card();
  card.setConfig({ entity: "sensor.water_meter", ...config });
  card.hass = hass;
  await flush();
  return { card, hass, html: () => card.shadowRoot.innerHTML };
};

// A click on an element of the card, as composedPath() would report it.
const click = (card, dataset, extra = []) => {
  const el = { dataset };
  card._onClick({ composedPath: () => [el, ...extra], stopPropagation() {} });
  return el;
};

test("statistics rows: ms, seconds and ISO starts, sorted, rows without a change dropped", () => {
  const rows = um.statRows([
    { start: "2026-11-12T02:00:00Z", end: "2026-11-12T03:00:00Z", change: 2 },
    { start: Date.parse("2026-11-12T00:00:00Z") / 1000, change: 1 },
    { start: Date.parse("2026-11-12T01:00:00Z"), end: Date.parse("2026-11-12T02:00:00Z"), change: null },
  ]);
  assert.deepEqual(
    rows.map((r) => [new Date(r.s).toISOString(), r.v, r.e - r.s]),
    [
      ["2026-11-12T00:00:00.000Z", 1, HOUR],
      ["2026-11-12T02:00:00.000Z", 2, HOUR],
    ],
  );
});

test("each period so far is compared with the previous one at the same point", () => {
  const get = flat(0.001);
  const stats = {
    hourly: um.statRows(get({ start_time: "2026-11-10T00:00:00Z", end_time: NOW, period: "hour" })["sensor.water_meter"]),
    daily: um.statRows(get({ start_time: "2025-01-01T00:00:00Z", end_time: NOW, period: "day" })["sensor.water_meter"]),
  };
  const liters = (kind) => {
    const v = um.periodValues(stats, kind, now, 1);
    return [Math.round(v.cur * 10000) / 10, Math.round(v.prev * 10000) / 10];
  };
  assert.deepEqual(liters("day"), [14.5, 14.5]);
  // Monday 9 to Thursday 14:30: 3 days and 14.5 hours, last week's Thursday counted for the same 14.5 hours.
  assert.deepEqual(liters("week"), [86.5, 86.5]);
  assert.deepEqual(liters("month"), [278.5, 278.5]);
  const y = um.periodValues(stats, "year", now, 1);
  assert.ok(Math.abs(y.cur - y.prev) < 1e-9, "same elapsed time in the previous year");
  // Sunday as the first day of the week.
  assert.equal(Math.round(um.periodValues(stats, "week", now, 0).cur * 10000) / 10, 110.5);
});

test("the previous period stops at its own end and at the data the current one has", () => {
  // 31 March 12:00 against February (28 days): all of February, nothing of March counted twice.
  const end = Date.parse("2026-03-31T12:00:00Z");
  const rows = [];
  for (let t = Date.parse("2026-02-01T00:00:00Z"); t < end; t += 24 * HOUR) rows.push({ start: t, end: t + 24 * HOUR, change: 1 });
  const v = um.periodValues({ hourly: [], daily: um.statRows(rows, true) }, "month", end, 1);
  assert.equal(v.prev, 28);
  // Statistics imported two days late (Suez, Gazpar): this week up to the last data against last week up to the same point.
  const late = [];
  for (let t = Date.parse("2026-11-02T00:00:00Z"); t < Date.parse("2026-11-11T00:00:00Z"); t += 24 * HOUR) late.push({ start: t, change: 1 });
  const w = um.periodValues({ hourly: [], daily: um.statRows(late, true) }, "week", now, 1);
  assert.equal(w.cur, 2);
  assert.equal(w.prev, 2);
  // Hourly statistics compiled up to 14:00: yesterday up to 14:00 too.
  const hourly = [];
  for (let t = Date.parse("2026-11-11T00:00:00Z"); t < Date.parse("2026-11-12T14:00:00Z"); t += HOUR) hourly.push({ start: t, change: 1 });
  const d = um.periodValues({ hourly: um.statRows(hourly), daily: [] }, "day", now, 1);
  assert.deepEqual([d.cur, d.prev], [14, 14]);
  // A live utility_meter value: up to now.
  assert.equal(um.periodValues({ hourly: um.statRows(hourly), daily: [] }, "day", now, 1, true).prev, 14.5);
});

test("daily rows land on the browser's day even when the server cuts days elsewhere", () => {
  // Server in UTC+1 (Paris): its days start at 23:00 UTC; the browser here runs in UTC.
  const rows = um.statRows([{ start: "2026-11-11T23:00:00Z", end: "2026-11-12T23:00:00Z", change: 3 }], true);
  assert.equal(new Date(rows[0].s).toISOString(), "2026-11-12T00:00:00.000Z");
});

test("first day of the week: Home Assistant's choice, else the language's", async () => {
  const sunday = await newCard({}, { extra: { locale: { language: "en-US", first_weekday: "language" } } });
  const monday = await newCard({}, { extra: { locale: { language: "fr", first_weekday: "language" } } });
  const start = (c) => new Date(c.card._m.periods.week.start).getUTCDay();
  assert.equal(start(monday), 1);
  // Engines without week data fall back to Monday.
  const info = new Intl.Locale("en-US");
  assert.equal(start(sunday), (info.getWeekInfo?.() ?? info.weekInfo) ? 0 : 1);
});

test("no previous period without statistics for it", () => {
  const stats = { hourly: [], daily: um.statRows([{ start: Date.parse("2026-11-12T00:00:00Z"), change: 0.1 }]) };
  const v = um.periodValues(stats, "week", now, 1);
  assert.equal(v.cur, 0.1);
  assert.equal(v.prev, null);
});

test("chart slots: hours, weekdays, days of the month and months, slots to come left empty", () => {
  const get = flat(0.001);
  const stats = {
    hourly: um.statRows(get({ start_time: "2026-11-10T00:00:00Z", end_time: NOW, period: "hour" })["sensor.water_meter"]),
    daily: um.statRows(get({ start_time: "2025-01-01T00:00:00Z", end_time: NOW, period: "day" })["sensor.water_meter"]),
  };
  const day = um.chartSlots(stats, "day", now, 1);
  assert.equal(day.length, 24);
  assert.equal(day[15].value, null);
  assert.ok(Math.abs(day[14].value - 0.0005) < 1e-12, "current hour so far");
  const week = um.chartSlots(stats, "week", now, 1);
  assert.equal(week.length, 7);
  assert.deepEqual(
    plain(week.map((s) => (s.value === null ? null : Math.round(s.value * 1000)))),
    [24, 24, 24, 15, null, null, null],
  );
  assert.ok(week.every((s) => Math.round(s.prev * 1000) === 24), "one day of last week per bar");
  const month = um.chartSlots(stats, "month", now, 1);
  assert.equal(month.length, 30);
  assert.equal(month[29].prev !== null, true, "30 October exists");
  const year = um.chartSlots(stats, "year", now, 1);
  assert.equal(year.length, 12);
  assert.equal(year[11].value, null);
  assert.equal(Math.round(year[0].prev * 1000), 744, "January of last year");
});

test("night window: the last one that ended, across midnight or not", () => {
  const iso = (w) => [new Date(w.start).toISOString(), new Date(w.end).toISOString()];
  assert.deepEqual(iso(um.nightWindow(now, "01:00", "05:00")), ["2026-11-12T01:00:00.000Z", "2026-11-12T05:00:00.000Z"]);
  assert.deepEqual(iso(um.nightWindow(now, "23:00:00", "06:00:00")), ["2026-11-11T23:00:00.000Z", "2026-11-12T06:00:00.000Z"]);
  const early = Date.parse("2026-11-12T03:00:00Z");
  assert.deepEqual(iso(um.nightWindow(early, "01:00", "05:00")), ["2026-11-11T01:00:00.000Z", "2026-11-11T05:00:00.000Z"]);
  // Invalid times fall back to the defaults.
  assert.deepEqual(iso(um.nightWindow(now, "nope", "25:00")), ["2026-11-12T01:00:00.000Z", "2026-11-12T05:00:00.000Z"]);
});

test("leak: every hour of the night window at the threshold or above", () => {
  const hourly = (fn) => ({ hourly: um.statRows(Array.from({ length: 40 }, (_, i) => ({ start: Date.parse("2026-11-11T00:00:00Z") + i * HOUR, change: fn(i % 24) }))), daily: [] });
  const t = um.leakThreshold({}, "water", "m³");
  assert.equal(t, 0.002, "2 L/h in m³");
  assert.equal(um.nightCheck(hourly(() => 0.004), now, "01:00", "05:00", t).leak, true);
  const one = um.nightCheck(hourly((h) => (h === 3 ? 0 : 0.004)), now, "01:00", "05:00", t);
  assert.equal(one.leak, false);
  assert.equal(one.lowest, 0);
  assert.equal(one.hours.length, 4);
  assert.equal(um.nightCheck({ hourly: [], daily: [] }, now, "01:00", "05:00", t), null);
  assert.equal(um.leakThreshold({ leak_threshold: 5 }, "water", "L"), 5);
  assert.equal(um.leakThreshold({}, "gas", "m³"), 0.05);
});

test("leak: no verdict while the night is not in the statistics yet (late or daily-only data)", () => {
  const t = um.leakThreshold({}, "water", "m³");
  const rows = (to) => {
    const out = [];
    for (let s = Date.parse("2026-11-11T00:00:00Z"); s < Date.parse(to); s += HOUR) out.push({ start: s, change: 0.004 });
    return { hourly: um.statRows(out), daily: [] };
  };
  assert.equal(um.nightCheck(rows("2026-11-12T03:00:00Z"), now, "01:00", "05:00", t), null);
  assert.equal(um.nightCheck(rows("2026-11-12T05:00:00Z"), now, "01:00", "05:00", t).leak, true);
  // Daily values imported at midnight as hourly rows.
  const daily = { hourly: um.statRows([{ start: "2026-11-11T00:00:00Z", change: 0.3 }, { start: "2026-11-12T00:00:00Z", change: 0.3 }]), daily: [] };
  assert.equal(um.nightCheck(daily, now, "01:00", "05:00", t), null);
});

test("amounts: liters below 1 m³ for water, fewer digits as values grow, the sensor's unit otherwise", () => {
  assert.equal(um.fmtAmount(0.245, "m³", "en", { water: true }), "245 L");
  assert.equal(um.fmtAmount(2.0412, "m³", "en", { water: true }), "2.04 m³");
  assert.equal(um.fmtAmount(1500, "L", "en", { water: true }), "1.5 m³");
  assert.equal(um.fmtAmount(0.245, "m³", "en", { water: true, liters: false }), "0.25 m³");
  assert.equal(um.fmtAmount(123.4, "kWh", "en"), "123 kWh");
  assert.equal(um.fmtAmount(1.82, "m3", "en"), "1.82 m³");
  assert.equal(um.fmtAmount(null, "m³", "en"), "—");
  assert.match(um.fmtAmount(1234.5, "m³", "fr", {}), /^1\s235 m³$/);
  assert.equal(um.convert(1, "m³", "L"), 1000);
  assert.equal(Math.round(um.convert(1, "gal", "L") * 1000) / 1000, 3.785);
  assert.equal(um.convert(3.6, "MJ", "kWh"), 1);
  assert.equal(um.convert(5, "m³", "kWh"), 5, "no conversion between volume and energy");
  assert.equal(um.fmtPct(0.123, "en"), "+12%");
  assert.equal(um.fmtPct(-0.5, "en"), "-50%");
});

test("index_decimals: 0 to 6 decimals, the unit's default outside of them", async () => {
  assert.match((await newCard({ index_decimals: 1 })).html(), /1,234\.6<small>m³<\/small>/);
  // Out of range (Intl throws past 100): the default for m³.
  for (const index_decimals of [-1, 99]) assert.match((await newCard({ index_decimals })).html(), /1,234\.567<small>m³<\/small>/, String(index_decimals));
});

test("the full card shows the index, the periods with cost and comparison, the chart and the night section", async () => {
  const { html, hass } = await newCard({ price_entity: "sensor.water_price", flow_entity: "sensor.water_flow" });
  const h = html();
  assert.match(h, /1,234\.567<small>m³<\/small>/);
  for (const label of ["Today", "This week", "This month", "This year"]) assert.ok(h.includes(`<div class="k">${label}</div>`), label);
  assert.match(h, /€\d+\.\d\d/);
  assert.match(h, /vs yesterday/);
  assert.match(h, /data-action="tab" data-period="week" aria-pressed="true"/);
  assert.equal(h.match(/data-action="slot"/g).length, 7);
  assert.match(h, /data-section="night" aria-expanded="false"/);
  assert.match(h, /Flow 0 L\/min/);
  // Two statistics requests: hourly from eight days back (the usual use of the last 7 days) and daily from the 1st of January of last year.
  const ws = hass.calls.filter((c) => c[0] === "ws").map((c) => c[1]);
  assert.deepEqual(
    plain(ws.map((m) => [m.type, m.period, m.start_time, m.statistic_ids, m.types])),
    [
      ["recorder/statistics_during_period", "hour", "2026-11-04T00:00:00.000Z", ["sensor.water_meter"], ["change"]],
      ["recorder/statistics_during_period", "day", "2025-01-01T00:00:00.000Z", ["sensor.water_meter"], ["change", "state"]],
    ],
  );
});

test("statistics are not fetched again on every state update", async () => {
  const { card, hass } = await newCard();
  card.hass = { ...hass, states: { ...hass.states, "light.x": { entity_id: "light.x", state: "on", attributes: {} } } };
  card.hass = { ...hass };
  await flush();
  assert.equal(hass.calls.filter((c) => c[0] === "ws").length, 2);
});

test("cost: per m³, per kWh with the conversion factor, none without a price or with show_cost: false", async () => {
  const stats = flat(0.01, "sensor.gas_meter");
  const st = clone(states);
  const gas = { entity: "sensor.gas_meter", price: 0.1, price_unit: "energy", conversion_factor: 10 };
  // Today: 14.5 hours at 0.01 m³ = 0.145 m³ = 1.45 kWh = €0.15 (rounded).
  const a = await newCard(gas, { st, stats });
  assert.match(a.html(), /<div class="cost">€0\.15<\/div>/);
  const b = await newCard({ ...gas, price_unit: "volume", price: 2 }, { st, stats });
  assert.match(b.html(), /<div class="cost">€0\.29<\/div>/);
  const c = await newCard({ entity: "sensor.gas_meter" }, { st, stats });
  assert.doesNotMatch(c.html(), /class="cost"/);
  const d = await newCard({ ...gas, show_cost: false }, { st, stats });
  assert.doesNotMatch(d.html(), /class="cost"/);
  const e = await newCard({ ...gas, currency: "chf" }, { st, stats });
  assert.match(e.html(), /CHF/);
});

test("a utility_meter helper fed by the meter gives the period's live value", async () => {
  const st = clone(states);
  st["sensor.water_daily"] = {
    entity_id: "sensor.water_daily",
    state: "0.321",
    attributes: { source: "sensor.water_meter", meter_period: "daily", unit_of_measurement: "m³", last_period: "0.4" },
  };
  assert.deepEqual({ ...um.utilityMeters({ states: st }, "sensor.water_meter") }, { day: "sensor.water_daily" });
  const { html } = await newCard({}, { st });
  assert.match(html(), /data-entity="sensor\.water_daily"><div class="k">Today<\/div><div class="v">321 L<\/div>/);
  // Without statistics, the previous full period of the helper is the comparison.
  const none = await newCard({}, { st, stats: () => ({}) });
  assert.match(none.html(), /-20% vs yesterday/);
  assert.match(none.html(), /No long-term statistics/);
});

test("a night of continuous flow raises the leak alert, unfolds the night section and turns the header red", async () => {
  const { html } = await newCard({ entity: "sensor.cottage_water_meter", chart_period: "day" });
  const h = html();
  assert.match(h, /class="chip clickable crit"[^>]*title="Leak suspected"/);
  assert.match(h, /class="type-icon crit"/);
  assert.match(h, /Continuous flow all night: at least 4 L every hour from 01:00 AM to 05:00 AM/);
  assert.match(h, /data-section="night" aria-expanded="true"/);
  assert.match(h, /class="picture clickable active leak"/);
  // Last night's hours are drawn red in the day chart.
  assert.equal(h.match(/class="slot crit"/g).length, 4);
});

test("a leak sensor reports a leak, leak_detection: false hides it all, gas meters have no detection by default", async () => {
  const st = clone(states);
  st["binary_sensor.cottage_leak"].state = "on";
  const a = await newCard({ leak_entity: "binary_sensor.cottage_leak" }, { st });
  assert.match(a.html(), /Utility room leak sensor reports a leak/);
  assert.match(a.html(), /title="Leak suspected"/);
  const b = await newCard({ entity: "sensor.cottage_water_meter", leak_detection: false });
  assert.doesNotMatch(b.html(), /Leak suspected|data-section="night"/);
  const c = await newCard({ entity: "sensor.gas_meter" });
  assert.doesNotMatch(c.html(), /data-section="night"/);
});

test("valve: open / close button, red while open during a leak, valve or switch services", async () => {
  // A valve entity, open during a night leak: red button, a tap closes it.
  const a = await newCard({ entity: "sensor.cottage_water_meter", valve_entity: "valve.cottage_main_water" });
  assert.match(a.html(), /class="btn valve crit" data-action="valve" aria-pressed="true" title="Close the valve"/);
  assert.match(a.html(), />Valve open</);
  click(a.card, { action: "valve" });
  assert.deepEqual(plain(a.hass.calls.filter((c) => c[0] === "service")), [["service", "valve", "close_valve", { entity_id: "valve.cottage_main_water" }]]);
  // No leak: the accent while open.
  const b = await newCard({ valve_entity: "valve.cottage_main_water" });
  assert.match(b.html(), /class="btn valve primary"/);
  // A switch driving the valve, off: opened with turn_on.
  const c = await newCard({ valve_entity: "switch.garden_valve" });
  assert.match(c.html(), /class="btn valve" data-action="valve" aria-pressed="false" title="Open the valve"/);
  assert.match(c.html(), />Valve closed</);
  click(c.card, { action: "valve" });
  assert.deepEqual(plain(c.hass.calls.filter((x) => x[0] === "service")), [["service", "switch", "turn_on", { entity_id: "switch.garden_valve" }]]);
  // Moving or unavailable: shown, not pressable.
  const st = clone(states);
  st["valve.cottage_main_water"].state = "closing";
  const d = await newCard({ valve_entity: "valve.cottage_main_water" }, { st });
  assert.match(d.html(), /Closing…<\/span><\/button>/);
  assert.match(d.html(), /data-action="valve"[^>]* disabled/);
  click(d.card, { action: "valve" });
  assert.equal(d.hass.calls.filter((x) => x[0] === "service").length, 0);
  // Without valve_entity: no button; the mini card has it next to the flow.
  const e = await newCard();
  assert.doesNotMatch(e.html(), /data-action="valve"/);
  const f = await newCard({ flow_entity: "sensor.water_flow", valve_entity: "valve.cottage_main_water" }, { Card: um.MiniCard });
  assert.match(f.html(), /<div class="acts"><div class="flowline[^"]*"[\s\S]*data-action="valve"/);
});

test("daily limit: high usage in orange; an unavailable meter is grey", async () => {
  const a = await newCard({ daily_limit: 0.01 });
  assert.match(a.html(), /title="High usage"/);
  assert.match(a.html(), /above the daily limit \(10 L\)/);
  const st = clone(states);
  st["sensor.water_meter"].state = "unavailable";
  const b = await newCard({}, { st });
  assert.match(b.html(), /class="chip clickable idle"[^>]*title="Unavailable"/);
  assert.match(b.html(), /<div class="v">—<small>m³<\/small>/);
});

test("sections fold and unfold, and fold back when the page is clicked elsewhere", async () => {
  const { card, html } = await newCard();
  click(card, { action: "toggle_section", section: "night" });
  assert.match(html(), /data-section="night" aria-expanded="true"/);
  click(card, { action: "toggle_section", section: "consumption" });
  assert.match(html(), /data-section="consumption" aria-expanded="false"/);
  card.connectedCallback();
  card._onOutside({ composedPath: () => [] });
  assert.match(html(), /data-section="night" aria-expanded="false"/);
  assert.match(html(), /data-section="consumption" aria-expanded="true"/);
});

test("no rewrite under a press: the pending update is drawn on release, a click renders at once", async () => {
  const { card, html } = await newCard();
  card.connectedCallback();
  click(card, { action: "toggle_section", section: "night" });
  const open = html();
  card.shadowRoot.listeners.pointerdown({});
  card._outside.tap({ composedPath: () => [] });
  assert.equal(html(), open, "no rewrite under the pointer");
  card._onPressEnd();
  await new Promise((r) => setTimeout(r, 10));
  assert.notEqual(html(), open, "drawn once released");
  // A click during a press renders at once.
  card.shadowRoot.listeners.pointerdown({});
  const before = html();
  click(card, { action: "toggle_section", section: "night" });
  assert.notEqual(html(), before);
  assert.equal(card._pressing, false);
  card.disconnectedCallback();
});

test("folding: a tap elsewhere (pointer), not a press in the card released outside; leaving the page folds back", async () => {
  const { card, html } = await newCard();
  card.connectedCallback();
  click(card, { action: "toggle_section", section: "night" });
  // A slider pressed in the card and released outside of it: nothing folds.
  card._outside.tap({ composedPath: () => [card] });
  assert.match(html(), /data-section="night" aria-expanded="true"/);
  // A tap on a spot that sends no click (iOS): the pointer alone folds it.
  card._outside.tap({ composedPath: () => [] });
  assert.match(html(), /data-section="night" aria-expanded="false"/);
  // Left with the section open and back: folded.
  click(card, { action: "toggle_section", section: "night" });
  card.disconnectedCallback();
  card.connectedCallback();
  assert.match(html(), /data-section="night" aria-expanded="false"/);
  card.disconnectedCallback();
});

test("chart tabs switch the period; a bar opens its details at the top of the card", async () => {
  const { card, html } = await newCard({ price: 4 });
  click(card, { action: "tab", period: "year" });
  assert.equal(html().match(/data-action="slot"/g).length, 12);
  click(card, { action: "tab", period: "week" });
  click(card, { action: "slot", index: "2" });
  assert.match(html(), /<ha-card class="dialog-open">/);
  assert.match(html(), /aria-label="Wednesday, November 11"/);
  assert.match(html(), /<span class="k">Last week<\/span>/);
  assert.match(html(), /<span class="k">Cost<\/span>/);
  // A click inside the dialog does nothing, the backdrop or Close closes it.
  card._onClick({ composedPath: () => [{}, { dataset: { action: "popup_backdrop" } }], stopPropagation() {} });
  assert.match(html(), /<ha-card class="dialog-open">/);
  click(card, { action: "popup_close" });
  assert.doesNotMatch(html(), /<ha-card class="dialog-open">/);
});

test("daily-only statistics (an external statistic): no Day tab", async () => {
  const daily = (msg) => (msg.period === "hour" ? {} : flat(0.1, "sensor.water_meter")(msg));
  const { html } = await newCard({ chart_period: "day" }, { stats: daily });
  assert.doesNotMatch(html(), /data-period="day"/);
  assert.match(html(), /data-period="week" aria-pressed="true"/);
});

test("statistic_id reads another statistic than the sensor's", async () => {
  const { hass } = await newCard({ statistic_id: "suez_water:123_water_consumption_statistics" }, { stats: () => ({}) });
  assert.deepEqual(plain(hass.calls.filter((c) => c[0] === "ws").map((c) => c[1].statistic_ids[0])), [
    "suez_water:123_water_consumption_statistics",
    "suez_water:123_water_consumption_statistics",
  ]);
});

// A Veolia Compteur meter: the index sensor and its siblings on one device, as the entity registry lists them.
const veolia = (more = {}) => {
  const reg = (id, key) => [id, { entity_id: id, platform: "veolia_compteur", device_id: "dev1", translation_key: key }];
  return {
    entities: Object.fromEntries([reg("sensor.water_meter", "index"), reg("sensor.veolia_price", "water_price"), reg("binary_sensor.veolia_overdue", "reading_overdue"), reg("sensor.veolia_date", "reading_date")]),
    devices: { dev1: { id: "dev1", name: "Veolia Compteur 4242" } },
    ...more,
  };
};
const veoliaStats = (ids) => (msg) => (msg.type === "recorder/list_statistic_ids" ? ids.map((statistic_id) => ({ statistic_id })) : {});
const veoliaStates = (overdue = "off") => ({
  ...clone(states),
  "sensor.veolia_price": { entity_id: "sensor.veolia_price", state: "4.5", attributes: { unit_of_measurement: "EUR/m³" } },
  "binary_sensor.veolia_overdue": { entity_id: "binary_sensor.veolia_overdue", state: overdue, attributes: {} },
  "sensor.veolia_date": { entity_id: "sensor.veolia_date", state: "2026-11-05", attributes: {} },
});

test("Veolia Compteur: the statistic dated on the day of use, of the device's subscription", async () => {
  const { hass } = await newCard({}, { st: veoliaStates(), stats: veoliaStats(["veolia_compteur:eau_1111", "veolia_compteur:eau_4242", "veolia_compteur:cout_4242"]), extra: veolia() });
  const ids = hass.calls.filter((c) => c[0] === "ws" && c[1].type === "recorder/statistics_during_period").map((c) => c[1].statistic_ids[0]);
  assert.deepEqual(plain(ids), ["veolia_compteur:eau_4242", "veolia_compteur:eau_4242"]);
});

test("Veolia Compteur: the only Veolia statistic, else the sensor's own; statistic_id still wins", async () => {
  const renamed = veolia({ devices: { dev1: { id: "dev1", name: "Water" } } });
  const read = (hass) => hass.calls.filter((c) => c[0] === "ws" && c[1].type === "recorder/statistics_during_period").map((c) => c[1].statistic_ids[0])[0];
  assert.equal(read((await newCard({}, { st: veoliaStates(), stats: veoliaStats(["veolia_compteur:eau_9"]), extra: renamed })).hass), "veolia_compteur:eau_9");
  assert.equal(read((await newCard({}, { st: veoliaStates(), stats: veoliaStats(["veolia_compteur:eau_1", "veolia_compteur:eau_2"]), extra: renamed })).hass), "sensor.water_meter");
  const own = await newCard({ statistic_id: "other:stat" }, { st: veoliaStates(), stats: veoliaStats(["veolia_compteur:eau_4242"]), extra: veolia() });
  assert.equal(read(own.hass), "other:stat");
  assert.ok(!own.hass.calls.some((c) => c[0] === "ws" && c[1].type === "recorder/list_statistic_ids"));
});

test("Veolia Compteur: its water price by default, and the overdue reading alert", async () => {
  const { card, html } = await newCard({}, { st: veoliaStates("on"), stats: veoliaStats(["veolia_compteur:eau_4242"]), extra: veolia() });
  assert.equal(card._price(), 4.5);
  assert.match(html(), /No new daily reading from the supplier since November 5/);
  assert.match(html(), /data-entity="binary_sensor.veolia_overdue"/);
  const fixed = await newCard({ price: 2 }, { st: veoliaStates(), stats: veoliaStats([]), extra: veolia() });
  assert.equal(fixed.card._price(), 2);
  assert.doesNotMatch(fixed.html(), /No new daily reading/);
});

test("Veolia Compteur: one row a day at midnight is daily data, so no Day tab", async () => {
  const day = Date.parse(NOW.slice(0, 10) + "T00:00:00Z");
  const rows = [3, 4, 5, 6, 7].map((d) => ({ start: day - d * 864e5, end: day - d * 864e5 + HOUR, change: 0.12 }));
  const stats = (msg) => (msg.type === "recorder/list_statistic_ids" ? [{ statistic_id: "veolia_compteur:eau_4242" }] : { "veolia_compteur:eau_4242": rows });
  const { card, html } = await newCard({}, { st: veoliaStates(), stats, extra: veolia() });
  await flush();
  assert.deepEqual(plain(card._chartPeriods()), ["week", "month", "year"]);
  assert.doesNotMatch(html(), /data-period="day"/);
  // The sensor's own statistics keep a midnight-only hour as hourly data.
  assert.deepEqual(plain(um.dailyOnly([{ s: day, v: 1 }], false)), [{ s: day, v: 1 }]);
});

test("Veolia Compteur: a failed lookup reads the sensor's statistics, then is asked again a minute later", async () => {
  let fail = true;
  const stats = (msg) => {
    if (msg.type !== "recorder/list_statistic_ids") return {};
    if (fail) throw new Error("disconnected");
    return [{ statistic_id: "veolia_compteur:eau_4242" }];
  };
  const { card, hass } = await newCard({}, { st: veoliaStates(), stats, extra: veolia() });
  await flush();
  assert.equal(card._statId(), "sensor.water_meter");
  fail = false;
  card._imported.retryAt = 1;
  card.hass = { ...hass };
  await flush();
  await flush();
  assert.equal(card._statId(), "veolia_compteur:eau_4242");
});

test("Veolia Compteur: the overdue date carries the year when it is not this year's", async () => {
  const st = veoliaStates("on");
  st["sensor.veolia_date"].state = "2025-12-30";
  const { html } = await newCard({}, { st, stats: veoliaStats([]), extra: veolia() });
  assert.match(html(), /since December 30, 2025/);
});

test("imported statistics: the device's contract, by identifier or name, per integration", () => {
  const ids = [
    "suez_water:111_water_consumption_statistics", "suez_water:222_water_consumption_statistics", "suez_water:222_water_cost_statistics",
    "eauidf:9001_water_consumption", "eauidf:9001_water_cost",
    "agur:water_consumption_77",
    "eaux_marseille:monthly_consumption_55", "eaux_marseille:daily_consumption_55",
    "veolia_water:daily_consumption_c_12", "veolia_water:hourly_consumption_c_12", "veolia_water:flow_qmax_c_12",
    "veolia_compteur:eau_4242", "veolia_compteur:cout_4242",
    "veolia:8_daily_consumption", "veolia:8_monthly_consumption", "veolia:8_index",
  ];
  const pick = (platform, device) => um.importedStatistic(ids, platform, device);
  assert.equal(pick("suez_water", { identifiers: [["suez_water", "222"]], name: "Suez" }), "suez_water:222_water_consumption_statistics");
  assert.equal(pick("suez_water", { identifiers: [["other", "111"]], name: "Kitchen" }), null);
  assert.equal(pick("eauidf", { identifiers: [], name: "SEDIF Contract 9001" }), "eauidf:9001_water_consumption");
  assert.equal(pick("agur", { identifiers: [["agur", "meter-x"]], name: "A1B2" }), "agur:water_consumption_77");
  assert.equal(pick("eaux_marseille", { identifiers: [["eaux_marseille", "55"]] }), "eaux_marseille:daily_consumption_55");
  assert.equal(pick("veolia_water", { identifiers: [["veolia_water", "C-12"]] }), "veolia_water:hourly_consumption_c_12");
  assert.equal(pick("veolia_compteur", { name: "Veolia Compteur 4242" }), "veolia_compteur:eau_4242");
  assert.equal(pick("veolia", { identifiers: [["veolia", "8"]], name: "Veolia" }), "veolia:8_daily_consumption");
  assert.equal(pick("unknown", {}), null);
});

test("imported statistics: never another contract's when the device tells its own", () => {
  const pick = (ids, platform, device) => um.importedStatistic(ids, platform, device);
  // A contract read every quarter has no daily statistic: not the smart meter's of the other contract.
  assert.equal(pick(["eaux_marseille:daily_consumption_55"], "eaux_marseille", { identifiers: [["eaux_marseille", "66"]] }), null);
  // Its own daily statistic before another contract's hourly one.
  assert.equal(pick(["veolia_water:hourly_consumption_c_12", "veolia_water:daily_consumption_c_13"], "veolia_water", { identifiers: [["veolia_water", "C-13"]] }), "veolia_water:daily_consumption_c_13");
  // Agur's device identifier is the meter, not the contract: the only statistic.
  assert.equal(pick(["agur:water_consumption_77"], "agur", { identifiers: [["agur", "77"]] }), "agur:water_consumption_77");
  assert.equal(pick(["agur:water_consumption_77"], "agur", { identifiers: [["agur", "m1"]] }), "agur:water_consumption_77");
});

test("imported statistics: one row a day at the same hour is daily data", () => {
  const day = Date.parse(NOW.slice(0, 10) + "T00:00:00Z");
  const at = (d, h) => ({ s: day - d * 864e5 + h * HOUR, v: 1 });
  assert.deepEqual(plain(um.dailyOnly([at(3, 6), at(2, 6), at(1, 6)], true)), []);
  const hourly = [at(1, 6), at(1, 7)];
  assert.deepEqual(plain(um.dailyOnly(hourly, true)), plain(hourly));
  assert.deepEqual(plain(um.dailyOnly([at(3, 6), at(2, 9)], true)), plain([at(3, 6), at(2, 9)]));
});

test("imported statistics: looked up again while the integration has not created it yet", async () => {
  let ids = [];
  const stats = (msg) => (msg.type === "recorder/list_statistic_ids" ? ids.map((statistic_id) => ({ statistic_id })) : {});
  const { card, hass } = await newCard({}, { st: veoliaStates(), stats, extra: veolia() });
  await flush();
  assert.equal(card._statId(), "sensor.water_meter");
  ids = ["veolia_compteur:eau_4242"];
  um.window.__umWsReset?.();
  card._imported.retryAt = 1;
  card.hass = { ...hass, connection: {} };
  await flush();
  await flush();
  assert.equal(card._statId(), "veolia_compteur:eau_4242");
});

test("Suez Water: zero configuration on its sensor, with its water price", async () => {
  const st = {
    ...clone(states),
    "sensor.suez_price": { entity_id: "sensor.suez_price", state: "4.1", attributes: { unit_of_measurement: "EUR/m³" } },
  };
  const extra = {
    entities: {
      "sensor.water_meter": { entity_id: "sensor.water_meter", platform: "suez_water", device_id: "s", translation_key: "water_usage_yesterday" },
      "sensor.suez_price": { entity_id: "sensor.suez_price", platform: "suez_water", device_id: "s", translation_key: "water_price" },
    },
    devices: { s: { id: "s", name: "Suez water", identifiers: [["suez_water", "123"]] } },
  };
  const { card, hass } = await newCard({}, { st, stats: veoliaStats(["suez_water:123_water_consumption_statistics"]), extra });
  assert.equal(card._statId(), "suez_water:123_water_consumption_statistics");
  assert.equal(card._price(), 4.1);
  // No index sensor: the usage of yesterday is not shown as the index, nor on the drawn meter.
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="index clickable"/);
  assert.match(card.shadowRoot.innerHTML, />----<\/text>/);
  assert.ok(hass.calls.some((c) => c[0] === "ws" && c[1].statistic_ids?.[0] === "suez_water:123_water_consumption_statistics"));
});

test("statistics come in the sensor's unit, once an hour and every 10 minutes, shared by cards on the same meter", async () => {
  const { card, hass } = await newCard();
  const ws = () => hass.calls.filter((c) => c[0] === "ws").map((c) => c[1]);
  assert.deepEqual(plain(ws().map((m) => [m.period, m.units])), [
    ["hour", { volume: "m³" }],
    ["day", { volume: "m³" }],
  ]);
  const twin = new um.MiniCard();
  twin.setConfig({ entity: "sensor.water_meter" });
  twin.hass = hass;
  await flush();
  assert.equal(ws().length, 2, "the mini card on the same meter reuses the answer");
  // 11 minutes later: the hourly statistics again, the daily ones kept.
  card._fetchedAt -= 11 * 60000;
  card.hass = { ...hass };
  await flush();
  assert.deepEqual(plain(ws().slice(2).map((m) => m.period)), ["hour"]);
  // A Home Assistant refusing the unit: asked again without it.
  const strict = await newCard({}, { stats: (msg) => {
    if (msg.units) throw new Error("invalid unit");
    return mockStatistics(msg);
  } });
  assert.match(strict.html(), /class="tile clickable"/);
  assert.doesNotMatch(strict.html(), /No long-term statistics/);
});

test("the picture: still when nothing flows, animated while flowing (flow sensor or current hour)", async () => {
  const st = clone(states);
  const still = await newCard({ flow_entity: "sensor.water_flow" }, { st });
  assert.match(still.html(), /class="picture clickable" role="button"/);
  st["sensor.water_flow"].state = "6.5";
  const flowing = await newCard({ flow_entity: "sensor.water_flow" }, { st });
  assert.match(flowing.html(), /class="picture clickable active"/);
  assert.match(flowing.html(), /class="flow clickable flowing"/);
  // No flow sensor: the current hour of the statistics used water.
  const stats = await newCard();
  assert.match(stats.html(), /class="picture clickable active"/);
  const gas = await newCard({ entity: "sensor.gas_meter" });
  assert.match(gas.html(), /class="flame"/);
  const none = await newCard({ show_picture: false });
  assert.doesNotMatch(none.html(), /class="picture/);
});

test("mini card: index in the subtitle, today and this month, detail button switching to the full card", async () => {
  const { card, html } = await newCard({}, { Card: um.MiniCard });
  assert.match(html(), /<div class="sub"[^>]*>1,234\.567 m³<\/div>/);
  assert.match(html(), /<div class="k">Today<\/div>/);
  assert.match(html(), /<div class="k">This month<\/div>/);
  assert.match(html(), /class="zoom" data-action="zoom"/);
  assert.equal(card.getGridOptions().columns, 6);
  click(card, { action: "zoom" });
  assert.match(html(), /data-section="history"/);
  assert.equal(card.getGridOptions().columns, 12);
  card.connectedCallback();
  card._onUnzoom({ composedPath: () => [] });
  assert.doesNotMatch(html(), /data-section="history"/);
  const off = await newCard({ zoom: false }, { Card: um.MiniCard });
  assert.doesNotMatch(off.html(), /data-action="zoom" title/);
});

test("errors: no meter at all, an unknown entity", async () => {
  const card = new um.Card();
  card.setConfig({});
  card.hass = makeHass({}, () => ({}));
  assert.match(card.shadowRoot.innerHTML, /No water, gas or electricity meter found/);
  const b = await newCard({ entity: "sensor.nope" });
  assert.match(b.html(), /Entity not found: sensor\.nope/);
});

test("electricity: detected from the energy device class, with its three pictures", async () => {
  const styles = [
    ["digital", /elec-bar/],
    ["disc", /elec-disc/],
    ["submeter", /elec-cur/],
  ];
  for (const [picture_style, marker] of styles) {
    const { html } = await newCard({ entity: "sensor.electricity_meter", picture_style });
    assert.match(html(), /aria-label="Electricity meter · Normal"/, picture_style);
    assert.match(html(), marker, picture_style);
  }
});

test("electricity auto picture: submeter with a power sensor, digital without", async () => {
  const withPower = await newCard({ entity: "sensor.electricity_meter", flow_entity: "sensor.electricity_power" });
  assert.match(withPower.html(), /elec-cur/);
  const without = await newCard({ entity: "sensor.electricity_meter" });
  assert.match(without.html(), /elec-bar/);
});

test("electricity: power shown and the meter animates when power is drawn", async () => {
  const st = clone(states);
  st["sensor.electricity_power"].state = "1240";
  const { html } = await newCard({ entity: "sensor.electricity_meter", flow_entity: "sensor.electricity_power" }, { st });
  assert.match(html(), /Power .*1.?240 W/);
  assert.match(html(), /class="picture clickable active/);
});

test("conversion factor: the live entity wins over the fixed value, else the fixed value, else 11.2", async () => {
  const { card } = await newCard({ entity: "sensor.gas_meter", conversion_factor: 10, conversion_factor_entity: "sensor.gas_conversion_factor" });
  assert.equal(card._conversionFactor(), 11.27);
  const fixed = await newCard({ entity: "sensor.gas_meter", conversion_factor: 10 });
  assert.equal(fixed.card._conversionFactor(), 10);
  const none = await newCard({ entity: "sensor.gas_meter" });
  assert.equal(none.card._conversionFactor(), 11.2);
});

test("stub config and default meter: cumulative water meter first", () => {
  assert.deepEqual({ ...um.Card.getStubConfig({ states }) }, { entity: "sensor.cottage_water_meter" });
  assert.deepEqual(
    plain(um.listMeters({ states }).map((s) => s.entity_id)),
    ["sensor.cottage_water_meter", "sensor.water_meter", "sensor.water_meter_flat", "sensor.gas_meter", "sensor.electricity_meter"],
  );
});

test("the editor keeps the YAML minimal: defaults and empty values are dropped", () => {
  const ed = new um.Editor();
  ed.setConfig({ entity: "sensor.gas_meter" });
  ed.hass = { states, language: "en" };
  const form = ed.children[0];
  assert.ok(form.schema.length > 5);
  const names = JSON.stringify(form.schema);
  for (const n of ["price", "leak_start", "statistic_id", "show_picture", "collapsed", "index_decimals"]) assert.ok(names.includes(`"${n}"`), n);
  let out;
  ed.dispatchEvent = (ev) => (out = ev.detail.config);
  const events = form.listeners;
  events["value-changed"]({
    stopPropagation() {},
    detail: { value: { entity: "sensor.gas_meter", show_title: true, leak_detection: false, title: "", price: 0.1, chart_period: "week", collapsed: ["night"] } },
  });
  assert.deepEqual({ ...out }, { entity: "sensor.gas_meter", price: 0.1 });
  // Leak detection defaults to on for a water meter: turning it off is kept.
  ed.setConfig({ entity: "sensor.water_meter" });
  events["value-changed"]({ stopPropagation() {}, detail: { value: { entity: "sensor.water_meter", leak_detection: false } } });
  assert.deepEqual({ ...out }, { entity: "sensor.water_meter", leak_detection: false });
  const mini = new um.MiniEditor();
  mini.setConfig({});
  mini.hass = { states, language: "en" };
  assert.ok(JSON.stringify(mini.children[0].schema).includes('"zoom"'));
});

test("every language has every text, with the same placeholders, and is listed in the editor", () => {
  const en = Object.keys(um.STRINGS.en);
  const langs = Object.keys(um.STRINGS);
  assert.equal(langs.length, 22);
  assert.deepEqual([...um.LANGUAGES.map(([l]) => l)].sort(), [...langs].sort());
  for (const l of langs) {
    assert.deepEqual(Object.keys(um.STRINGS[l]).sort(), [...en].sort(), l);
    for (const k of en) {
      const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
      assert.equal(ph(um.STRINGS[l][k]), ph(um.STRINGS.en[k]), `${l}.${k}`);
    }
  }
});

test("the card follows the language option", async () => {
  const { html } = await newCard({ language: "fr", price: 4 });
  assert.match(html(), /Aujourd&#39;hui/);
  assert.match(html(), /Compteur d&#39;eau/);
  assert.match(html(), /1\s234,567/);
});

test("night picture: the dark theme alone, whatever the sun; forced day or night wins", () => {
  const hass = (state, darkMode) => ({ states: state ? { "sun.sun": { entity_id: "sun.sun", state, attributes: {} } } : {}, themes: { darkMode } });
  assert.equal(um.umIsNight(hass("above_horizon", true), {}), true, "dark theme, sun up: night");
  assert.equal(um.umIsNight(hass("above_horizon", false), {}), false, "light theme, sun up: day");
  assert.equal(um.umIsNight(hass("below_horizon", false), {}), false, "light theme, sun down: day");
  assert.equal(um.umIsNight(hass("below_horizon", true), {}), true, "dark theme, sun down: night");
  assert.equal(um.umIsNight(hass("unavailable", true), {}), true);
  assert.equal(um.umIsNight(hass("unavailable", false), {}), false);
  assert.equal(um.umIsNight(hass("above_horizon", true), { illustration_theme: "day" }), false);
  assert.equal(um.umIsNight(hass("below_horizon", true), { illustration_theme: "day" }), false);
  assert.equal(um.umIsNight(hass("above_horizon", false), { illustration_theme: "night" }), true);
});

test("meter type: meter_type, else device_class, else the unit (a Modbus sensor has no device_class)", () => {
  const st = (unit, device_class) => ({ attributes: { unit_of_measurement: unit, ...(device_class ? { device_class } : {}) } });
  assert.equal(um.meterType(st("kWh"), "auto"), "electricity");
  assert.equal(um.meterType(st("Wh")), "electricity");
  assert.equal(um.meterType(st("kwh")), "electricity");
  assert.equal(um.meterType(st("GJ")), "gas");
  assert.equal(um.meterType(st("m³")), "water");
  assert.equal(um.meterType(st("m³", "gas")), "gas");
  assert.equal(um.meterType(st("kWh", "gas")), "gas");
  assert.equal(um.meterType(st("kWh"), "water"), "water");
  assert.equal(um.meterType(undefined), "water");
});

test("night picture: a dark theme picked without HA's dark mode, read from its text colour", () => {
  assert.equal(um.isLightColor("#e1e1e1"), true);
  assert.equal(um.isLightColor("#fff"), true);
  assert.equal(um.isLightColor("rgb(225, 225, 225)"), true);
  assert.equal(um.isLightColor("#212121"), false);
  assert.equal(um.isLightColor("rgba(33, 33, 33, 1)"), false);
  assert.equal(um.isLightColor(""), false);
  assert.equal(um.isLightColor("var(--x)"), false);
  assert.equal(um.umIsNight({ themes: { darkMode: false } }, {}, null), false, "no element: day");
});

test("editor: schema and labels set again once the language's translations are in", () => {
  // Until its file has loaded, a language reads the English texts (scripts/i18n-split.mjs).
  const fr = { ...um.STRINGS.fr };
  for (const k of Object.keys(fr)) um.STRINGS.fr[k] = um.STRINGS.en[k];
  try {
    const ed = new um.Editor();
    const config = { entity: "sensor.gas_meter", language: "fr" };
    ed.setConfig(config);
    ed.hass = { states, language: "en" };
    const form = ed.children[0];
    const [schema, label] = [form.schema, form.computeLabel];
    assert.equal(label({ name: "language" }), um.STRINGS.en.language);
    Object.assign(um.STRINGS.fr, fr);
    // The redraw the translations loader asks for once the file is in.
    ed.setConfig(config);
    assert.notEqual(form.schema, schema);
    assert.notEqual(form.computeLabel, label);
    assert.ok(JSON.stringify(form.schema).includes(JSON.stringify(fr.lang_auto)));
    assert.equal(form.computeLabel({ name: "language" }), fr.language);
  } finally {
    Object.assign(um.STRINGS.fr, fr);
  }
});

test("charter: no filled button — an outline on a see-through face, at rest and active, the active tab too, in the popup", async () => {
  const { card, html } = await newCard({ price: 4 });
  click(card, { action: "tab", period: "week" });
  click(card, { action: "slot", index: "2" });
  assert.match(html(), /data-action="popup_close"/);
  const css = [...html().matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  // Every rule that styles a button (outside of hover) leaves its face see-through.
  for (const [, sel, body] of css.matchAll(/([^{}]*\.(?:btn|tab)\b[^{}]*)\{([^}]*)\}/g)) {
    if (/:hover/.test(sel)) continue;
    const bg = body.match(/background(?:-color)?:\s*([^;]+)/);
    if (bg) assert.equal(bg[1].trim(), "transparent", `${sel.trim()} is filled: ${bg[1]}`);
  }
  const btn = css.match(/\.btn \{([^}]*)\}/)[1];
  assert.match(btn, /border: 1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)/);
  assert.match(btn, /border-radius: 18px/);
  assert.match(css, /\.btn\.primary \{[^}]*border-color: color-mix\(in srgb, var\(--um-accent\) 60%, transparent\)/);
  assert.match(css, /\.btn\.crit \{[^}]*border-color: color-mix\(in srgb, var\(--um-crit\) 60%, transparent\)/);
  assert.match(css, /\.tile \{[^}]*border-radius: 10px/);
});

// #44: statistics imported a day late (Enedis through HA Linky): yesterday complete, nothing yet for today.
const delayed = (msg) => {
  const start = Date.parse(msg.start_time);
  const end = Math.min(Date.parse(msg.end_time), Date.parse("2026-11-12T00:00:00Z"));
  const rows = [];
  const step = msg.period === "hour" ? HOUR : 24 * HOUR;
  for (let t = start; t < end; t += step) rows.push({ start: t, end: t + step, change: step === HOUR ? 0.5 : 12 });
  return { "sensor.electricity_meter": rows };
};

test("#44 no statistics for today yet: no value, no comparison and no Normal pill, not 0", async () => {
  for (const Card of [um.Card, um.MiniCard]) {
    const { card, html } = await newCard({ entity: "sensor.electricity_meter" }, { stats: delayed, Card });
    assert.equal(card._m.periods.day.cur, null);
    assert.match(html(), /<div class="k">Today<\/div><div class="v">—<\/div>/);
    assert.doesNotMatch(html(), /<div class="k">Today<\/div><div class="v">0 kWh/);
    assert.doesNotMatch(html(), /chip-text">Normal</);
    // This month still has its days up to yesterday.
    assert.ok(card._m.periods.month.cur > 0);
  }
  // A real zero still reads 0, with its pill.
  const zero = await newCard({ entity: "sensor.electricity_meter" }, { stats: flat(0, "sensor.electricity_meter") });
  assert.equal(zero.card._m.periods.day.cur, 0);
  assert.match(zero.html(), /<div class="k">Today<\/div><div class="v">0 kWh/);
  assert.match(zero.html(), /chip-text">Normal</);
});

test("#44 chart: slots without statistics have no value, a slot with a 0 keeps it", () => {
  const rows = (period) => delayed({ start_time: period === "hour" ? "2026-11-10T00:00:00Z" : "2025-01-01T00:00:00Z", end_time: NOW, period })["sensor.electricity_meter"];
  const stats = { hourly: um.statRows(rows("hour")), daily: um.statRows(rows("day"), true) };
  const week = um.chartSlots(stats, "week", now, 1);
  assert.deepEqual(plain(week.map((s) => s.value)), [12, 12, 12, null, null, null, null]);
  assert.ok(um.chartSlots(stats, "day", now, 1).every((s) => s.value === null));
  const zero = { hourly: um.statRows(flat(0)({ start_time: "2026-11-10T00:00:00Z", end_time: NOW, period: "hour" })["sensor.water_meter"]), daily: [] };
  assert.equal(um.chartSlots(zero, "day", now, 1)[3].value, 0);
});

test("#44 an up-to-date source keeps 0 in the first hour of the day, before the recorder compiles it", () => {
  const early = Date.parse("2026-11-12T00:30:00Z");
  const hourly = [];
  for (let t = Date.parse("2026-11-11T00:00:00Z"); t < Date.parse("2026-11-12T00:00:00Z"); t += HOUR) hourly.push({ start: t, change: 1 });
  assert.equal(um.periodValues({ hourly: um.statRows(hourly), daily: [] }, "day", early, 1).cur, 0);
});

test("#44 the mini card hides today and this month with show_consumption: false", async () => {
  const { html } = await newCard({ show_consumption: false }, { Card: um.MiniCard });
  assert.doesNotMatch(html(), /<div class="k">Today<\/div>/);
  assert.doesNotMatch(html(), /<div class="k">This month<\/div>/);
  assert.match(html(), /class="spark/);
});

test("#44 #45 common complete day, signed comparison and gaps", async () => {
  const id = "sensor.electricity_meter";
  const stats = (msg) => {
    if (msg.type === "recorder/get_statistics_metadata") return msg.statistic_ids.map((statistic_id) => ({ statistic_id, statistics_unit_of_measurement: "kWh" }));
    const a = delayed(msg);
    return { ...a, "linky:test": a[id].map((r) => ({...r, change: 1})) };
  };
  for (const Card of [um.Card, um.MiniCard]) {
    const { card, html } = await newCard({entity:id, last_complete:true, reference_id:"linky:test", reference_name:"Enedis"}, {stats,Card});
    assert.equal(card._m.periods.day.cur,12);
    assert.match(html(),/Enedis/);
    assert.match(html(),/-50 %/);
    assert.doesNotMatch(html(),/chip-text">Normal/);
  }
});

test("#45: Ecojoko in Wh and Enedis in kWh on the same closed day", async () => {
  const entity = "sensor.electricity_meter";
  const st = clone(states);
  st[entity].attributes.unit_of_measurement = "Wh";
  const config = { entity, reference_id: "linky:test", primary_name: "Ecojoko", reference_name: "Enedis", last_complete: true };
  const stats = (msg) => {
    if (msg.type === "recorder/get_statistics_metadata") {
      return msg.statistic_ids.map((statistic_id) => ({
        statistic_id, statistics_unit_of_measurement: statistic_id === entity ? "Wh" : "kWh",
      }));
    }
    const rows = delayed(msg)[entity];
    // Recorder returns both series in the requested unit.
    const factor = msg.units.energy === "Wh" ? 1000 : 1;
    return {
      [entity]: rows.map((r) => ({ ...r, change: 3.38 * factor / 24 })),
      "linky:test": rows.slice(0, -1).map((r) => ({ ...r, change: 11.735 * factor / 24 })),
    };
  };
  for (const Card of [um.Card, um.MiniCard]) {
    const { card, html } = await newCard(config, { st, stats, Card });
    assert.match(html(), /-8.355 kWh \(-71.2 %\)/);
    assert.match(html(), /Nov 10 · Ecojoko − Enedis/);
    assert.equal(Math.round(card._m.periods.day.cur), 3380);
    if (Card === um.Card) {
      const chart = card._comparisonChart(card._m);
      assert.match(chart, /kWh<svg/);
      assert.match(chart, /<\/svg>Nov 10<\/div>/);
      assert.equal(chart.match(/l0.01/g).length, 48);
    }
  }
});

test("#45: a reference with one reading a day is compared by whole days, either way round", async () => {
  const entity = "sensor.electricity_meter";
  const daily = "linky:test";
  const compare = async (config, change, Card = um.Card, keep = () => true) => {
    const stats = (msg) => {
      if (msg.type === "recorder/get_statistics_metadata") return msg.statistic_ids.map((statistic_id) => ({ statistic_id, statistics_unit_of_measurement: "kWh" }));
      const hours = delayed(msg)[entity].map((r) => ({ ...r, change: 1 }));
      // One reading a day, on the hour from midnight
      const days = hours.filter((r) => new Date(r.start).getHours() === 0).map((r) => ({ ...r, change })).filter(keep);
      return { [entity]: hours, [daily]: days };
    };
    const { card, html } = await newCard({ entity, reference_id: daily, reference_name: "Enedis", ...config }, { stats, Card });
    return { card, html: html(), common: card._m.stats.common };
  };
  for (const Card of [um.Card, um.MiniCard]) {
    const { common, html } = await compare({}, 24, Card);
    assert.deepEqual([common.sum.primary, common.sum.reference, common.sum.delta], [168, 168, 0]);
    assert.equal(common.sum.partial, false);
    assert.match(html, /<b>0 kWh \(0 %\)<\/b>/);
    assert.doesNotMatch(html, /168 h|Partial/);
  }
  // The latest day, and the chart of its week
  const latest = await compare({ last_complete: true }, 30);
  assert.equal(latest.common.latest.pair.delta, -6);
  const chart = latest.card._comparisonChart(latest.card._m);
  assert.equal(chart.match(/l0.01/g).length, 14);
  assert.doesNotMatch(chart, /NaN/);
  // A day without its reading is left out of both sides, and said in days
  const gap = await compare({}, 24, um.Card, (r, i, all) => i !== all.length - 3);
  assert.equal(gap.common.sum.count, 6);
  assert.equal(gap.common.sum.delta, 0);
  assert.match(gap.html, /Partial coverage · 6\/7 days/);
});

test("#45: whole days keep only complete ones, and a sensor's own statistics are never daily", () => {
  const H1 = 3600000;
  const day = (d, hours) => hours.map((h) => ({ s: (d * 24 + h) * H1, e: (d * 24 + h + 1) * H1, v: 1 }));
  const all = Array.from({ length: 24 }, (_, h) => h);
  const bounds = [0, 24, 48, 72].map((h) => h * H1);
  const days = (rows, daily, now = 72 * H1) => um.wholeDays({ rows, unit: "kWh" }, bounds, daily, now).rows.map((r) => [r.s / H1, r.v]);
  assert.deepEqual(days([...day(0, all), ...day(1, all.slice(1)), ...day(2, all)], false), [[0, 24], [48, 24]]);
  assert.deepEqual(days([...day(0, all), ...day(2, all)], false, 71 * H1), [[0, 24]], "a day not over yet");
  assert.deepEqual(days([...day(0, [6]), ...day(1, [6, 9])], true), [[0, 1]], "two readings on a day");
  const readings = [...day(0, [0]), ...day(1, [0])];
  assert.equal(um.oneADay(readings, "linky:x"), true);
  assert.equal(um.oneADay(readings, "sensor.x"), false);
  assert.equal(um.oneADay(readings.slice(1), "linky:x"), false, "a lone reading");
  assert.equal(um.oneADay([], undefined), false);
});

test("#45: incompatible metadata disables comparison only", async () => {
  const entity = "sensor.electricity_meter";
  const stats = (msg) => {
    if (msg.type === "recorder/get_statistics_metadata") {
      return msg.statistic_ids.map((statistic_id) => ({
        statistic_id, statistics_unit_of_measurement: statistic_id === entity ? "kWh" : "L",
      }));
    }
    const rows = delayed(msg)[entity];
    return { [entity]: rows, "water:test": rows };
  };
  const { card, html } = await newCard({ entity, reference_id: "water:test", last_complete: true }, { stats });
  assert.match(html(), /No common interval/);
  assert.equal(card._m.periods.day.cur, 12);
});

test("#45: French reference caption and distinct chart strokes in both themes", async () => {
  const entity = "sensor.electricity_meter";
  const config = { entity, language: "fr", reference_id: "linky:test", reference_name: "Enedis" };
  const stats = (msg) => {
    if (msg.type === "recorder/get_statistics_metadata") {
      return msg.statistic_ids.map((statistic_id) => ({ statistic_id, statistics_unit_of_measurement: "kWh" }));
    }
    const rows = delayed(msg)[entity];
    return { [entity]: rows, "linky:test": rows };
  };
  for (const darkMode of [true, false]) {
    const { card, html } = await newCard(config, { stats, extra: { themes: { darkMode } } });
    assert.match(html(), /Enedis · Référence/);
    assert.equal(card._t("reference_name"), "Nom de la référence");
    const chart = card._comparisonChart(card._m);
    const strokes = [...chart.matchAll(/stroke="(#[0-9a-f]+)"( stroke-dasharray="[^"]+")?/g)];
    assert.equal(strokes.length, 4);
    assert.notEqual(strokes[0][1], strokes[1][1]);
    assert.equal(strokes[0][2], undefined);
    assert.ok(strokes[1][2]);
    assert.equal(strokes[0][0], strokes[2][0]);
    assert.equal(strokes[1][0], strokes[3][0]);
  }
});

test("water by day: a flow that never stopped for 8 h and a use far above the usual raise their alerts", async () => {
  const { card, html } = await newCard({ entity: "sensor.water_meter_flat" });
  const m = card._m;
  assert.equal(m.run.hours, 8, "06:00 to 14:00");
  assert.equal(m.continuous, true);
  assert.equal(m.abnormal, true);
  assert.ok(m.usual.today / m.usual.usual > 2.5, `${m.usual.today} vs ${m.usual.usual}`);
  const h = html();
  assert.match(h, /Continuous flow/);
  assert.match(h, /Water has been flowing for 8 h without a break: at least \d+ L every hour since 06:00 AM/);
  assert.match(h, /Unusual use: 341 L today by 02:30 PM, 3.6× the usual 96 L/);
  assert.match(h, /Leak monitoring/);
  // The same total as the Today tile: the current hour's partial statistics counted on both sides.
  assert.equal(m.usual.today, m.periods.day.cur);
  assert.match(h, /data-section="night" aria-expanded="true"/, "unfolded on a suspected leak");
});

test("water by day: a household's use stops within 8 h and stays usual — no alert; abnormal_ratio 0 turns that check off", async () => {
  const { card, html } = await newCard();
  assert.equal(card._m.continuous, false);
  assert.equal(card._m.abnormal, false);
  assert.doesNotMatch(html(), /without a break:/);
  const off = await newCard({ entity: "sensor.water_meter_flat", abnormal_ratio: 0, continuous_hours: 12 });
  assert.equal(off.card._m.abnormal, false);
  assert.equal(off.card._m.continuous, false, "8 h < 12 h");
});

test("eight days of hourly statistics only for a water meter watched for leaks", async () => {
  const start = async (config) => {
    const { hass } = await newCard(config);
    return hass.calls.filter((c) => c[0] === "ws" && c[1].period === "hour")[0][1].start_time;
  };
  assert.equal(await start({}), "2026-11-04T00:00:00.000Z");
  assert.equal(await start({ entity: "sensor.gas_meter" }), "2026-11-10T00:00:00.000Z");
  assert.equal(await start({ leak_detection: false }), "2026-11-10T00:00:00.000Z");
});

// Rolling periods: the last 7, 30 and 365 days, today included.
const rollingStats = () => {
  const get = flat(0.001);
  return {
    hourly: um.statRows(get({ start_time: "2026-11-10T00:00:00Z", end_time: NOW, period: "hour" })["sensor.water_meter"]),
    daily: um.statRows(get({ start_time: "2024-11-01T00:00:00Z", end_time: NOW, period: "day" })["sensor.water_meter"], true),
  };
};
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

test("rolling periods: today and the days before it, against as many days before", () => {
  const stats = rollingStats();
  const get = (kind) => um.periodValues(stats, kind, now, 1, false, true);
  assert.deepEqual(["day", "week", "month", "year"].map((k) => isoDay(get(k).start)), ["2026-11-12", "2026-11-06", "2026-10-14", "2025-11-13"]);
  for (const [kind, days] of [["day", 1], ["week", 7], ["month", 30], ["year", 365]]) {
    const v = get(kind);
    // The days before today, and today until 14:30.
    assert.equal(Math.round(v.cur * 10000) / 10, (days - 1) * 24 + 14.5, kind);
    assert.ok(Math.abs(v.cur - v.prev) < 1e-9, `${kind}: the same time elapsed before`);
  }
});

test("a day missing from either period: no comparison, a day at 0 still counts", () => {
  // 10 kWh a day from the 13th to the 25th of January, read on the 26th at midnight (#62).
  const now = new Date(2026, 0, 26).getTime();
  const read = (skip = [], zero = [], live = false) => {
    const rows = [];
    for (let d = 13; d <= 25; d++) if (!skip.includes(d)) rows.push({ start: new Date(2026, 0, d).getTime(), end: new Date(2026, 0, d + 1).getTime(), change: zero.includes(d) ? 0 : 10 });
    const { cur, prev, partial } = um.periodValues({ hourly: [], daily: um.statRows(rows, true) }, "week", now, 1, live, true);
    return [cur, prev, partial];
  };
  assert.deepEqual(read(), [60, 60, false]);
  assert.deepEqual(read([16]), [60, null, true]);
  assert.deepEqual(read([13]), [60, null, true], "the first day too");
  assert.deepEqual(read([23]), [50, null, true]);
  assert.deepEqual(read([], [23]), [50, 60, false], "a real zero");
  assert.deepEqual(read([], [16]), [60, 50, false]);
  // Days not published yet are not missing: both periods stop at the last one.
  assert.deepEqual(read([24, 25]), [40, 40, false]);
  // A live helper has counted the current period whole.
  assert.equal(read([23], [], true)[2], false);
  assert.equal(read([16], [], true)[2], true);
});

test("missing days: calendar periods too, but not one of a whole year", () => {
  const now = new Date(2026, 11, 20).getTime();
  const read = (kind, ...skip) => {
    const out = skip.map(([y, m, d]) => new Date(y, m - 1, d).getTime());
    const rows = [];
    for (let i = 0; ; i++) {
      const s = new Date(2025, 0, 1 + i).getTime();
      if (s >= now) break;
      if (!out.includes(s)) rows.push({ start: s, end: new Date(2025, 0, 2 + i).getTime(), change: 1 });
    }
    return um.periodValues({ hourly: [], daily: um.statRows(rows, true) }, kind, now, 1).partial;
  };
  assert.equal(read("month"), false);
  assert.equal(read("month", [2026, 12, 5]), true);
  assert.equal(read("month", [2026, 11, 5]), true);
  assert.equal(read("month", [2026, 11, 25]), false, "past the point compared");
  assert.equal(read("year", [2026, 11, 5]), false);
  assert.equal(read("year", [2025, 5, 1], [2025, 5, 2], [2025, 5, 3], [2025, 5, 4]), true);
});

test("missing days: none is made up when the clocks change", () => {
  const tz = process.env.TZ;
  // Every day of the server's time zone, read in the browser's.
  const read = (zone, at, skip, browser = zone) => {
    process.env.TZ = zone;
    const rows = [];
    for (let i = 0; i < 1100; i++) {
      const [start, end] = [i, i + 1].map((d) => new Date(2024, 0, 1 + d).getTime());
      if (i !== skip) rows.push({ start, end, change: 1 });
    }
    process.env.TZ = browser;
    const t = new Date(...at).getTime();
    const stats = { hourly: [], daily: um.statRows(rows, true).filter((r) => r.s < t) };
    return ["week", "month", "year"].map((kind) => um.periodValues(stats, kind, t, 1, false, true).partial);
  };
  try {
    // Midnight does not exist on 6 September 2026 in Santiago, nor on 24 April 2026 in Cairo.
    assert.deepEqual(read("America/Santiago", [2026, 8, 10, 14]), [false, false, false]);
    assert.deepEqual(read("Africa/Cairo", [2026, 3, 28, 14]), [false, false, false]);
    assert.deepEqual(read("America/Santiago", [2026, 8, 6, 14]), [false, false, false], "that very day");
    // Half a day away from the server, when its clocks have just changed.
    assert.deepEqual(read("Europe/Paris", [2026, 9, 29, 14], -1, "Pacific/Auckland"), [false, false, false]);
    assert.deepEqual(read("Pacific/Auckland", [2026, 9, 29, 14], -1, "Europe/Paris"), [false, false, false]);
    // A day really missing is still seen: 8 September 2026.
    assert.deepEqual(read("America/Santiago", [2026, 8, 10, 14], 981), [true, true, false]);
  } finally {
    process.env.TZ = tz;
  }
});

test("a live helper: no fall back on its whole last period when a day is missing from the previous one", async () => {
  // Statistics a day late (up to Wednesday), last week's Thursday missing: seen only up to now, as the helper counts.
  const missing = new Date(2026, 10, 5).getTime();
  const stats = (msg) => {
    const out = flat(1)(msg);
    for (const id of Object.keys(out)) out[id] = out[id].filter((r) => r.start < new Date(2026, 10, 12).getTime() && !(r.start >= missing && r.start < missing + 24 * HOUR));
    return out;
  };
  const st = clone(states);
  st["sensor.um_week"] = { entity_id: "sensor.um_week", state: "90", attributes: { unit_of_measurement: st["sensor.water_meter"].attributes.unit_of_measurement, last_period: "150" } };
  const { card } = await newCard({ week_entity: "sensor.um_week" }, { st, stats });
  const { cur, prev, partial } = card._model().periods.week;
  assert.deepEqual([cur, prev, partial], [90, null, true]);
});

// Daily rows of a meter that counts 10 a day in January 2026, `off`: the days Home Assistant was off, caught up after.
const outage = (off, { reset = false, until = 26 } = {}) => {
  const rows = [];
  let last = 1000;
  for (let d = 1; d < until; d++) {
    if (off.includes(d)) continue;
    const state = 1000 + 10 * d;
    rows.push({ start: new Date(2026, 0, d).getTime(), end: new Date(2026, 0, d + 1).getTime(), change: reset && off.includes(d - 1) ? 10 : state - last, state });
    last = state;
  }
  return um.statRows(rows, true);
};

test("an outage caught up by the meter is not a missing day, within one period", () => {
  const read = (off, options) => {
    const { cur, prev, partial } = um.periodValues({ hourly: [], daily: outage(off, options) }, "week", new Date(2026, 0, 26).getTime(), 1, false, true);
    return [cur, prev, partial];
  };
  assert.deepEqual(read([16]), [60, 60, false], "previous period");
  assert.deepEqual(read([22, 23]), [60, 60, false], "current period");
  assert.deepEqual(read([20]), [60, 60, false], "its first day");
  // Caught up in another period than the one it belongs to.
  assert.deepEqual(read([19]), [70, null, true]);
  assert.deepEqual(read([19, 20]), [70, null, true]);
  assert.deepEqual(read([12]), [60, null, true]);
  assert.deepEqual(read([18]), [60, null, true], "the last day compared");
  // The reading did not go up by what the row counts: the use of that day is lost.
  assert.deepEqual(read([16], { reset: true }), [60, null, true]);
});

test("the reading is asked of a sensor's own statistics only, not of one that adds up a power", async () => {
  const types = async (platform) => {
    const { hass } = await newCard({}, { extra: { entities: { "sensor.water_meter": { entity_id: "sensor.water_meter", platform } } } });
    return plain(hass.calls.filter((c) => c[0] === "ws" && c[1].period === "day").map((c) => c[1].types));
  };
  assert.deepEqual(await types("mqtt"), [["change", "state"]]);
  assert.deepEqual(await types("integration"), [["change"]]);
});

test("a source read once a week: compared when both periods hold as many readings", () => {
  const now = new Date(2026, 5, 20).getTime();
  const read = (kind, skip) => {
    const rows = [];
    for (let i = 0; i < 70; i++) {
      const s = new Date(2025, 1, 24 + 7 * i).getTime();
      if (i !== skip && s < now) rows.push({ start: s, end: new Date(2025, 1, 25 + 7 * i).getTime(), change: 5 });
    }
    return um.periodValues({ hourly: [], daily: um.statRows(rows, true) }, kind, now, 1);
  };
  const week = read("week");
  assert.deepEqual([week.cur, week.prev, week.partial], [5, 5, false]);
  // The last reading is Monday 15 June: without the one of the 8th, nothing to compare with.
  assert.equal(read("week", 67).prev, null);
  const month = read("month", 63);
  assert.deepEqual([month.cur, month.prev, month.partial], [15, null, true]);
});

test("rolling chart: a bar per day, twelve for the 365 days, adding up to the period", () => {
  const stats = rollingStats();
  for (const [kind, bars, days] of [["week", 7, 7], ["month", 30, 30], ["year", 12, 365]]) {
    const slots = um.chartSlots(stats, kind, now, 1, true);
    assert.equal(slots.length, bars);
    assert.ok(slots.every((s, i) => i === 0 || s.from === slots[i - 1].to), `${kind}: no gap`);
    assert.equal(isoDay(slots.at(-1).to), "2026-11-13", "today is the last bar");
    assert.ok(slots.every((s) => s.value !== null && s.prev !== null));
    const sum = (k) => slots.reduce((a, s) => a + s[k], 0);
    assert.ok(Math.abs(sum("value") - um.periodValues(stats, kind, now, 1, false, true).cur) < 1e-9);
    assert.ok(Math.abs(sum("prev") - days * 0.024) < 1e-9, `${kind}: every day before, once`);
  }
});

test("period_mode: rolling names the days, reads two years back and leaves the calendar helpers", async () => {
  const st = clone(states);
  const helper = (period, value) => ({ entity_id: `sensor.um_${period}`, state: value, attributes: { source: "sensor.water_meter", meter_period: period, unit_of_measurement: "m³" } });
  for (const [p, v] of [["daily", "7.777"], ["weekly", "8.888"], ["monthly", "9.999"]]) st[`sensor.um_${p}`] = helper(p, v);
  const { card, hass, html } = await newCard({ period_mode: "rolling", month_entity: "sensor.um_monthly", chart_period: "year" }, { st });
  assert.deepEqual(plain(card._utility()), { day: "sensor.um_daily" });
  assert.match(html(), />Last 7 days</);
  assert.match(html(), /vs previous 30 days/);
  assert.deepEqual([...html().matchAll(/data-action="tab"[^>]*>([^<]*)/g)].map((x) => x[1]), ["Day", "7 days", "30 days", "365 days"]);
  assert.match(html(), /<i class="l-cur"><\/i>Last 365 days<.*<i class="l-prev"><\/i>Previous 365 days</);
  assert.match(html(), /aria-label="Oct 14, 2026 – Nov 12, 2026: /);
  const daily = hass.calls.map((c) => c[1]).find((m) => m.period === "day");
  assert.equal(isoDay(Date.parse(daily.start_time)), "2024-11-13");
  // The calendar periods, the default, keep their helpers and their names.
  const { card: calendar, html: h } = await newCard({}, { st });
  assert.deepEqual(Object.keys(calendar._utility()).sort(), ["day", "month", "week"]);
  assert.match(h(), />This week</);
  assert.doesNotMatch(h(), /Last 7 days/);
  const { html: mini } = await newCard({ period_mode: "rolling" }, { st, Card: um.MiniCard });
  assert.match(mini(), />Last 30 days</);
  assert.match(mini(), /\.delta \{[^}]*max-width: 100%/);
});

test("no comparison with a previous period the history only covers in part", async () => {
  const since = (day) => (msg) => {
    const all = flat(0.001)(msg);
    return Object.fromEntries(Object.entries(all).map(([id, rows]) => [id, rows.filter((r) => r.start >= Date.parse(day))]));
  };
  const prevs = async (config, day, st) => {
    const { card } = await newCard(config, { stats: since(day), ...(st ? { st } : {}) });
    return ["day", "week", "month", "year"].map((p) => card._m.periods[p].prev !== null);
  };
  for (const period_mode of ["calendar", "rolling"]) {
    assert.deepEqual(await prevs({ period_mode }, "2025-09-12T00:00:00Z"), [true, true, true, false], period_mode);
    assert.deepEqual(await prevs({ period_mode }, "2024-01-01T00:00:00Z"), [true, true, true, true], period_mode);
  }
  // Yesterday known from noon only; a first row one step late still counts.
  assert.equal((await prevs({}, "2026-11-11T12:00:00Z"))[0], false);
  assert.equal((await prevs({}, "2026-11-11T01:00:00Z"))[0], true);
  // Nor with the last period of a helper as young as the history.
  const st = clone(states);
  st["sensor.um_y"] = { entity_id: "sensor.um_y", state: "8", attributes: { source: "sensor.water_meter", meter_period: "yearly", unit_of_measurement: "m³", last_period: "1" } };
  assert.equal((await prevs({}, "2025-09-12T00:00:00Z", st))[3], false);
});

test("rolling: the details of a bar name the days it is compared with", async () => {
  const { card } = await newCard({ period_mode: "rolling" });
  card._popup = { period: "year", index: 11 };
  assert.match(card._popupHtml(), /<span class="k">Oct 14, 2025 – Nov 12, 2025</);
  card._popup = { period: "week", index: 6 };
  assert.match(card._popupHtml(), /<span class="k">Thursday, November 5</);
  assert.doesNotMatch(card._popupHtml(), /Previous 7 days/);
});

test("monthSlots: twelve calendar months in the time zone of Home Assistant, a missing month is not a zero (#81)", () => {
  // Months of Auckland (UTC+13 in summer): each starts at 11:00 or 12:00 UTC the day before.
  const start = (y, m) => Date.parse(new Date(Date.UTC(y, m, 1)).toISOString()) - 13 * HOUR;
  const row = (y, m, v) => ({ s: start(y, m), e: start(y, m + 1), v });
  const at = Date.UTC(2027, 0, 1) - 5 * HOUR; // already January there, still December in UTC
  const slots = plain(um.monthSlots([row(2026, 0, 9), row(2026, 1, 28), row(2026, 2, 0), row(2026, 11, 31), row(2027, 0, 1)], at, "Pacific/Auckland"));
  assert.equal(slots.length, 12);
  assert.deepEqual([slots[0].value, slots[1].value, slots[2].value, slots[10].value, slots[11].value], [28, 0, null, 31, 1]);
  assert.equal(new Date(slots[0].at).toISOString().slice(0, 7), "2026-02");
  assert.equal(new Date(slots[11].at).toISOString().slice(0, 7), "2027-01");
  assert.deepEqual(slots.map((s) => s.open), [...Array(11).fill(false), true]);
  assert.equal(slots[11].prev, 9);
  assert.deepEqual(plain(um.monthSlots(undefined, at, "UTC")).map((s) => s.value), Array(12).fill(null));
});

test("year_chart: last_12_months names the tab, the month in progress and a month without data (#81)", async () => {
  const gone = (msg) => {
    const out = mockStatistics(msg);
    if (msg.period === "month") out["sensor.water_meter"] = out["sensor.water_meter"].filter((r) => new Date(r.start).toISOString().slice(0, 7) !== "2026-03");
    return out;
  };
  const { card, hass, html } = await newCard({ chart_period: "year", year_chart: "last_12_months" }, { stats: gone });
  const shown = html().replace(/<style>[\s\S]*?<\/style>/, "");
  assert.match(shown, /data-period="year" aria-pressed="true">12 months</);
  assert.equal(shown.match(/data-action="slot"/g).length, 12);
  assert.match(shown, /aria-label="December 2025: /);
  assert.match(shown, /class="slot now open"[^>]*aria-label="November 2026 \(in progress\): /);
  assert.match(shown, /class="slot none"[^>]*aria-label="March 2026: no data"/);
  const asked = hass.calls?.filter?.((c) => JSON.stringify(c).includes('"month"'));
  if (asked) assert.equal(asked.length, 1);
  click(card, { action: "slot", index: "11" });
  assert.match(html(), /November 2026 \(in progress\)[\s\S]*November 2025/);
  // Without the option, the recorder is not asked for the months.
  const messages = [];
  await newCard({ chart_period: "year" }, { stats: (msg) => (messages.push(msg.period), mockStatistics(msg)) });
  assert.ok(!messages.includes("month"));
});

test("biggestGaps: the largest first, marked only when both limits are reached (#80)", () => {
  const slot = (i, primary, reference) => ({ s: i * HOUR, e: (i + 1) * HOUR, primary, reference });
  const slots = [slot(0, 2.2, 1), slot(1, 0, 1.2), slot(2, null, null), slot(3, 0.004, 0.002), slot(4, 0.6, 0), slot(5, 1, 1), slot(6, 10.5, 10)];
  const of = (n, limits) => plain(um.biggestGaps(slots, n, limits));
  assert.deepEqual(of(3).map((g) => [g.s / HOUR, Number(g.delta.toFixed(3)), g.over]), [[0, 1.2, false], [1, -1.2, false], [4, 0.6, false]]);
  assert.deepEqual(of(9, { amount: 0.5, percent: 10 }).map((g) => [g.s / HOUR, g.over]), [[0, true], [1, true], [4, false], [6, false], [3, false]]);
  assert.equal(of(9).find((g) => g.s === 4 * HOUR).percent, null);
  assert.equal(of(9, { amount: 0.5 }).find((g) => g.s === 4 * HOUR).over, true);
  assert.equal(of(9, { percent: 100 }).find((g) => g.s === 3 * HOUR).over, true);
});
