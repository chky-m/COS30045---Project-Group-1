/* data.js - loads the processed BITRE CSVs with d3.csv and builds the chart data in the browser.
 *
 *   window.loadStoryData() -> Promise<data>: fetches the CSVs in data/ and builds the chart data.
 *
 * The CSVs are fetched over HTTP, so open the site through a local web server
 * (VS Code Live Server, or `python3 -m http.server` in Website/), not by double-clicking index.html.
 *
 * Measures
 * --------
 * National file (Cause of injury = Traffic, 86,140 rows):
 *   * `Hospitalisations` = cases NOT ending in death in care (Count of cases - Died_cases).
 *     Complete for all months 2011-2021 -> default volume measure.
 *   * `Count of cases`   = all cases incl. deaths in care. Unavailable (NULL) for some records from
 *     Jul 2020, so it is only used for the 2011-2019 severity analysis.
 *   * `Died_cases`       = deaths in care (separation mode 8, within 30 days). Available to Jun 2020
 *     only. deathsPer1000 = sum(Died_cases) / sum(Count of cases) * 1000, 2011-2019.
 *   * severity tables: `bedDaysPerCase1520` = (sum Bed days - sum Died_bed_days) / sum Hospitalisations
 *     over Jul 2015 - Jun 2020 (one bed-day rule regime, deaths still separable). `lowN` flags
 *     categories with < 30 deaths in hospital.
 * State file (T1-T5): "count of cases excluding died in hospitals within 30 days", which corresponds
 * to the national `Hospitalisations` measure. Mix shares use the state's T1 total as denominator, with
 * an explicit "Not published" row for the remainder (never zero-filled).
 * First Nations workbook: processed t2-t5 tables (see buildFirstNations).
 */
(function () {
  "use strict";
  if (!window.d3) return; // main.js shows the "Charts need D3" message

  const BASE = "data/";
  const FILES = {
    national: "national_hospitalised_injury_counts_processed.csv",
    t1: "Table1_Annual_Hospitalisations.csv",
    t2: "Table2_Road_User.csv",
    t4: "Table4_Age_Group.csv",
    t5: "Table5_Counterparty.csv",
    fnRoadUser: "first_nations_road_user.csv",
    fnAge: "first_nations_age_group.csv",
    fnRemoteness: "first_nations_remoteness.csv",
    fnCounterparty: "first_nations_counterparty.csv",
  };

  const YEARS = d3.range(2011, 2022);
  const isSevYear = (y) => y >= 2011 && y <= 2019; // full years with death data
  const H1 = new Set(["January", "February", "March", "April", "May", "June"]); // months in the first half-year
  const AGES = ["0-7", "8-16", "17-25", "26-39", "40-64", "65-74", "75+"];
  const STATES = ["NSW", "Vic", "Qld", "WA", "SA", "Tas", "ACT", "NT"];
  const REMOTENESS = ["Major Cities", "Regional", "Remote", "Missing"];
  const WINDOWS = [[2011, 2021], [2012, 2016], [2018, 2021], [2011, 2019]];

  // National road users grouped for readable charts (small heavy-vehicle/bus/van/unknown -> Other)
  const NAT_RU_GROUP = {
    "Car driver": "Car driver",
    "Car passenger": "Car passenger",
    "Car unknown position": "Other",
    Motorcyclist: "Motorcyclist",
    "Pedal cyclist": "Pedal cyclist",
    Pedestrian: "Pedestrian",
  };
  const RU_ORDER = ["Car driver", "Car passenger", "Motorcyclist", "Pedal cyclist", "Pedestrian", "Other"];

  const ST_CASES = "count of cases excluding died in hospitals within 30 days";
  const ST_BED = "bed days excluding died in hospitals within 30 days";
  const ST_RU_SHORT = {
    "Car driver, passenger or unknown position": "Car occupant",
    Motorcyclist: "Motorcyclist",
    "Pedal cyclist": "Pedal cyclist",
    Pedestrian: "Pedestrian",
    "Bus occupant": "Other",
    "Heavy transport driver, passenger or unknown position": "Other",
    "Pick-up truck or van occupant": "Other",
    "Other or unknown": "Other",
  };
  const ST_RU_ORDER = ["Car occupant", "Motorcyclist", "Pedal cyclist", "Pedestrian", "Other"];
  const CP_ORDER = ["Car, pick-up truck or van", "Non-collision transport accident", "Fixed or stationary object", "Other"];

  /* ------------------------------------------------------------ helpers */
  /** CSV cell -> number, or null for blank / n.p. / NULL cells (never zero). */
  const num = (v) => {
    if (v == null) return null;
    const s = String(v).trim();
    if (s === "") return null;
    const n = +s;
    return Number.isNaN(n) ? null : n;
  };
  /** Round to d decimals, half-to-even on exact ties (so 12.25 -> 12.2, matching the published figures). */
  const round = (x, d = 1) => {
    if (x == null || !Number.isFinite(x)) return null;
    const exact = x.toFixed(Math.min(100, d + 60));
    const cut = exact.indexOf(".") + 1 + d;
    if (/^50*$/.test(exact.slice(cut))) {
      const kept = exact.slice(0, cut);
      if (+kept.slice(-1) % 2 === 0) return +kept;
    }
    return +x.toFixed(d);
  };
  const pct = (a, b, d = 1) => (!b ? null : round((a / b) * 100, d));
  const int = (v) => Math.trunc(v || 0);
  /** Look up a value in a nested d3.rollup map; missing keys read as `dflt`. */
  const get = (map, keys, dflt = 0) => {
    let m = map;
    for (const k of keys) { if (!m) return dflt; m = m.get(k); }
    return m == null ? dflt : m;
  };
  const check = (ok, msg) => { if (!ok) throw new Error("Data check failed: " + msg); };

  /* ------------------------------------------------------------ national */
  function buildNational(raw) {
    check(raw.every((r) => r["Cause of injury"] === "Traffic"), "national file must be Cause of injury = Traffic");
    const rows = raw.map((r) => {
      const y = +r["Calendar year"], m = r.Month, half = H1.has(m) ? "H1" : "H2";
      return {
        y, m, half,
        h: num(r.Hospitalisations) || 0,
        bd: num(r["Bed days"]) || 0,
        dbd: num(r["Died_bed_days"]) || 0,
        cc: num(r["Count of cases"]),
        dc: num(r.Died_cases),
        ru: NAT_RU_GROUP[r["Road user"]] || "Other",
        age: r["Age group"], sex: r.Sex, rem: r["ABS remoteness area"], cp: r.Counterparty,
        in1520: (y === 2015 && half === "H2") || (y >= 2016 && y <= 2019) || (y === 2020 && half === "H1"),
      };
    });
    const sumH = (v) => d3.sum(v, (d) => d.h);
    const rows1520 = rows.filter((d) => d.in1520);
    const rowsSev = rows.filter((d) => isSevYear(d.y));

    const yearly = d3.rollup(rows, (v) => ({
      h: sumH(v), cc: d3.sum(v, (d) => d.cc),
      died: d3.sum(v, (d) => d.dc), hasDied: v.some((d) => d.dc != null),
    }), (d) => d.y);
    const halfs = d3.rollup(rows, (v) => ({
      h: sumH(v), died: d3.sum(v, (d) => d.dc), hasDied: v.some((d) => d.dc != null),
    }), (d) => d.y, (d) => d.half);
    const ruYear = d3.rollup(rows, sumH, (d) => d.ru, (d) => d.y);
    const ruHalf = d3.rollup(rows, sumH, (d) => d.ru, (d) => d.y, (d) => d.half);
    const ageSex = d3.rollup(rows.filter((d) => (d.sex === "Male" || d.sex === "Female") && AGES.includes(d.age)),
      sumH, (d) => d.age, (d) => d.sex);
    const remRU = d3.rollup(rows, sumH, (d) => d.rem, (d) => d.ru);
    const remTot = d3.rollup(rows, sumH, (d) => d.rem);

    const out = {};
    out.yearly = YEARS.map((y) => {
      const t = yearly.get(y);
      return {
        year: y,
        hospitalisations: int(t.h),
        diedCases: t.hasDied ? int(t.died) : null,
        deathsPer1000: isSevYear(y) ? round((t.died / t.cc) * 1000, 2) : null,
      };
    });
    const yh = (y) => yearly.get(y).h;
    out.windows = WINDOWS.map(([a, b]) => ({
      window: `${a}-${b}`, from: int(yh(a)), to: int(yh(b)), pctChange: pct(yh(b) - yh(a), yh(a)),
    }));
    out.halfYearly = YEARS.flatMap((y) => ["H1", "H2"].map((hf) => {
      const t = get(halfs, [y, hf], { h: 0, died: 0, hasDied: false });
      return { year: y, half: hf, period: `${y} ${hf}`, hospitalisations: int(t.h), diedCases: t.hasDied ? int(t.died) : null };
    }));
    out.bedDaysNational1520 = {
      window: "Jul 2015 - Jun 2020",
      bedDaysPerCase: round(d3.sum(rows1520, (d) => d.bd - d.dbd) / sumH(rows1520), 2),
    };
    out.roadUserOrder = RU_ORDER;
    out.roadUserByYear = RU_ORDER.flatMap((u) => YEARS.map((y) => ({
      roadUser: u, year: y, hospitalisations: int(get(ruYear, [u, y])),
      index2011: round((get(ruYear, [u, y]) / get(ruYear, [u, 2011])) * 100),
    })));

    // Severity tables: shares of cases and deaths (2011-2019), all-years volume, bed days Jul 2015 - Jun 2020
    function sevTable(keyOf, keys, sortByVolume = false) {
      const all = d3.rollup(rows, sumH, keyOf);
      const sev = d3.rollup(rowsSev, (v) => ({
        cc: d3.sum(v, (d) => d.cc || 0), died: d3.sum(v, (d) => d.dc || 0),
      }), keyOf);
      const bd = d3.rollup(rows1520, (v) => ({ bd: d3.sum(v, (d) => d.bd - d.dbd), h: sumH(v) }), keyOf);
      const tc = d3.sum(sev.values(), (s) => s.cc), td = d3.sum(sev.values(), (s) => s.died);
      const th = d3.sum(all.values());
      const res = (keys || Array.from(all.keys())).map((key) => {
        const s = sev.get(key) || { cc: 0, died: 0 }, h = all.get(key) || 0, b = bd.get(key) || { bd: 0, h: 0 };
        return {
          category: key,
          hospitalisations2011_2021: int(h),
          shareHospitalisations: pct(h, th),
          cases2011_2019: int(s.cc),
          deaths2011_2019: int(s.died),
          shareCases2011_2019: pct(s.cc, tc),
          shareDeaths2011_2019: pct(s.died, td),
          deathsPer1000: s.cc ? round((s.died / s.cc) * 1000) : null,
          lowN: s.died < 30,
          bedDaysPerCase1520: b.h ? round(b.bd / b.h, 2) : null,
        };
      });
      return sortByVolume ? res.sort((a, b) => b.hospitalisations2011_2021 - a.hospitalisations2011_2021) : res;
    }
    out.roadUserSeverity = sevTable((d) => d.ru, RU_ORDER);
    out.ageSeverity = sevTable((d) => d.age, AGES);
    out.counterpartySeverity = sevTable((d) => d.cp, null, true); // categories in file order, then by volume
    out.remoteness = sevTable((d) => d.rem, REMOTENESS);
    out.sexSeverity = sevTable((d) => d.sex, ["Male", "Female"]);

    out.ageSex = AGES.map((a) => ({ age: a, male: int(get(ageSex, [a, "Male"])), female: int(get(ageSex, [a, "Female"])) }));
    out.remotenessRoadUser = REMOTENESS.flatMap((a) => RU_ORDER.map((u) => ({
      remoteness: a, roadUser: u, hospitalisations: int(get(remRU, [a, u])), share: pct(get(remRU, [a, u]), get(remTot, [a])),
    })));
    // H1 2019 -> H1 2020 per road user (coincides with COVID-19 restrictions; external context)
    out.roadUserCovid = RU_ORDER.map((u) => {
      const a = get(ruHalf, [u, 2019, "H1"]), b = get(ruHalf, [u, 2020, "H1"]);
      return { roadUser: u, h1_2019: int(a), h1_2020: int(b), pctChange: pct(b - a, a) };
    });
    // road-user % change in break-free windows
    out.roadUserWindows = RU_ORDER.flatMap((u) => WINDOWS.map(([a, b]) => ({
      roadUser: u, window: `${a}-${b}`, pctChange: pct(get(ruYear, [u, b]) - get(ruYear, [u, a]), get(ruYear, [u, a])),
    })));
    return out;
  }

  /* ------------------------------------------------------------ state */
  function buildState(t, nationalYearly) {
    const t1 = t.t1.map((r) => {
      const y = +r["calendar year"], p = r["6-monthly"];
      const after = y > 2015 || (y === 2015 && p === "Jul-Dec"); // after the Jul 2015 bed-day rule change
      return {
        s: r["state or territory"], y, p, c: +r[ST_CASES], b: +r[ST_BED],
        in1521: after, in1520: after && (y < 2020 || (y === 2020 && p === "Jan-Jun")),
      };
    });
    const ann = d3.rollup(t1, (v) => d3.sum(v, (d) => d.c), (d) => d.s, (d) => d.y);
    const half = d3.rollup(t1, (v) => v[v.length - 1].c, (d) => d.s, (d) => d.y, (d) => d.p);
    const bdWin = (flag) => d3.rollup(t1.filter((d) => d[flag]),
      (v) => ({ c: d3.sum(v, (d) => d.c), b: d3.sum(v, (d) => d.b) }), (d) => d.s);
    const bd1521 = bdWin("in1521"), bd1520 = bdWin("in1520");
    const A = (s, y) => get(ann, [s, y]);
    const yrTot = (y) => d3.sum(STATES, (s) => A(s, y));
    const nat = new Map(nationalYearly.map((d) => [d.year, d.hospitalisations]));

    const out = { states: STATES };
    out.annual = STATES.flatMap((s) => YEARS.map((y) => ({
      state: s, year: y, hospitalisations: int(A(s, y)),
    })));
    out.halfYearly = STATES.flatMap((s) => YEARS.flatMap((y) => ["Jan-Jun", "Jul-Dec"].map((p) => ({
      state: s, year: y, half: p, period: `${y} ${p === "Jan-Jun" ? "H1" : "H2"}`, hospitalisations: int(get(half, [s, y, p])),
    }))));
    out.reconciliation = YEARS.map((y) => ({
      year: y, national: nat.get(y), sumOfStates: int(yrTot(y)),
      gap: int(nat.get(y) - yrTot(y)), gapPct: pct(nat.get(y) - yrTot(y), nat.get(y), 2),
    }));

    // % change by comparison window. Flags: Vic straddles its own Jul 2012 break in 2012-2016;
    // NSW and Vic cross a break in 2011-2021.
    const WIN = [["2018-2021", 2018, 2021, []], ["2012-2016", 2012, 2016, ["Vic"]], ["2011-2021", 2011, 2021, ["NSW", "Vic"]]];
    out.windows = WIN.flatMap(([w, a, b, flagged]) => STATES.map((s) => ({
      state: s, window: w, from: int(A(s, a)), to: int(A(s, b)),
      pctChange: pct(A(s, b) - A(s, a), A(s, a)), breakFlag: flagged.includes(s),
    })));
    out.bedDays = STATES.map((s) => {
      const w = bd1521.get(s) || { c: 0, b: 0 }, w20 = bd1520.get(s) || { c: 0, b: 0 };
      return {
        state: s, bedDaysPerCase1521: round(w.b / w.c, 2), cases1521: int(w.c), bedDays1521: int(w.b),
        bedDaysPerCase1520: round(w20.b / w20.c, 2),
      };
    });

    // Category mix per state; the unpublished (n.p.) remainder of the T1 total stays visible.
    function mix(rows, catKey, mapping, order) {
      const recs = rows.map((r) => ({
        s: r["state or territory"], cat: mapping ? mapping[r[catKey]] : r[catKey], v: num(r[ST_CASES]),
      }));
      const pub = d3.rollup(recs.filter((d) => d.v != null), (v) => d3.sum(v, (d) => d.v), (d) => d.s, (d) => d.cat);
      const nRec = d3.rollup(recs, (v) => v.length, (d) => d.s);
      const npRec = d3.rollup(recs, (v) => v.filter((d) => d.v == null).length, (d) => d.s);
      return STATES.flatMap((s) => {
        const t1s = d3.sum(YEARS, (y) => A(s, y));
        const pubs = d3.sum(order, (c) => get(pub, [s, c]));
        return [
          ...order.map((c) => ({
            state: s, category: c, hospitalisations: int(get(pub, [s, c])),
            shareOfT1: pct(get(pub, [s, c]), t1s),
          })),
          { state: s, category: "Not published", hospitalisations: int(t1s - pubs), shareOfT1: pct(t1s - pubs, t1s) },
          { state: s, category: "_coverage", npRecords: get(npRec, [s]), records: get(nRec, [s]),
            unpublishedCases: int(t1s - pubs), unpublishedPctOfT1: pct(t1s - pubs, t1s) },
        ];
      });
    }
    out.roadUserOrder = ST_RU_ORDER;
    out.roadUserMix = mix(t.t2, "road user", ST_RU_SHORT, ST_RU_ORDER);
    out.ageOrder = AGES;
    out.ageMix = mix(t.t4, "age group", null, AGES);
    out.counterpartyOrder = CP_ORDER;
    out.counterpartyMix = mix(t.t5, "counterparty", null, CP_ORDER);

    // Pedal cyclists by state, 2011 vs 2021 (S3)
    const cyc = d3.rollup(t.t2.filter((r) => r["road user"] === "Pedal cyclist"),
      (v) => d3.sum(v, (r) => num(r[ST_CASES])), (r) => r["state or territory"], (r) => +r["calendar year"]);
    out.cyclists = STATES.map((s) => {
      const a = get(cyc, [s, 2011]), b = get(cyc, [s, 2021]);
      return { state: s, y2011: int(a), y2021: int(b), pctChange: pct(b - a, a) };
    });
    return out;
  }

  /* ------------------------------------------------------------ First Nations */
  const FN = "First Nations people", NI = "Non-Indigenous";
  const POPS = [FN, NI];
  const FN_AGES = ["0-7", "8-16", "17-25", "26-39", "40-64", "65+"];
  const FN_REMOTE = ["Major Cities", "Regional", "Remote"];
  const FN_RU_ORDER = ["Car occupant", "Motorcyclist", "Pedal cyclist", "Pedestrian", "Other"];
  const FN_MAIN_RU = {
    "Car driver, passenger or unknown position": "Car occupant", Motorcyclist: "Motorcyclist",
    "Pedal cyclist": "Pedal cyclist", Pedestrian: "Pedestrian",
  };

  /**
   * First Nations workbook (processed t2-t5 CSVs; t1 duplicates the t3 age table and is not used).
   *  * Annual totals = sum of the counterparty table (t5): it has no n.p. cells or absent records and
   *    matches workbook Table 1 for both populations in all 11 years.
   *  * Mix shares use those annual totals as denominator, except remoteness, which uses cases with a
   *    known usual residence (the unknown remainder is reported separately).
   *  * Road user: the four main groups are never suppressed, so "Other" = total - main four. It therefore
   *    includes the n.p. cells (bus, heavy vehicle, van, other/unknown) and the one absent record.
   *  * Only 2011 and 2021 are used for mixes: neither year has n.p. cells in the age table.
   */
  function buildFirstNations(t) {
    const load = (rows, cat) => {
      const recs = rows.map((r) => ({ p: r["First Nations status"], y: +r["Calendar year"], c: r[cat], v: num(r.Hospitalisations) }));
      return {
        sum: d3.rollup(recs.filter((d) => d.v != null), (v) => d3.sum(v, (d) => d.v), (d) => d.p, (d) => d.y, (d) => d.c),
        np: d3.rollup(recs.filter((d) => d.v == null), (v) => v.length, (d) => d.p, (d) => d.y, (d) => d.c),
      };
    };
    const cp = load(t.fnCounterparty, "Counterparty");
    const age = load(t.fnAge, "Age group");
    const rem = load(t.fnRemoteness, "ABS remoteness area");
    const ru = load(t.fnRoadUser, "Road user");
    const total = (p, y) => d3.sum(CP_ORDER, (c) => get(cp.sum, [p, y, c]));

    const annual = YEARS.map((y) => {
      const f = total(FN, y), n = total(NI, y);
      return {
        year: y, firstNations: int(f), nonIndigenous: int(n),
        fnIndex: round((f / total(FN, 2011)) * 100), niIndex: round((n / total(NI, 2011)) * 100),
        fnShare: round((f / (f + n)) * 100, 2),
      };
    });
    const mix = (cats, getter, denom) => POPS.flatMap((p) => [2011, 2021].flatMap((y) => cats.map((c) => {
      const v = getter(p, y, c);
      return { population: p, year: y, category: c, hospitalisations: int(v), share: round((v / denom(p, y)) * 100) };
    })));
    const main4 = (p, y) => Object.keys(FN_MAIN_RU).reduce((o, src) => ((o[FN_MAIN_RU[src]] = get(ru.sum, [p, y, src])), o), {});
    const ruGet = (p, y, c) => (c === "Other" ? total(p, y) - d3.sum(Object.values(main4(p, y))) : main4(p, y)[c]);
    const known = (p, y) => d3.sum(FN_REMOTE, (c) => get(rem.sum, [p, y, c]));
    check(!POPS.some((p) => [2011, 2021].some((y) => FN_AGES.some((a) => get(age.np, [p, y, a])))),
      "First Nations age table has n.p. cells in 2011 or 2021");
    check(!POPS.some((p) => YEARS.some((y) => Object.keys(FN_MAIN_RU).some((src) => get(ru.np, [p, y, src])))),
      "First Nations main road-user groups have n.p. cells");

    return {
      populations: POPS,
      annual,
      ageOrder: FN_AGES, remotenessOrder: FN_REMOTE, counterpartyOrder: CP_ORDER,
      roadUserOrder: FN_RU_ORDER,
      ageMix: mix(FN_AGES, (p, y, c) => get(age.sum, [p, y, c]), total),
      remotenessMix: mix(FN_REMOTE, (p, y, c) => get(rem.sum, [p, y, c]), known),
      unknownResidence: POPS.flatMap((p) => [2011, 2021].map((y) => ({ population: p, year: y, hospitalisations: int(total(p, y) - known(p, y)) }))),
      roadUserMix: mix(FN_RU_ORDER, ruGet, total),
      counterpartyMix: mix(CP_ORDER, (p, y, c) => get(cp.sum, [p, y, c]), total),
    };
  }

  /* ------------------------------------------------------------ assemble */
  function buildStoryData(tables) {
    const national = buildNational(tables.national);
    return {
      national,
      state: buildState(tables, national.yearly),
      firstNations: buildFirstNations(tables),
    };
  }

  let pending = null;
  function loadStoryData() {
    if (!pending) {
      const keys = Object.keys(FILES);
      pending = Promise.all(keys.map((k) => d3.csv(BASE + FILES[k])))
        .then((parsed) => {
          const tables = {};
          keys.forEach((k, i) => { tables[k] = parsed[i]; });
          return buildStoryData(tables);
        });
    }
    return pending;
  }

  window.loadStoryData = loadStoryData;
})();
