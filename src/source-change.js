// #84: a meter replaced on the way: `previous: { entity, until }` reads the old statistic up to that day and the one of the
// card from it on. Nothing is written: both histories stay as they are.
import { addDays, startOfDay, startOfMonth } from "./helpers.js";

// The old source and the first day of the new one ("2026-12-15"). A date written without quotes in YAML comes as a full
// time stamp: its day alone is kept. Null when a part is missing or is no date.
export const previousSource = (config) => {
  const p = config?.previous;
  const until = /^\d{4}-\d{2}-\d{2}/.exec(p?.until instanceof Date ? p.until.toISOString() : String(p?.until ?? ""))?.[0];
  return typeof p?.entity === "string" && p.entity && until && Number.isFinite(Date.parse(until)) ? { entity: p.entity, until } : null;
};

// The day of an instant as "2026-12-15", in a time zone (the browser's without one, where the daily rows are).
export const dayKey = (timeZone) => {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  return (ms) => fmt.format(ms);
};

// The old rows before the day of the change, the new ones from it on. That day itself counts once: from the new source, or
// from the old one when the new one has nothing for it. A day without a row stays a gap.
export const joinSources = (old, rows, until, key) => {
  const started = rows.some((r) => key(r.s) === until);
  return [...old.filter((r) => key(r.s) < until || (!started && key(r.s) === until)), ...rows.filter((r) => key(r.s) >= until)];
};

// The days both sources counted, more than 1 % apart, the latest first, and the one that is kept.
export const sourceConflicts = (old, rows, until, key, from, to) => {
  const before = new Map(old.map((r) => [key(r.s), r.v]));
  return rows
    .filter((r) => r.s >= from && r.s < to && before.has(key(r.s)))
    .map((r) => ({ s: r.s, before: before.get(key(r.s)), after: r.v, kept: key(r.s) < until ? "before" : "after" }))
    .filter((d) => Math.abs(d.before - d.after) > 0.01 * Math.max(Math.abs(d.before), Math.abs(d.after)))
    .sort((a, b) => b.s - a.s);
};

// The months: the one of the change is made of its days, a statistic of either source alone being only a part of it.
export const joinMonths = (old, rows, daily, until) => {
  const day = new Date(`${until}T00:00:00`).getTime();
  const [from, to] = [startOfMonth(day), startOfMonth(day, 1)];
  const middle = (r) => startOfDay(addDays(r.s, 14));
  const inside = daily.filter((r) => r.s >= from && r.s < to);
  const shell = rows.find((r) => middle(r) >= from && middle(r) < to) || old.find((r) => middle(r) >= from && middle(r) < to);
  return [
    ...old.filter((r) => middle(r) < from),
    ...(shell && inside.length ? [{ ...shell, v: inside.reduce((sum, r) => sum + r.v, 0) }] : []),
    ...rows.filter((r) => middle(r) >= to),
  ];
};
