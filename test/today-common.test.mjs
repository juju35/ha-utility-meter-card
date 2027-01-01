import assert from "node:assert/strict";
import test from "node:test";
import { states } from "../scripts/mock-states.mjs";
import { load, makeHass } from "./load.mjs";

const HOUR = 3600000;
const um = load("2026-11-12T14:30:00Z");
const TODAY = Date.parse("2026-11-12T00:00:00Z");
const entity = "sensor.electricity_meter";
const plain = (v) => JSON.parse(JSON.stringify(v));

// `gaps` are hours of today; the last hour of a meter is `until`.
const stats = ({ until = 14, gaps = [], ref = 12, refGaps = [], a = () => 0.5, b = () => 1, daily = false } = {}) => (msg) => {
  if (msg.type === "recorder/get_statistics_metadata") return msg.statistic_ids.map((statistic_id) => ({ statistic_id, statistics_unit_of_measurement: "kWh" }));
  if (msg.period !== "hour") return {};
  const rows = (last, out, value) => {
    const list = [];
    for (let t = Date.parse(msg.start_time); t < TODAY + last * HOUR; t += HOUR) {
      const h = (t - TODAY) / HOUR;
      if (!out.includes(h)) list.push({ start: t, end: t + HOUR, change: value(h) });
    }
    return list;
  };
  const other = rows(ref, refGaps, b);
  return { [entity]: rows(until, gaps, a), "linky:test": daily ? other.filter((r) => new Date(r.start).getUTCHours() === 0) : other };
};

const draw = async (options, config = {}, Card = um.Card) => {
  const card = new Card();
  card.setConfig({ entity, reference_id: "linky:test", primary_name: "Eco<b>", reference_name: "Enedis", reference_period: "today_common", ...config });
  const hass = makeHass(structuredClone(states), stats(options));
  hass.config = { ...hass.config, time_zone: "UTC" };
  card.hass = hass;
  await new Promise((r) => setTimeout(r, 5));
  return { card, html: card.shadowRoot.innerHTML, today: card._m.stats.common?.today };
};

test("#71: from midnight to the last hour both meters have finished", async () => {
  const { html, today } = await draw();
  assert.deepEqual([today.count, today.slots.length, today.primary, today.reference, today.delta, today.percent], [12, 12, 6, 12, -6, -50]);
  assert.match(html, /00:00 – 12:00|12:00 AM – 12:00 PM/);
  assert.match(html, /class="cover">12 of 12 h</);
  assert.match(html, /<b>-6 kWh \(-50 %\)<\/b>/);
  assert.doesNotMatch(html, /class="note"|class="none"|Eco<b>/);
});

test("#71: an hour missing on one side leaves both totals, and is named", async () => {
  const { html, today } = await draw({ refGaps: [8] });
  assert.deepEqual([today.count, today.slots.length, today.primary, today.reference], [11, 12, 5.5, 11]);
  assert.match(html, /class="cover part">11 of 12 h</);
  assert.match(html, /class="note">Missing from Enedis, left out of both: 08:00( AM)? – 09:00( AM)?</);
  assert.equal(html.match(/class="none"/g).length, 1);
  // Following hours are one range; each meter has its own line
  const two = await draw({ refGaps: [3, 4], gaps: [4, 7] });
  assert.equal(two.today.count, 9);
  assert.deepEqual(plain(two.today.missing.primary.map((p) => (p.s - TODAY) / HOUR)), [4, 7]);
  assert.match(two.html, /Missing from Enedis[^<]*03:00( AM)? – 05:00/);
  assert.match(two.html, /Missing from Eco&lt;b&gt;/);
});

test("#71: 0 kWh counts, a zero reference has no percentage", async () => {
  const { html, today } = await draw({ a: () => 0, b: () => 0 });
  assert.deepEqual([today.count, today.delta, today.percent], [12, 0, null]);
  assert.match(html, /<b>0 kWh<\/b>/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test("#71: nothing shared yet today is said, never yesterday's figures", async () => {
  for (const Card of [um.Card, um.MiniCard]) {
    const { html, today } = await draw({ ref: 0 }, {}, Card);
    assert.equal(today, null);
    assert.match(html, /Today, shared hours · No common interval/);
  }
});

test("#71: one reading a day keeps whole days; without the option nothing changes", async () => {
  const daily = await draw({ daily: true });
  assert.equal(daily.card._m.stats.common.byDay, true);
  assert.doesNotMatch(daily.html, />Today, shared hours/);
  for (const reference_period of [undefined, "days", "other"]) assert.doesNotMatch((await draw({}, { reference_period })).html, />Today, shared hours/);
});

test("#71: the mini card tells the gap and the coverage in two lines", async () => {
  const { html } = await draw({ refGaps: [8] }, {}, um.MiniCard);
  assert.match(html, /-5\.5 kWh \(-50 %\)<\/b><span class="cover part">11 of 12 h</);
  assert.doesNotMatch(html, /class="tiles"/);
});

test("#71: two rows for one hour are left out on their side", () => {
  const row = (h, v = 1) => ({ s: h * HOUR, e: (h + 1) * HOUR, v });
  const r = um.commonToday({ unit: "kWh", rows: [row(0), row(1), row(1), row(2)] }, { unit: "kWh", rows: [row(0), row(1), row(2)] }, [0, 1, 2, 3].map((h) => h * HOUR), 3 * HOUR);
  assert.equal(r.count, 2);
  assert.deepEqual([r.missing.primary.length, r.missing.reference.length], [1, 0]);
});

test("#80: top_gaps lists the biggest gaps, nothing without it nor on the mini card", async () => {
  const a = (h) => (h === 8 ? 2.2 : h === 9 ? 0 : h === 10 ? 1.1 : 1);
  const plainCard = await draw({ a });
  assert.doesNotMatch(plainCard.html, /class="gaps"/);
  const { html } = await draw({ a }, { top_gaps: 3, gap_threshold: 0.5, gap_threshold_percent: 10 });
  const rows = html.match(/<div class="gap-row[\s\S]*?<\/div>/g).map((r) => [/gap-row over/.test(r), r.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()]);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => r[0]), [true, true, false]);
  assert.match(rows[0][1], /^08:00( AM)? – 09:00( AM)? 2\.2 \/ 1 kWh \+1\.2 kWh · \+120 %$/);
  assert.match(rows[1][1], /-1 kWh · -100 %$/);
  assert.match(html, /Reaches the limits: 0\.5 kWh \+ 10 %/);
  assert.doesNotMatch((await draw({ a }, { top_gaps: 3 }, um.MiniCard)).html, /class="gaps"/);
  assert.doesNotMatch((await draw({ a }, { top_gaps: "<b>" })).html, /class="gaps"/);
  // Over several days, the day is told.
  assert.match((await draw({ a: (h) => (h === -10 ? 3 : 1) }, { top_gaps: 1, reference_period: "days" })).html, /class="when">[^<]*Nov[^<]* · /);
});
