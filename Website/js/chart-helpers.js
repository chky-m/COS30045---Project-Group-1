/* chart-helpers.js - SVG building blocks shared by the chart files (all drawn with D3).
 *   U.svg            creates an accessible <svg role="img" aria-label=...>
 *   U.hatch          diagonal-hatch <pattern> for break-affected marks
 *   U.textureFill    a colour with light stripes or dots, for colours that merge under colour blindness
 *   U.breakMarker    dashed vertical rule with a ⚠ label (series breaks)
 *   U.textBg, U.note annotation text (with a page-coloured box behind it)
 *   U.axisTitle, U.styleAxis, U.clampTicks   axis styling
 *   U.fitText        wraps over-long titles after drawing
 *   U.relax          nudges direct labels apart so they don't overlap
 *   U.populationMixChart  100% stacked bars, First Nations vs non-Indigenous, 2011 and 2021 (F2, F3)
 */
(function () {
  "use strict";
  const U = window.U;
  if (!U) return;

  /* ------------------------------------------------------------ svg + annotations */
  U.svg = (el, w, h, label) =>
    d3.select(el).append("svg")
      .attr("viewBox", `0 0 ${w} ${h}`)
      .attr("width", w).attr("height", h)
      .attr("role", "img")
      .attr("aria-label", label);

  U.hatch = (svg, id, color = "#6B7280", bg = "none") => {
    let defs = svg.select("defs");
    if (defs.empty()) defs = svg.append("defs");
    const p = defs.append("pattern").attr("id", id).attr("patternUnits", "userSpaceOnUse")
      .attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(45)");
    if (bg !== "none") p.append("rect").attr("width", 6).attr("height", 6).attr("fill", bg);
    p.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6)
      .attr("stroke", color).attr("stroke-width", 1.6).attr("stroke-opacity", 0.75);
    return `url(#${id})`;
  };

  /**
   * Fill for a bar or segment: `color` alone when `kind` is empty, otherwise a <pattern> of that
   * colour with light "stripes" or "dots" (see U.ROAD_USER_TEXTURE). The light marks only raise
   * the contrast for the dark labels U.inkOn picks on these colours. `prefix` keeps pattern ids
   * unique when several charts are on the page.
   * GenAI-assisted (Claude): drafted with Claude; the colour pairs were checked with a
   *   deuteranopia/protanopia simulation and the result reviewed in the browser by Tran Trung Tin.
   */
  U.textureFill = (svg, prefix, color, kind) => {
    if (!kind) return color;
    const id = `${prefix}-tex-${kind}`;
    if (svg.select(`#${id}`).empty()) {
      let defs = svg.select("defs");
      if (defs.empty()) defs = svg.insert("defs", ":first-child");
      const p = defs.append("pattern").attr("id", id).attr("patternUnits", "userSpaceOnUse")
        .attr("width", 6).attr("height", 6);
      p.append("rect").attr("width", 6).attr("height", 6).attr("fill", color);
      if (kind === "stripes") {
        p.attr("patternTransform", "rotate(45)");
        p.append("line").attr("x1", 1.5).attr("y1", 0).attr("x2", 1.5).attr("y2", 6)
          .attr("stroke", "#FFFFFF").attr("stroke-width", 1.6).attr("stroke-opacity", 0.5);
      } else {
        p.append("circle").attr("cx", 3).attr("cy", 3).attr("r", 1.3).attr("fill", "#FFFFFF").attr("fill-opacity", 0.6);
      }
    }
    return `url(#${id})`;
  };

  /** Halo in the segment's own colour (seen at `opacity`) round labels on textured fills. */
  U.textureHalo = (textSel, colorOf, opacityOf = () => 1) => {
    textSel.filter((d) => colorOf(d)).each(function (d) {
      const c = d3.rgb(colorOf(d)), o = opacityOf(d), mix = (v) => Math.round(v * o + 255 * (1 - o));
      d3.select(this).style("stroke", d3.rgb(mix(c.r), mix(c.g), mix(c.b)).formatHex())
        .style("stroke-width", "3px").style("stroke-linejoin", "round").style("paint-order", "stroke");
    });
  };

  /** Dashed vertical rule with a small "⚠ label". `lines` may be a string or an array (multi-line). */
  U.breakMarker = (g, x, y0, y1, lines, { anchor = "start", dx = 4, dy = 0, warn = true } = {}) => {
    const m = g.append("g").attr("class", "break-marker");
    m.append("line").attr("x1", x).attr("x2", x).attr("y1", y0).attr("y2", y1)
      .attr("stroke", U.C.annot).attr("stroke-dasharray", "4 3").attr("stroke-width", 1);
    if (lines) {
      const arr = Array.isArray(lines) ? lines : [lines];
      const t = m.append("text").attr("class", "annot").attr("x", x + (anchor === "end" ? -dx : dx))
        .attr("y", y0 + 11 + dy).attr("text-anchor", anchor);
      arr.forEach((s, i) => t.append("tspan").attr("x", x + (anchor === "end" ? -dx : dx))
        .attr("dy", i ? 13 : 0).text((i === 0 && warn ? "⚠ " : "") + s));
    }
    return m;
  };

  /** Put a page-coloured box behind a text node so rules and lines never run through it. */
  U.textBg = (textSel, pad = 2) => {
    const n = textSel.node();
    if (!n || !n.getBBox) return;
    let b;
    try { b = n.getBBox(); } catch (e) { return; }
    if (!b.width) return;
    d3.select(n.parentNode).insert("rect", () => n).attr("class", "text-bg")
      .attr("x", b.x - pad).attr("y", b.y - 1).attr("width", b.width + pad * 2).attr("height", b.height + 2)
      .attr("fill", "#FBFAF7").attr("rx", 2);
  };

  /** Italic annotation text; `lines` string or array. */
  U.note = (g, x, y, lines, anchor = "start", cls = "annot") => {
    const arr = Array.isArray(lines) ? lines : [lines];
    const t = g.append("text").attr("class", cls).attr("x", x).attr("y", y).attr("text-anchor", anchor);
    arr.forEach((s, i) => t.append("tspan").attr("x", x).attr("dy", i ? 13 : 0).text(s));
    return t;
  };

  /** Axis title. Default: centred text (x-axis titles under the axis). `anchor: "start"` for a
   *  category (y) title above row labels; `rotate: true` for a vertical title beside a y-axis. */
  U.axisTitle = (g, x, y, text, { anchor = "middle", rotate = false } = {}) => {
    const t = g.append("text").attr("class", "axis-title").attr("text-anchor", anchor).text(text);
    return rotate ? t.attr("transform", `translate(${x},${y}) rotate(-90)`) : t.attr("x", x).attr("y", y);
  };

  /** Recessive axis styling helper. */
  U.styleAxis = (sel) => {
    sel.attr("class", "axis");
    sel.select(".domain").remove();
    return sel;
  };

  /** Anchor the first and last tick labels inward so they never hang outside the chart box. */
  U.clampTicks = (axisSel) => {
    const t = axisSel.selectAll(".tick text");
    const n = t.size();
    t.attr("text-anchor", (d, i) => (i === 0 ? "start" : i === n - 1 ? "end" : "middle"));
    return axisSel;
  };

  /** After a chart is drawn: wrap any axis or panel title that is wider than the chart, and
   *  nudge it back inside, so long titles never run off the edge on a narrow screen. */
  U.fitText = (svgNode) => {
    if (!svgNode) return;
    const box = svgNode.getBoundingClientRect();
    if (!box.width) return;
    const pad = 2;
    svgNode.querySelectorAll("text.axis-title, text.panel-title").forEach((t) => {
      if (t.getAttribute("transform") && /rotate/.test(t.getAttribute("transform"))) return;
      let r = t.getBoundingClientRect();
      if (r.left >= box.left - 0.5 && r.right <= box.right + 0.5) return;
      const words = t.textContent.split(/\s+/);
      const x = +t.getAttribute("x") || 0;
      // room available, in px (viewBox width = rendered width for these charts)
      const avail = box.width - 2 * pad;
      const lines = [];
      let cur = "";
      const tSel = d3.select(t).text("");
      const probe = tSel.append("tspan");
      words.forEach((w) => {
        const tryLine = cur ? cur + " " + w : w;
        probe.text(tryLine);
        if (probe.node().getComputedTextLength() > avail && cur) { lines.push(cur); cur = w; } else cur = tryLine;
      });
      lines.push(cur);
      tSel.text("").selectAll("tspan").data(lines).join("tspan")
        .attr("x", x).attr("dy", (d, i) => (i ? "1.2em" : 0)).text((d) => d);
      // shift the whole title back inside the chart box if it still hangs over an edge
      r = t.getBoundingClientRect();
      let dx = 0;
      if (r.left < box.left + pad) dx = box.left + pad - r.left;
      else if (r.right > box.right - pad) dx = box.right - pad - r.right;
      if (dx) t.querySelectorAll("tspan").forEach((ts) => ts.setAttribute("x", x + dx));
      // a wrapped title adds a line: make the svg taller so the new line is not cut off
      const over = t.getBoundingClientRect().bottom - svgNode.getBoundingClientRect().bottom;
      if (over > 0) {
        const vb = svgNode.viewBox.baseVal, add = Math.ceil(over) + 4;
        svgNode.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.width} ${vb.height + add}`);
        svgNode.setAttribute("height", +svgNode.getAttribute("height") + add);
      }
    });
  };

  /** Push label positions apart (1-D) so they keep at least `gap` px between them. */
  U.relax = (items, gap = 13, min = -Infinity, max = Infinity) => {
    const a = items.slice().sort((p, q) => p.y - q.y);
    for (let iter = 0; iter < 60; iter++) {
      let moved = false;
      for (let i = 1; i < a.length; i++) {
        const d = a[i].y - a[i - 1].y;
        if (d < gap) {
          const s = (gap - d) / 2;
          a[i].y += s; a[i - 1].y -= s; moved = true;
        }
      }
      a.forEach((p) => { p.y = Math.max(min, Math.min(max, p.y)); });
      if (!moved) break;
    }
    return items;
  };

  /* ------------------------------------------------------------ F2-F3 population mix */
  /** 100% stacked bars, one per population x year (2011 and 2021: the years with no n.p. cells in
   *  the age table). `S` = { key, order, title, colors, label(c), note? } picks the firstNations
   *  table to draw; returns a { render, table } chart module. */
  U.populationMixChart = (S) => {
    const { fmt } = U;
    const FN = "First Nations people", NI = "Non-Indigenous";
    const POP_LABEL = { [FN]: "First Nations people", [NI]: "Non-Indigenous people" };

    function build(D, S) {
      const F = D.firstNations, cats = F[S.order];
      const rows = [];
      [FN, NI].forEach((p) => [2011, 2021].forEach((yr) => {
        let x0 = 0;
        const segs = cats.map((c) => {
          const r = F[S.key].find((d) => d.population === p && d.year === yr && d.category === c);
          const s = { pop: p, year: yr, cat: c, n: r.hospitalisations, share: r.share, x0 };
          x0 += r.share;
          return s;
        });
        rows.push({ pop: p, year: yr, segs });
      }));
      return { cats, rows };
    }

    function render(el, D, opts, S) {
      const W = opts.width, narrow = U.isNarrow(W);
      const { cats, rows } = build(D, S);
      U.legend(el, cats.map((c) => ({ label: S.label(c), color: S.colors[c] })));

      const lab = narrow ? 44 : 60, barH = narrow ? 26 : 30, gap = 8, groupGap = 34;
      const m = { top: 26, right: 8, bottom: 52 };
      const bw = W - lab - m.right;
      const H = m.top + 2 * (groupGap + 2 * (barH + gap)) + m.bottom;
      const fn21 = rows[1], ni21 = rows[3];
      const big = (r) => r.segs.reduce((a, b) => (b.share > a.share ? b : a));
      const svg = U.svg(el, W, H,
        `100 percent stacked bars comparing First Nations and non-Indigenous patients in 2011 and 2021. ${S.title}. ` +
        `2021: largest First Nations group ${S.label(big(fn21).cat)} (${fmt.pct(big(fn21).share)}); largest non-Indigenous group ${S.label(big(ni21).cat)} (${fmt.pct(big(ni21).share)}).`);
      const g = svg.append("g").attr("transform", `translate(0,${m.top})`);
      const x = d3.scaleLinear().domain([0, 100]).range([lab, lab + bw]);
      U.axisTitle(g, 0, -10, "Population and year", { anchor: "start" });

      let yPos = 0;
      const placed = [];
      [FN, NI].forEach((p) => {
        yPos += groupGap;
        g.append("text").attr("class", "panel-title").attr("x", 0).attr("y", yPos - 10)
          .attr("fill", U.C.ink).text(POP_LABEL[p]);
        rows.filter((r) => r.pop === p).forEach((r) => { placed.push({ r, y: yPos }); yPos += barH + gap; });
      });

      const row = g.append("g").selectAll("g").data(placed).join("g").attr("transform", (d) => `translate(0,${d.y})`);
      row.append("text").attr("class", "row-label").attr("x", 0).attr("y", barH / 2 + 4).text((d) => d.r.year);
      const seg = row.selectAll("g.seg").data((d) => d.r.segs).join("g").attr("class", "seg");
      seg.append("rect").attr("x", (d) => x(d.x0) + 0.5).attr("width", (d) => Math.max(0, x(d.x0 + d.share) - x(d.x0) - 1))
        .attr("height", barH).attr("rx", 2).attr("fill", (d) => S.colors[d.cat]);
      seg.filter((d) => x(d.x0 + d.share) - x(d.x0) > (narrow ? 30 : 36)).append("text").attr("class", "seg-label")
        .attr("x", (d) => x(d.x0 + d.share / 2)).attr("y", barH / 2 + 4).attr("text-anchor", "middle")
        .attr("fill", (d) => U.inkOn(S.colors[d.cat])).text((d) => Math.round(d.share) + "%");

      seg.on("pointermove pointerdown", (ev, d) => {
        seg.classed("dim", (o) => o.cat !== d.cat);
        const other = rows.find((r) => r.pop === d.pop && r.year !== d.year).segs.find((s) => s.cat === d.cat);
        const peer = rows.find((r) => r.pop !== d.pop && r.year === d.year).segs.find((s) => s.cat === d.cat);
        U.tip.show(ev, `<div class="tt-title"><span class="tt-sw" style="background:${S.colors[d.cat]}"></span>${S.label(d.cat)}</div>` +
          U.tip.row(`${POP_LABEL[d.pop]}, ${d.year}`, `${fmt.int(d.n)} (${fmt.pct(d.share)})`) +
          U.tip.row(`Same group, ${other.year}`, fmt.pct(other.share)) +
          U.tip.row(`${POP_LABEL[peer.pop]}, ${d.year}`, fmt.pct(peer.share)) +
          (S.note ? `<div class="tt-note">${S.note}</div>` : ""));
      }).on("pointerleave", (ev) => { seg.classed("dim", false); U.tip.hide(ev); });

      U.styleAxis(g.append("g").attr("transform", `translate(0,${yPos + 2})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 5).tickFormat((v) => v + "%"))).call(U.clampTicks);
      U.axisTitle(g, lab + bw / 2, yPos + 40, S.title);
    }

    function table(D, opts, S) {
      const { cats, rows } = build(D, S);
      return {
        caption: `${S.title.replace(/ \((.*?),? ?%\)$/, (m, k) => (k ? ` (${k})` : ""))}: First Nations and non-Indigenous people, 2011 and 2021 (% and count)`,
        columns: [{ key: "who", label: "Population, year" }].concat(cats.map((c) => ({ key: c, label: S.label(c), num: true }))),
        rows: rows.map((r) => {
          const o = { who: `${POP_LABEL[r.pop]}, ${r.year}` };
          r.segs.forEach((s) => { o[s.cat] = `${fmt.pct(s.share)} (${fmt.int(s.n)})`; });
          return o;
        }),
      };
    }

    return { render: (el, D, o) => render(el, D, o, S), table: (D, o) => table(D, o, S) };
  };
})();
