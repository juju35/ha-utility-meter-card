import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "./load.mjs";

const { compareMeters } = load();
const meter = (unit, ...rows) => ({ unit, rows: rows.map(([s, e, v]) => ({ s, e, v })) });

test("#45: convert before summing and keep only complete common intervals", () => {
  const a = meter("Wh", [0, 23, 3380], [23, 47, 500], [47, 71, 100]);
  const b = meter("kWh", [0, 23, 11.735], [47, 71, 1]);
  const result = compareMeters(a, b, [0, 23, 47, 71], 60);
  assert.equal(result.delta.toFixed(3), "-8.355");
  assert.equal(result.percent.toFixed(1), "-71.2");
  assert.equal(result.end, 23);
  assert.equal(result.partial, true);
  assert.equal(result.slots.length, 2);
  assert.equal(result.slots[1].primary, null);
  assert.equal(compareMeters(a, b, [0, 23, 47, 71], 71).count, 2);
});

test("#45: zero reference, empty overlap, duplicates, incompatible units and shifted intervals", () => {
  const a = meter("kWh", [0, 1, 3]);
  const compare = (b) => compareMeters(a, b, [0, 1], 1);
  const zero = compare(meter("Wh", [0, 1, 0]));
  assert.equal(zero.delta, 3000);
  assert.equal(zero.percent, null);
  assert.equal(compare(meter("Wh")), null);
  assert.equal(compare(meter("Wh", [0, 1, 1], [0, 1, 2])), null);
  assert.equal(compare(meter("L", [0, 1, 3])), null);
  assert.equal(compare(meter("Wh", [0, 2, 1])), null);
});
