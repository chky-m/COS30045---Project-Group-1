/* charts/state-trends.js - State & Territory trends: growth (S1), half-yearly series (S2), cyclists by state (S3). */

/* S1 - State growth: tile-grid map + ranked bars
 *
 * GenAI-assisted (Claude): the tile-grid layout, the window-dependent diverging colour limit and the
 *   shared tile/bar selection handler were drafted with Claude while trying different chart styles.
 *   Reviewed, adjusted and checked against Table1_Annual_Hospitalisations.csv by Tran Trung Tin.
 * Accessibility: % change is shown twice (colour on the tile and a labelled bar length), so the
 *   reading never depends on colour alone (WCAG 1.4.1). Tiles and bars share one handler, so
 *   U.keynav gives the same tooltip and Enter-to-select from the keyboard (WCAG 2.1.1).
 * Question: Which jurisdictions grew fastest, once known series breaks are accounted for?
 * Data:     D.state.windows ({state, window, from, to, pctChange, breakFlag})
 * Options:  opts.window = "2018-2021" (default, all comparable) | "2012-2016" | "2011-2021"
 *           opts.selectedState (linked across S1-S5; click a tile or bar to select)
 * Never shows raw-count choropleths or per-capita values (QA guardrail 6).
 */
(function () {
  const { fmt, C } = U;
  // approximate geographic tile positions [col, row]
  const TILES = { NT: [1, 0], Qld: [2, 0], WA: [0, 1], SA: [1, 1], NSW: [2, 1], ACT: [3, 2], Vic: [2, 2], Tas: [2, 3] };
  const NOTE = {
    "2018-2021": "No state changed its counting rules during this window.",
    "2012-2016": "Before the NSW change. ⚠ Victoria's 2012 total mixes its old and new counting rules.",
    "2011-2021": "The whole decade. ⚠ NSW and Victoria changed their counting rules along the way, so their figures are striped.",
  };

  function render(el, D, opts) {
    const win = opts.window || "2018-2021", sel = opts.selectedState;
    const W = opts.width, narrow = U.isNarrow(W);
    const data = D.state.windows.filter((d) => d.window === win).sort((a, b) => b.pctChange - a.pctChange);
    // colour limit per window (legend shows it), never below +/-20% so small changes stay pale
    const lim = Math.max(20, Math.ceil(d3.max(data, (d) => Math.abs(d.pctChange)) / 10) * 10);
    const color = U.divergingColor(lim);

    d3.select(el).append("p").attr("class", "chart-note").text(NOTE[win]);

    const stacked = W < 720;
    const mapW = stacked ? Math.min(W, 360) : Math.round(W * 0.4);
    const barsW = stacked ? W : W - mapW - 32;
    const tile = Math.floor(Math.min(84, (mapW - 12) / 4));
    const mapH = tile * 4 + 70;
    const rowH = 30, barsH = 34 + rowH * data.length + 48;
    const H = stacked ? mapH + 24 + barsH : Math.max(mapH, barsH);
    const top = data[0];
    const svg = U.svg(el, W, H,
      `Tile map and ranked bars of the percentage change in hospitalisations by the state where patients live, ${win}. ` +
      `${data.map((d) => `${d.state} ${fmt.signed(d.pctChange)}${d.breakFlag ? " (crosses a reporting change)" : ""}`).join(", ")}. ` +
      `Counts, not population rates.`);
    const hatch = U.hatch(svg, "s1-hatch", "#1A1D23");

    // ---- tile map
    const gm = svg.append("g").attr("transform", `translate(${stacked ? (W - tile * 4) / 2 : 0},8)`);
    const tiles = gm.selectAll("g").data(data).join("g").attr("class", "tile")
      .attr("transform", (d) => `translate(${TILES[d.state][0] * tile},${TILES[d.state][1] * tile})`)
      .classed("selected", (d) => d.state === sel).classed("dim", (d) => sel && d.state !== sel);
    tiles.append("rect").attr("x", 2).attr("y", 2).attr("width", tile - 4).attr("height", tile - 4).attr("rx", 6)
      .attr("fill", (d) => color(d.pctChange)).attr("stroke", (d) => (d.state === sel ? C.ink : "#fff")).attr("stroke-width", (d) => (d.state === sel ? 3 : 1));
    tiles.filter((d) => d.breakFlag).append("rect").attr("x", 2).attr("y", 2).attr("width", tile - 4).attr("height", tile - 4).attr("rx", 6)
      .attr("fill", hatch).attr("pointer-events", "none");
    tiles.append("text").attr("class", "tile-label").attr("x", tile / 2).attr("y", tile / 2 - 3).attr("text-anchor", "middle")
      .attr("fill", (d) => U.inkOn(color(d.pctChange))).text((d) => d.state + (d.breakFlag ? " ⚠" : ""));
    tiles.append("text").attr("class", "tile-value").attr("x", tile / 2).attr("y", tile / 2 + 14).attr("text-anchor", "middle")
      .attr("fill", (d) => U.inkOn(color(d.pctChange))).text((d) => fmt.signed(d.pctChange, 0));
    // colour legend
    const lg = gm.append("g").attr("transform", `translate(0,${tile * 4 + 14})`);
    const lw = tile * 4, steps = 40;
    d3.range(steps).forEach((i) => lg.append("rect").attr("x", (i * lw) / steps).attr("width", lw / steps + 0.5).attr("height", 10)
      .attr("fill", color(color.domain()[0] + (i / (steps - 1)) * (color.domain()[2] - color.domain()[0]))));
    lg.append("text").attr("class", "annot").attr("y", 24).text(fmt.signed(color.domain()[0], 0) + " fewer");
    lg.append("text").attr("class", "annot").attr("x", lw / 2).attr("y", 24).attr("text-anchor", "middle").text("0");
    lg.append("text").attr("class", "annot").attr("x", lw).attr("y", 24).attr("text-anchor", "end").text("more " + fmt.signed(color.domain()[2], 0));
    lg.append("text").attr("class", "annot").attr("y", 40).text("Warm = more hospitalisations (growth).");

    // ---- ranked bars
    const bx = stacked ? 0 : mapW + 32, by = stacked ? mapH + 24 : 0;
    const gb = svg.append("g").attr("transform", `translate(${bx},${by})`);
    const lab = 52, padR = 52;
    const ext = d3.extent(data, (d) => d.pctChange);
    // leave room left of negative bars for their value labels
    const x = d3.scaleLinear().domain([Math.min(0, ext[0]), Math.max(0, ext[1])]).nice().range([lab + (ext[0] < 0 ? 48 : 0), barsW - padR]);
    const gy = 34;
    U.axisTitle(gb, 0, 14, "State or territory where patients live", { anchor: "start" });
    U.axisTitle(gb, (lab + barsW - padR) / 2, gy + rowH * data.length + 40, `% change in hospitalisations, ${win.replace("-", "–")}`);
    gb.append("g").attr("class", "grid").attr("transform", `translate(0,${gy + rowH * data.length})`)
      .call(d3.axisBottom(x).ticks(narrow ? 3 : 6).tickSize(-rowH * data.length).tickFormat("")).call((s) => s.select(".domain").remove());
    U.styleAxis(gb.append("g").attr("transform", `translate(0,${gy + rowH * data.length})`)
      .call(d3.axisBottom(x).ticks(narrow ? 3 : 6).tickFormat((d) => (d ? fmt.signed(d, 0) : "0%"))));
    gb.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", gy - 4).attr("y2", gy + rowH * data.length).attr("stroke", "#9AA1AC");
    const bars = gb.append("g").selectAll("g").data(data).join("g").attr("class", "bar-row")
      .attr("transform", (d, i) => `translate(0,${gy + i * rowH})`)
      .classed("dim", (d) => sel && d.state !== sel).classed("selected", (d) => d.state === sel);
    bars.append("text").attr("class", "row-label").attr("x", 0).attr("y", rowH / 2 + 4).text((d) => d.state + (d.breakFlag ? " ⚠" : ""));
    bars.append("rect").attr("x", (d) => x(Math.min(0, d.pctChange))).attr("y", 5).attr("height", rowH - 10)
      .attr("width", (d) => Math.max(1, Math.abs(x(d.pctChange) - x(0)))).attr("rx", 3)
      .attr("fill", (d) => color(d.pctChange)).attr("stroke", (d) => (d.state === sel ? C.ink : d3.color(color(d.pctChange)).darker(0.6))).attr("stroke-width", (d) => (d.state === sel ? 2 : 0.75));
    bars.filter((d) => d.breakFlag).append("rect").attr("x", (d) => x(Math.min(0, d.pctChange))).attr("y", 5).attr("height", rowH - 10)
      .attr("width", (d) => Math.abs(x(d.pctChange) - x(0))).attr("fill", hatch).attr("pointer-events", "none");
    bars.append("text").attr("class", "value-label small").attr("y", rowH / 2 + 4)
      .attr("x", (d) => (d.pctChange >= 0 ? x(d.pctChange) + 6 : x(d.pctChange) - 6)).attr("text-anchor", (d) => (d.pctChange >= 0 ? "start" : "end"))
      .text((d) => fmt.signed(d.pctChange));
    bars.append("rect").attr("width", barsW).attr("height", rowH).attr("fill", "transparent");

    // shared interaction for tiles + bars
    [tiles, bars].forEach((s) => s.style("cursor", "pointer")
      .on("click", (ev, d) => U.state.set(d.state))
      .on("pointermove pointerdown", (ev, d) => U.tip.show(ev, `<div class="tt-title">${U.STATE_NAMES[d.state]}</div>` +
        U.tip.row(win.slice(0, 4), fmt.int(d.from)) + U.tip.row(win.slice(5), fmt.int(d.to)) + U.tip.row("Change", fmt.signed(d.pctChange)) +
        (d.breakFlag ? `<div class="tt-note">⚠ Crosses a reporting change: not a like-for-like comparison.</div>` : "") +
        `<div class="tt-note">Click, tap or press Enter to highlight across S1–S5.</div>`))
      .on("pointerleave", (ev) => U.tip.hide(ev)));
  }

  function table(D, opts) {
    const win = (opts && opts.window) || "2018-2021";
    return {
      caption: `Hospitalisations by the state where patients live, ${win}`,
      columns: [
        { key: "state", label: "State" },
        { key: "from", label: win.slice(0, 4), num: true, fmt: fmt.int },
        { key: "to", label: win.slice(5), num: true, fmt: fmt.int },
        { key: "pctChange", label: "% change", num: true, fmt: (v) => fmt.signed(v) },
        { key: "breakFlag", label: "Crosses a counting change", fmt: (v) => (v ? "Yes" : "No") },
      ],
      rows: D.state.windows.filter((d) => d.window === win).sort((a, b) => b.pctChange - a.pctChange),
    };
  }

  Charts.s1 = { render, table, defaults: { window: "2018-2021" } };
})();

/* S2 - Half-yearly small multiples by state
 * Question: What do half-yearly series reveal that annual totals hide (break steps, the 2020 dip,
 *           volatility in small jurisdictions)?
 * Data:     D.state.halfYearly ({state, year, half, period, hospitalisations})
 * Options:  opts.scale = "own" (default; each panel has its own y-scale) | "shared"
 * Shading:  NSW from Jun 2017; Victoria before Jul 2012. Annotated steps computed from the data.
 *
 * GenAI-assisted (Claude): the linked crosshair across the eight panels and the own/shared y-scale
 *   toggle were drafted with Claude. Reviewed and tested by Tran Trung Tin.
 * Accessibility: counting-change periods are hatched as well as labelled, not shown by colour only.
 */
(function () {
  const { fmt, C } = U;

  function render(el, D, opts) {
    const scale = opts.scale || "own", sel = opts.selectedState;
    const W = opts.width, narrow = U.isNarrow(W);
    const states = D.state.states;
    const byState = d3.group(D.state.halfYearly.map((d) => ({ ...d, date: U.halfDate(d.year, d.half) })), (d) => d.state);
    const v = (s, p) => byState.get(s).find((d) => d.period === p).hospitalisations;
    const nswStep = ((v("NSW", "2018 H1") - v("NSW", "2017 H1")) / v("NSW", "2017 H1")) * 100;
    const vicStep = ((v("Vic", "2012 H2") - v("Vic", "2012 H1")) / v("Vic", "2012 H1")) * 100;

    U.legend(el, [
      { label: "Hospitalisations every six months", color: C.navy, shape: "line" },
      { label: "Affected by a counting change", color: "#6B7280", shape: "hatch" },
    ]);
    d3.select(el).append("p").attr("class", "chart-note")
      .text(scale === "own" ? "Each state has its own scale: compare the shape of the lines, not their heights."
        : "All states share one scale: compare sizes; the small territories look flat.");

    const cols = W < 560 ? 2 : 4;
    const gapX = narrow ? 14 : 22, gapY = 26;
    const pw = (W - gapX * (cols - 1)) / cols, ph = Math.round(Math.max(110, Math.min(150, pw * 0.62)));
    const pm = { top: 34, right: 6, bottom: 18, left: 34 };
    const rowsN = Math.ceil(states.length / cols);
    const titleH = 22, footH = 30;
    const H = titleH + rowsN * (pm.top + ph + pm.bottom) + (rowsN - 1) * gapY + footH;
    const svg = U.svg(el, W, H,
      `Eight small line charts of hospitalisations every six months by the state where patients live, 2011 to 2021, ${scale === "own" ? "each with its own scale" : "on a shared scale"}. ` +
      `NSW steps down after its June 2017 counting change (Jan–Jun 2018 ${fmt.signed(nswStep)} on Jan–Jun 2017). ` +
      `Victoria drops ${fmt.signed(vicStep)} from the first to the second half of 2012 after its counting change.`);
    const hatch = U.hatch(svg, "s2-hatch", "#9AA1AC");
    const iw = pw - pm.left - pm.right;
    const x = d3.scaleTime().domain([new Date(2011, 0, 1), new Date(2022, 0, 1)]).range([0, iw]);
    const sharedMax = d3.max(D.state.halfYearly, (d) => d.hospitalisations);
    const crosshairs = [];

    U.axisTitle(svg, 0, 14, "Hospitalisations every six months, by the state where patients live", { anchor: "start" });
    U.axisTitle(svg, W / 2, H - 8, "Half-year, 2011–2021");
    states.forEach((s, i) => {
      const data = byState.get(s);
      const cx = (i % cols) * (pw + gapX), cy = titleH + Math.floor(i / cols) * (pm.top + ph + pm.bottom + gapY);
      const p = svg.append("g").attr("class", "panel").attr("transform", `translate(${cx},${cy})`)
        .classed("dim", sel && sel !== s).classed("selected", sel === s);
      const g = p.append("g").attr("transform", `translate(${pm.left},${pm.top})`);
      const ext = d3.extent(data, (d) => d.hospitalisations);
      const y = scale === "own"
        ? d3.scaleLinear().domain([ext[0] * 0.92, ext[1] * 1.05]).range([ph, 0])
        : d3.scaleLinear().domain([0, sharedMax * 1.05]).range([ph, 0]);

      if (sel === s) p.append("rect").attr("x", -6).attr("y", 2).attr("width", pw + 10).attr("height", pm.top + ph + pm.bottom + 4)
        .attr("rx", 8).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5);
      p.append("text").attr("class", "panel-title").attr("x", pm.left - 30).attr("y", 18).text(s);
      p.append("text").attr("class", "annot").attr("x", pw - 2).attr("y", 18).attr("text-anchor", "end")
        .text(scale === "own" ? `${fmt.int(ext[0])}–${fmt.int(ext[1])}` : "shared scale");

      // break shading
      const shade = (d0, d1) => g.append("rect").attr("x", x(d0)).attr("width", x(d1) - x(d0)).attr("height", ph).attr("fill", hatch).attr("opacity", 0.7);
      if (s === "NSW") shade(new Date(2017, 5, 1), new Date(2022, 0, 1));
      if (s === "Vic") shade(new Date(2011, 0, 1), new Date(2012, 6, 1));

      g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(3).tickSize(-iw).tickFormat("")).call((q) => q.select(".domain").remove());
      U.styleAxis(g.append("g").call(d3.axisLeft(y).ticks(3).tickFormat(d3.format("~s"))));
      U.styleAxis(g.append("g").attr("transform", `translate(0,${ph})`)
        .call(d3.axisBottom(x).tickValues([new Date(2011, 0, 1), new Date(2016, 0, 1), new Date(2021, 0, 1)]).tickFormat(d3.timeFormat("%Y")).tickSizeOuter(0)));
      g.append("path").datum(data).attr("fill", "none").attr("stroke", C.navy).attr("stroke-width", sel === s ? 2.5 : 1.75)
        .attr("d", d3.line().x((d) => x(d.date)).y((d) => y(d.hospitalisations)));

      // step annotations
      if (s === "NSW" && scale === "own") {
        const d = data.find((q) => q.period === "2018 H1");
        g.append("circle").attr("cx", x(d.date)).attr("cy", y(d.hospitalisations)).attr("r", 3.5).attr("fill", C.navy);
        U.note(g, x(d.date) - 4, y(d.hospitalisations) + 18, narrow ? [fmt.signed(nswStep)] : [`Jan–Jun 2018 ${fmt.signed(nswStep)}`, "vs Jan–Jun 2017"], "end");
      }
      if (s === "Vic" && scale === "own") {
        const d = data.find((q) => q.period === "2012 H2");
        g.append("circle").attr("cx", x(d.date)).attr("cy", y(d.hospitalisations)).attr("r", 3.5).attr("fill", C.navy);
        U.note(g, x(d.date) + 8, y(d.hospitalisations) + (narrow ? -6 : 4), narrow ? [fmt.signed(vicStep)] : [`Jul–Dec 2012 ${fmt.signed(vicStep)}`, "vs Jan–Jun 2012"], "start");
      }

      const ch = g.append("g").attr("hidden", true);
      ch.append("line").attr("class", "crosshair").attr("y1", 0).attr("y2", ph);
      ch.append("circle").attr("r", 4).attr("fill", C.navy).attr("stroke", "#fff").attr("stroke-width", 1.5);
      crosshairs.push({ s, ch, y, data });

      const bis = d3.bisector((d) => d.date).center;
      g.append("rect").attr("class", "hit").attr("width", iw).attr("height", ph).attr("fill", "transparent").style("cursor", "pointer")
        .on("pointermove pointerdown", (ev) => {
          const [px] = d3.pointer(ev);
          const idx = bis(data, x.invert(px));
          crosshairs.forEach((c) => {
            const d = c.data[idx];
            c.ch.attr("hidden", null);
            c.ch.select("line").attr("x1", x(d.date)).attr("x2", x(d.date));
            c.ch.select("circle").attr("cx", x(d.date)).attr("cy", c.y(d.hospitalisations));
          });
          const d = data[idx], prev = data[idx - 2];
          U.tip.show(ev, `<div class="tt-title">${U.STATE_NAMES[s]}, ${d.half} ${d.year}</div>` +
            U.tip.row("Hospitalisations", fmt.int(d.hospitalisations)) +
            (prev ? U.tip.row("vs same half a year earlier", fmt.signed(((d.hospitalisations - prev.hospitalisations) / prev.hospitalisations) * 100)) : "") +
            (s === "NSW" && d.date > new Date(2017, 5, 1) ? `<div class="tt-note">⚠ After the NSW counting change (Jun 2017).</div>` : "") +
            (s === "Vic" && d.date < new Date(2012, 6, 1) ? `<div class="tt-note">⚠ Before the Vic counting change (Jul 2012).</div>` : ""));
        })
        .on("pointerleave", (ev) => { crosshairs.forEach((c) => c.ch.attr("hidden", true)); U.tip.hide(ev); })
        .on("click", () => U.state.set(s));
    });
  }

  function table(D) {
    const periods = D.state.halfYearly.filter((d) => d.state === "NSW").map((d) => d.period);
    const rows = periods.map((p) => {
      const r = { period: p };
      D.state.halfYearly.filter((d) => d.period === p).forEach((d) => { r[d.state] = d.hospitalisations; });
      return r;
    });
    return {
      caption: "Hospitalisations every six months, by the state where patients live",
      columns: [{ key: "period", label: "Half-year" }].concat(D.state.states.map((s) => ({ key: s, label: s, num: true, fmt: fmt.int }))),
      rows,
    };
  }

  Charts.s2 = { render, table, defaults: { scale: "own" } };
})();

/* S3 - Cyclists rose in every state
 * Question: Is the national cyclist increase a few states, or everywhere?
 * Data:     D.state.cyclists ({state, y2011, y2021, pctChange}) from state T2 "Pedal cyclist"
 * Chart:    ranked bars of % change 2011 -> 2021 with the two counts labelled.
 */
(function () {
  const { fmt, C, ROAD_USER_COLORS: RC } = U;
  const FLAG = new Set(["NSW", "Vic"]);

  function render(el, D, opts) {
    const sel = opts.selectedState;
    const W = opts.width, narrow = U.isNarrow(W);
    const data = D.state.cyclists.slice().sort((a, b) => b.pctChange - a.pctChange);
    const rowH = 34, lab = 54, countW = narrow ? 0 : 120;
    const m = { top: 30, right: narrow ? 52 : 58, bottom: 50 };
    const H = m.top + rowH * data.length + m.bottom;
    const svg = U.svg(el, W, H,
      `Ranked bar chart of the change in cyclist hospitalisations from 2011 to 2021 by the state where patients live. ` +
      `Every state and territory rose: ${data.map((d) => `${d.state} ${fmt.signed(d.pctChange)}`).join(", ")}.`);
    const x = d3.scaleLinear().domain([0, d3.max(data, (d) => d.pctChange)]).nice().range([lab, W - m.right - countW]);
    const g = svg.append("g").attr("transform", `translate(0,${m.top})`);
    const ih = rowH * data.length;

    U.axisTitle(g, 0, -12, "State or territory", { anchor: "start" });
    U.axisTitle(g, (lab + W - m.right - countW) / 2, ih + 40, "% change in cyclist hospitalisations, 2011–2021");
    if (!narrow) g.append("text").attr("class", "panel-title").attr("x", W - countW + 8).attr("y", -12).text("2011 → 2021");
    g.append("g").attr("class", "grid").attr("transform", `translate(0,${ih})`)
      .call(d3.axisBottom(x).ticks(narrow ? 3 : 5).tickSize(-ih).tickFormat("")).call((s) => s.select(".domain").remove());
    U.styleAxis(g.append("g").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).ticks(narrow ? 3 : 5).tickFormat((d) => (d ? "+" + d + "%" : "0%"))));

    const row = g.append("g").selectAll("g").data(data).join("g").attr("class", "bar-row")
      .attr("transform", (d, i) => `translate(0,${i * rowH})`)
      .classed("dim", (d) => sel && d.state !== sel).classed("selected", (d) => d.state === sel);
    row.append("text").attr("class", "row-label").attr("y", rowH / 2 + 4).text((d) => d.state + (FLAG.has(d.state) ? " ⚠" : ""));
    row.append("rect").attr("x", x(0)).attr("y", 7).attr("height", rowH - 14).attr("width", (d) => x(d.pctChange) - x(0)).attr("rx", 3)
      .attr("fill", RC["Pedal cyclist"]).attr("stroke", (d) => (d.state === sel ? C.ink : "none")).attr("stroke-width", 2);
    row.append("text").attr("class", "value-label small").attr("x", (d) => x(d.pctChange) + 6).attr("y", rowH / 2 + 4)
      .text((d) => fmt.signed(d.pctChange));
    if (!narrow) row.append("text").attr("class", "stat-sub").attr("x", W - countW + 8).attr("y", rowH / 2 + 4)
      .text((d) => `${fmt.int(d.y2011)} → ${fmt.int(d.y2021)}`);
    row.append("rect").attr("width", W).attr("height", rowH).attr("fill", "transparent").style("cursor", "pointer")
      .on("click", (ev, d) => U.state.set(d.state))
      .on("pointermove pointerdown", (ev, d) => U.tip.show(ev, `<div class="tt-title">${U.STATE_NAMES[d.state]}: pedal cyclists</div>` +
        U.tip.row("2011", fmt.int(d.y2011)) + U.tip.row("2021", fmt.int(d.y2021)) + U.tip.row("Change", fmt.signed(d.pctChange)) +
        (FLAG.has(d.state) ? `<div class="tt-note">⚠ ${d.state}'s counting change may affect the road-user mix.</div>` : "") +
        (d.y2011 < 100 ? `<div class="tt-note">Small base (${d.y2011} in 2011): the percentage is volatile.</div>` : "")))
      .on("pointerleave", (ev) => U.tip.hide(ev));
  }

  function table(D) {
    return {
      caption: "Cyclist hospitalisations by the state where patients live, 2011 and 2021",
      columns: [
        { key: "state", label: "State" },
        { key: "y2011", label: "2011", num: true, fmt: fmt.int },
        { key: "y2021", label: "2021", num: true, fmt: fmt.int },
        { key: "pctChange", label: "% change", num: true, fmt: (v) => fmt.signed(v) },
      ],
      rows: D.state.cyclists.slice().sort((a, b) => b.pctChange - a.pctChange),
    };
  }

  Charts.s3 = { render, table };
})();
