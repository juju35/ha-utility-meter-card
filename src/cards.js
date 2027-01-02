// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------
import { METERS, meterScene } from "./scene-meter.js";
import { bannerScene, fitScene, markAt } from "./scene-banner.js";
import { DEFAULT_COLLAPSED, DEFAULT_LEAK, DEFAULT_WATCH, HOUR, ICONS, MIN_REFETCH_MS, PERIODS, REFETCH_MS, ROLLING_DAYS, TYPES } from "./core.js";
import { dayKey, joinMonths, joinSources, previousSource, sourceConflicts } from "./source-change.js";
import { ART_STYLE, BANNER_STYLE, ENERGY_KWH, VOLUME_L, addDays, atMinutes, biggestGaps, chartSlots, commonToday, compareMeters, convert, digitsOf, electricArt, esc, firstWeekday, fmtAmount, fmtMoney, fmtNum, fmtPct, gasArt, indexDigits, intlLocale, isEnergy, isMetricVolume, flowRun, isOutside, leakThreshold, listMeters, meterType, monthSlots, nightCheck, usualCheck, normUnit, num, parseTime, periodValues, sharedWS, startOfDay, startOfMonth, startOfYear, statRows, svgIcon, t, umIsNight, utilityMeters, valid, dailyOnly, IMPORTED, importedSiblings, importedStatistic, watchOutside, waterArt, billingDay, costRows, intervalCost, normTiers, periodStart, tierCost, tierPriceAt, oneADay, wholeDays } from "./helpers.js";
import { BASE_STYLE, DIALOG_STYLE, FULL_STYLE, MINI_STYLE, umMorph } from "./styles.js";

export let _umUid = 0;

export class UtilityMeterCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._html = "";
    this._statsVersion = 0;
    // Keeps the ids of each card's drawings apart on a page with several cards.
    this._uid = `-${++_umUid}`;
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    // No rewrite of the card between the press and the release: Home Assistant updates the card several times a
    // second, and a rewrite under the pointer replaces the element pressed, so that the click lands on the card itself
    // and does nothing. The pending render is done once released (after the click). The focus is only kept across
    // rewrites for the keyboard: put back after a mouse click or a tap, it would draw the focus ring.
    this.shadowRoot.addEventListener("pointerdown", () => {
      this._byPointer = true;
      this._pressing = true;
      window.addEventListener("pointerup", this._onPressEnd, true);
      window.addEventListener("pointercancel", this._onPressEnd, true);
    });
    this._onPressEnd = () => {
      window.removeEventListener("pointerup", this._onPressEnd, true);
      window.removeEventListener("pointercancel", this._onPressEnd, true);
      setTimeout(() => {
        this._pressing = false;
        if (this._dirty) this._update();
      }, 0);
    };
    // Enter / Space on an element with the button role acts as a click, as on a <button>.
    this.shadowRoot.addEventListener("keydown", (ev) => {
      this._byPointer = false;
      if ((ev.key !== "Enter" && ev.key !== " ") || ev.target?.getAttribute?.("role") !== "button") return;
      ev.preventDefault();
      ev.target.click();
    });
    this._onKey = (ev) => {
      if (ev.key !== "Escape" || !this._popup) return;
      ev.stopPropagation();
      this._closePopup();
    };
  }

  static getConfigElement() {
    return document.createElement("utility-meter-card-editor");
  }

  static getStubConfig(hass) {
    const m = listMeters(hass)[0];
    return m ? { entity: m.entity_id } : {};
  }

  getCardSize() {
    return 7;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = { ...config };
    this.toggleAttribute?.("hide-title", config.show_title === false);
    this.toggleAttribute?.("hide-subtitle", config.show_subtitle === false);
    this._chart = null;
    this._popup = null;
    this._html = "";
    this._lastDeps = null;
    this._maybeFetch();
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._maybeFetch();
    const deps = this._deps();
    const prev = this._lastDeps;
    if (deps && prev && deps.length === prev.length && deps.every((d, i) => d === prev[i])) return;
    this._lastDeps = deps;
    this._update();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    // A click elsewhere on the page folds the sections back to their defaults and closes the popup.
    this._onOutside ??= (ev) => {
      if ((!this._toggled?.size && !this._popup) || !isOutside(this, ev)) return;
      this._toggled = new Map();
      if (this._popup) this._closePopup();
      else this._update();
    };
    (this._outside ??= watchOutside(this, (ev) => this._onOutside(ev))).on();
    // A new width (or the web font loaded): the status pill is fitted again, in the next frame.
    if (typeof ResizeObserver === "function") {
      this._resize ??= new ResizeObserver((entries) => {
        // The exact width: a CSS breakpoint crossed by a fraction of a pixel changes the header too.
        const w = entries.at(-1).contentRect.width;
        if (w === this._fitWidth) return;
        this._fitWidth = w;
        cancelAnimationFrame(this._fitFrame);
        this._fitFrame = requestAnimationFrame(() => this._fitPill());
      });
      this._resize.observe(this);
    }
    document.fonts?.ready?.then(() => this._fitPill());
    // Back on the page after leaving it: rendered again in its default state.
    if (this._hass && this._config) this._update();
    if (this._popup) window.addEventListener("keydown", this._onKey);
    // Statistics are fetched again every 10 minutes, and the periods move at midnight.
    clearInterval(this._tick);
    this._tick = setInterval(() => {
      if (this._hass) this.hass = this._hass;
    }, 60000);
  }

  // A pill on a line of its own leaves it for a moment to be measured: the card keeps the height it had before the
  // drawing meanwhile, or a page scrolled to its end would move up.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    this._measurePill();
    if (!style) return;
    style.minHeight = "";
    this._fitHeight = this.offsetHeight;
  }

  // The status pill goes right after the title only when the whole title and the pill's whole label fit on that row;
  // otherwise it takes a line of its own under the subtitle (.titles.below, the subtitle cut to one line). In the
  // banner (where that line may run over the picture), when the titles still run below the top of the ground strip or
  // out of the banner, and in the classic header when the label does not fit even alone, the pill keeps its dot alone,
  // beside the title (.titles.dotonly). Measured in fractional pixels.
  _measurePill() {
    // Home Assistant's <ha-card> (a Lit element) lays its content out at its first update, a microtask after it is
    // connected: measured before, everything is 0 px wide and the pill lands on the wrong line. Fitted then.
    const haCard = this.shadowRoot?.querySelector?.("ha-card");
    if (haCard && haCard.hasUpdated === false) {
      this._pillWait ??= (haCard.updateComplete?.then ? haCard.updateComplete : new Promise((r) => requestAnimationFrame(r))).then(() => {
        this._pillWait = null;
        this._fitPill();
      });
      return;
    }
    for (const t of this.shadowRoot?.querySelectorAll?.(".titles") || []) {
      const row = t.querySelector(".trow");
      const chips = row ? [...row.querySelectorAll(":scope > .chip")] : [];
      if (!chips.length || !row.getBoundingClientRect) continue;
      t.classList.remove("below", "dotonly");
      const name = row.querySelector(":scope > .name");
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const widths = chips.map((c) => c.getBoundingClientRect().width);
      let need = -gap;
      if (name && getComputedStyle(name).display !== "none") {
        name.style.flex = "none";
        need = name.getBoundingClientRect().width;
        name.style.flex = "";
      }
      for (const w of widths) need += gap + w;
      const room = row.getBoundingClientRect().width + 0.01;
      if (need <= room) continue;
      t.classList.add("below");
      const banner = t.closest(".banner");
      const cut = !banner && widths.some((w) => w > room);
      let out = false;
      if (banner) {
        const b = banner.getBoundingClientRect();
        const floor = b.bottom - 10 + 0.5;
        out = [...t.querySelectorAll(".name, .sub, .chip")].some((e) => {
          const r = e.getBoundingClientRect();
          return r.height && (r.bottom > floor || r.top < b.top - 0.5 || r.right > b.right + 0.5);
        });
      }
      if (cut || out) t.classList.replace("below", "dotonly");
    }
    fitScene(this.shadowRoot, ".htext :is(.name, .sub, .chip)", 0.45);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._tick = null;
    this._resize?.disconnect();
    this._fitWidth = null;
    this._outside?.off();
    this._pressing = false;
    window.removeEventListener("pointerup", this._onPressEnd, true);
    window.removeEventListener("pointercancel", this._onPressEnd, true);
    // Left (another dashboard view, a conditional card hidden): back to the defaults, so that the card does not come
    // back unfolded or with its popup open.
    this._toggled = new Map();
    this._popup = null;
    window.removeEventListener("keydown", this._onKey);
  }

  _t(key, vars) {
    return t(this._hass, this._config, key, vars);
  }

  _locale() {
    return intlLocale(this._hass, this._config);
  }

  _s(id) {
    return id ? this._hass?.states[id] : undefined;
  }

  // The meter shown: the configured entity, else the first water or gas meter.
  _entity() {
    return this._config?.entity || listMeters(this._hass)[0]?.entity_id;
  }

  _statId() {
    return this._config?.statistic_id || this._imported?.stat || this._entity();
  }

  // The meter's name in a comparison: the statistic read, or the sensor's name when the card found that statistic itself.
  _primaryName() {
    return this._config.primary_name || (this._imported?.stat ? this._s(this._entity())?.attributes?.friendly_name : null) || this._statId();
  }

  // A meter of an integration that imports its readings (IMPORTED): its sibling sensors by translation key, worked out
  // again only when the entity registry changes.
  _importedSib() {
    const h = this._hass;
    const entity = this._entity();
    const reg = h?.entities;
    if (this._sibKey?.reg !== reg || this._sibKey?.entity !== entity) this._sibKey = { reg, entity, sib: importedSiblings(h, entity) };
    return this._sibKey.sib;
  }

  // The index: hidden by default, and dashes on the drawn meter, for an integration with no index sensor (Suez Water).
  _noIndex() {
    const sib = this._importedSib();
    return !!sib && IMPORTED[sib.platform].index === false;
  }

  _showIndex() {
    return this._config.show_index ?? !this._noIndex();
  }

  _indexValue(m) {
    return this._noIndex() ? null : num(m.st);
  }

  // The sibling sensor playing a role (price, overdue, date) for this integration, if it has one.
  _importedRole(role) {
    const sib = this._importedSib();
    return sib ? sib.keys[IMPORTED[sib.platform][role]] : undefined;
  }

  // Its statistic dated on the day of use is looked up once per meter, before any statistics are fetched: true while
  // the answer is pending (the sensor's own statistics would show each day on the day the portal published it).
  _importedPending() {
    const h = this._hass;
    const entity = this._entity();
    if (this._config.statistic_id || !this._importedSib()) {
      this._imported = null;
      return false;
    }
    const sib = this._importedSib();
    const device = h.devices?.[h.entities[entity].device_id];
    const name = device?.name;
    const v = this._imported;
    // Known for this meter and device name; after a failed lookup, asked again a minute later.
    if (v?.entity === entity && v.name === name && !(v.retryAt && Date.now() >= v.retryAt)) return v.pending;
    this._imported = { entity, name, pending: !v?.retryAt, stat: null };
    sharedWS(h, { type: "recorder/list_statistic_ids", statistic_type: "sum" })
      .then((list) => ({ stat: importedStatistic(Array.isArray(list) ? list.map((s) => s?.statistic_id || "") : [], sib.platform, device) }), () => null)
      .then((found) => {
        if (this._imported?.entity !== entity || this._imported.name !== name) return;
        // A failed lookup reads the sensor's own statistics meanwhile, rather than nothing.
        // Not there yet (the integration's first synchronization still running): looked up again every 10 minutes.
        this._imported = found
          ? { entity, name, pending: false, stat: found.stat, retryAt: found.stat ? 0 : Date.now() + REFETCH_MS }
          : { entity, name, pending: false, stat: null, retryAt: Date.now() + MIN_REFETCH_MS };
        this._lastDeps = null;
        this._maybeFetch();
        this._update();
      });
    return this._imported.pending;
  }

  _type(st) {
    return meterType(st, this._config.meter_type);
  }

  // `period_mode: rolling`: the days of period `p` (the last 7, 30 or 365), 0 for a calendar period and for the day.
  _rolling() {
    return this._config.period_mode === "rolling";
  }

  // `year_chart: last_12_months`: the Year tab is the twelve months up to the current one.
  _months12(kind = "year") {
    return kind === "year" && this._config.year_chart === "last_12_months";
  }

  _slots(m, kind) {
    return this._months12(kind) ? monthSlots(m.stats.monthly, m.now, this._hass.config?.time_zone) : chartSlots(m.stats, kind, m.now, m.fw, this._rolling());
  }

  _days(p) {
    return (this._rolling() && ROLLING_DAYS[p]) || 0;
  }

  // A string of period `p`: the period's own `key`, or with rolling periods the `<base>_days` one.
  _tp(base, p, key) {
    const d = this._days(p);
    return d ? this._t(`${base}_days`, { d }) : this._t(key);
  }

  _utility() {
    const auto = utilityMeters(this._hass, this._entity());
    // A weekly utility_meter starts on Monday: found on its own only when the week does too.
    if (firstWeekday(this._hass) !== 1) delete auto.week;
    const out = {};
    for (const p of PERIODS) {
      // A helper counts from the start of the calendar week, month or year: never the last days.
      if (this._days(p)) continue;
      const id = this._config[`${p === "day" ? "today" : p}_entity`] || auto[p];
      if (id) out[p] = id;
    }
    return out;
  }

  _deps() {
    const h = this._hass;
    if (!h || !this._config) return null;
    const c = this._config;
    const ids = [this._entity(), c.flow_entity, c.leak_entity, c.valve_entity, c.price_entity, c.price_tiers_entity, c.household_usage_entity, c.conversion_factor_entity, ...["price", "overdue", "date"].map((r) => this._importedRole(r)), ...Object.values(this._utility())];
    return [h.language, h.locale, h.themes?.darkMode, h.config?.currency, this._statsVersion, startOfDay(Date.now()), ...ids.map((id) => h.states[id])];
  }

  // Long-term statistics: hourly from two days back (today, yesterday, last night) and daily from the 1st of January of
  // last year (week, month and year so far, the previous ones, the chart; two times 365 days with rolling periods), in
  // the sensor's unit. Home Assistant compiles
  // them once an hour, so they are fetched at once for a new meter, again a minute into each hour and every 10 minutes
  // (imported statistics come at any time); the daily ones at most once an hour. A failed fetch is retried a minute later.
  _maybeFetch() {
    const h = this._hass;
    const id = this._config && this._statId();
    if (!h || !id || typeof h.callWS !== "function" || this._importedPending()) return;
    const unit = normUnit(h.states[this._entity()]?.attributes?.unit_of_measurement);
    const key = [id, unit, this._config.reference_id, !!this._config.last_complete, this._rolling(), this._months12(), h.config?.time_zone, this._byMonth(), ...Object.values(previousSource(this._config) || {})].join("|");
    if (this._fetching === key) return;
    const now = Date.now();
    if (this._statKey !== key || !this._stats) return this._fetchStats(key, id, unit, now, true);
    const at = this._fetchedAt;
    const due =
      now - at >= REFETCH_MS ||
      (Math.floor(now / HOUR) !== Math.floor(at / HOUR) && now % HOUR >= MIN_REFETCH_MS) ||
      (this._stats.error && now - at >= MIN_REFETCH_MS);
    if (!due) return;
    const daily = this._stats.error || startOfDay(now) !== startOfDay(this._dailyAt) || now - this._dailyAt >= HOUR;
    this._fetchStats(key, id, unit, now, daily);
  }

  async _fetchStats(key, id, unit, now, withDaily) {
    this._fetching = key;
    if (this._statKey !== key) this._stats = null;
    this._statKey = key;
    this._fetchedAt = now;
    const c = this._config;
    const ref = c.reference_id;
    const extended = ref || c.last_complete;
    // Eight days of hours only for a water meter watched for leaks (the usual use of the 7 days before), two otherwise.
    const watched = (c.leak_detection ?? true) && meterType(this._hass.states[this._entity()], c.meter_type) === "water";
    const cls = unit in VOLUME_L ? "volume" : unit in ENERGY_KWH ? "energy" : null;
    // Whole hours, so that cards showing the same meter send the same message and share its answer.
    const end = new Date((Math.floor(now / HOUR) + 2) * HOUR).toISOString();
    const get = async (period, start) => {
      const msg = { type: "recorder/statistics_during_period", start_time: new Date(start).toISOString(), end_time: end, statistic_ids: period === "hour" && ref && ref !== id ? [id, ref] : [id], period, types: ["change"] };
      // The reading of a sensor's own statistics tells whether a day after an outage counts the days before it. Not the one
      // of a sensor that adds up a power itself: nothing is added while Home Assistant is off.
      if (period === "day" && !id.includes(":") && !["integration", "powercalc"].includes(this._hass.entities?.[id]?.platform)) msg.types.push("state");
      try {
        // In the sensor's unit (an imported statistic may be kept in another unit of the same kind).
        return await sharedWS(this._hass, cls ? { ...msg, units: { [cls]: unit } } : msg);
      } catch (err) {
        if (!cls) throw err;
        if (extended && period === "hour") {
          // A rejected unit conversion must never turn into a raw cross-unit comparison.
          const single = await sharedWS(this._hass, { ...msg, statistic_ids: [id] });
          return { ...single, noComparison: true };
        }
        return sharedWS(this._hass, msg);
      }
    };
    // Recorder may leave an incompatible series untouched despite the requested units.
    const units = cls === "energy" ? ENERGY_KWH : VOLUME_L;
    const compatible = ref && ref !== id && cls
      ? sharedWS(this._hass, { type: "recorder/get_statistics_metadata", statistic_ids: [id, ref] })
          .then((list) => [id, ref].every((key) => {
            const meta = list.find((item) => item.statistic_id === key);
            return Object.hasOwn(units, normUnit(meta?.statistics_unit_of_measurement));
          }))
          .catch(() => false)
      : false;
    // The old source of a replaced meter: asked apart, and left out when it cannot be read in the same unit.
    const past = previousSource(c);
    const pastRows = async (period, start) => {
      const msg = { type: "recorder/statistics_during_period", start_time: new Date(start).toISOString(), end_time: end, statistic_ids: [past.entity], period, types: ["change"], units: { [cls]: unit } };
      return statRows((await sharedWS(this._hass, msg))?.[past.entity], period === "day");
    };
    const before = async (from) => {
      if (!past || !cls) return null;
      try {
        const meta = await sharedWS(this._hass, { type: "recorder/get_statistics_metadata", statistic_ids: [past.entity] });
        if (!Object.hasOwn(units, normUnit(meta?.[0]?.statistics_unit_of_measurement))) return null;
        const [hour, day, month] = await Promise.all([pastRows("hour", from.hour), withDaily ? pastRows("day", from.day) : null, withDaily && this._months12() ? pastRows("month", from.month) : null]);
        return { hour, day, month };
      } catch {
        return null;
      }
    };
    const from = {
      hour: addDays(startOfDay(now), this._byMonth() ? -63 : extended ? -16 : watched ? -(DEFAULT_WATCH.days + 1) : -2),
      day: this._rolling() ? addDays(startOfDay(now), 1 - 2 * ROLLING_DAYS.year) : startOfYear(now, -1),
      month: addDays(startOfMonth(now, -23), 1),
    };
    let stats;
    try {
      const [canCompare, hourly, daily, monthly, old] = await Promise.all([compatible, get("hour", from.hour), withDaily ? get("day", from.day) : null, withDaily && this._months12() ? get("month", from.month) : null, before(from)]);
      stats = { hourly: dailyOnly(statRows(hourly?.[id]), id.includes(":")), daily: withDaily ? statRows(daily?.[id], true) : this._stats?.daily || [] };
      if (this._months12()) stats.monthly = withDaily ? statRows(monthly?.[id]) : this._stats?.monthly || [];
      const zone = dayKey(this._hass.config?.time_zone);
      if (old) {
        stats.hourly = joinSources(dailyOnly(old.hour, past.entity.includes(":")), stats.hourly, past.until, zone);
        if (withDaily) {
          const day = dayKey();
          stats.conflicts = sourceConflicts(old.day, stats.daily, past.until, day, addDays(startOfDay(now), -62), startOfDay(now));
          stats.daily = joinSources(old.day, stats.daily, past.until, day);
          if (stats.monthly) stats.monthly = joinMonths(old.month, stats.monthly, stats.daily, past.until);
        } else stats.conflicts = this._stats?.conflicts;
        stats.past = past.until;
      }
      if (extended) {
        const current = statRows(hourly?.[id]);
        const main = old ? joinSources(old.hour, current, past.until, zone) : current;
        const other = canCompare && !hourly?.noComparison ? statRows(hourly?.[ref]) : [];
        // Daily readings kept in the hourly table: an hour against a whole day would compare nothing (#45).
        const daily = { main: oneADay(current, id) || !!old && oneADay(old.hour, past.entity), other: oneADay(other, ref) };
        stats.common = this._commonDays(stats.hourly, main, other, now, unit, daily);
      }
      if (withDaily) this._dailyAt = now;
    } catch (err) {
      stats = { hourly: [], daily: [], error: String(err?.message || err) };
    }
    if (this._fetching === key) this._fetching = null;
    if (this._statKey !== key) return;
    this._stats = stats;
    this._statsVersion++;
    this._lastDeps = null;
    this._update();
  }

  // Group the same absolute Recorder hours in the Home Assistant time zone.
  // Consecutive date changes delimit complete days, including 23/25-hour days.
  // As soon as one of the two meters has a single reading a day, whole days are compared.
  _commonDays(rows, main, other, now, unit, daily) {
    const timeZone = this._hass.config?.time_zone;
    const day = new Intl.DateTimeFormat("en-CA", { timeZone, month: "2-digit", day: "2-digit", year: "numeric" });
    const dates = new Intl.DateTimeFormat(this._locale(), { timeZone, day: "numeric", month: "short" });
    const hours = [];
    const edges = [];
    for (let h = Math.floor(now / HOUR) - (this._byMonth() ? 63 : 16) * 24; h <= Math.floor(now / HOUR); h++) {
      const ms = h * HOUR;
      if (day.format(ms) !== day.format(ms - HOUR)) edges.push(hours.length);
      hours.push(ms);
    }
    const a = { rows, unit };
    // Keep the main meter's day in its own unit. compareMeters converts a to b's unit.
    const target = Object.hasOwn(ENERGY_KWH, unit) ? "kWh" : unit;
    const b = { rows: other.map((r) => ({ ...r, v: convert(r.v, unit, target) })), unit: target };
    const byDay = daily.main || daily.other;
    const bounds = edges.map((i) => hours[i]);
    const [dayA, dayB] = byDay ? [wholeDays({ rows: main, unit }, bounds, daily.main, now), wholeDays(b, bounds, daily.other, now)] : [a, b];
    const recent = edges.slice(-16);
    const days = recent.slice(1).map((end, i) => {
      const grid = hours.slice(recent[i], end + 1);
      const single = compareMeters(a, a, grid, now);
      const pair = compareMeters(dayA, dayB, byDay ? [grid[0], grid.at(-1)] : grid, now);
      // The browser's day the daily rows of this day fall in (see statRows), for its cost.
      const from = startOfDay((grid[0] + grid.at(-1)) / 2);
      return { label: dates.format(grid[0]), single, pair, from, to: addDays(from, 1) };
    });
    const last = days.filter((d) => d.single && !d.single.partial).at(-1);
    const latest = days.filter((d) => d.pair && !d.pair.partial).at(-1);
    const week = days.slice(-7);
    const sum = compareMeters(dayA, dayB, byDay ? bounds.slice(-8) : hours.slice(edges.at(-8), edges.at(-1) + 1), now);
    const today = byDay ? null : commonToday(a, b, hours.slice(edges.at(-1)), now);
    return { last, latest, week, sum, today, month: this._byMonth() ? this._commonMonth(byDay ? { rows: main, unit } : a, b, bounds, daily, now) : null, byDay, incomplete: days.at(-1)?.single?.partial };
  }

  // #84: the month of the last day over, by the whole days both meters have.
  _commonMonth(a, b, bounds, daily, now) {
    const timeZone = this._hass.config?.time_zone;
    const month = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit" });
    const days = bounds.slice(0, -1);
    const wanted = month.format(days.at(-1));
    const starts = bounds.slice(days.findIndex((d) => month.format(d) === wanted));
    const result = compareMeters(wholeDays(a, starts, daily.main, now), wholeDays(b, starts, daily.other, now), starts, now);
    return result && { ...result, label: new Intl.DateTimeFormat(this._locale(), { timeZone, month: "long", year: "numeric" }).format(days.at(-1)) };
  }

  _byMonth() {
    return this._config.reference_period === "month" && !!this._config.reference_id;
  }

  // The old source of a replaced meter: until when it is read, and the days the two sources tell differently.
  _sourceNote(m) {
    const { past, conflicts = [] } = m.stats || {};
    if (!past) return "";
    const loc = this._locale();
    const unit = esc(m.unit);
    const date = (ms) => new Date(ms).toLocaleDateString(loc, { day: "numeric", month: "short" });
    const rows = conflicts.slice(0, 3).map(
      (d) => `<div class="gap-row over"><span class="when">${esc(date(d.s))} · ${esc(this._t("sources_differ"))}</span><span class="pair">${fmtNum(d.before, loc, 3)} / ${fmtNum(d.after, loc, 3)} ${unit}</span><b>${esc(this._t(d.kept === "after" ? "new_kept" : "old_kept"))}</b></div>`,
    );
    return `<div class="gaps src"><div class="k">${esc(this._t("old_until", { date: date(new Date(`${past}T00:00:00`).getTime()) }))}</div>${rows.join("")}${conflicts.length > 3 ? `<div class="k">+ ${conflicts.length - 3}</div>` : ""}</div>`;
  }

  _comparison(m, mini = false) {
    const c = this._config;
    const data = m.stats?.common;
    if (this._byToday(data)) return this._todayComparison(data.today, mini);
    const monthly = this._byMonth();
    const byDay = monthly || data?.byDay;
    const result = monthly ? data?.month : c.last_complete ? data?.latest?.pair : data?.sum;
    if (!result) return `<div class="ms">${esc(this._t("no_overlap"))}</div>`;
    const signed = (v, n) => (v > 0 ? "+" : "") + fmtNum(v, this._locale(), n);
    const name = esc(this._primaryName());
    const ref = esc(c.reference_name || c.reference_id);
    const end = new Date(result.end).toLocaleString(this._locale(), { timeZone: this._hass.config?.time_zone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const period = monthly ? result.label : c.last_complete ? data.latest.label : data.week[0].label + " → " + end;
    const delta = signed(result.delta, 3) + " " + esc(result.unit) + (result.percent == null ? "" : " (" + signed(result.percent, 1) + " %)");
    const values = mini ? "" : `<div class="tiles"><div class="tile"><div class="k">${name}</div><b>${fmtNum(result.primary, this._locale(), 3)} ${esc(result.unit)}</b></div><div class="tile"><div class="k">${ref} · ${esc(this._t("reference_label"))}</div><b>${fmtNum(result.reference, this._locale(), 3)} ${esc(result.unit)}</b></div></div>`;
    return `<div class="ms" style="overflow-wrap:anywhere">${values}<div class="k">${esc(period)} · ${name} − ${ref}</div><b>${delta}</b>${result.partial ? "<div>" + esc(this._t("partial")) + " · " + result.count + "/" + this._slotCount(result.slots.length, byDay) + "</div>" : ""}${mini ? "" : this._gaps(result, byDay)}</div>`;
  }

  // `top_gaps`: the hours (or the days) where the two meters differ the most, under their comparison. One that reaches the
  // limits is marked, and the limits are told.
  _gaps(result, byDay) {
    const c = this._config;
    const n = Math.min(10, Math.floor(Number(c.top_gaps)));
    if (!(n > 0)) return "";
    const limit = (v) => (v === undefined || v === null || v === "" || !(Number(v) >= 0) ? null : Number(v));
    const amount = limit(c.gap_threshold);
    const percent = limit(c.gap_threshold_percent);
    const gaps = biggestGaps(result.slots, n, { amount, percent, zero: c.gap_zero_reference === true });
    if (!gaps.length) return "";
    const loc = this._locale();
    const unit = esc(result.unit);
    const day = new Intl.DateTimeFormat(loc, { timeZone: this._hass.config?.time_zone, weekday: "short", day: "numeric", month: "short" });
    const signed = (v, digits) => (v > 0 ? "+" : "") + fmtNum(v, loc, digits);
    const today = this._byToday(this._m?.stats?.common);
    const when = (g) => [today ? "" : day.format(g.s), byDay ? "" : this._hourRanges([g])[0]].filter(Boolean).join(" · ");
    const rows = gaps.map(
      (g) =>
        `<div class="gap-row${g.over ? " over" : ""}"><span class="when">${esc(when(g))}</span><span class="pair">${fmtNum(g.primary, loc, 3)} / ${fmtNum(g.reference, loc, 3)} ${unit}</span><b>${signed(g.delta, 3)} ${unit}${
          g.percent === null ? "" : ` · ${signed(g.percent, 1)} %`
        }</b></div>`,
    );
    const limits = [amount === null ? "" : `${fmtNum(amount, loc, 3)} ${unit}`, percent === null ? "" : `${fmtNum(percent, loc, 1)} %`].filter(Boolean).join(" + ");
    return `<div class="gaps"><div class="k">${esc(this._t("biggest_gaps"))}</div>${rows.join("")}${limits && gaps.some((g) => g.over) ? `<div class="gap-key"><i></i>${esc(this._t("gap_over"))} ${limits}</div>` : ""}</div>`;
  }

  // Today's shared hours are asked for; a meter with one reading a day has none, whole days stay the rule.
  _byToday(data) {
    return this._config.reference_period === "today_common" && !!data && !data.byDay;
  }

  // "08:00 – 09:00", hours that follow each other put together, in the Home Assistant time zone.
  _hourRanges(slots) {
    const fmt = new Intl.DateTimeFormat(this._locale(), { timeZone: this._hass.config?.time_zone, hour: "2-digit", minute: "2-digit" });
    const ranges = [];
    for (const { s, e } of slots) {
      if (ranges.at(-1)?.e === s) ranges.at(-1).e = e;
      else ranges.push({ s, e });
    }
    return ranges.map((r) => `${fmt.format(r.s)} – ${fmt.format(r.e)}`);
  }

  _todayComparison(result, mini) {
    const loc = this._locale();
    const title = this._t("today_common");
    if (!result) return `<div class="ms">${esc(`${title} · ${this._t("no_overlap")}`)}</div>`;
    const signed = (v, n) => (v > 0 ? "+" : "") + fmtNum(v, loc, n);
    const name = esc(this._primaryName());
    const ref = esc(this._config.reference_name || this._config.reference_id);
    const unit = esc(result.unit);
    const tile = (label, v) => `<div class="tile"><div class="k">${label}</div><b>${fmtNum(v, loc, 3)} ${unit}</b></div>`;
    const values = mini ? "" : `<div class="tiles">${tile(name, result.primary)}${tile(`${ref} · ${esc(this._t("reference_label"))}`, result.reference)}</div>`;
    const delta = `${signed(result.delta, 3)} ${unit}${result.percent == null ? "" : ` (${signed(result.percent, 1)} %)`}`;
    const pill = `<span class="cover${result.partial ? " part" : ""}">${esc(this._t("hours_of", { n: result.count, total: result.slots.length }))}</span>`;
    const span = esc(this._hourRanges([{ s: result.slots[0].s, e: result.end }])[0]);
    return `<div class="ms today${this._hass.themes?.darkMode ? " dk" : ""}" style="overflow-wrap:anywhere">${values}<div class="k">${esc(title)} ${span}</div><div class="gap"><b>${delta}</b>${pill}</div><div class="k">${name} − ${ref}</div>${mini ? "" : this._gaps(result, false)}</div>`;
  }

  // Two bars an hour; an hour left out is a dashed box, and named under them.
  _todayChart(result) {
    if (!result) return esc(`${this._t("today_common")} · ${this._t("no_overlap")}`);
    const { slots, missing } = result;
    const names = { primary: this._primaryName(), reference: this._config.reference_name || this._config.reference_id };
    const values = slots.flatMap((p) => [p.primary ?? 0, p.reference ?? 0]);
    const top = Math.max(0, ...values);
    const low = Math.min(0, ...values);
    const y = (v) => 4 + (88 * (top - v)) / (top - low || 1);
    const w = 332 / slots.length;
    const bar = (v, x, cls) => `<rect class="${cls}" x="${x.toFixed(2)}" y="${Math.min(y(v), y(0)).toFixed(2)}" width="${(w * 0.4).toFixed(2)}" height="${Math.max(0.6, Math.abs(y(v) - y(0))).toFixed(2)}" rx="1"/>`;
    const bars = slots
      .map((p, i) => {
        const x = 4 + i * w;
        if (p.primary === null) return `<rect class="none" x="${(x + w * 0.06).toFixed(2)}" y="4" width="${(w * 0.88).toFixed(2)}" height="88" rx="2"/>`;
        return bar(p.primary, x + w * 0.08, "pri") + bar(p.reference, x + w * 0.52, "ref");
      })
      .join("");
    const legend = Object.entries(names).map(([key, n]) => `<b><i class="${key === "primary" ? "pri" : "ref"}"></i>${esc(n)}</b>`).join(" · ");
    const notes = Object.entries(missing)
      .filter(([, gone]) => gone.length)
      .map(([key, gone]) => {
        const ranges = this._hourRanges(gone);
        return `<div class="note">${esc(this._t("left_out", { name: names[key], hours: ranges.slice(0, 3).join(", ") + (ranges.length > 3 ? "…" : "") }))}</div>`;
      })
      .join("");
    return `<div class="today${this._hass.themes?.darkMode ? " dk" : ""}" style="overflow-wrap:anywhere">${legend} · ${esc(result.unit)}<svg viewBox="0 0 340 96" aria-hidden="true">${bars}</svg>${esc(this._hourRanges([{ s: slots[0].s, e: result.end }])[0])}${notes}</div>`;
  }

  // "168 h", or "7 days" in the card's language.
  _slotCount(n, days) {
    return days ? esc(new Intl.NumberFormat(this._locale(), { style: "unit", unit: "day", unitDisplay: "short" }).format(n)) : n + " h";
  }

  _comparisonChart(m) {
    const data = m.stats?.common;
    if (this._byToday(data)) return this._todayChart(data.today);
    // Whole days: the last one would be a single point, its week is drawn.
    const single = this._config.last_complete && !data?.byDay;
    const month = this._byMonth() && data?.month?.slots.length > 1 ? data.month : null;
    const result = month || (single ? data?.latest?.pair : data?.sum);
    if (!result) return esc(this._t("no_overlap"));
    const period = month ? month.label : single ? data.latest.label : data.week[0].label + " – " + data.week.at(-1).label;
    const points = result.slots;
    const max = Math.max(0.001, ...points.flatMap((p) => [Math.abs(p.primary), Math.abs(p.reference)]));
    const neg = points.some((p) => p.primary < 0 || p.reference < 0);
    const dark = this._hass.themes?.darkMode;
    const primary = dark ? "#73c7ff" : "#0064ad";
    const reference = dark ? "#ffb454" : "#a84600";
    const stroke = (key) => key === "primary" ? `stroke="${primary}"` : `stroke="${reference}" stroke-dasharray="5 5"`;
    const legend = (key, name) =>
      `<b><svg aria-hidden="true" width="26" height="10"><path d="M1 5H25" ${stroke(key)} stroke-width="3"/></svg> ${esc(name)}</b>`;
    const graph = (key) => {
      let move = true;
      const path = points.map((p, i) => {
        if (p[key] == null) { move = true; return ""; }
        const cmd = move ? "M" : "L";
        move = false;
        return cmd + (4 + 332*i/(points.length-1)).toFixed(2) + " " + ((neg ? 49 : 94) - (neg ? 44 : 88)*p[key]/max).toFixed(2) + "l0.01 0";
      }).join("");
      return `<path d="${path}" fill="none" ${stroke(key)} stroke-width="2" stroke-linecap="round"/>`;
    };
    return `<div style="overflow-wrap:anywhere">${legend("primary", this._primaryName())} · ${legend("reference", this._config.reference_name || this._config.reference_id)} · ${esc(result.unit)}<svg viewBox="0 0 340 100" style="width:100%;height:auto;display:block">${graph("primary")}${graph("reference")}</svg>${esc(period)}${result.partial ? " · " + esc(this._t("partial")) : ""}</div>`;
  }

  _hasStats() {
    return !!this._stats && (this._stats.hourly.length > 0 || this._stats.daily.length > 0);
  }

  _update() {
    if (!this._hass || !this._config) return;
    if (this._pressing) {
      this._dirty = true;
      return;
    }
    this._dirty = false;
    let html = this._render();
    if (this._popup) {
      const pop = this._popupHtml();
      if (pop) html = html.replace(/<ha-card>([\s\S]*)<\/ha-card>\s*$/, (_, inner) => `<ha-card class="dialog-open">${inner}${pop}</ha-card>`);
    }
    if (html === this._html) return;
    const active = this.shadowRoot.activeElement;
    const kept = !this._byPointer && active?.dataset && Object.keys(active.dataset).length ? JSON.stringify({ ...active.dataset }) : null;
    this._html = html;
    umMorph(this.shadowRoot, html);
    this._fitPill();
    if (this._popup) this.shadowRoot.querySelector('[data-action="popup_close"]')?.focus?.({ preventScroll: true });
    else if (kept) {
      for (const el of this.shadowRoot.querySelectorAll("[data-action], [data-entity]")) {
        if (JSON.stringify({ ...el.dataset }) === kept) {
          el.focus?.({ preventScroll: true });
          break;
        }
      }
    }
  }

  _onClick(ev) {
    this._pressing = false;
    if (ev.detail === 0) this._byPointer = false;
    const path = ev.composedPath();
    const el = path.find((n) => n.dataset && (n.dataset.entity || n.dataset.action));
    if (this._popup) {
      ev.stopPropagation();
      const action = el?.dataset.action;
      if (action === "popup_close" || (action === "popup_backdrop" && path[0] === el)) this._closePopup();
      return;
    }
    if (!el) return;
    ev.stopPropagation();
    const { action, entity } = el.dataset;
    if (action === "zoom") return this._toggleZoom(ev);
    if (action === "valve") return this._toggleValve();
    if (action === "toggle_section") {
      const key = el.dataset.section;
      this._toggled = new Map(this._toggled).set(key, !this._isCollapsed(key));
      return this._update();
    }
    if (action === "tab") {
      this._chart = el.dataset.period;
      return this._update();
    }
    if (action === "slot") {
      this._popup = { period: this._chartPeriod(), index: Number(el.dataset.index) };
      window.addEventListener("keydown", this._onKey);
      return this._update();
    }
    if (entity) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: entity }, bubbles: true, composed: true }));
  }

  _closePopup() {
    this._popup = null;
    window.removeEventListener("keydown", this._onKey);
    this._update();
  }

  _toggleZoom() {}

  // Everything a render needs, computed once.
  _model() {
    const c = this._config;
    const id = this._entity();
    const st = this._s(id);
    if (!id) return { error: "no_meter" };
    if (!st) return { error: "unknown_entity", id };
    const type = this._type(st);
    const unit = normUnit(st.attributes.unit_of_measurement);
    const now = Date.now();
    const fw = firstWeekday(this._hass);
    const stats = this._hasStats() ? this._stats : null;
    const utility = this._utility();
    const rolling = this._rolling();
    const periods = {};
    for (const p of PERIODS) {
      const v = stats ? periodValues(stats, p, now, fw, false, rolling) : { cur: null, prev: null };
      const um = this._s(utility[p]);
      if (valid(um)) {
        const uu = um.attributes.unit_of_measurement || unit;
        // A live helper counts up to now: the previous period is taken up to now too.
        if (stats) {
          const live = periodValues(stats, p, now, fw, true);
          v.prev = live.prev;
          v.partial = live.partial;
        }
        v.cur = convert(num(um), uu, unit);
        const last = parseFloat(um.attributes.last_period);
        if (v.prev === null && !v.partial && Number.isFinite(last)) v.prev = convert(last, uu, unit);
      }
      periods[p] = { ...v, entity: utility[p] || id, from: periodStart(p, now, fw, rolling), to: Number.POSITIVE_INFINITY };
    }
    if (c.last_complete) {
      const common = stats?.common;
      periods.day = { ...periods.day, cur: common?.last?.single.primary ?? null, prev: null, label: common?.last?.label || this._t("last_complete"), from: common?.last?.from, to: common?.last?.to };
      if (common?.incomplete) periods.day.label += " · " + this._t("partial");
    }
    const leakOn = c.leak_detection ?? type === "water";
    const threshold = leakThreshold(c, type, unit);
    const night = leakOn && stats ? nightCheck(stats, now, c.leak_start, c.leak_end, threshold) : null;
    const sensor = leakOn && c.leak_entity ? this._s(c.leak_entity) : null;
    const sensorWet = sensor?.state === "on";
    const limit = Number(c.daily_limit);
    const high = !c.last_complete && Number.isFinite(limit) && limit > 0 && periods.day.cur !== null && periods.day.cur > limit;
    // Water by day too: a flow that has not stopped for `continuous_hours`, and a use far above the usual so far today.
    const watchOn = leakOn && type === "water" && !c.last_complete;
    const pos = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
    const runHours = pos(c.continuous_hours, DEFAULT_WATCH.hours);
    const runThreshold = normUnit(unit) in VOLUME_L ? convert(pos(c.continuous_threshold, DEFAULT_WATCH.threshold), "L", unit) : pos(c.continuous_threshold, DEFAULT_WATCH.threshold);
    const run = watchOn && stats ? flowRun(stats, now, runThreshold) : null;
    const continuous = !!run && run.hours >= runHours;
    const ratio = Number(c.abnormal_ratio ?? DEFAULT_WATCH.ratio);
    const usual = watchOn && stats ? usualCheck(stats, now, DEFAULT_WATCH.days) : null;
    const excess = normUnit(unit) in VOLUME_L ? convert(DEFAULT_WATCH.excess, "L", unit) : DEFAULT_WATCH.excess;
    const abnormal = !!usual && ratio > 0 && usual.today >= usual.usual * ratio && usual.today - usual.usual >= excess;
    const leak = !!(night?.leak || sensorWet || continuous);
    const status = !valid(st)
      ? { cls: "idle", key: "status_unavailable" }
      : night?.leak || sensorWet
        ? { cls: "crit", key: "status_leak" }
        : continuous
          ? { cls: "crit", key: "status_continuous" }
          : high
            ? { cls: "warn", key: "status_high" }
            : abnormal
              ? { cls: "warn", key: "status_abnormal" }
              : { cls: "ok", key: "status_ok" };
    // No statistics for today yet (a source published a day late): nothing tells that today is normal, so no pill.
    if (status.cls === "ok" && (c.last_complete || (stats && periods.day.cur === null))) status.hidden = true;
    const flowSt = this._s(c.flow_entity);
    const flow = flowSt ? { st: flowSt, v: num(flowSt), unit: flowSt.attributes.unit_of_measurement || "" } : null;
    // Flowing right now: the flow sensor when there is one, else the statistics of the current hour (or of the last one).
    let active = false;
    if (flow) active = flow.v !== null && flow.v > 0;
    else if (stats?.hourly.length) {
      const row = stats.hourly.findLast((r) => r.s <= now);
      active = !!row && row.v > 0 && now - row.e < HOUR;
    }
    const valve = this._valve();
    // A meter whose daily reading is later than its integration's limit (Veolia Compteur's "Reading overdue" on).
    const late = this._importedRole("overdue");
    const overdue = late && this._s(late)?.state === "on" ? { id: late, date: this._s(this._importedRole("date"))?.state } : null;
    return { id, st, type, unit, now, fw, stats, periods, leakOn, threshold, night, sensor, sensorWet, high, limit, leak, status, flow, active, valve, watchOn, run, runHours, runThreshold, continuous, usual, abnormal, overdue };
  }

  // The shut-off valve (`valve_entity`): a `valve` entity (open / opening / closed / closing), or a `switch` /
  // `input_boolean` driving a motorised valve (on = open).
  _valve() {
    const id = this._config.valve_entity;
    const st = this._s(id);
    if (!st) return null;
    const domain = id.split(".")[0];
    const state = st.state;
    const moving = domain === "valve" && (state === "opening" || state === "closing");
    const unavailable = state === "unavailable" || state === "unknown";
    const open = domain === "valve" ? state === "open" || state === "opening" : state === "on";
    return { id, st, domain, state, open, moving, unavailable };
  }

  // Open / close button of the valve. Outlined like the other buttons; the accent while open, red while open during a
  // leak (closing it is what is wanted then). Not pressable while it moves or is unavailable.
  _valveHtml(m) {
    const v = m.valve;
    if (!v) return "";
    const label = v.unavailable ? this._t("status_unavailable") : this._t(v.moving ? `valve_${v.state}` : v.open ? "valve_open" : "valve_closed");
    const action = this._t(v.open ? "valve_do_close" : "valve_do_open");
    const cls = v.unavailable || v.moving || !v.open ? "" : m.leak ? " crit" : " primary";
    const off = v.unavailable || v.moving;
    return `<button class="btn valve${cls}" data-action="valve" aria-pressed="${v.open}" title="${esc(action)}" aria-label="${esc(off ? label : `${label}. ${action}`)}"${
      off ? " disabled" : ""
    }>${svgIcon(v.open ? ICONS.valve_open : ICONS.valve_closed)}<span>${esc(label)}</span></button>`;
  }

  _toggleValve() {
    const v = this._m?.valve;
    if (!v || v.unavailable || v.moving || typeof this._hass?.callService !== "function") return;
    const service = v.domain === "valve" ? (v.open ? "close_valve" : "open_valve") : v.open ? "turn_off" : "turn_on";
    this._hass.callService(v.domain, service, { entity_id: v.id });
  }

  _amount(m, v) {
    return fmtAmount(v, m.unit, this._locale(), { water: m.type === "water", liters: this._config.liters !== false });
  }

  _price() {
    const c = this._config;
    // Veolia Compteur, Suez Water: their "Water price" sensor (per m³, fixed fee excluded) unless a price is set.
    const auto = c.price === undefined || c.price === "" ? this._importedRole("price") : undefined;
    const ps = this._s(c.price_entity || auto);
    const p = ps ? num(ps) : Number(c.price);
    return Number.isFinite(p) && p >= 0 && (ps || (c.price !== undefined && c.price !== "")) ? p : null;
  }

  _currency() {
    return String(this._config.currency || this._hass.config?.currency || "EUR").toUpperCase();
  }

  // The m³→kWh conversion factor for gas cost: a live sensor (`conversion_factor_entity`, the daily factor GRDF
  // publishes), else the fixed `conversion_factor`, else 11.2. A sensor reading unknown falls back to the fixed value.
  _conversionFactor() {
    const c = this._config;
    const se = this._s(c.conversion_factor_entity);
    const sv = se ? num(se) : null;
    if (sv !== null && sv > 0) return sv;
    const fixed = Number(c.conversion_factor);
    return Number.isFinite(fixed) && fixed > 0 ? fixed : 11.2;
  }

  // The price tiers: `price_tiers`, else the `tiers` attribute of `price_tiers_entity`; null when neither holds a valid one.
  _tiers() {
    const c = this._config;
    return normTiers(c.price_tiers) || normTiers(this._s(c.price_tiers_entity)?.attributes?.tiers);
  }

  _priceUnit(m) {
    return this._config.price_unit || (m.type === "electricity" ? "energy" : "volume");
  }

  // The consumption of the whole home in a month, in the billed unit: `household_usage_entity` (its unit converted when
  // it is known), else `household_usage`; null when neither is above 0.
  _household(m) {
    const c = this._config;
    const se = this._s(c.household_usage_entity);
    const sv = se ? num(se) : null;
    if (sv !== null && sv > 0) return convert(sv, se.attributes?.unit_of_measurement, this._priceUnit(m) === "energy" ? "kWh" : isMetricVolume(m.unit) ? "m³" : m.unit);
    const fixed = Number(c.household_usage);
    return Number.isFinite(fixed) && fixed > 0 ? fixed : null;
  }

  // A consumption in the sensor's unit as the quantity the price applies to: m³ (the sensor's unit when it is not
  // metric) or kWh (`price_unit: energy`, with the conversion factor kWh per m³ for a meter counting volumes, as Gazpar's).
  _billed(m, v) {
    const factor = this._conversionFactor();
    let q = v;
    if (this._priceUnit(m) === "energy") {
      if (isEnergy(m.unit)) q = convert(v, m.unit, "kWh");
      // The factor is per m³: any volume (ft³, CCF, gal) is moved to m³ first.
      else q = (normUnit(m.unit) in VOLUME_L ? convert(v, m.unit, "m³") : v) * factor;
    } else if (isEnergy(m.unit)) q = convert(v, m.unit, "kWh") / factor;
    else if (isMetricVolume(m.unit)) q = convert(v, m.unit, "m³");
    return q;
  }

  // Cost of a consumption in the sensor's unit: price per m³ (per the sensor's unit when it is not metric) or per kWh.
  // Electricity meters count kWh and are priced per kWh, so their default price unit is energy.
  // With price tiers, the cost of what was used in [from, to) as the statistics tell (see intervalCost), or at the
  // home's average price when the usage of the whole home is set.
  _cost(m, v, from, to) {
    if (v === null || v === undefined || this._config.show_cost === false) return null;
    const tiers = this._tiers();
    if (tiers) return this._tierCost(m, tiers, v, from, to);
    const p = this._price();
    return p === null ? null : this._billed(m, v) * p;
  }

  _tierCost(m, tiers, v, from, to) {
    const q = Math.max(0, this._billed(m, v));
    const usage = this._household(m);
    if (usage) return (q * tierCost(tiers, 0, usage)) / usage;
    // No statistics, no way to tell where the month stands: no cost rather than a wrong one.
    if (!m.stats || from === undefined || from === null) return null;
    const r = intervalCost(costRows(m.stats, m.now), tiers, from, to ?? Number.POSITIVE_INFINITY, billingDay(this._config.billing_day), this._billed(m, 1));
    // A live helper may count more than the statistics hold yet: the gap is priced at the tier reached.
    const gap = q - r.used;
    return r.cost + (gap > 1e-9 ? gap * tierPriceAt(tiers, r.total) : 0);
  }

  _money(v) {
    return fmtMoney(v, this._currency(), this._locale());
  }

  _delta(cur, prev, label) {
    if (this._config.show_comparison === false || cur === null || prev === null || !(prev > 0)) return "";
    const r = (cur - prev) / prev;
    const dir = Math.round(r * 100) > 0 ? "up" : Math.round(r * 100) < 0 ? "down" : "";
    return `<div class="delta ${dir}">${dir ? svgIcon(ICONS[dir]) : ""}<span>${esc(`${fmtPct(r, this._locale())} ${label}`)}</span></div>`;
  }

  _isCollapsed(key) {
    if (this._toggled?.has(key)) return this._toggled.get(key);
    return this._defaultCollapsed(key);
  }

  _defaultCollapsed(key) {
    // A suspected leak always shows the night section unfolded (it can still be folded by hand).
    if (key === "night" && this._leakNow) return false;
    const c = this._config.collapsed ?? DEFAULT_COLLAPSED;
    return (Array.isArray(c) ? c : [c]).includes(key);
  }

  _sectionTitle(key, icon, label) {
    const closed = this._isCollapsed(key);
    return `<div class="section-title" role="button" tabindex="0" data-action="toggle_section" data-section="${key}" aria-expanded="${!closed}">${svgIcon(icon)}<span>${esc(
      label,
    )}</span>${svgIcon(ICONS.chevron_down, "chevron")}</div>`;
  }

  _accent(type) {
    return `:host { --um-accent: ${TYPES[type].accent[this._hass?.themes?.darkMode ? 1 : 0]}; --um-accent-hi: ${TYPES[type].accent[1]}; }`;
  }

  _illustrated() {
    return this._config.illustration !== false;
  }

  // State of the header icon, whose colour always shows the status: the meter's colour while it is flowing (or drawing
  // power), grey when still or unavailable, amber above the daily limit, red on a leak.
  _iconState(m) {
    const cls = m.status.cls;
    if (cls === "crit" || cls === "warn" || cls === "idle") return cls;
    return m.active ? "on" : "idle";
  }

  _header(m, sub) {
    const c = this._config;
    const text = this._t(m.status.key);
    const chipEntity = m.sensorWet ? c.leak_entity : m.id;
    const chip = m.status.hidden
      ? ""
      : `<span class="chip clickable ${m.status.cls}" role="button" tabindex="0" data-entity="${esc(chipEntity)}" title="${esc(text)}" aria-label="${esc(text)}"><span class="dot"></span><span class="chip-text">${esc(text)}</span></span>`;
    const icon = `<div class="type-icon ${this._iconState(m)}">${svgIcon(ICONS[m.type])}</div>`;
    const name = `<div class="name">${esc(c.title || m.st.attributes.friendly_name || m.id)}</div>`;
    if (!this._illustrated()) {
      return `
      <div class="header">
        ${icon}
        <div class="titles"><div class="tstack"><div class="trow">${name}${chip}</div>${sub ? `<div class="sub" title="${esc(sub)}">${esc(sub)}</div>` : ""}</div></div>
        ${this._zoomButton()}
      </div>`;
    }
    // The illustrated header: the scene and the meter on the right, the icon and the titles on the left, the status
    // pill on the title row in the round icon's colour.
    const zoom = this._zoomButton();
    const pill = chip.replace(`chip clickable ${m.status.cls}"`, `chip clickable ${this._iconState(m)}"`);
    const night = umIsNight(this._hass, c, this);
    const place = this._place(m);
    const cls = `banner p-${place}${zoom ? " has-zoom" : ""}${night ? " night" : ""}${m.active ? " active" : ""}${m.leak ? " leak" : ""}`;
    const meter = c.show_picture !== false;
    const digits = digitsOf(this._indexValue(m), place === "water" || place === "disc" ? 5 : 6);
    const look = { kind: place, active: !!m.active, alert: !!(m.leak || m.high), digits, power: this._power(m), shift: zoom ? 0 : 34, meter };
    return `
      <div class="${cls}">
        ${bannerScene({ wall: place, night, state: look, draw: (k) => meterScene(k, look), marks: this._picture(m, look) })}
        <div class="htext">${icon}<div class="titles"><div class="tstack"><div class="trow">${name}${pill}</div>${sub ? `<div class="sub" title="${esc(sub)}">${esc(sub)}</div>` : ""}</div></div></div>
        ${zoom}
      </div>`;
  }

  _zoomButton() {
    return "";
  }

  _errorCard(m) {
    const text = m.error === "unknown_entity" ? `${this._t(m.error)}: ${m.id}` : this._t(m.error);
    return `<style>${BASE_STYLE}</style><ha-card><div class="warning">${esc(text)}</div></ha-card>`;
  }

  _alerts(m) {
    const out = [];
    const loc = this._locale();
    const time = (ms) => new Date(ms).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
    if (m.night?.leak) {
      const text = this._t("leak_alert", { value: this._amount(m, m.night.lowest), start: time(m.night.start), end: time(m.night.end) });
      out.push(`<div class="alert crit clickable" role="button" tabindex="0" data-entity="${esc(m.id)}">${svgIcon(ICONS.alert)}<span>${esc(text)}</span></div>`);
    }
    if (m.continuous) {
      const text = this._t("continuous_alert", { hours: fmtNum(m.run.hours, this._locale(), 0), value: this._amount(m, m.run.lowest), start: time(m.run.since) });
      out.push(`<div class="alert crit clickable" role="button" tabindex="0" data-entity="${esc(m.id)}">${svgIcon(ICONS.alert)}<span>${esc(text)}</span></div>`);
    }
    if (m.abnormal) {
      const text = this._t("abnormal_alert", { value: this._amount(m, m.usual.today), time: time(m.usual.at), ratio: fmtNum(m.usual.today / m.usual.usual, this._locale(), 1), usual: this._amount(m, m.usual.usual) });
      out.push(`<div class="alert warn clickable" role="button" tabindex="0" data-entity="${esc(m.id)}">${svgIcon(ICONS.alert)}<span>${esc(text)}</span></div>`);
    }
    if (m.sensorWet) {
      const name = m.sensor.attributes.friendly_name || this._config.leak_entity;
      out.push(`<div class="alert crit clickable" role="button" tabindex="0" data-entity="${esc(this._config.leak_entity)}">${svgIcon(ICONS.alert)}<span>${esc(this._t("leak_sensor", { name }))}</span></div>`);
    }
    if (m.high) {
      out.push(`<div class="alert warn clickable" role="button" tabindex="0" data-entity="${esc(m.periods.day.entity)}">${svgIcon(ICONS.alert)}<span>${esc(this._t("high_alert", { value: this._amount(m, m.limit) }))}</span></div>`);
    }
    if (m.overdue) {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(m.overdue.date || "") ? new Date(`${m.overdue.date}T12:00:00`) : null;
      const year = day && day.getFullYear() !== new Date(m.now).getFullYear() ? { year: "numeric" } : {};
      const text = day ? this._t("reading_overdue", { date: day.toLocaleDateString(loc, { day: "numeric", month: "long", ...year }) }) : this._t("reading_overdue_unknown");
      out.push(`<div class="alert warn clickable" role="button" tabindex="0" data-entity="${esc(m.overdue.id)}">${svgIcon(ICONS.alert)}<span>${esc(text)}</span></div>`);
    }
    return out.join("");
  }

  _flowText(m) {
    const f = m.flow;
    const v = f.v === null ? "—" : `${fmtNum(f.v, this._locale(), Math.abs(f.v) < 10 ? 2 : 1)} ${f.unit}`.trim();
    return `${this._t(m.type === "electricity" ? "power" : "flow")} ${v}`;
  }

  // Electricity picture: `digital`, `disc` or `submeter`; `auto` (the default) picks `submeter` when a power/flow sensor
  // is set (that is a sub-meter: a clamp or a Shelly EM), else `digital`.
  _pictureStyle(m) {
    const s = this._config.picture_style;
    if (s === "digital" || s === "disc" || s === "submeter") return s;
    return m.flow ? "submeter" : "digital";
  }

  _art(m) {
    const uid = this._uid;
    if (m.type === "water") return waterArt(this._indexValue(m), uid);
    if (m.type === "gas") return gasArt(this._indexValue(m), uid);
    return electricArt(this._indexValue(m), this._pictureStyle(m), this._power(m), uid);
  }

  _power(m) {
    return m.flow?.v != null ? fmtNum(Math.round(Math.abs(m.flow.v)), this._locale(), 0) : "———";
  }

  // Where the meter of the illustrated header is drawn: water and gas have one place, electricity one per picture style.
  _place(m) {
    return m.type === "electricity" ? this._pictureStyle(m) : m.type;
  }

  // The meter picture in the body (classic header), or the button over the meter of the illustrated header (`look`: what
  // is drawn there).
  _picture(m, look = null) {
    if (this._config.show_picture === false) return "";
    const high = m.type === "electricity" && m.high ? " high" : "";
    const cls = `${m.active ? " active" : ""}${m.leak ? " leak" : ""}${high}`;
    const label = m.status.hidden ? this._t(`meter_${m.type}`) : `${this._t(`meter_${m.type}`)} · ${this._t(m.status.key)}`;
    let style = "";
    if (look) {
      const [x, y, w, h] = METERS[look.kind].frame;
      style = ` style="${markAt(x + w / 2 + look.shift, y + h / 2)};width:${w}px;height:${h}px"`;
    }
    return `<div class="picture clickable${cls}" role="button" tabindex="0" aria-label="${esc(label)}" data-entity="${esc(m.id)}"${style}>${look ? "" : this._art(m)}</div>`;
  }

  _hero(m) {
    const c = this._config;
    const info = [];
    if (this._showIndex()) {
      const v = this._indexValue(m);
      const value = v === null ? "—" : fmtNum(v, this._locale(), indexDigits(m.unit, c), indexDigits(m.unit, c));
      info.push(
        `<div class="index clickable" role="button" tabindex="0" data-entity="${esc(m.id)}"><div class="k">${esc(this._t("index"))}</div><div class="v">${esc(value)}${m.unit ? `<small>${esc(m.unit)}</small>` : ""}</div></div>`,
      );
    }
    const valve = this._valveHtml(m);
    if (m.flow || valve) {
      const on = m.flow && m.flow.v !== null && m.flow.v > 0;
      const flow = m.flow
        ? `<span class="flow clickable${on ? " flowing" : ""}" role="button" tabindex="0" data-entity="${esc(c.flow_entity)}">${svgIcon(m.type === "water" ? ICONS.flow : ICONS[m.type])}<span>${esc(this._flowText(m))}</span></span>`
        : "";
      info.push(`<div${valve ? ` class="acts"` : ""}>${flow}${valve}</div>`);
    }
    if (m.night) {
      info.push(
        `<div class="line${m.night.leak ? " crit" : ""}">${svgIcon(ICONS.night)}<span>${esc(`${this._t("night_lowest")}: ${this._t("per_hour", { value: this._amount(m, m.night.lowest) })}`)}</span></div>`,
      );
    }
    const pic = this._illustrated() ? "" : this._picture(m);
    if (!pic && !info.length) return "";
    return `<div class="hero">${pic}<div class="info">${info.join("")}</div></div>`;
  }

  _tiles(m) {
    const labels = { day: "today", week: "week", month: "month", year: "year" };
    return PERIODS.map((p) => {
      const v = m.periods[p];
      const cost = this._cost(m, v.cur, v.from, v.to);
      const cls = p === "day" && m.high ? " warn" : "";
      return `<div class="tile clickable${cls}" role="button" tabindex="0" data-entity="${esc(v.entity)}"><div class="k">${esc(v.label || this._tp("sub", p, labels[p]))}</div><div class="v">${esc(
        this._amount(m, v.cur),
      )}</div>${cost !== null ? `<div class="cost">${esc(this._money(cost))}</div>` : ""}${this._delta(v.cur, v.prev, this._tp("vs", p, `vs_${p}`))}</div>`;
    }).join("");
  }

  _chartPeriod() {
    const p = this._chart || this._config.chart_period;
    const list = this._chartPeriods();
    return list.includes(p) ? p : list.includes("week") ? "week" : list[0];
  }

  // The Day tab needs hourly statistics (an external statistic may only be daily).
  _chartPeriods() {
    return this._stats?.hourly?.length ? PERIODS : PERIODS.filter((p) => p !== "day");
  }

  _slotLabel(kind, { from, to, at }, long = false) {
    const loc = this._locale();
    if (at) return new Date(at).toLocaleDateString(loc, { ...(long ? { month: "long", year: "numeric" } : { month: "narrow" }), timeZone: "UTC" });
    // The 365 days: a bar holds 30 or 31 of them, named by its days, and by the month of its middle under the chart.
    if (kind === "year" && this._days(kind)) {
      if (!long) return new Date((from + to) / 2).toLocaleDateString(loc, { month: "narrow" });
      return [from, addDays(to, -1)].map((x) => new Date(x).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" })).join(" – ");
    }
    const d = new Date(from);
    if (kind === "day") {
      if (long) return `${d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" })} – ${new Date(from + HOUR).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" })}`;
      return d.getHours() % 6 === 0 ? String(d.getHours()) : "";
    }
    if (kind === "week") return d.toLocaleDateString(loc, long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "narrow" });
    if (kind === "month") {
      if (long) return d.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" });
      const n = d.getDate();
      // The 30 leaves its room to the 1 that follows it in the last 30 days.
      return n === 1 || (n % 5 === 0 && !(n === 30 && this._days(kind))) ? String(n) : "";
    }
    return d.toLocaleDateString(loc, long ? { month: "long", year: "numeric" } : { month: "narrow" });
  }

  _chartHtml(m) {
    if (!this._stats) return `<div class="empty">${esc(this._t("loading"))}</div>`;
    if (!m.stats) return `<div class="empty">${esc(this._t("no_stats"))}</div>`;
    const kind = this._chartPeriod();
    const slots = this._slots(m, kind);
    const months = this._months12(kind);
    const max = Math.max(...slots.flatMap((s) => [s.value ?? 0, s.prev ?? 0]), 0) || 1;
    const done = slots.filter((s) => s.value !== null && !s.open && s.to <= m.now);
    const avg = done.length ? done.reduce((a, s) => a + s.value, 0) / done.length : null;
    const night = kind === "day" && m.night?.leak ? m.night : null;
    const tabs = this._chartPeriods()
      .map((p) => `<button class="btn tab" data-action="tab" data-period="${p}" aria-pressed="${p === kind}">${esc(this._months12(p) ? this._t("tab_months") : this._tp("tab", p, `tab_${p}`))}</button>`)
      .join("");
    const pct = (v) => `${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(1)}%`;
    const bars = slots
      .map((s, i) => {
        const now = months ? s.open : s.from <= m.now && m.now < s.to;
        const none = months && s.value === null;
        // Last night's hours that kept flowing (the window may have been today's early hours).
        const leaky = night && s.from >= night.start && s.from < night.end;
        const label = `${this._slotLabel(kind, s, true)}${s.open ? ` (${this._t("in_progress")})` : ""}: ${none ? this._t("no_data") : s.value === null ? "—" : this._amount(m, s.value)}`;
        return `<div class="slot${now ? " now" : ""}${s.open ? " open" : ""}${none ? " none" : ""}${leaky ? " crit" : ""}" role="button" tabindex="0" data-action="slot" data-index="${i}" title="${esc(label)}" aria-label="${esc(label)}">${
          s.prev ? `<div class="prev" style="height:${pct(s.prev)}"></div>` : ""
        }${s.value !== null ? `<div class="cur" style="height:${pct(s.value)}"></div>` : ""}</div>`;
      })
      .join("");
    const axis = slots.map((s) => `<span>${esc(this._slotLabel(kind, s))}</span>`).join("");
    const prevKey = { day: "yesterday", week: "last_week", month: "last_month", year: "last_year" }[kind];
    const curKey = { day: "today", week: "week", month: "month", year: "year" }[kind];
    return `<div class="tabs" role="group">${tabs}</div>
      <div class="chart">${bars}${avg !== null ? `<div class="avg" style="bottom:${pct(avg)}"></div>` : ""}</div>
      <div class="axis" aria-hidden="true">${axis}</div>
      <div class="legend"><span><i class="l-cur"></i>${esc(months ? this._t("last_months") : this._tp("sub", kind, curKey))}</span>${
        months ? `<span><i class="l-open"></i>${esc(this._t("in_progress"))}</span>${slots.some((s) => s.value === null) ? `<span><i class="l-none"></i>${esc(this._t("no_data"))}</span>` : ""}` : ""
      }<span><i class="l-prev"></i>${esc(months ? this._t("year_before") : this._tp("prev", kind, prevKey))}</span>${
        avg !== null ? `<span><i class="l-avg"></i>${esc(this._t("average", { value: this._amount(m, avg) }))}</span>` : ""
      }</div>`;
  }

  _nightHtml(m) {
    const loc = this._locale();
    const time = (min) => new Date(atMinutes(startOfDay(m.now), min)).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
    const c = this._config;
    const window_ = `${time(parseTime(c.leak_start, DEFAULT_LEAK.start))} – ${time(parseTime(c.leak_end, DEFAULT_LEAK.end))}`;
    const tile = (k, v, cls = "", entity = m.id) =>
      `<div class="tile clickable${cls}" role="button" tabindex="0" data-entity="${esc(entity)}"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`;
    const tiles = [
      tile(this._t("night_window"), window_),
      tile(this._t("night_threshold"), this._t("per_hour", { value: this._amount(m, m.threshold) })),
      tile(this._t("night_lowest"), m.night ? this._t("per_hour", { value: this._amount(m, m.night.lowest) }) : "—", m.night?.leak ? " crit" : ""),
    ];
    if (m.watchOn) {
      const run = m.run?.hours ? this._t("hours_since", { hours: fmtNum(m.run.hours, loc, 0), start: new Date(m.run.since).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }) }) : "—";
      tiles.push(tile(this._t("watch_run"), run, m.continuous ? " crit" : ""));
      const u = m.usual;
      const vs = u && u.usual > 0 ? this._t("vs_usual", { value: this._amount(m, u.today), ratio: fmtNum(u.today / u.usual, loc, 1) }) : u ? this._amount(m, u.today) : "—";
      tiles.push(tile(this._t("watch_today"), vs, m.abnormal ? " warn" : ""));
    }
    if (m.sensor) tiles.push(tile(m.sensor.attributes.friendly_name || c.leak_entity, this._t(m.sensorWet ? "sensor_wet" : "sensor_ok"), m.sensorWet ? " crit" : "", c.leak_entity));
    return `<div class="tiles">${tiles.join("")}</div>`;
  }

  _section(key, icon, label, body) {
    const closed = this._isCollapsed(key);
    return `<div class="section">${this._sectionTitle(key, icon, label)}${closed ? "" : body}</div>`;
  }

  _style(m, extra) {
    this.setAttribute?.("meter", m.type);
    return `<style>${BASE_STYLE}${ART_STYLE}${extra}${this._illustrated() ? BANNER_STYLE : ""}${this._accent(m.type)}</style>`;
  }

  _render() {
    const m = this._model();
    if (m.error) return this._errorCard(m);
    this._m = m;
    this._leakNow = m.leak;
    const c = this._config;
    const parts = [this._alerts(m), this._hero(m)];
    if (c.show_consumption !== false) parts.push(this._section("consumption", ICONS.calendar, this._t("consumption"), `<div class="tiles">${this._tiles(m)}</div>`));
    if (c.reference_id && c.show_consumption !== false) parts.push(this._comparison(m));
    if (c.show_consumption !== false || c.show_chart !== false) parts.push(this._sourceNote(m));
    if (c.show_chart !== false) parts.push(this._section("history", ICONS.stats, this._t(c.reference_id ? "meter_compare" : "history"), c.reference_id ? this._comparisonChart(m) : this._chartHtml(m)));
    if (m.leakOn) parts.push(this._section("night", ICONS.night, this._t(m.watchOn ? "watch" : "night"), this._nightHtml(m)));
    return `${this._style(m, FULL_STYLE + DIALOG_STYLE)}
      <ha-card>
        ${this._header(m, this._t(`meter_${m.type}`))}
        <div class="content">${parts.filter(Boolean).join("")}</div>
      </ha-card>`;
  }

  // Details of a bar of the chart, in a popup at the top of the card.
  _popupHtml() {
    const m = this._m;
    if (!m?.stats) return "";
    const { period, index } = this._popup;
    const s = this._slots(m, period)[index];
    if (!s) return "";
    const prevKey = { day: "yesterday", week: "last_week", month: "last_month", year: "last_year" }[period];
    const row = (k, v) => `<div class="row"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`;
    const cost = this._cost(m, s.value, s.from, s.to);
    const rows = [row(this._t("consumption"), s.at && s.value === null ? this._t("no_data") : this._amount(m, s.value))];
    if (cost !== null) rows.push(row(this._t("cost"), this._money(cost)));
    // Rolling: the bar of as many days before, named by its own dates (it is not the whole period before).
    const d = this._days(period);
    const before = s.at ? this._slotLabel(period, { at: s.before }, true) : d ? this._slotLabel(period, { from: addDays(s.from, -d), to: addDays(s.to, -d) }, true) : this._t(prevKey);
    if (s.prev !== null) rows.push(row(before, this._amount(m, s.prev)));
    return `<div class="backdrop" data-action="popup_backdrop">
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(this._slotLabel(period, s, true))}">
        <div class="msg">${esc(`${this._slotLabel(period, s, true)}${s.open ? ` (${this._t("in_progress")})` : ""}`)}</div>
        ${rows.join("")}
        <div class="modal-actions"><button class="btn" data-action="popup_close">${esc(this._t("close"))}</button></div>
      </div>
    </div>`;
  }
}

// The mini card is a full card drawn compact: its detail button (top right, `zoom: false` removes it) switches it to
// the full card's content and back, and a click anywhere else on the page brings the compact view back.
export class UtilityMeterMiniCard extends UtilityMeterCard {
  constructor() {
    super();
    this._onUnzoom = (ev) => {
      if (this._zoomed && isOutside(this, ev)) this._setZoom(false);
    };
  }

  static getConfigElement() {
    return document.createElement("utility-meter-mini-card-editor");
  }

  connectedCallback() {
    super.connectedCallback();
    (this._unzoom ??= watchOutside(this, (ev) => this._onUnzoom(ev))).on();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._unzoom?.off();
    // Back to the compact view once off the screen (see the full card).
    this._zoomed = false;
  }

  getCardSize() {
    return this._zoomed ? super.getCardSize() : 3;
  }

  getGridOptions() {
    return { ...(this._zoomed ? super.getGridOptions() : { columns: 6, min_columns: 6 }), rows: "auto" };
  }

  _zoomButton() {
    if (this._config.zoom === false) return "";
    const z = this._zoomed;
    const label = esc(this._t(z ? "zoom_out" : "zoom_in"));
    return `<button class="zoom" data-action="zoom" title="${label}" aria-label="${label}">${svgIcon(z ? ICONS.collapse : ICONS.expand)}</button>`;
  }

  _setZoom(on) {
    this._zoomed = on;
    this._update();
    this.dispatchEvent(new CustomEvent("iron-resize", { bubbles: true, composed: true }));
  }

  _toggleZoom(ev) {
    this._setZoom(!this._zoomed);
    if (ev?.detail === 0) this.shadowRoot.querySelector(".zoom")?.focus?.({ preventScroll: true });
  }

  _render() {
    if (this._zoomed) return super._render();
    const m = this._model();
    if (m.error) return this._errorCard(m);
    this._m = m;
    this._leakNow = m.leak;
    const c = this._config;
    const v = this._indexValue(m);
    const index = !this._showIndex() || v === null ? "" : `${fmtNum(v, this._locale(), indexDigits(m.unit, c), indexDigits(m.unit, c))} ${m.unit}`.trim();
    const stat = (p, key) => {
      const x = m.periods[p];
      const cost = this._cost(m, x.cur, x.from, x.to);
      return `<div class="ms clickable" role="button" tabindex="0" data-entity="${esc(x.entity)}"><div class="k">${esc(x.label || this._tp("sub", p, key))}</div><div class="v">${esc(this._amount(m, x.cur))}</div>${
        cost !== null ? `<div class="cost">${esc(this._money(cost))}</div>` : this._delta(x.cur, x.prev, this._tp("vs", p, `vs_${p}`))
      }</div>`;
    };
    let spark = "";
    if (!c.reference_id && m.stats && c.show_chart !== false) {
      const slots = chartSlots(m.stats, "week", m.now, m.fw, this._rolling());
      const max = Math.max(...slots.map((s) => s.value ?? 0)) || 1;
      const act = c.zoom === false ? `role="img"` : `role="button" tabindex="0" data-action="zoom"`;
      spark = `<div class="spark${c.zoom === false ? "" : " clickable"}" ${act} aria-label="${esc(this._t("history"))}">${slots
        .map((s) => `<span class="${s.from <= m.now && m.now < s.to ? "now" : ""}" style="height:${s.value === null ? 0 : Math.max(3, (s.value / max) * 100).toFixed(1)}%"></span>`)
        .join("")}</div>`;
    }
    const flow = m.flow
      ? `<div class="flowline clickable${m.flow.v > 0 ? " flowing" : ""}" role="button" tabindex="0" data-entity="${esc(c.flow_entity)}">${svgIcon(m.type === "water" ? ICONS.flow : ICONS[m.type])}<span>${esc(this._flowText(m))}</span></div>`
      : "";
    const valve = this._valveHtml(m);
    return `${this._style(m, MINI_STYLE)}
      <ha-card>
        ${this._header(m, index)}
        <div class="content">
          ${this._alerts(m)}
          <div class="mini">${this._illustrated() ? "" : this._picture(m)}${c.show_consumption !== false ? c.reference_id ? this._comparison(m, true) : stat("day", "today") + stat("month", "month") : ""}${spark}</div>
          ${valve ? `<div class="acts">${flow}${valve}</div>` : flow}
        </div>
      </ha-card>`;
  }
}
