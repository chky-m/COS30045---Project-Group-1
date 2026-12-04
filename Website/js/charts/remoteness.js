/* charts/remoteness.js - Remoteness of usual residence: national road-user mix (N5) and First Nations (F3). */

/* N5 - Remoteness of usual residence
 * Question: Does the injury profile differ by where patients live?
 * Data:     D.national.remotenessRoadUser (road-user mix, 2011-2021),
 *           national.remoteness (deathsPer1000 2011-2019, bedDaysPerCase1520 Jul 2015-Jun 2020)
 * Note:     the "Missing" residence group stays visible as its own row (QA m3).
 *           Cyclist and pedestrian segments are textured as well as coloured (U.textureFill).
 */
(function () {
  const { fmt, C, ROAD_USER_COLORS: RC } = U;
  const LABEL = { "Major Cities": "Major cities", Regional: "Regional", Remote: "Remote", Missing: "Residence unknown" };

  function render(el, D, opts) {
    const W = opts.width, narrow = U.isNarrow(W);
    const order = D.national.roadUserOrder;
    const areas = ["Major Cities", "Regional", "Remote", "Missing"];
    const sev = Object.fromEntries(D.national.remoteness.map((d) => [d.category, d]));
    const rows = areas.map((a) => {
      let x0 = 0;
      const segs = order.map((u) => {
        const r = D.national.remotenessRoadUser.find((d) => d.remoteness === a && d.roadUser === u);
        const s = { area: a, roadUser: u, n: r.hospitalisations, share: r.share, x0 };
        x0 += r.share;
        return s;
      });
      return { area: a, segs, sev: sev[a] };
    });

    U.legend(el, order.map((u) => ({ label: u, color: RC[u], texture: U.ROAD_USER_TEXTURE[u] })));

    const labelH = 18, barH = narrow ? 26 : 30, rowH = labelH + barH + 18;
    const statW = narrow ? 92 : 240, bdX = 128;
    const m = { top: 34, right: 8, bottom: 8, left: 0 };
    const iw = W - m.left - m.right, bw = iw - statW - 16;
    const axisY = (rows.length - 1) * rowH + 8 + labelH + barH + 6;
    const H = m.top + axisY + 48;
    const mc = sev["Major Cities"], rg = sev.Regional;
    const svg = U.svg(el, W, H,
      `100 percent stacked bars of patients by road user, for each type of area where patients live, with deaths in hospital per 1,000 patients beside each bar. ` +
      `Cyclists are ${fmt.pct(rows[0].segs.find((s) => s.roadUser === "Pedal cyclist").share)} of major-city patients but ${fmt.pct(rows[2].segs.find((s) => s.roadUser === "Pedal cyclist").share)} of remote cases. ` +
      `Regional residents: ${fmt.dec(rg.deathsPer1000)} deaths per 1,000 versus ${fmt.dec(mc.deathsPer1000)} for major cities.`);
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([0, 100]).range([0, bw]);

    U.axisTitle(g, 0, -16, "Where patients live", { anchor: "start" });
    U.styleAxis(g.append("g").attr("transform", `translate(0,${axisY})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 5).tickFormat((v) => v + "%"))).call(U.clampTicks);
    U.axisTitle(g, bw / 2, axisY + 36, narrow ? "Patients by road user, 2011–2021 (%)" : "Share of patients by road user, 2011–2021 (%)");
    const sx = bw + 16;
    g.append("text").attr("class", "panel-title sev").attr("x", sx).attr("y", -16).text(narrow ? "Deaths/1,000" : "Deaths per 1,000");
    if (!narrow) g.append("text").attr("class", "panel-title").attr("x", sx + bdX).attr("y", -16).text("Days in hospital");
    g.append("text").attr("class", "annot").attr("x", sx).attr("y", -3).text(narrow ? "2011–19" : "2011–2019");
    if (!narrow) g.append("text").attr("class", "annot").attr("x", sx + bdX).attr("y", -3).text("Jul 2015–Jun 2020");

    const row = g.append("g").selectAll("g").data(rows).join("g").attr("transform", (d, i) => `translate(0,${i * rowH + 8})`);
    row.append("text").attr("class", (d) => "row-label" + (d.area === "Missing" ? " muted" : "")).attr("x", 0).attr("y", 12)
      .text((d) => LABEL[d.area] + (d.area === "Missing" ? ` (${fmt.pct(d.sev.shareCases2011_2019)} of patients, ${fmt.pct(d.sev.shareDeaths2011_2019)} of deaths)` : ""));
    const seg = row.append("g").attr("transform", `translate(0,${labelH})`).selectAll("g").data((d) => d.segs).join("g");
    seg.append("rect").attr("x", (d) => x(d.x0) + 1).attr("width", (d) => Math.max(0, x(d.share) - 2)).attr("height", barH)
      .attr("fill", (d) => U.textureFill(svg, "n5", RC[d.roadUser], U.ROAD_USER_TEXTURE[d.roadUser])).attr("rx", 2)
      .attr("fill-opacity", (d) => (d.area === "Missing" ? 0.55 : 1));
    seg.filter((d) => x(d.share) > (narrow ? 30 : 36)).append("text").attr("class", "seg-label")
      .attr("x", (d) => x(d.x0 + d.share / 2)).attr("y", barH / 2 + 4).attr("text-anchor", "middle")
      .attr("fill", (d) => U.inkOn(RC[d.roadUser], d.area === "Missing" ? 0.55 : 1)).text((d) => Math.round(d.share) + "%")
      .call(U.textureHalo, (d) => (U.ROAD_USER_TEXTURE[d.roadUser] ? RC[d.roadUser] : null), (d) => (d.area === "Missing" ? 0.55 : 1));
    seg.on("pointermove pointerdown", (ev, d) => {
      seg.classed("dim", (o) => o.roadUser !== d.roadUser);
      U.tip.show(ev, `<div class="tt-title">${U.tip.swatch(RC[d.roadUser], U.ROAD_USER_TEXTURE[d.roadUser])}${d.roadUser}</div>` +
        U.tip.row("Where patients live", LABEL[d.area]) + U.tip.row("Hospitalisations", fmt.int(d.n)) + U.tip.row("Share of these patients", fmt.pct(d.share)));
    }).on("pointerleave", (ev) => { seg.classed("dim", false); U.tip.hide(ev); });

    // severity column
    const st = row.append("g").attr("transform", `translate(${sx},${labelH + barH / 2 + 6})`);
    st.append("text").attr("class", "stat-num sev").text((d) => fmt.dec(d.sev.deathsPer1000));
    st.append("text").attr("class", "stat-sub").attr("x", narrow ? 44 : 46).text((d) => `${fmt.int(d.sev.deaths2011_2019)} deaths`);
    if (!narrow) st.append("text").attr("class", "stat-num").attr("x", bdX).text((d) => fmt.dec(d.sev.bedDaysPerCase1520));
    else st.append("text").attr("class", "stat-sub").attr("y", 15).text((d) => `${fmt.dec(d.sev.bedDaysPerCase1520)} days in hospital`);
  }

  function table(D) {
    const order = D.national.roadUserOrder;
    const sev = Object.fromEntries(D.national.remoteness.map((d) => [d.category, d]));
    const rows = ["Major Cities", "Regional", "Remote", "Missing"].map((a) => {
      const r = { area: LABEL[a], rate: sev[a].deathsPer1000, bd: sev[a].bedDaysPerCase1520 };
      order.forEach((u) => { r[u] = D.national.remotenessRoadUser.find((d) => d.remoteness === a && d.roadUser === u).share; });
      return r;
    });
    return {
      caption: "Patients by road user (%, 2011–2021) and deaths in hospital, by where patients live",
      columns: [{ key: "area", label: "Where patients live" }]
        .concat(order.map((u) => ({ key: u, label: u, num: true, fmt: (v) => fmt.pct(v) })))
        .concat([{ key: "rate", label: "Deaths per 1,000 patients", num: true, fmt: (v) => fmt.dec(v) },
          { key: "bd", label: "Days in hospital per stay", num: true, fmt: (v) => fmt.dec(v, 2) }]),
      rows,
    };
  }

  Charts.n5 = { render, table };
})();

/* F3 - First Nations vs non-Indigenous: remoteness of usual residence, 2011 and 2021
 * Data:  D.firstNations.remotenessMix (cases with a known usual residence only)
 * Chart: 100% stacked bars drawn by U.populationMixChart (chart-helpers.js).
 */
(function () {
  Charts.f3 = U.populationMixChart({
    key: "remotenessMix", order: "remotenessOrder", title: "Share of patients by where they live (address known, %)",
    colors: { "Major Cities": "#C9D7E8", Regional: "#6F95C2", Remote: "#1F3A5F" },
    label: (c) => (c === "Major Cities" ? "Major cities" : c),
    note: "Share of patients whose address is known.",
  });
})();
