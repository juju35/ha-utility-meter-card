import assert from "node:assert/strict";
import test from "node:test";
import { states } from "../scripts/mock-states.mjs";
import { load, makeHass } from "./load.mjs";

const HOUR = 3600000;
const DAY = 24 * HOUR;
const um = load("2026-11-20T14:30:00Z");
const entity = "sensor.electricity_meter";
const at = (d) => Date.parse(`${d}T00:00:00Z`);
const plain = (v) => JSON.parse(JSON.stringify(v));

// The new source from `start`, the old one up to `end`; `hole`: a day the new one misses.
const stats = ({ start = "2026-11-10", end = "2026-11-13", old = 1, fresh = 1, hole, unit = "kWh" } = {}) => (msg) => {
  if (msg.type === "recorder/get_statistics_metadata") return msg.statistic_ids.map((statistic_id) => ({ statistic_id, statistics_unit_of_measurement: statistic_id === "sensor.old" ? unit : "kWh" }));
  const step = msg.period === "day" ? DAY : msg.period === "hour" ? HOUR : 0;
  if (!step) return {};
  const rows = (from, to, v) => {
    const list = [];
    for (let t = Math.max(Date.parse(msg.start_time), from); t < to; t += step) if (!hole || t < at(hole) || t >= at(hole) + DAY) list.push({ start: t, end: t + step, change: v * (step / HOUR) });
    return list;
  };
  const now = at("2026-11-20") + 14 * HOUR;
  const all = { [entity]: rows(at(start), now, fresh), "sensor.old": rows(at("2026-10-01"), at(end), old), "linky:test": rows(at("2026-10-01"), now, 1) };
  return Object.fromEntries(msg.statistic_ids.map((id) => [id, all[id] || []]));
};

const draw = async (options = {}, config = {}, Card = um.Card) => {
  const card = new Card();
  card.setConfig({ entity, reference_id: "linky:test", reference_name: "Linky", reference_period: "month", previous: { entity: "sensor.old", until: "2026-11-12" }, ...config });
  const hass = makeHass(structuredClone(states), stats(options));
  hass.config = { ...hass.config, time_zone: "UTC" };
  card.hass = hass;
  await new Promise((r) => setTimeout(r, 10));
  return { html: card.shadowRoot.innerHTML, stats: card._m.stats, month: card._m.stats.common?.month };
};

test("#84: the month over both sources, the day of the change counted once", async () => {
  const { html, month, stats: read } = await draw();
  assert.deepEqual([month.count, month.slots.length, month.primary, month.reference, month.partial], [19, 19, 456, 456, false]);
  assert.match(html, /November 2026/);
  assert.match(html, /Old meter until Nov 12/);
  assert.deepEqual(plain(read.conflicts), []);
  const days = read.daily.map((r) => r.s);
  assert.equal(new Set(days).size, days.length, "no day twice");
});

test("#84: without the option, the days before the new source are missing", async () => {
  const { html, month } = await draw({}, { previous: undefined });
  assert.deepEqual([month.count, month.slots.length, month.partial], [10, 19, true]);
  assert.match(html, /Partial coverage · 10\/19/);
  assert.doesNotMatch(html, /Old meter until/);
});

test("#84: days told differently are listed with the source that is kept", async () => {
  const { html, stats: read } = await draw({ old: 2 });
  assert.deepEqual(plain(read.conflicts.map((d) => [new Date(d.s).toISOString().slice(0, 10), d.kept])), [["2026-11-12", "after"], ["2026-11-11", "before"], ["2026-11-10", "before"]]);
  assert.match(html, /Nov 12 · sources disagree<\/span><span class="pair">48 \/ 24 kWh<\/span><b>new one kept/);
  assert.match(html, /old one kept/);
});

test("#84: a hole stays a hole; nothing from the new source on the day of the change: the old one counts", async () => {
  const hole = await draw({ hole: "2026-11-16" });
  assert.deepEqual([hole.month.count, hole.month.slots.length], [18, 19]);
  const late = await draw({ start: "2026-11-13" });
  assert.equal(late.month.count, 19);
});

test("#84: an old source in another kind of unit, or a wrong option, is left out", async () => {
  for (const [options, config] of [[{ unit: "m³" }, {}], [{}, { previous: { entity: "sensor.old" } }], [{}, { previous: { entity: "sensor.old", until: "soon" } }], [{}, { previous: "sensor.old" }]]) {
    const { html, month } = await draw(options, config);
    assert.equal(month.count, 10);
    assert.doesNotMatch(html, /Old meter until|NaN/);
  }
});

test("#84: the mini card compares the month too", async () => {
  const { html } = await draw({}, {}, um.MiniCard);
  assert.match(html, /November 2026/);
});

test("#83: a reference at zero is marked on the amount alone, when asked", async () => {
  const metered = (msg) => {
    const all = stats()(msg);
    if (msg.period === "hour") for (const r of all["linky:test"] || []) if (r.start === at("2026-11-19") + 14 * HOUR) r.change = 0;
    if (msg.period === "hour") for (const r of all[entity] || []) if (r.start === at("2026-11-19") + 14 * HOUR) r.change = 6;
    return all;
  };
  const gaps = async (config) => {
    const card = new um.Card();
    card.setConfig({ entity, reference_id: "linky:test", top_gaps: 1, gap_threshold: 5, gap_threshold_percent: 10, ...config });
    const hass = makeHass(structuredClone(states), metered);
    hass.config = { ...hass.config, time_zone: "UTC" };
    card.hass = hass;
    await new Promise((r) => setTimeout(r, 10));
    return card.shadowRoot.innerHTML;
  };
  assert.match(await gaps({}), /class="gap-row">.*6 \/ 0 kWh/s);
  const html = await gaps({ gap_zero_reference: true });
  assert.match(html, /class="gap-row over">[\s\S]*?6 \/ 0 kWh<\/span><b>\+6 kWh<\/b>/);
});
