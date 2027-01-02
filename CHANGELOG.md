# Changelog

## 1.15.0 - 2027-01-02

### Features
- **A replaced meter**: `previous: { entity, until }` reads the old source up to the day of the change and the new one from there on, that day counted once. The days both sources tell differently are listed, with the one that is kept. Read-only (#84).
- **Two meters over the month**: `reference_period: month` compares the whole days both meters have in the month, in YAML and in the visual editor (#84).
- **A reference at zero**: with `gap_zero_reference: true`, `gap_threshold` alone marks the gap when the reference truly measured zero; its percentage stays blank (#83).

## 1.14.0 - 2027-01-02

### Features
- **The last twelve months**: with `year_chart: last_12_months`, the Year tab of the chart shows the twelve calendar months up to the current one, in Home Assistant's time zone, beside the same month a year before. The current month is hatched, and a month without data is told from a month at zero (#81).
- **The biggest gaps between two meters**: `top_gaps` lists the hours (or the days) where they differ the most, with both values and the signed gap. `gap_threshold` and `gap_threshold_percent` mark those that reach both limits (#80).

## 1.13.2 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

### Fixes
- **Header icon**: a gas meter now shows a Material Design icon, as on the other cards.

## 1.13.1 - 2027-01-01

### Fixes
- Visual editor: the price, the conversion factor and the monthly usage of the whole home can be picked among `input_number` and `number` entities too, not only sensors. The card already read them when set in YAML (#72).

## 1.13.0 - 2027-01-01

### Features
- Comparing two meters: `reference_period: today_common` compares the finished hours of today that both meters have. An hour missing on one side is left out of both and named, the coverage is told ("11 of 12 h") (#71).

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.12.3 - 2026-12-30

### Fixes
- Comparing two meters: an imported statistic with one reading a day is compared by whole days. Its reading of the day was held against a single hour of the other meter, so two equal totals of 168 kWh showed −161 kWh (#45).

## 1.12.2 - 2026-12-27

### Fixes
- **Header**: in a garage, the car of the picture is a new, more detailed green one.
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.

## 1.12.1 - 2026-12-26

### Fixes

- No comparison any more when days are missing from the statistics of the week, the month or the year, or of the period before it: a missing day read as a rise or a fall (#62). Real zeros still count, a day or two do not hide the comparison of a whole year, and days that Home Assistant was off are not missing when the meter kept counting.
- A browser about twelve hours away from the server no longer leaves a day empty, or puts two on the same one, when the clocks change.

## 1.12.0 - 2026-12-25

### Features

- `period_mode: rolling` turns the week, the month and the year into the last 7, 30 and 365 days, today included, against the same number of days before: tiles, costs, chart and mini card. The values then come from the long-term statistics, without the weekly, monthly and yearly utility_meter helpers. The default stays the calendar periods.

### Fixes

- No comparison any more with a previous period that the history only covers in part: a meter known for 14 months showed several hundred percent more than last year.
- Mini card: a long comparison is cut at the edge of its column instead of running over the small chart.

## 1.11.0 - 2026-12-24

### Features

- The electricity meters (`digital`, `disc` and `submeter`) stand in the garage in the illustrated header, the same as in the other ha-* cards. They were in the entrance, the laundry room and a garage of their own. Water and gas do not change.

## 1.10.0 - 2026-12-25

### Features
- Cost by price tiers: `price_tiers` (YAML) or the `tiers` attribute of a sensor (`price_tiers_entity`) price each unit at the tier the month's consumption has reached, for a scale that rises with use (Japan's 従量電灯B, a water scale). The month starts on `billing_day` (1 to 28); a day, a week, a month, a year and every bar of the chart are priced from the statistics, and the bars add up to the period. Without these options nothing changes.
- `household_usage` (or `household_usage_entity`): for a meter that only measures a socket or an appliance, everything it counts is priced at the average price of the whole home, so that the sub-meters add up to the bill.
- The editor gets the tiers sensor, the billing day and the home's usage, with a help text, in all languages.

### Fixes
- Amounts follow the decimals of their currency: a cost in yen no longer shows cents (`¥12`, not `¥12.26`).

## 1.9.0 - 2026-12-24

### Features

- The header puts the meter first: nearly the height of the banner, its index readable at a glance, on its pipe or its wire,
  in front of a quiet place. It was a small one in a pit, on a wall or beside a breaker panel.
- A leak or a load above the limit turns the whole meter red, with a warning sign on the water, gas and disc ones.

### Fixes

- The picture fades where the text begins, so that a long title or status stays readable over it.

## 1.8.0 - 2026-12-22

### Features
- The illustrated header is redrawn, day and night, with a place for each meter: water in its pit in the garden, gas on the house front, the digital electricity meter beside the breaker panel, the disc meter on its board in the cellar, the sub-meter on its rail with its clamp around the cable.
- The meters show their figures and move as before: the star wheel, the last digit, the flame, the disc, the power bar and the current while something flows; a leak spills into the soil with a warning sign, and an electricity meter above the daily limit turns red.
- The picture fades in right of the text, whatever the length of the title and the width of the card.

## 1.7.1 - 2026-12-20

### Fixes
- **Wider title in the illustrated header** ([#53](https://github.com/juju35/ha-utility-meter-card/issues/53)): the meter name and subtitle may now run over the empty left part of the scene, so a name such as *Einspeisung* or *Wärmepumpenstrom* stays on one line on a phone-wide card instead of wrapping (or being cut mid-word); only the drawn part (panel, pipes, meter) is kept clear. A word is cut only when it does not fit a line on its own, and the gas scene's sun sits a little higher, above the title.

## 1.7.0 - 2026-12-20

### Features
- **Water companies' imported statistics, without `statistic_id`**: on the sensor of [Veolia Eau France](https://github.com/foXaCe/homeassistant_veolia), [Suez Water](https://www.home-assistant.io/integrations/suez_water/), [Eau d'Île-de-France / SEDIF](https://github.com/TimoPtr/ha_eauidf), [Eau par Agur](https://github.com/tbouron/ha-agur), [Eaux de Marseille](https://github.com/EnO33/eaux-marseille-ha) (daily statistic of a smart meter) or [Veolia Water / Sorea](https://github.com/Matbe34/veoliaHA) (hourly statistic, else daily), the card finds by itself the statistic of the device's contract that the integration imports on the day of use; Suez Water's *Water price* sensor prices the consumption unless `price` or `price_entity` is set. A statistic not created yet (the integration's first synchronization) is looked up again every 10 minutes; a contract without a statistic of its own never borrows another contract's. Suez Water has no index sensor: the index is hidden by default and the drawn meter shows dashes.
- **Veolia Compteur support** ([damien51/ha-veolia-compteur](https://github.com/damien51/ha-veolia-compteur)): with its *Meter index* sensor as `entity`, the card reads by itself the daily statistic the integration imports on the day of use (`veolia_compteur:eau_<subscription>`) instead of the sensor's own statistics, which fall on the day Veolia publishes; prices the consumption with its *Water price* sensor unless `price` or `price_entity` is set; and shows an amber warning with the date of the last reading while its *Reading overdue* sensor is on, in every language (with the year when it is not this year's). `statistic_id` still overrides the statistic; a failed lookup is retried a minute later.
- **Daily imported statistics are no longer taken for hourly data**: a statistic read through `statistic_id` (or found for Veolia) that only has one row a day, always at the same hour (midnight, or the portal's reading time), no longer brings an empty Day tab.

## 1.6.0 - 2026-12-19

### Features
- **Water by day too**: a flow that has not stopped for 8 hours in a row (at least 6 L every hour) raises a red *Continuous flow* alert at any time of day, with the hour it started — a running toilet or a leak no longer waits for the next night — and today's use at twice the usual by the same time (the average of the 7 days before, 50 L more at least) an amber *Unusual use* warning that says by how much. The leak monitoring section shows how long the water has flowed without a break and today against the usual. Set with `continuous_hours`, `continuous_threshold` and `abnormal_ratio` (`0` turns that check off), in the visual editor and in every language.

## 1.5.0 - 2026-12-15

### Features
- Show the latest complete day on request and compare two statistics over matching hours. Include a signed difference, coverage and gaps.

## 1.4.5 - 2026-12-15

### Fixes
- **No data is no longer shown as 0** (#44): a period or a chart bar without any statistics row (a source published a day late, as Enedis through HA Linky, Gazpar or Suez, has nothing for today yet) reads "—" with no comparison and no bar, instead of 0, and the "Normal" status pill is left out while today has no data. A real zero, sent as a row with a change of 0, still reads 0; an up-to-date source keeps 0 in the first hour of a period, before the recorder compiles it.
- **The mini card follows `show_consumption: false`** (#44): Today and This month are hidden, as on the full card.

## 1.4.4 - 2026-12-10

### Fixes
- **The cards no longer stay in English on the first opening of the app**: only English ships in the bundle, every other language is fetched when a card first needs it, and the cards are redrawn once it is in. That redraw only reached the cards attached to the page, while Home Assistant builds a view's cards and gives them their state before attaching them (one by one in the masonry view, and a cached view keeps them detached): a card drawn in English meanwhile kept English until the page was reloaded. Every card and visual editor configured so far is now redrawn, attached or not; the visual editor sets its labels and lists again once the translations are in; the language picked in Home Assistant's profile is fetched at start-up even when the page does not show it yet; and a language file that fails to load (a cold start, a network hiccup) is fetched again a few times, with a growing delay.
- **Buttons follow the ha-* charter**: no tinted face any more — an outline on a see-through face (text color at 18 %), the hover tinted with the accent; the active period tab, the open valve and the popup action are outlined in the accent (red for a valve on a leak) without a fill. The buttons keep their size.

## 1.4.3 - 2026-12-10

### Fixes
- Status pill: placed again whenever the card's width changes, even by a fraction of a pixel. The width was rounded, so a card crossing a CSS breakpoint by a quarter of a pixel kept the old placement, the title cut beside the label.

## 1.4.2 - 2026-11-27

### Fixes
- Idle states use the theme's secondary text colour (`--secondary-text-color`), like every ha-* card.

## 1.4.1 - 2026-11-24

### Maintenance
- The card source is split into ES modules: `src/` (entry `src/index.js`), cut at its sections, with the translations in one file per language (`i18n/<lang>.js`). `scripts/bundle.mjs` concatenates them back, in their original order, into the same single file and per-language files as before; the tests evaluate that bundle.

## 1.4.0 - 2026-11-22

### Features
- **Shut-off valve** (`valve_entity`, both cards and their editors): an open / close button for a motorised valve, next to the flow — a `valve` entity (`valve.open_valve` / `valve.close_valve`), or a `switch` / `input_boolean` driving the valve (`turn_on` / `turn_off`). The accent while open, red while open during a suspected leak; shown but not pressable while it opens, closes or is unavailable (#29).

## 1.3.3 - 2026-11-22

### Performance
- Card picker: the previews are back (`preview: true`), and light. Each card's preview is drawn only once it scrolls into view of Home Assistant's card picker, which otherwise builds the preview of every card at once: until then it holds Home Assistant's state (no render, no history request, no animation). On a dashboard or in the card editor the card is drawn as before.

## 1.3.2 - 2026-11-22

### Performance
- Card picker: the cards no longer ask Home Assistant for a live preview (`preview: false` in `window.customCards`). The picker drew every card at once (history requests, animations), which made the list slow to open; it now shows each card's description instead.

## 1.3.1 - 2026-11-21

### Fixes
- Electricity meters without a device class (Modbus, template sensors) were drawn as water meters whatever `picture_style`: with `meter_type: auto`, the kind of meter now falls back on the sensor's unit — Wh / kWh / MWh electricity, MJ / GJ gas, a volume water (#25).
- Illustrated header: a dark theme picked on its own (Home Assistant's dark mode off) now gets the night picture — the theme's text colour tells it apart from a light theme (#25).
- Illustrated header: a long meter name takes two lines before being cut, so that it stays readable on a narrow card (a grid of three columns) (#25).

## 1.3.0 - 2026-11-20

### Features
- **Index decimals in the visual editor** (`index_decimals`, both cards): a number field, 0 to 6; empty keeps the unit's default (3 for m³, 1 for ft³, CCF and gal, 0 for L and kWh).

### Fixes
- `index_decimals` outside 0–6 (a negative count) no longer breaks the card: the unit's default is used.
- The card picker describes the cards as water, gas or electricity meters.
- README: `show_consumption`, `chart_period` and `collapsed` are marked "both" — the mini card's detailed view uses them and its editor shows them.
- The page no longer jumps on state updates: an update patches the card's shadow DOM in place instead of rebuilding it, so the meter's animations keep running and no node shows for a frame at another size (no element replaced when only the values change).
- The status pill is placed from the card's first frame: it was measured before Home Assistant's `<ha-card>` had laid out its content (0 px wide). It is now fitted once the card is drawn.

### Maintenance
- The commitlint config loads as an ES module: the `commit-msg` hook failed on every commit.
- The tests run in UTC whatever the machine's time zone (a plain `node --test` failed outside UTC).
- Browser regression test (`test/layout-shift.test.mjs`): in-place updates and the pill at the first frame with a Lit-like `<ha-card>`.

## 1.2.2 - 2026-11-18

### Fixes
- Illustrated header: `auto` now follows the Home Assistant theme alone — a light theme keeps the day picture after sunset, a dark theme still shows the night one.

## 1.2.1 - 2026-11-17

### Fixes
- Illustrated header in Safari (WebKit): the meter gets an explicit width, so that WebKit no longer sizes the picture from an SVG's default 300 px width and lays it over the title.

## 1.2.0 - 2026-11-17

### Features
- **Illustrated header** on the full and the mini card (90 px): the card's own meter drawn big at the right, in a place matching the kind of meter — water in a cellar on its blue pipe (concrete floor), electricity by the breaker panel (tiled floor), gas on the house front (lawn) — over a 10 px ground strip, edge to edge. It follows the meter's state: water running along the pipe, current down the cable and gas along its pipe while flowing; a puddle spreading under the meter, the meter pulsing red and the status pill on a leak.
- Night version of the header when `sun.sun` is below the horizon or with the dark theme (even while the sun is up), forced with `illustration_theme: day | night`; `illustration: false` keeps the classic header. Both options are in the visual editor of both cards.
- The header icon's colour always shows the status: the meter's colour while flowing, grey when still or unavailable, amber above the daily limit, red (pulsing) on a leak.
- The meter drawings' ids are unique per card, so several cards on a page never share a gradient.
- The status pill is back in the illustrated header in every state (Normal included), in the round icon's colour. In every header (illustrated or classic, full and mini card) it is placed by measurement, in every language: on the title row right after the title only when the whole title and its whole label fit there, otherwise on its own line under the subtitle (cut to one line); only its dot when the banner has no room left above its ground strip, and on a card of 200 px or less. The picture gives way below 320 px so the title stays readable. The mini card's detail button sits in the banner's top-right corner, in the frosted style of the other cards.
- On the mini card, the whole scene (meter, wall and pipes) steps left of the corner expand / collapse button at full size, the wall running on under the button: the water pipe, the gas window and the meters no longer sit under it.

## 1.1.1 - 2026-11-15

### Docs
- README: the top table now shows the electricity meter (full and mini card) in place of the leak alert, which keeps its own section and animation below.

## 1.1.0 - 2026-11-15

### Features
- **Electricity meters** (`energy` device class, kWh): index, consumption of the day, week, month and year, cost per kWh, history chart and live power — the same as water and gas. Detected on their own, or forced with `meter_type: electricity`. Works with Linky / Enedis (MyElectricalData, LixeeLinky / ZLinky, Teleinfo), Shelly EM, Tasmota, ESPHome, Z-Wave, Zigbee, Emporia, Tuya, utility_meter helpers and any cumulative energy sensor (#9).
- Electricity meter drawn three ways with `picture_style`: `digital` (a smart meter with its mains LED and a live power bar), `disc` (the classic Ferraris meter, an aluminium disc that spins the faster the more is drawn) and `submeter` (a module clamped on a wire, the current running along it). `auto` picks the sub-meter when a power sensor is set, else the digital meter. Live power (W) shows next to the index, and the meter pulses red above the `daily_limit`.
- **Dynamic gas conversion factor**: `conversion_factor_entity` reads the kWh-per-m³ factor from a live sensor (the daily factor GRDF publishes), instead of the fixed `conversion_factor`; it falls back to the fixed value when the sensor is unavailable (#9).

## 1.0.1 - 2026-11-13

### Fixes
- Folding back on a tap elsewhere now works on iOS (Safari and the companion app): a tap on something that is not clickable sent no click to the page, so the unfolded sections, the popup of a bar and the detailed view of the mini card stayed open. The press and the release are caught instead; a slider dragged out of the card and a scroll do not fold anything.
- Leaving the card (another dashboard view, a conditional card hidden) brings it back in its default state: sections folded as configured, popup closed, mini card compact.
- A click could do nothing: Home Assistant updates the card several times a second, and a rewrite of the card between the press and the release replaced the element pressed, so that the click was lost. The card is no longer rewritten while a press is in progress; the pending update is drawn right after the click.
- No focus ring after a mouse click or a tap: the focus is kept across updates only for the keyboard.

## 1.0.0 - 2026-11-13

### Features
- **Utility Meter Card** (`custom:utility-meter-card`) for water and gas meters: index, consumption of the day, the week, the month and the year, each compared with the previous period at the same point, history chart (day, week, month, year) with the previous period behind each bar and the average, details of a bar in a popup at the top of the card.
- **Utility Meter Mini Card** (`custom:utility-meter-mini-card`): index, today and this month, the last days as a small chart and the leak alert; its detail button switches it to the full card and back.
- Any `sensor` with the `water` or `gas` device class (pulse counters, Gazpar / GRDF, Suez, Veolia, Eau de Paris…, utility_meter helpers), long-term statistics read with `recorder/statistics_during_period`, `statistic_id` for an external statistic; utility_meter helpers fed by the meter found on their own for live values.
- Optional cost: price or price entity, per m³ or per kWh (with a conversion factor for meters counting m³), currency of Home Assistant or your own.
- Leak detection: continuous flow every hour of a configurable night window (water by default), a leak sensor, a daily limit; alert banner, red status pill and night section unfolded.
- Drawn meters animated by their state: the water meter's star wheel spins and water ripples along the pipe while water flows, the gas meter's last digit rolls and its flame flickers, drops fall from the pipe joint on a leak.
- Visual editor for both cards, light and dark themes, 22 languages (English in the bundle, the others loaded on demand).
