// The README screenshots (PNG) and animations (GIF) rendered by scripts/screenshots.mjs.
// Every capture has a twin in the other theme ("-dark" for a light capture, "-light" for a dark one)
// that shows exactly the same state: only the theme differs (checked by test/screenshots.test.mjs).
import { electricityFlowing, gasFlowing, waterFlowing } from "./mock-states.mjs";

const water = { entity: "sensor.water_meter", flow_entity: "sensor.water_flow", price_entity: "sensor.water_price" };
const gas = { entity: "sensor.gas_meter", flow_entity: "sensor.gas_flow", price: 0.105, price_unit: "energy", chart_period: "year" };
const leak = { entity: "sensor.cottage_water_meter", leak_entity: "binary_sensor.cottage_leak", valve_entity: "valve.cottage_main_water", price: 3.9, chart_period: "day" };
// A running toilet since this morning: water flowing every hour without a break and far above the usual.
const running = { entity: "sensor.water_meter_flat", price: 3.9, chart_period: "day" };
const elec = { entity: "sensor.electricity_meter", flow_entity: "sensor.electricity_power", price_entity: "sensor.electricity_price" };

// Two meters over the hours of today they share.
const compared = { ...elec, primary_name: "Ecojoko", reference_id: "linky:home", reference_name: "Enedis", reference_period: "today_common", picture_style: "digital" };

const twins = (file, type, width, config, extra = {}, first = "light") => {
  const other = first === "light" ? "dark" : "light";
  return [
    { file, type, theme: first, width, config, ...extra },
    { file: `${file}-${other}`, type, theme: other, width, config, ...extra },
  ];
};

export const shots = [
  ...twins("card", "utility-meter-card", 460, water),
  ...twins("card-gas", "utility-meter-card", 460, gas, {}, "dark"),
  ...twins("card-electricity", "utility-meter-card", 460, { ...elec, picture_style: "digital" }, {}, "dark"),
  ...twins("card-leak", "utility-meter-card", 460, leak),
  ...twins("card-running", "utility-meter-card", 460, running, {}, "dark"),
  ...twins("card-popup", "utility-meter-card", 460, water, { clicks: ['[data-action="slot"][data-index="2"]'] }, "dark"),
  ...twins("card-month", "utility-meter-card", 460, { ...water, chart_period: "month", collapsed: ["consumption"] }),
  ...twins("card-12-months", "utility-meter-card", 460, { ...water, chart_period: "year", year_chart: "last_12_months", collapsed: ["consumption"] }),
  ...twins("card-gaps", "utility-meter-card", 460, { ...compared, top_gaps: 3, gap_threshold: 0.07, gap_threshold_percent: 5 }),
  ...twins("mini-card", "utility-meter-mini-card", 380, water),
  ...twins("mini-card-gas", "utility-meter-mini-card", 380, gas, {}, "dark"),
  ...twins("card-today-common", "utility-meter-card", 460, compared),
  ...twins("mini-card-today-common", "utility-meter-mini-card", 380, compared),
  ...twins("mini-card-electricity", "utility-meter-mini-card", 380, { ...elec, picture_style: "digital" }, {}, "dark"),
  ...twins("mini-card-leak", "utility-meter-mini-card", 380, leak),
  ...twins("mini-card-zoom", "utility-meter-mini-card", 460, water, { clicks: [".zoom"] }, "dark"),
  // Narrow cards: the full card at 6 of 12 columns of a phone's Sections view and the mini card at 170 px.
  ...twins("card-narrow", "utility-meter-card", 238, { ...water, collapsed: [] }),
  ...twins("mini-card-narrow", "utility-meter-mini-card", 170, water, {}, "dark"),
];

// One looping GIF per distinct animated state of the drawn meters:
//   water-flowing — water running now: the star wheel spins and water ripples along the pipe
//   gas-flowing   — gas burning now: the last digit rolls and the flame flickers
//   water-leak    — continuous flow all night: drops fall from the pipe joint into a puddle, the meter pulses red,
//                   the alert icon pulses
//   electricity-digital   — power drawn now, digital meter: the mains LED blinks, the power bar breathes, the screen sweeps
//   electricity-disc      — power drawn now, Ferraris meter: the aluminium disc spins
//   electricity-submeter  — power drawn now, clamp sub-meter: the current runs along the wire, the power LED pulses
//   electricity-high      — above the daily limit: the digital meter pulses red
// Each one is followed by its twin in the other theme.
export const gifs = [
  ...twins("water-flowing", "utility-meter-card", 460, water, { overrides: waterFlowing }),
  ...twins("gas-flowing", "utility-meter-card", 460, gas, { overrides: gasFlowing }, "dark"),
  ...twins("water-leak", "utility-meter-card", 460, leak),
  ...twins("electricity-digital", "utility-meter-card", 460, { ...elec, picture_style: "digital" }, { overrides: electricityFlowing }, "dark"),
  ...twins("electricity-disc", "utility-meter-card", 460, { ...elec, picture_style: "disc" }, { overrides: electricityFlowing }),
  ...twins("electricity-submeter", "utility-meter-card", 460, { ...elec, picture_style: "submeter" }, { overrides: electricityFlowing }, "dark"),
  ...twins("electricity-high", "utility-meter-card", 460, { ...elec, picture_style: "digital", daily_limit: 5 }, { overrides: electricityFlowing }),
];
