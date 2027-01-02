# ha-utility-meter-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-utility-meter-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-utility-meter-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-utility-meter-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-utility-meter-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-utility-meter-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-utility-meter-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-utility-meter-card)](https://github.com/juju35/ha-utility-meter-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-utility-meter-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/icon.svg" alt="Utility Meter Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-utility-meter-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/esphome.png" alt="ESPHome" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/shelly.png" alt="Shelly" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/zha.png" alt="Zigbee Home Automation" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/zwave_js.png" alt="Z-Wave" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/gazpar.png" alt="Gazpar" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/suez_water.png" alt="Suez Water" width="64">&nbsp;&nbsp;
  <a href="https://github.com/damien51/ha-veolia-compteur"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/veolia_compteur.png" alt="Veolia Compteur" width="64"></a>&nbsp;&nbsp;
  <a href="https://github.com/TimoPtr/ha_eauidf"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/eauidf.png" alt="Eau d'Île-de-France" width="64"></a>&nbsp;&nbsp;
  <a href="https://github.com/tbouron/ha-agur"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/agur.png" alt="Eau par Agur" width="64"></a>&nbsp;&nbsp;
  <a href="https://github.com/EnO33/eaux-marseille-ha"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/eaux_marseille.png" alt="Eaux de Marseille" width="64"></a>&nbsp;&nbsp;
  <a href="https://github.com/Matbe34/veoliaHA"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/veolia_water.png" alt="Veolia Water / Sorea" width="64"></a>
</p>

Lovelace cards for Home Assistant **water, gas and electricity meters**: the index, the consumption of the day, the week, the month and the year compared with the previous period, a history chart, the cost, and a **night leak detection** that raises an alert when water keeps flowing all night.

The cards work on top of the meters you already have — a pulse counter, [Linky / Enedis](#supported-integrations), a Shelly EM, [Gazpar / GRDF](#supported-integrations), [Suez, Veolia, SEDIF, Agur, Eaux de Marseille](#supported-integrations), Eau de Paris…, or a [utility_meter](https://www.home-assistant.io/integrations/utility_meter/) helper: any `sensor` with the `water`, `gas` or `energy` device class. The consumption comes from Home Assistant's **long-term statistics**, read through the `recorder/statistics_during_period` WebSocket command, so the cards show months of history without any helper to create. The drawn meter (a brass water meter on its pipe, a gas meter cabinet, or an electricity meter you can draw three ways) is **animated by what the meter is doing**.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-utility-meter-card&category=plugin)

| Water | Gas | Electricity |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card.png" alt="water meter card" width="360"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-gas.png" alt="gas meter card" width="360"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-electricity.png" alt="electricity meter card" width="360"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card.png" alt="water meter mini card" width="360"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-gas.png" alt="gas meter mini card" width="360"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-electricity.png" alt="electricity meter mini card" width="360"> |

## Features

- Two cards: a full **Utility Meter Card** (`custom:utility-meter-card`) and a compact **Utility Meter Mini Card** (`custom:utility-meter-mini-card`)
- **Illustrated header**: the meter, nearly the height of the banner, with its index, on its pipe or its wire, in front of its place, kept quiet — water in the garden, gas on the house front, electricity in the garage, on the wall (`digital`), on its board (`disc`) or on its rail with its clamp around the cable (`submeter`) — animated by its state: what flows runs along the pipe or the wire, a leak or a load above the limit turns it red, with a night version (dark theme; `illustration_theme` forces one). The round icon's colour always shows the status: the meter's colour while flowing, grey when still, amber above the daily limit, red on a leak. `illustration: false` keeps the classic header
- Water, gas and electricity meters, the kind of meter read from the sensor's device class, else from its unit (kWh → electricity, for a Modbus or template sensor without device class), or forced with `meter_type`
- **Electricity meter** drawn three ways (`picture_style`): a `digital` smart meter (its mains LED and a live power bar), the classic `disc` meter (an aluminium disc that spins the faster the more is drawn), or a `submeter` clamped on a wire (the current runs along the wire) — `auto` picks the sub-meter when a power sensor is set, else the digital meter. Live power (W) shows next to the index; above the `daily_limit` the meter pulses red
- **Index** of the meter, in its unit, with the meter's usual digits (three decimals for m³)
- **Consumption** of today, this week, this month and this year (or the last 7, 30 and 365 days with `period_mode: rolling`), from the long-term statistics, or live from a utility_meter helper fed by the meter when there is one
- **Comparison with the previous period at the same point**: today until now against yesterday until the same hour, this month so far against the same time elapsed last month… as a percentage, orange when it goes up, green when it goes down
- **History chart** of the day (hours), the week (days), the month (days) or the year (months), each bar in front of the same slot of the previous period, with the average; a click on a bar opens its details (consumption, cost, previous period) in a popup at the top of the card
- **Cost** (optional): a fixed price or a price entity, per m³ or per kWh — electricity is priced per kWh by default — with a conversion factor for gas meters counting m³, fixed (`conversion_factor`) or from a live sensor (`conversion_factor_entity`, the daily factor GRDF publishes) — in Home Assistant's currency or your own; or a price **per tier** of the month's consumption (`price_tiers`: 0-120 kWh at one price, the next ones at another), for a scale that rises with use
- **Leak detection**: water used every single hour of a night window (01:00 – 05:00 by default) above a threshold (2 L/h by default) raises an alert; a leak sensor (`binary_sensor`) and a daily limit can raise one too.
- **Water by day too**: a flow that has not stopped for 8 hours in a row (at least 6 L every hour, `continuous_hours`, `continuous_threshold`) raises a *Continuous flow* alert at any time of day, and today's use at twice the usual by the same time (the average of the 7 days before, `abnormal_ratio`) an *Unusual use* warning; the leak monitoring section shows both The status pill turns red (orange for the daily limit), an alert banner appears and the night section unfolds
- Drawn water, gas and electricity meters, animated by their state (see [Animations](#animations)): water flowing, gas burning, power being drawn, leak
- Live flow from a flow sensor (`flow_entity`) — a power sensor (W) for electricity — which also drives the animation
- **Shut-off valve** (optional, `valve_entity`): an open / close button for a motorised valve — a `valve` entity, or a `switch` / `input_boolean` driving it — next to the flow; red while the valve is open during a suspected leak
- Header icon of the kind of meter in a tinted round badge, colored with the meter state, and a status pill on the title line
- Collapsible sections (the night section folded by default, unfolded on a suspected leak); a click anywhere else folds them back
- Sections view: the full card takes 12 columns by default and at least 6, the mini card 6; narrow widths get their own layout (see [Screenshots](#screenshots))
- Detail button on the mini card (top right): it switches the mini card to the full card's content and back; a click anywhere outside the card brings the compact view back
- Click any value to open its Home Assistant history (more-info dialog)
- Visual editor in the dashboard UI for both cards (no YAML needed)
- Light and dark mode, English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, European Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek
- Single file, no external dependency; each language other than English is a small file loaded on demand

## Supported integrations

The cards read a cumulative `sensor` (`state_class: total` or `total_increasing`) with the `water`, `gas` or `energy` device class, and its long-term statistics. Anything that provides one works, for example:

| Source | Kind | What the cards use |
|---|---|---|
| Pulse counters — <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/esphome.png" alt="" width="16"> [ESPHome `pulse_meter`](https://esphome.io/components/sensor/pulse_meter.html) / `pulse_counter` with a `total`, <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/shelly.png" alt="" width="16"> Shelly, <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/zha.png" alt="" width="16"> Zigbee or <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/zwave_js.png" alt="" width="16"> Z-Wave pulse readers | Water, gas, electricity | The index sensor and its statistics; the flow (or power) sensor as `flow_entity` |
| Linky / Enedis — <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/myelectricaldata.png" alt="" width="16"> [MyElectricalData](https://github.com/MyElectricalData/myelectricaldata_ha), [LixeeLinky / ZLinky_TIC](https://github.com/fairecasoimeme/Zlinky_TIC), the core <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/teleinfo.png" alt="" width="16"> [Teleinfo / Enedis](https://www.home-assistant.io/integrations/enedis/) integrations | Electricity | The cumulative energy sensor (kWh) and its statistics, or `statistic_id` for an imported one; a power sensor (W) as `flow_entity` |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/shelly.png" alt="" width="16"> Shelly EM / Pro EM, Tasmota, Emporia Vue, Tuya, SmartThings energy monitors and sub-meters | Electricity | The energy sensor (kWh) of a channel and its statistics; its power sensor (W) as `flow_entity` for the live reading and the sub-meter animation |
| [AI-on-the-edge-device](https://github.com/jomjol/AI-on-the-edge-device) (camera reading a meter) | Water, gas, electricity | The index sensor and its statistics |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/gazpar.png" alt="" width="16"> Gazpar / GRDF custom integrations, such as <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/gazpar.png" alt="" width="16"> [home-assistant-gazpar](https://github.com/ssenart/home-assistant-gazpar) | Gas | The gas sensor the integration exposes (m³ or kWh), or `statistic_id` for the statistics it imports; `price_unit: energy` with the conversion factor of your bill for a price per kWh, fixed or from `conversion_factor_entity` |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/veolia_compteur.png" alt="" width="16"> [Veolia Compteur](https://github.com/damien51/ha-veolia-compteur) (eau.veolia.fr) | Water | The *Meter index* sensor as `entity`; the card then reads on its own the daily statistic the integration imports on the day of use (`veolia_compteur:eau_<subscription>`), prices with its *Water price* sensor (fixed fee excluded) unless `price` or `price_entity` is set, and shows an amber warning with the date of the last reading while its *Reading overdue* sensor is on. Daily data only (one row a day), so the Day tab and the hourly leak checks are left out |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/suez_water.png" alt="" width="16"> [Suez Water](https://www.home-assistant.io/integrations/suez_water/) (core, Tout sur mon eau) | Water | Its *Water usage yesterday* sensor as `entity`; the card reads on its own the statistic the integration imports (`suez_water:<counter>_water_consumption_statistics`) and prices with its *Water price* sensor unless `price` or `price_entity` is set. The integration has no index sensor, so the index is hidden (`show_index: true` shows yesterday's usage) and the drawn meter shows dashes. Daily data only (one row a day), so the Day tab and the hourly leak checks are left out |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/eauidf.png" alt="" width="16"> [Eau d'Île-de-France / SEDIF](https://github.com/TimoPtr/ha_eauidf) | Water | Its *Meter reading* sensor as `entity`; the card reads on its own the statistic it imports (`eauidf:<contract>_water_consumption`). Daily data only |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/agur.png" alt="" width="16"> [Eau par Agur](https://github.com/tbouron/ha-agur) | Water | Its *Last index* sensor as `entity`; the card reads on its own the statistic it imports (`agur:water_consumption_<contract>`, the only one when there are several contracts on the account: set `statistic_id` then). Daily data only |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/eaux_marseille.png" alt="" width="16"> [Eaux de Marseille](https://github.com/EnO33/eaux-marseille-ha) (SEM, SEMM, Vivaigo) | Water | Its *Index* sensor as `entity`; the card reads on its own the daily statistic of a smart meter (`eaux_marseille:daily_consumption_<contract>`). Contracts read every quarter have no daily statistic: the sensor's own statistics are used |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/veolia_water.png" alt="" width="16"> [Veolia Water / Sorea](https://github.com/Matbe34/veoliaHA) (Spain) | Water | Its *Meter index* sensor as `entity`; the card reads on its own the hourly statistic it imports (`veolia_water:hourly_consumption_<contract>`, else the daily one), so the Day tab and the leak checks work |
| [Veolia Eau France](https://github.com/foXaCe/homeassistant_veolia) (foXaCe, eau.veolia.fr) | Water | Its *Index* sensor as `entity`; the card reads on its own the daily statistic it imports (`veolia:<account>_daily_consumption`). Daily data only |
| Custom integrations of other water companies (Eau de Paris…) | Water | The water sensor; `statistic_id` for the statistics the integration imports (its daily data is a day late, so the Day tab is left out when there is no hourly data, or only one row a day) |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/home_assistant.png" alt="" width="16"> [Utility Meter](https://www.home-assistant.io/integrations/utility_meter/) helpers (core) | Water, gas, electricity | Daily, weekly, monthly and yearly helpers fed by the meter are found on their own and give the live value of their period (and their previous period when there are no statistics); `today_entity`, `week_entity`, `month_entity`, `year_entity` pick others |
| Any `binary_sensor` leak / moisture sensor | Water | `leak_entity`: raises the leak alert when it turns on |
| Motorised shut-off valves — <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/home_assistant.png" alt="" width="16"> [Valve](https://www.home-assistant.io/integrations/valve/) entities (Zigbee, Z-Wave, Tuya, ESPHome…), or a <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/home_assistant.png" alt="" width="16"> [Switch](https://www.home-assistant.io/integrations/switch/) / <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/images/home_assistant.png" alt="" width="16"> [Input boolean](https://www.home-assistant.io/integrations/input_boolean/) driving the valve | Water, gas | `valve_entity`: open / close button (`valve.open_valve` / `valve.close_valve`, or `turn_on` / `turn_off`) |

The statistics are the ones Home Assistant keeps for every sensor with a state class (the same as the Energy dashboard's water, gas and electricity sources).

## Prerequisites

Home Assistant 2024.8 or later, the [recorder](https://www.home-assistant.io/integrations/recorder/) (on by default) and a water, gas or electricity meter sensor.

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-utility-meter-card&category=plugin)

Then click **Install**, and reload your browser when the Marketplace asks you to.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-utility-meter-card` — Type: **Dashboard**
3. Open **Utility Meter Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace adds the resource `/local/community/ha-utility-meter-card/utility-meter-card.js` for you.

### Manual

1. Download `utility-meter-card.js` and the `utility-meter-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-utility-meter-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → ⋮ → Resources** → Add resource:
   - URL: `/local/utility-meter-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

### Card types

| Card | Type |
|---|---|
| Utility Meter Card | `custom:utility-meter-card` |
| Utility Meter Mini Card | `custom:utility-meter-mini-card` |

### Visual editor

Edit a dashboard, click **Add card** and search for **Utility Meter Card** or **Utility Meter Mini Card**. The first water meter is preselected (then the gas meters); pick another one in the list, set an optional title, the default chart, the sections to display, the cost, the leak detection and the data sources. The preview updates live, and options left at their default are kept out of the generated YAML.

### Minimal

```yaml
type: custom:utility-meter-card
entity: sensor.water_meter
```

```yaml
type: custom:utility-meter-mini-card
entity: sensor.gas_meter
```

### Full options

```yaml
type: custom:utility-meter-card
entity: sensor.water_meter
title: House water
meter_type: auto
chart_period: week
illustration: true
illustration_theme: auto
show_picture: true
show_index: true
show_consumption: true
show_comparison: true
show_chart: true
show_cost: true
liters: true
collapsed: [night]
# Cost
price_entity: sensor.water_price   # or price: 4.34
currency: EUR
price_unit: volume
# Leak detection
leak_detection: true
leak_start: "01:00"
leak_end: "05:00"
leak_threshold: 2
continuous_hours: 8
continuous_threshold: 6
abnormal_ratio: 2
daily_limit: 0.5
flow_entity: sensor.water_flow
leak_entity: binary_sensor.utility_room_leak
valve_entity: valve.main_water
# Data sources
statistic_id: sensor.water_meter
today_entity: sensor.water_daily
```

A gas meter counting m³ with a price per kWh (Gazpar), the conversion factor from the live sensor GRDF publishes:

```yaml
type: custom:utility-meter-card
entity: sensor.gazpar_index
price: 0.105
price_unit: energy
conversion_factor_entity: sensor.gazpar_conversion_factor   # or conversion_factor: 11.2
chart_period: year
```

A whole home on a tiered scale (Japan, 従量電灯B), the month starting on the 15th:

```yaml
type: custom:utility-meter-card
entity: sensor.home_energy
billing_day: 15
currency: JPY
price_tiers:             # YAML only
  - { up_to: 120, price: 29.85 }
  - { up_to: 300, price: 36.45 }
  - { price: 40.54 }     # beyond
# or, from a sensor: price_tiers_entity: sensor.tariff   (attribute `tiers`)
```

A socket meter on the same scale, priced at the average price of the whole home (`household_usage_entity` is the home's monthly consumption sensor):

```yaml
type: custom:utility-meter-card
entity: sensor.socket_energy
currency: JPY
price_tiers_entity: sensor.tariff
household_usage_entity: sensor.home_energy_monthly   # or household_usage: 200
```

An electricity sub-meter (a Shelly EM channel), priced per kWh, drawn as a clamp with the live power:

```yaml
type: custom:utility-meter-card
entity: sensor.office_energy
flow_entity: sensor.office_power     # W, shown live and drives the animation
price_entity: sensor.electricity_price
picture_style: submeter              # auto picks this when a power sensor is set
daily_limit: 5                       # kWh today above this → "High usage", the meter pulses red
```

### Options reference

| Option | Card | Default | Description |
|---|---|---|---|
| `entity` | both | First water, then gas, then electricity meter | The meter: a `sensor` with the `water`, `gas` or `energy` device class, cumulative (its index) |
| `title` | both | Entity name | Card title |
| `show_title` | both | `true` | Show the title in the header |
| `show_subtitle` | both | `true` | Show the subtitle (the kind of meter; the index on the mini card) |
| `meter_type` | both | `auto` | `auto` (from the device class, else the unit: Wh/kWh/MWh electricity, MJ/GJ gas, a volume water), `water`, `gas` or `electricity`: icon, colors, drawing, liters and leak detection default |
| `illustration` | both | `true` | Illustrated header (the meter drawn big in its place, 90 px); `false` for the classic header with the meter in the card |
| `animations` | both | `true` | The animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | both | `auto` | Illustrated header: `auto` (follows the Home Assistant theme: night with a dark theme — dark mode or a dark theme picked on its own — day with a light theme), `day` or `night` |
| `show_picture` | both | `true` | Show the drawn meter, animated by its state |
| `picture_style` | both | `auto` | Electricity drawing: `auto` (submeter when a power sensor is set, else digital), `digital`, `disc` or `submeter` |
| `show_index` | both | `true` (`false` for Suez Water, which has no index sensor) | Show the index |
| `index_decimals` | both | `3` for m³, `1` for ft³, CCF and gal, `0` for L and kWh | Decimals of the index (0 to 6) |
| `show_consumption` | both | `true` | Today, this week, this month and this year |
| `show_comparison` | both | `true` | Percentage against the previous period at the same point |
| `reference_period` | both | `days` | With `reference_id`: `days` compares whole days, `today_common` the finished hours of today both meters have (see [Two meters today](#two-meters-today-hour-by-hour-71)), `month` the whole days both have in the month of yesterday |
| `top_gaps` | both | `0` | With `reference_id`: how many of the biggest gaps between the two meters are listed under their comparison, 10 at most (see [The biggest gaps](#the-biggest-gaps-between-two-meters-80)) |
| `gap_threshold` | both | — | With `top_gaps`: a gap is marked from this amount on, in the unit of the comparison (kWh, m³ or L) |
| `gap_threshold_percent` | both | — | With `top_gaps`: a gap is marked from this percentage of the reference on. With both limits, both must be reached |
| `gap_zero_reference` | both | `false` | With both limits: a reference that truly measured zero marks the gap on `gap_threshold` alone, its percentage left blank |
| `previous` | both | — | YAML only: a meter replaced on the way, `{ entity, until }` (see [A replaced meter](#a-replaced-meter-84)) |
| `show_chart` | both | `true` | History chart (the last days on the mini card) |
| `chart_period` | both | `week` | Chart shown first: `day`, `week`, `month` or `year` (the tabs switch it) |
| `period_mode` | both | `calendar` | `calendar`: this week, this month and this year; `rolling`: the last 7, 30 and 365 days, today included, against the same number of days before (see [Statistics](#statistics)). The day stays today |
| `year_chart` | both | `calendar` | The Year tab of the chart: `calendar`, the months of this year (or the 365 days of `period_mode: rolling`); `last_12_months`, the twelve calendar months up to the current one (see [The last twelve months](#the-last-twelve-months-81)) |
| `collapsed` | both | `[night]` | Sections folded by default, among `consumption`, `history` and `night` (`[]` to unfold everything). Click a section title (or Tab to it and press Enter or Space) to fold or unfold it; a click elsewhere folds them back |
| `liters` | both | `true` | Water in m³ or L: amounts below 1 m³ in liters, from 1000 L in m³; `false` keeps the sensor's unit |
| `show_cost` | both | `true` | Show the cost when a price is set |
| `price` | both | — | Price per m³ (per the sensor's unit when it is not metric) or per kWh |
| `price_entity` | both | — (Veolia Compteur, Suez Water: their *Water price* sensor) | Entity holding the price (`sensor`, `input_number` or `number`), instead of `price` |
| `price_tiers` | both | — | **YAML only** (a list has no visual selector). Price per tier of the month's consumption, in the billed quantity (kWh, m³…): `[{ up_to: 120, price: 29.85 }, { up_to: 300, price: 36.45 }, { price: 40.54 }]`. Sorted by `up_to`; the last one, without `up_to` (or `null`), is the price beyond; without it the last price goes on. Entries with a price that is not a number of 0 or more are ignored; an empty list is the same as none. Tiers come before `price` and `price_entity` |
| `price_tiers_entity` | both | — | A sensor whose `tiers` attribute is such a list (`up_to_kwh` is read as `up_to`), when `price_tiers` is not set. Unavailable, or without a valid list: `price` / `price_entity` |
| `billing_day` | both | `1` | 1 to 28: the day of the month the tiers start again from the first one |
| `household_usage` | both | — | Monthly consumption of the **whole home** (in kWh, m³…), when the meter only measures a device or a socket: all its consumption is then priced at the home's average price (the cost of this usage by tiers, divided by this usage), so that the sub-meters add up to the bill. Needs tiers |
| `household_usage_entity` | both | — | A `sensor`, `input_number` or `number` holding it, instead of `household_usage` (its unit, Wh, MWh…, is converted when known); falls back to `household_usage` when it is unavailable, or 0 or less |
| `currency` | both | Home Assistant's | Currency code, e.g. `EUR`, `CHF` |
| `price_unit` | both | `volume` (`energy` for electricity) | `volume` (price per m³) or `energy` (price per kWh) |
| `conversion_factor` | both | `11.2` | kWh per m³, to price a gas meter counting m³ per kWh (or an energy meter per m³); on your gas bill |
| `conversion_factor_entity` | both | — | A `sensor`, `input_number` or `number` holding the conversion factor (kWh per m³), instead of the fixed `conversion_factor` — e.g. the daily factor GRDF publishes; falls back to `conversion_factor` when it is unavailable |
| `leak_detection` | both | `true` for water, `false` for gas | Night leak detection |
| `leak_start` / `leak_end` | both | `01:00` / `05:00` | Night window, a continuous flow through it being a leak; it may cross midnight (`23:00` → `06:00`) |
| `leak_threshold` | both | `2` (water) / `0.05` (gas) | Lowest use per hour counted as flowing: L/h for water, the sensor's unit per hour for gas |
| `continuous_hours` | both | `8` | Water: hours in a row of flow, at any time of day, that raise the *Continuous flow* alert |
| `continuous_threshold` | both | `6` | Water: lowest use per hour (L/h) counted as flowing for `continuous_hours` |
| `abnormal_ratio` | both | `2` | Water: today's use so far at this many times the usual by the same time (and 50 L more at least) raises the *Unusual use* warning; `0` turns it off |
| `daily_limit` | both | — | Today's consumption above this (sensor's unit) shows "High usage"; the electricity meter pulses red |
| `flow_entity` | both | — | Flow sensor (L/min, m³/h…), or a power sensor (W) for electricity: shown live, and drives the animation |
| `leak_entity` | both | — | Leak or moisture `binary_sensor`: its `on` state raises the leak alert |
| `valve_entity` | both | — | Shut-off valve: a `valve` entity, or a `switch` / `input_boolean` driving a motorised valve (`on` = open). Shown as an open / close button next to the flow, red while open during a suspected leak; not pressable while it moves or is unavailable |
| `statistic_id` | both | The entity's (Veolia Compteur, Veolia Eau France, Suez Water, SEDIF, Agur, Eaux de Marseille, Veolia Water: the statistic the integration imports) | Long-term statistic to read instead of the sensor's, e.g. one imported by Suez Water or a Gazpar integration (in a unit of the same kind as the sensor's: volume or energy) |
| `today_entity`, `week_entity`, `month_entity`, `year_entity` | both | Found on their own | utility_meter helpers giving the live value of each period |
| `zoom` | mini | `true` | Detail button at the top right of the mini card: it shows the full card's content (with the same options) and switches back to the compact view; a click outside the card also brings the compact view back. `false` removes the button |
| `language` | both | Auto | Force language: `fr`, `en`, `de`, `es`, `sr`, `sr-Latn`, `it`, `nl`, `pt`, `pl`, `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv` or `el` (auto-detects from HA settings) |

## Screenshots

All screenshots are rendered by the repository itself with mock meters (see [Development](#development)).

### Animations

The drawn meter animates to match what it is doing and settles back to a still picture once nothing flows. Each state plays its own animation, and every one of them honours `prefers-reduced-motion`.

While water flows (the flow sensor reads more than 0, or the current hour of the statistics used water), the red star wheel of the water meter spins and water ripples along the pipe:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/water-flowing.gif" alt="water flowing animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/water-flowing-dark.gif" alt="water flowing animation dark" width="400"> |

While gas is burning, the last digit of the gas meter rolls over and its flame flickers in orange:

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/gas-flowing.gif" alt="gas flowing animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/gas-flowing-light.gif" alt="gas flowing animation light" width="400"> |

On a suspected leak, drops fall from the pipe joint into a growing puddle, a red ring pulses around the meter and the alert icon pulses:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/water-leak.gif" alt="leak animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/water-leak-dark.gif" alt="leak animation dark" width="400"> |

While power is being drawn, each electricity drawing has its own animation. The `digital` meter: the mains LED blinks and the live power bar breathes. The `disc` (Ferraris) meter: the aluminium disc spins. The `submeter` on its wire: the current runs along the wire and the power LED pulses. Above the `daily_limit` the meter pulses red.

| Digital (dark) | Disc (light) |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/electricity-digital.gif" alt="electricity digital meter animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/electricity-disc.gif" alt="electricity disc meter animation" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/electricity-digital-light.gif" alt="electricity digital meter animation light" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/electricity-disc-dark.gif" alt="electricity disc meter animation dark" width="400"> |

| Sub-meter (dark) | High usage (light) |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/electricity-submeter.gif" alt="electricity sub-meter animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/electricity-high.gif" alt="electricity high usage animation" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/electricity-submeter-light.gif" alt="electricity sub-meter animation light" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/electricity-high-dark.gif" alt="electricity high usage animation dark" width="400"> |

### Utility Meter Card

Water meter with a flow sensor and a price entity: index, the four periods with their cost and comparison, the week chart (each bar in front of the same day of last week, the dashed line is the average), the night section folded:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card.png" alt="water card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-dark.png" alt="water card dark" width="400"> |

Gas meter counting m³ priced per kWh, on the Year tab (this year's months in front of last year's):

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-gas.png" alt="gas card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-gas-light.png" alt="gas card light" width="400"> |

Electricity meter priced per kWh, drawn as a digital smart meter with the live power next to the index:

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-electricity.png" alt="electricity card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-electricity-light.png" alt="electricity card light" width="400"> |

Leak: water kept flowing every hour of last night. The alert banner and the red status pill appear, the night hours are red in the Day chart, and the night section unfolds with the window, the threshold, last night's lowest hour and the leak sensor:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-leak.png" alt="leak card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-leak-dark.png" alt="leak card dark" width="400"> |

By day: a toilet has kept running since 06:00. Every hour since has used water, so the *Continuous flow* alert is up, and today's use is three times the usual by this time:

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-running.png" alt="continuous flow card dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-running-light.png" alt="continuous flow card" width="400"> |

A click on a bar opens its details at the top of the card; the Month tab with the consumption section folded:

| Bar details (dark) | Month (light) |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-popup.png" alt="bar details popup" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-month.png" alt="month chart" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-popup-light.png" alt="bar details popup light" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-month-dark.png" alt="month chart dark" width="400"> |

### Utility Meter Mini Card

Index in the subtitle, today and this month (with their cost, or the comparison without a price), the days of this week, the flow and the leak alert:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card.png" alt="mini card" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-dark.png" alt="mini card dark" width="380"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-gas-light.png" alt="gas mini card light" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-gas.png" alt="gas mini card" width="380"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-electricity-light.png" alt="electricity mini card light" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-electricity.png" alt="electricity mini card" width="380"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-leak.png" alt="leak mini card" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-leak-dark.png" alt="leak mini card dark" width="380"> |

The detail button (top right) switches the mini card to the full card's content:

| Dark | Light |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-zoom.png" alt="mini card detail view" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-zoom-light.png" alt="mini card detail view light" width="400"> |

### Narrow cards

The full card at 238 px (the tiles take one column, the picture shrinks) and the mini card at 170 px (the status pill keeps its dot, the chart gives way):

| Full card | Mini card |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-narrow.png" alt="narrow card" width="240"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-narrow.png" alt="narrow mini card" width="180"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-narrow-dark.png" alt="narrow card dark" width="240"> | <img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-narrow-light.png" alt="narrow mini card light" width="180"> |

## How it works

### Statistics

The card asks Home Assistant for the long-term statistics of the meter (`recorder/statistics_during_period`, the `change` of each period): hourly from two days back (today, yesterday and last night) and daily from the 1st of January of last year (the weeks, months and years and the previous ones), or over two times 365 days with `period_mode: rolling`. The statistics come in the sensor's unit (an imported statistic kept in another unit of the same kind is converted by Home Assistant). Home Assistant compiles them once an hour, so the card asks again a minute into each hour and every 10 minutes (imported statistics come at any time), the daily ones at most once an hour; cards showing the same meter share the answer. Days and weeks follow the browser's time zone (the server's daily rows are placed on the browser's days) and Home Assistant's first day of the week (the language's when set to automatic).

A utility_meter helper fed by the meter (its `source` attribute) gives the live value of its period instead of the statistics; without statistics, its `last_period` attribute is the comparison. A weekly helper starts on Monday, so it is only picked on its own when the week does too (`week_entity` picks it anyway).

With `period_mode: rolling`, the week, the month and the year become the last 7, 30 and 365 days, today included, against the same number of days before. Their charts show a bar per day, or twelve bars of 30 or 31 days for the 365 days. A utility_meter helper counts from the start of its calendar period, so `week_entity`, `month_entity`, `year_entity` and the helpers found on their own are not used in this mode: the values come from the long-term statistics. The daily one still gives today.

### Comparison

Each period so far is compared with the previous one **up to the same point**: today until 14:30 against yesterday until 14:30, this week on Thursday at 14:30 against last week until Thursday at 14:30, this month on the 12th against the same time elapsed last month (never past its end: 31 March against all of February), this year against last year. A whole previous period would always look higher early in the period. "So far" means as far as the statistics go: the last compiled hour, or the last day of an import that comes a day or two late (Suez, Gazpar), and the previous period is cut at the same point; a live utility_meter value is compared up to now. When the history starts after the previous period did, there is no comparison: two months of data are not a year. The same goes for days without any statistics in either period, as soon as they are more than one in a hundred: one missing day hides the percentage of a week or a month, not the one of a whole year. A day at 0 is a reading, not a missing day. An outage of Home Assistant leaves no gap when the meter kept counting: the first day after it holds the use of the days before, as long as they are all in the same period. This is not known of an integration that adds up a power sensor itself, nor of an imported statistic. A source read every few days (once a week) is compared when both periods hold as many readings.

### Leak detection

A small leak (a running toilet, a dripping tap, a broken pipe) keeps the meter turning all night, while a household uses no water for hours. The card looks at the last night window that ended (01:00 – 05:00 by default): when **every hour** of it used at least the threshold (2 L/h by default), it raises the alert, with last night's lowest hour. Widen the window or raise the threshold if a night appliance (a water softener regeneration, an irrigation program) runs in it. The alert stays until the next night window ends without a continuous flow. While the night is not in the statistics yet (hourly statistics not compiled, an import a day late, daily values only), there is no verdict.

By day, a household's use stops for an hour every few hours, a leak never does: when the last **8 complete hours** (`continuous_hours`) each used at least **6 L** (`continuous_threshold`), the *Continuous flow* alert comes up with the hour it started. And today's use so far (the same total as the *Today* tile) is compared with the same time of the 7 days before: at **twice** the usual (`abnormal_ratio`) and 50 L more at least, an *Unusual use* warning says by how much (checked from 03:00, with at least 3 of those days in the statistics). A long garden watering or a filled pool can raise them: raise `continuous_hours` or `abnormal_ratio` if that is normal at home.

The card can only show the alert while it is on screen: for a notification, use an automation on the same statistics or on a utility_meter helper, or on your leak sensor.

### Cost

`price` (or `price_entity`) is per m³ by default — liters are converted — and per kWh with `price_unit: energy`. An electricity meter counts kWh and is priced per kWh by default. A gas meter counting m³ is converted to kWh with `conversion_factor` (the kWh per m³ on your gas bill, about 11.2 in France) or `conversion_factor_entity` (a live sensor, such as the daily factor GRDF publishes); an energy meter priced per m³ is converted the other way. Only the consumption is priced: no subscription or fixed part.

**Price tiers** (`price_tiers`, or the `tiers` attribute of `price_tiers_entity`, which `price_tiers` comes before) price each unit at the tier the month's consumption has reached, as a bill does: with the example above, 200 kWh cost 120 × 29.85 + 80 × 36.45 = 6498. The limits are in the billed quantity (kWh, m³…), and the total starts again from zero each month, on `billing_day`. A period is priced from the statistics: the day or the week at the tier they reached, the month with `billing_day: 1` on the whole scale, the year as the sum of its months, an hour of the Day chart after the hours before it, so that the bars of the chart add up to the period. Without statistics (or with a live helper alone) there is no cost rather than a wrong one. `price_tiers` is YAML only; `price_tiers_entity`, `billing_day`, `household_usage` and `household_usage_entity` are in the editor.

**A meter on a part of the home** (a socket, an appliance) does not know the home's total, so its own use would always sit in the first tier. `household_usage` (or `household_usage_entity`) gives the monthly consumption of the whole home: the cost of that usage by tiers divided by that usage is the home's average price, and everything the meter counts is priced at it, so that the sub-meters add up to the bill.

## Development

```bash
npm install
npm run build        # bundles src/utility-meter-card.js into dist/utility-meter-card.js, translations split into dist/utility-meter-card.i18n.<lang>.js
npm run check        # builds and checks the card (run in CI)
npm test             # unit tests (TZ=UTC, fixed clock)
npm run screenshots  # renders the cards (and one GIF per animated state, needs ffmpeg) with mock data into screenshots/
```

The source is split into ES modules under `src/` (entry `src/index.js`); `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs it from. The screenshots are rendered on a fixed clock with mock meters and statistics (`scripts/mock-states.mjs`), and a capture is rewritten only when one of its pixels changed; the **Screenshots** workflow renders them on every pull request and commits them to the pull request's branch.

### Releasing

1. Bump `version` in `package.json` (and `npm install` to update `package-lock.json`)
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-utility-meter-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog section as notes, and attaches `utility-meter-card.js` and its translation files

## Translations

The cards auto-detect the language from your Home Assistant settings. Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (European; also used for `pt-BR`) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-utility-meter-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>

### Delayed statistics and a second meter (#44, #45)

```yaml
type: custom:utility-meter-card
entity: sensor.ecojoko_energy
reference_id: "linky:00000000000000"
primary_name: Ecojoko
reference_name: Enedis
last_complete: true
```

Both cards can show the latest complete day instead of today with `last_complete`. This requires hourly changes for every hour of that day, including on clock changes. The card looks back up to 15 complete days. Set `reference_id` for a signed primary minus reference difference over the last seven closed days, or the latest complete common day with `last_complete`. The chart follows the selected comparison period. Energy comparisons always use kWh, even if the primary sensor reports Wh. For example, 3380 Wh against 11.735 kWh gives −8.355 kWh (−71.2%). Recorder must provide compatible unit metadata and hourly changes for both statistics. If the units cannot be verified, comparison is unavailable. Missing hours break both curves and stay out of both totals. An imported statistic with a single reading a day (always at the same hour) is compared by whole days, with the coverage in days: a day counts when the reading is there and the other meter has all its hours. A zero reference leaves the percentage blank. Remove the reference to restore the usual history.

### Two meters today, hour by hour (#71)

With two meters that both have hourly statistics, `reference_period: today_common` compares the day under way instead of whole days: from midnight to the last finished hour **both** meters have. At 14:30, with one meter filled up to 14:00 and the other up to noon, midnight to noon is compared, so a late import is never taken for a difference in consumption.

```yaml
type: custom:utility-meter-card
entity: sensor.ecojoko_energy
reference_id: "linky:00000000000000"
primary_name: Ecojoko
reference_name: Enedis
reference_period: today_common
```

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-today-common-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-today-common.png" alt="two meters over the hours of today they share" width="400"></picture> <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-today-common-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/mini-card-today-common.png" alt="the same on the mini card" width="340"></picture>

- An hour missing on one side is left out of both totals: the card says **11 of 12 h**, and names the missing hour and its meter. An hour at 0 kWh counts.
- The gap keeps its sign, in kWh and in percent. A zero reference leaves the percentage blank.
- A meter with a single reading a day has no hours to compare: whole days stay the rule, as without the option.
- It takes the place of `last_complete` for the comparison only: the consumption shown stays the one `last_complete` chooses.

### The biggest gaps between two meters (#80)

A gap of +1.2 kWh in the morning and one of −1.2 kWh in the evening make a perfect total. `top_gaps` lists the hours where the two meters differ the most (the days, when one of them has a single reading a day), with both values and the signed gap:

```yaml
type: custom:utility-meter-card
entity: sensor.ecojoko_energy
reference_id: "linky:00000000000000"
reference_period: today_common
top_gaps: 3
gap_threshold: 0.5
gap_threshold_percent: 10
```

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-gaps-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-gaps.png" alt="the biggest gaps between two meters" width="400"></picture>

- Only the complete intervals both meters have are read, those of the comparison shown above the list.
- With both limits, a gap is marked when it reaches both, whatever its sign: 100 % of a few Wh is not.
- A reference at zero keeps its gap in kWh and has no percentage, so it never reaches a limit in percent. With `gap_zero_reference: true`, `gap_threshold` alone marks it: 6 kWh against a true 0 kWh. An hour without data is never taken for a zero.

### A replaced meter (#84)

When the meter, or the source of its statistics, changes on the way, `previous` reads the old one up to the change and the card's own from there on, in the tiles, the chart and the comparison:

```yaml
type: custom:utility-meter-card
entity: sensor.home_energy
reference_id: "linky:00000000000000"
reference_period: month          # the whole days both meters have this month
previous:
  entity: sensor.old_home_energy # a sensor or a statistic
  until: 2026-12-15              # the first day of the new source
```

- The day of the change counts once: from the new source, or from the old one when the new one has nothing for it. Choose the first day the new source covers as a whole.
- A day of the last two months both sources counted more than 1 % apart is listed on the full card, with both values and the source that is kept.
- A missing day stays a gap, never a zero. Days of 23 or 25 hours count as whole days when all their hours are there.
- It only reads: both histories stay as they are. An old source that cannot be read in the same unit is left out, without its line on the card.

### The last twelve months (#81)

With `year_chart: last_12_months`, the Year tab becomes **12 months**: a bar for each calendar month up to the current one, in Home Assistant's time zone, beside the same month a year before. In January, February to December of last year stay on screen.

```yaml
type: custom:utility-meter-card
entity: sensor.water_meter
chart_period: year
year_chart: last_12_months
```

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-12-months-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-utility-meter-card/main/screenshots/card-12-months.png" alt="the last twelve calendar months" width="400"></picture>

The current month is hatched and left out of the average. A month without statistics is a dashed box, a month at 0 has no bar. The tile of the year does not change.
