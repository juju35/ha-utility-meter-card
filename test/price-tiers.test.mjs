import assert from "node:assert/strict";
import { test } from "node:test";
import { NOW, states } from "../scripts/mock-states.mjs";
import { flush, load, makeHass } from "./load.mjs";

const um = load();
const HOUR = 3600000;
const DAY = 24 * HOUR;
const now = Date.parse(NOW); // Thursday 12 November 2026, 14:30 UTC (the tests run with TZ=UTC)
const utc = (s) => Date.parse(`${s}T00:00:00Z`);
const clone = (o) => JSON.parse(JSON.stringify(o));
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg ?? ""} ${a} != ${b}`);

// Japanese 従量電灯B, as a sensor attribute would give it.
const JP = [
  { up_to: 120, price: 29.85 },
  { up_to: 300, price: 36.45 },
  { price: 40.54 },
];

// Daily rows of `perDay` for the days from `from` (included) to `to` (excluded).
const daily = (from, to, perDay) => {
  const rows = [];
  for (let s = utc(from); s < utc(to); s += DAY) rows.push({ s, e: s + DAY, v: perDay });
  return rows;
};

test("tiers: sorted, up_to_kwh read as up_to, the open one last, invalid entries and empty lists left out", () => {
  const t = (list) => clone(um.normTiers(list));
  assert.deepEqual(t([{ price: 3 }, { up_to: 300, price: 2 }, { up_to: 120, price: 1 }]), [
    { up_to: 120, price: 1 },
    { up_to: 300, price: 2 },
    { up_to: null, price: 3 },
  ]);
  assert.deepEqual(t([{ up_to_kwh: 120, price: 29.85 }, { up_to_kwh: 300, price: 36.45 }, { up_to_kwh: null, price: 40.54 }]).map((x) => x.price), [29.85, 36.45, 40.54]);
  assert.equal(um.normTiers([{ up_to_kwh: null, price: 40.54 }])[0].up_to, Infinity);
  assert.equal(um.normTiers([{ up_to: "", price: 1 }])[0].up_to, Infinity);
  assert.deepEqual(t([{ up_to: 10, price: "2.5" }]), [{ up_to: 10, price: 2.5 }]);
  // Invalid prices (not finite, negative, missing, null) and limits (not a number, not above 0) are left out.
  assert.deepEqual(
    t([{ up_to: 10, price: Number.NaN }, { up_to: 20, price: -1 }, { up_to: 30 }, { up_to: 40, price: null }, { up_to: "abc", price: 1 }, { up_to: 0, price: 1 }, null, 5, { up_to: 50, price: 0 }]),
    [{ up_to: 50, price: 0 }],
  );
  assert.equal(um.normTiers([]), null);
  assert.equal(um.normTiers(undefined), null);
  assert.equal(um.normTiers("120:29.85"), null);
  assert.equal(um.normTiers([{ price: -1 }]), null);
  // Past the first open tier nothing is reached.
  assert.equal(um.normTiers([{ price: 1 }, { price: 2 }]).length, 1);
});

test("tier cost: 200 kWh is 120 at 29.85 and 80 at 36.45, a limit belongs to the tier below, the last price goes on", () => {
  const tiers = um.normTiers(JP);
  close(um.tierCost(tiers, 0, 200), 120 * 29.85 + 80 * 36.45);
  close(um.tierCost(tiers, 0, 200), 6498);
  close(um.tierCost(tiers, 0, 120), 3582);
  close(um.tierCost(tiers, 120, 121), 36.45, "the unit after the limit");
  close(um.tierCost(tiers, 119, 120), 29.85, "the unit up to the limit");
  close(um.tierCost(tiers, 110, 130), 10 * 29.85 + 10 * 36.45, "across a limit");
  close(um.tierCost(tiers, 290, 320), 10 * 36.45 + 20 * 40.54, "across the last limit");
  assert.equal(um.tierCost(tiers, 50, 50), 0);
  assert.equal(um.tierCost(tiers, 50, 40), 0);
  assert.equal(um.tierPriceAt(tiers, 119.9), 29.85);
  assert.equal(um.tierPriceAt(tiers, 120), 36.45);
  assert.equal(um.tierPriceAt(tiers, 5000), 40.54);
  // No open tier: the last price continues.
  const closed = um.normTiers([{ up_to: 200, price: 2 }, { up_to: 100, price: 1 }]);
  close(um.tierCost(closed, 0, 300), 100 + 200 + 100 * 2);
  assert.equal(um.tierPriceAt(closed, 900), 2);
});

test("billing month: starts on the billing day, in the month before until then", () => {
  const start = (s, day) => new Date(um.billingStart(Date.parse(s), day)).toISOString();
  assert.equal(start("2026-11-12T14:30:00Z", 1), "2026-11-01T00:00:00.000Z");
  assert.equal(start("2026-11-12T14:30:00Z", 9), "2026-11-09T00:00:00.000Z");
  assert.equal(start("2026-11-09T00:00:00Z", 9), "2026-11-09T00:00:00.000Z");
  assert.equal(start("2026-11-08T23:00:00Z", 9), "2026-10-09T00:00:00.000Z");
  assert.equal(start("2026-01-03T10:00:00Z", 9), "2025-12-09T00:00:00.000Z");
  assert.deepEqual([um.billingDay(undefined), um.billingDay(0), um.billingDay(29), um.billingDay("x"), um.billingDay(null), um.billingDay("9"), um.billingDay(28), um.billingDay(9.7)], [1, 1, 1, 1, 1, 9, 28, 9]);
});

test("interval cost: the month total starts again on the billing day, in the middle of a week and of a month", () => {
  const tiers = um.normTiers([{ up_to: 50, price: 1 }, { price: 2 }]);
  const rows = daily("2026-09-01", "2026-12-01", 10);
  const cost = (from, to, day = 9) => um.intervalCost(rows, tiers, utc(from), utc(to), day);
  // Thursday 5 to Wednesday 11 November: 4 days at 2 (270 kWh since 9 October), then 3 days from zero at 1.
  const week = cost("2026-11-05", "2026-11-12");
  close(week.cost, 4 * 10 * 2 + 3 * 10 * 1);
  close(week.used, 70);
  close(week.total, 30);
  // November: 8 days after 230 kWh at 2, then 22 days of 220 kWh from zero (50 at 1, 170 at 2).
  close(cost("2026-11-01", "2026-12-01").cost, 80 * 2 + 50 + 170 * 2);
  // The same month with the billing day on the 1st: the whole scale, 50 at 1 and 250 at 2.
  close(cost("2026-11-01", "2026-12-01", 1).cost, 50 + 250 * 2);
  // The bars (days) add up to the period, whatever the billing day.
  for (const day of [1, 9, 15, 28]) {
    let sum = 0;
    for (let s = utc("2026-11-01"); s < utc("2026-12-01"); s += DAY) sum += um.intervalCost(rows, tiers, s, s + DAY, day).cost;
    close(sum, cost("2026-11-01", "2026-12-01", day).cost, `billing day ${day}`);
  }
  // A year is the sum of its months.
  let months = 0;
  for (let m = 0; m < 11; m++) months += um.intervalCost(rows, tiers, Date.UTC(2026, m, 1), Date.UTC(2026, m + 1, 1), 9).cost;
  close(months, um.intervalCost(rows, tiers, Date.UTC(2026, 0, 1), Date.UTC(2026, 11, 1), 9).cost);
});

test("interval cost: a negative change counts for nothing, no rows cost nothing", () => {
  const tiers = um.normTiers(JP);
  const rows = [...daily("2026-11-01", "2026-11-03", 10), { s: utc("2026-11-03"), e: utc("2026-11-04"), v: -500 }, ...daily("2026-11-04", "2026-11-05", 10)];
  const r = um.intervalCost(rows, tiers, utc("2026-11-01"), utc("2026-11-05"), 1);
  close(r.cost, 30 * 29.85);
  close(r.used, 30);
  assert.equal(um.intervalCost([], tiers, utc("2026-11-01"), utc("2026-11-05"), 1).cost, 0);
});

test("cost rows: the days before today, then today's hours (its daily row without hours)", () => {
  const stats = {
    daily: [{ s: utc("2026-11-11"), v: 1 }, { s: utc("2026-11-12"), v: 5 }],
    hourly: [{ s: utc("2026-11-11") + 23 * HOUR, v: 1 }, { s: utc("2026-11-12"), v: 2 }, { s: utc("2026-11-12") + HOUR, v: 3 }],
  };
  assert.deepEqual(clone(um.costRows(stats, now).map((r) => r.v)), [1, 2, 3]);
  assert.deepEqual(clone(um.costRows({ ...stats, hourly: [] }, now).map((r) => r.v)), [1, 5]);
});

// --- the card ---

// Statistics of a meter using `perHour` every hour, the current one partly, like the recorder.
const flat =
  (perHour, id = "sensor.electricity_meter") =>
  (msg) => {
    const start = Date.parse(msg.start_time);
    const end = Math.min(Date.parse(msg.end_time), now);
    const rows = [];
    const step = msg.period === "hour" ? HOUR : DAY;
    for (let t = start; t < end; t += step) rows.push({ start: t, end: t + step, change: (perHour * Math.min(step, end - t)) / HOUR });
    return { [id]: rows };
  };

const THREE = [{ up_to: 100, price: 10 }, { up_to: 200, price: 20 }, { price: 30 }];

const newCard = async (config = {}, { st = clone(states), stats = flat(0.5) } = {}) => {
  const hass = makeHass(st, stats);
  const card = new um.Card();
  card.setConfig({ entity: "sensor.electricity_meter", currency: "EUR", ...config });
  card.hass = hass;
  await flush();
  return { card, hass, html: () => card.shadowRoot.innerHTML };
};

// The cost the card gives to a period (its value and its span) and to each bar of its chart.
const periodCost = (card, p) => {
  const m = card._m;
  const v = m.periods[p];
  return card._cost(m, v.cur, v.from, v.to);
};
const barCosts = (card, kind) => {
  const m = card._m;
  return um
    .chartSlots(m.stats, kind, m.now, m.fw)
    .filter((s) => s.value !== null)
    .map((s) => card._cost(m, s.value, s.from, s.to));
};
const sum = (a) => a.reduce((x, y) => x + y, 0);

test("card: a month with the billing day on the 1st is priced with the whole scale", async () => {
  // 0.5 kWh an hour: 12 kWh a day, 11 days and 7.25 kWh so far in November, 139.25 kWh.
  const { card, html } = await newCard({ price_tiers: THREE, price: 99 });
  close(periodCost(card, "month"), 100 * 10 + 39.25 * 20);
  // Today comes after 132 kWh: all at the second tier.
  close(periodCost(card, "day"), 7.25 * 20);
  assert.match(html(), /<div class="cost">€/);
});

test("card: the week and the month are priced from the total of their billing month, the bars add up to them", async () => {
  const { card } = await newCard({ price_tiers: THREE, billing_day: 11 });
  // Monday 9 to Thursday 12 November: 9 and 10 after 348 kWh since 11 October (at 30), then 11 and 12 from zero.
  close(periodCost(card, "week"), 24 * 30 + 19.25 * 10);
  close(sum(barCosts(card, "week")), periodCost(card, "week"), "week");
  // November: the 1st to the 10th after 252 kWh (at 30), then 19.25 kWh from zero.
  close(periodCost(card, "month"), 120 * 30 + 19.25 * 10);
  close(sum(barCosts(card, "month")), periodCost(card, "month"), "month");
  close(sum(barCosts(card, "year")), periodCost(card, "year"), "year");
  close(sum(barCosts(card, "day")), periodCost(card, "day"), "day (hours)");
  // The hours of today depend on the hours before: the last hour of the 11th is not the same as the first one of the 12th.
  const hours = barCosts(card, "day");
  assert.ok(hours.length > 10);
  close(hours[0], 0.5 * 10);
});

test("card: the cost of a bar in its popup is the cost of that day", async () => {
  const { card, html } = await newCard({ price_tiers: THREE });
  card._onClick({ composedPath: () => [{ dataset: { action: "slot", index: "2" } }], stopPropagation() {} });
  // Wednesday 11 November (week chart): 12 kWh from 120 to 132 at 20.
  assert.match(html(), /<span class="v">€240\.00<\/span>/);
});

test("card: the last complete day is priced as the day shown", async () => {
  const { card, html } = await newCard({ price_tiers: THREE, last_complete: true });
  const day = card._m.periods.day;
  close(day.cur, 12);
  // 11 November, after 120 kWh in the month: 12 kWh at 20.
  close(card._cost(card._m, day.cur, day.from, day.to), 240);
  assert.match(html(), /<div class="cost">€240\.00<\/div>/);
});

test("card: a live helper above the statistics is priced at the tier reached", async () => {
  const st = clone(states);
  st["sensor.electricity_month"] = { entity_id: "sensor.electricity_month", state: "150", attributes: { unit_of_measurement: "kWh" } };
  const { card } = await newCard({ price_tiers: THREE, month_entity: "sensor.electricity_month" }, { st });
  assert.equal(card._m.periods.month.cur, 150);
  // 139.25 kWh from the statistics, then 10.75 more at the price of the tier reached (20).
  close(periodCost(card, "month"), 100 * 10 + 39.25 * 20 + 10.75 * 20);
  // A helper below the statistics never gives a negative cost.
  st["sensor.electricity_month"].state = "100";
  const low = await newCard({ price_tiers: THREE, month_entity: "sensor.electricity_month" }, { st });
  assert.ok(periodCost(low.card, "month") > 0);
});

test("card: the tiers come from the entity's attribute (up_to_kwh), price_tiers first, then the price", async () => {
  const st = clone(states);
  st["sensor.tiers"] = {
    entity_id: "sensor.tiers",
    state: "ok",
    attributes: { tiers: [{ up_to_kwh: 120, price: 29.85 }, { up_to_kwh: 300, price: 36.45 }, { up_to_kwh: null, price: 40.54 }] },
  };
  const entity = await newCard({ price_tiers_entity: "sensor.tiers", price: 1 }, { st });
  close(periodCost(entity.card, "month"), 120 * 29.85 + 19.25 * 36.45);
  const own = await newCard({ price_tiers_entity: "sensor.tiers", price_tiers: THREE }, { st });
  close(periodCost(own.card, "month"), 100 * 10 + 39.25 * 20);
  // A missing sensor, or one without a valid attribute: the price.
  for (const attributes of [undefined, {}, { tiers: [] }, { tiers: [{ price: -1 }] }, { tiers: "x" }]) {
    const bad = clone(states);
    if (attributes) bad["sensor.tiers"] = { entity_id: "sensor.tiers", state: "ok", attributes };
    const { card } = await newCard({ price_tiers_entity: "sensor.tiers", price: 2 }, { st: bad });
    close(periodCost(card, "month"), 139.25 * 2);
  }
  // Without any price: no cost.
  const none = await newCard({ price_tiers_entity: "sensor.tiers" }, { st: clone(states) });
  assert.equal(periodCost(none.card, "month"), null);
  assert.doesNotMatch(none.html(), /class="cost"/);
});

test("card: the whole home's usage gives the average price, and the sub-meters add up to the bill", async () => {
  const tiers = um.normTiers(JP);
  const home = 200;
  const average = um.tierCost(tiers, 0, home) / home;
  const { card } = await newCard({ price_tiers: JP, household_usage: home });
  close(periodCost(card, "month"), 139.25 * average);
  close(periodCost(card, "day"), card._m.periods.day.cur * average);
  close(sum(barCosts(card, "week")), periodCost(card, "week"), "week");
  // Two sub-meters using 120 and 80 kWh of the home's 200 add up to the bill of the home.
  close(120 * average + 80 * average, 6498);
  // No statistics are needed: a live helper is priced too.
  const st = clone(states);
  st["sensor.electricity_month"] = { entity_id: "sensor.electricity_month", state: "150", attributes: { unit_of_measurement: "kWh" } };
  const live = await newCard({ price_tiers: JP, household_usage: home, month_entity: "sensor.electricity_month" }, { st, stats: () => ({}) });
  close(periodCost(live.card, "month"), 150 * average);
  assert.match(live.html(), /class="cost"/);
});

test("card: the household entity comes first, its unit is converted, and the number is the fallback", async () => {
  const st = clone(states);
  st["sensor.home_energy"] = { entity_id: "sensor.home_energy", state: "200000", attributes: { unit_of_measurement: "Wh" } };
  const tiers = um.normTiers(JP);
  const average = um.tierCost(tiers, 0, 200) / 200;
  const a = await newCard({ price_tiers: JP, household_usage: 500, household_usage_entity: "sensor.home_energy" }, { st });
  close(periodCost(a.card, "month"), 139.25 * average);
  // Unavailable or not above 0: the number; none either: the statistics.
  for (const state of ["unavailable", "0", "-5", "abc"]) {
    st["sensor.home_energy"].state = state;
    const b = await newCard({ price_tiers: JP, household_usage: 200, household_usage_entity: "sensor.home_energy" }, { st });
    close(periodCost(b.card, "month"), 139.25 * average, state);
    const c = await newCard({ price_tiers: JP, household_usage: 0, household_usage_entity: "sensor.home_energy" }, { st });
    close(periodCost(c.card, "month"), um.tierCost(tiers, 0, 139.25), state);
  }
  // Without tiers the usage is of no use: the price.
  const d = await newCard({ price: 2, household_usage: 200 });
  close(periodCost(d.card, "month"), 139.25 * 2);
});

test("card: tiers without statistics and without the home's usage show no cost", async () => {
  const { card, html } = await newCard({ price_tiers: THREE }, { stats: () => ({}) });
  assert.equal(card._m.stats, null);
  assert.equal(card._cost(card._m, 12, card._m.periods.day.from, card._m.periods.day.to), null);
  assert.doesNotMatch(html(), /class="cost"/);
  // A live helper alone does not tell where the month stands.
  const st = clone(states);
  st["sensor.electricity_month"] = { entity_id: "sensor.electricity_month", state: "150", attributes: { unit_of_measurement: "kWh" } };
  const live = await newCard({ price_tiers: THREE, month_entity: "sensor.electricity_month" }, { st, stats: () => ({}) });
  assert.equal(live.card._m.periods.month.cur, 150);
  assert.equal(periodCost(live.card, "month"), null);
  assert.doesNotMatch(live.html(), /class="cost"/);
  // show_cost: false still hides it.
  const off = await newCard({ price_tiers: THREE, show_cost: false });
  assert.doesNotMatch(off.html(), /class="cost"/);
});

test("card: without the new options, or with unusable ones, the markup and the messages are those of the price", async () => {
  const base = await newCard({ price: 0.25 });
  const ws = (c) => c.hass.calls.filter((x) => x[0] === "ws").map((x) => JSON.stringify(x[1]));
  const strip = (h) => h.replace(/data-uid="[^"]*"|id="[^"]*"|url\(#[^)]*\)|href="#[^"]*"/g, "");
  for (const extra of [{ price_tiers: [] }, { price_tiers: [{ price: -1 }, { up_to: 10 }] }, { price_tiers: "x" }, { billing_day: 15 }, { household_usage: 100 }, { household_usage_entity: "sensor.nothing" }, { price_tiers_entity: "sensor.nothing" }]) {
    const other = await newCard({ price: 0.25, ...extra });
    assert.equal(strip(other.html()), strip(base.html()), JSON.stringify(extra));
    assert.deepEqual(ws(other), ws(base), JSON.stringify(extra));
  }
  // Even with tiers, the statistics are asked for the same way.
  const tiered = await newCard({ price: 0.25, price_tiers: THREE });
  assert.deepEqual(ws(tiered), ws(base));
});

test("editor: the tier fields are listed, with their help, and the price_tiers list is kept", () => {
  const ed = new um.Editor();
  ed.setConfig({ entity: "sensor.electricity_meter", price_tiers: THREE });
  ed.hass = { states, language: "fr" };
  const form = ed.children[0];
  const names = JSON.stringify(form.schema);
  for (const n of ["price_tiers_entity", "billing_day", "household_usage", "household_usage_entity"]) assert.ok(names.includes(`"${n}"`), n);
  assert.ok(!names.includes('"price_tiers"'));
  assert.match(form.computeHelper({ name: "billing_day" }), /1 à 28/);
  assert.equal(form.computeHelper({ name: "price" }), undefined);
  let out;
  ed.dispatchEvent = (ev) => (out = ev.detail.config);
  form.listeners["value-changed"]({ stopPropagation() {}, detail: { value: { entity: "sensor.electricity_meter", price_tiers: THREE, billing_day: 1 } } });
  assert.deepEqual(clone(out), { entity: "sensor.electricity_meter", price_tiers: THREE });
  form.listeners["value-changed"]({ stopPropagation() {}, detail: { value: { entity: "sensor.electricity_meter", price_tiers: THREE, billing_day: 15 } } });
  assert.equal(out.billing_day, 15);
});

test("editor: a price, a usage or a factor kept in a helper can be picked", () => {
  const ed = new um.Editor();
  ed.setConfig({ entity: "sensor.electricity_meter" });
  ed.hass = { states, language: "en" };
  const flat = (list) => list.flatMap((f) => (f.schema ? flat(f.schema) : [f]));
  const domain = (name) => flat(ed.children[0].schema).find((f) => f.name === name).selector.entity.domain;
  for (const n of ["price_entity", "household_usage_entity", "conversion_factor_entity"]) assert.deepEqual(clone(domain(n)), ["sensor", "input_number", "number"], n);
  // The tiers are an attribute, which a helper does not have.
  assert.equal(domain("price_tiers_entity"), "sensor");
});

test("amounts: the decimals of the currency, none for the yen", () => {
  assert.equal(um.fmtMoney(12.257, "JPY", "en"), "¥12");
  assert.equal(um.fmtMoney(12.257, "EUR", "en"), "€12.26");
  assert.equal(um.fmtMoney(12, "EUR", "en"), "€12.00");
});
