/* interactions.js - how readers interact with the charts.
 *   U.keynav     keyboard access: arrow keys step through a chart's marks, Enter selects, Escape clears
 *   U.legend     HTML legend (swatches + labels), optionally as toggle buttons
 *   U.dataTable  "View data table" contents
 *   U.tip        a single shared tooltip (hover on desktop, tap-to-show on touch)
 *   U.state      linked selected-state store for S1-S5
 *   U.debounce
 *
 * GenAI-assisted (Claude): U.keynav (keyboard stepping that reuses each chart's own pointer
 *   handlers) was drafted with Claude. Reviewed and tested with the keyboard on all 14 charts by
 *   Tran Trung Tin.
 * Accessibility: charts get tabindex="0" and an aria-label hint (WCAG 2.1.1, 4.1.2); the tooltip is
 *   aria-hidden because the aria-label and the data table carry the same values; on touch the
 *   tooltip stays until the reader taps elsewhere (WCAG 1.4.13).
 */
(function () {
  "use strict";
  const U = window.U;
  if (!U) return;

  /** Keyboard access for a drawn chart (G5, G7): Tab focuses the chart, arrow keys step
   *  through its marks and show the same tooltip and fade as hover, Enter or Space selects
   *  (same as a click), Escape clears. It reuses each chart's own pointer handlers, so mouse,
   *  touch and keyboard always behave the same. Wide hover overlays (line charts) are stepped
   *  through at their x-axis ticks. */
  U.keynav = (svg) => {
    if (!svg || svg.dataset.keynav) return;
    svg.dataset.keynav = "1";
    svg.setAttribute("tabindex", "0");
    const hint = " Keyboard: arrow keys step through the values, Enter selects, Escape clears.";
    svg.setAttribute("aria-label", (svg.getAttribute("aria-label") || "") + hint);
    const hovers = (n) => (n.__on || []).some((o) => o.type === "pointermove" || o.type === "mouseover" || o.type === "mousemove");
    const stops = () => {
      const box = svg.getBoundingClientRect();
      const out = [];
      svg.querySelectorAll("*").forEach((n) => {
        if (!hovers(n)) return;
        const r = n.getBoundingClientRect();
        if (!r.width && !r.height) return;
        if (r.width > box.width * 0.4 && r.height > box.height * 0.25) {
          // a plot-sized hover overlay (line charts): stop at each x-axis tick inside it
          const xs = new Set();
          svg.querySelectorAll(".tick").forEach((t) => {
            const m = /translate\(\s*([-\d.]+)[ ,]+0\s*\)/.exec(t.getAttribute("transform") || "");
            if (!m || t.closest("[transform*='rotate']")) return;
            const label = t.querySelector("text");
            if (!label || !label.textContent.trim()) return; // grid lines have no label
            const tr = label.getBoundingClientRect(), cx = Math.round(tr.left + tr.width / 2);
            if (cx >= r.left - 1 && cx <= r.right + 1) xs.add(cx);
          });
          [...xs].sort((p, q) => p - q).forEach((cx) => out.push({ n, x: cx, y: r.top + r.height / 2 }));
        } else out.push({ n, x: r.left + r.width / 2, y: r.top + r.height / 2 });
      });
      // reading order, and one stop per position (a mark and its hit area share one stop)
      out.sort((p, q) => (Math.abs(p.y - q.y) > 6 ? p.y - q.y : p.x - q.x));
      return out.filter((p, k) => !k || Math.abs(p.x - out[k - 1].x) > 3 || Math.abs(p.y - out[k - 1].y) > 3);
    };
    let i = -1, cur = null;
    const fire = (type, s) => s && s.n.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: s.x, clientY: s.y, pointerType: "mouse" }));
    const clear = () => { fire("pointerleave", cur); fire("mouseout", cur); U.tip.hide(); cur = null; i = -1; };
    svg.addEventListener("keydown", (ev) => {
      const k = ev.key;
      if (k === "Escape") { clear(); if (U.state.selected) U.state.clear(); return; }
      if ((k === "Enter" || k === " ") && cur) { ev.preventDefault(); fire("pointerdown", cur); cur.n.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: cur.x, clientY: cur.y })); return; }
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k];
      if (step == null && k !== "Home" && k !== "End") return;
      ev.preventDefault();
      const all = stops();
      if (!all.length) return;
      if (cur) { fire("pointerleave", cur); fire("mouseout", cur); }
      i = k === "Home" ? 0 : k === "End" ? all.length - 1 : Math.max(0, Math.min(all.length - 1, i + step));
      cur = all[i];
      fire("pointermove", cur);
      fire("mouseover", cur);
    });
    svg.addEventListener("blur", clear);
  };

  /* ------------------------------------------------------------ legend + table */
  /**
   * items: [{key, label, color, shape:"swatch"|"line"|"dot"|"ring"|"hatch"|"dash", texture:"stripes"|"dots"}]
   * If onToggle is given, items render as buttons with aria-pressed (keyboard accessible).
   */
  U.legend = (el, items, { onToggle = null, active = null, label = "Legend" } = {}) => {
    const wrap = d3.select(el).append("div").attr("class", "legend").attr("role", "group")
      .attr("aria-label", label);
    items.forEach((it) => {
      const node = onToggle
        ? wrap.append("button").attr("type", "button").attr("class", "legend-item legend-btn")
            .attr("aria-pressed", active === it.key ? "true" : "false")
            .on("click", () => onToggle(it.key))
        : wrap.append("span").attr("class", "legend-item");
      node.append("span").attr("class", `key key-${it.shape || "swatch"}` + (it.texture ? ` tex-${it.texture}` : ""))
        .style("--c", it.color || U.C.navy).attr("aria-hidden", "true");
      node.append("span").text(it.label);
    });
    return wrap;
  };

  U.dataTable = (el, columns, rows, caption) => {
    el.innerHTML = "";
    // the wrapper scrolls sideways on phones, so it must be reachable by keyboard (WCAG 2.1.1)
    el.setAttribute("tabindex", "0"); el.setAttribute("role", "region");
    el.setAttribute("aria-label", caption ? `Data table: ${caption}` : "Data table");
    const t = d3.select(el).append("table").attr("class", "data-table");
    if (caption) t.append("caption").text(caption);
    t.append("thead").append("tr").selectAll("th").data(columns).join("th")
      .attr("scope", "col").attr("class", (c) => (c.num ? "num" : null)).text((c) => c.label);
    t.append("tbody").selectAll("tr").data(rows).join("tr").selectAll("td")
      .data((r) => columns.map((c) => ({ c, v: c.fmt ? c.fmt(r[c.key], r) : r[c.key] })))
      .join("td").attr("class", (d) => (d.c.num ? "num" : null)).text((d) => (d.v == null ? "n/a" : d.v));
    tableScrollHint(el);
  };

  // A "scroll sideways" line above a data table that is wider than its box (phones). The table
  // sits in a closed <details>, so its width is only known once opened: a ResizeObserver rechecks
  // whenever the box changes size, including on open and on rotation.
  // GenAI-assisted (Claude): drafted with Claude, tested at 375 px and 1280 px by Tran Trung Tin.
  const hintObserver = window.ResizeObserver ? new ResizeObserver((entries) => entries.forEach((e) => {
    const el = e.target, hint = el.previousElementSibling;
    if (hint && hint.classList.contains("table-hint")) hint.hidden = el.scrollWidth <= el.clientWidth + 1;
  })) : null;
  function tableScrollHint(el) {
    if (!hintObserver) return;
    if (!el.previousElementSibling || !el.previousElementSibling.classList.contains("table-hint")) {
      const hint = document.createElement("p");
      hint.className = "chart-note table-hint";
      hint.hidden = true;
      hint.textContent = "Scroll sideways to see every column →";
      el.parentNode.insertBefore(hint, el);
      hintObserver.observe(el);
    }
    // the columns change with the chart's toggles: recheck after the new table is laid out
    requestAnimationFrame(() => {
      el.previousElementSibling.hidden = el.scrollWidth <= el.clientWidth + 1;
    });
  }

  /* ------------------------------------------------------------ tooltip */
  // decorative for assistive tech: SVG aria-labels and the data tables are the accessible path
  const tipEl = d3.create("div").attr("class", "rc-tooltip").attr("aria-hidden", "true")
    .property("hidden", true).node();
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(tipEl));
  let lastPointer = "mouse";
  U.tip = {
    show(event, html) {
      if (!tipEl.isConnected) document.body.appendChild(tipEl);
      lastPointer = event.pointerType || (event.type && event.type.startsWith("touch") ? "touch" : "mouse");
      tipEl.innerHTML = html;
      tipEl.hidden = false;
      const pad = 14, vw = window.innerWidth, vh = window.innerHeight;
      const r = tipEl.getBoundingClientRect();
      let x = event.clientX + pad, y = event.clientY + pad;
      if (x + r.width > vw - 8) x = Math.max(8, event.clientX - r.width - pad);
      if (y + r.height > vh - 8) y = Math.max(8, event.clientY - r.height - pad);
      tipEl.style.left = x + "px";
      tipEl.style.top = y + "px";
    },
    hide(event) {
      // On touch, keep the tooltip until the reader taps elsewhere (tap-to-show).
      if (event && (event.pointerType === "touch" || lastPointer === "touch") && event.type === "pointerleave") return;
      tipEl.hidden = true;
    },
    /** Colour swatch for a tooltip title; textured like the mark when `texture` is given. */
    swatch: (color, texture) =>
      texture ? `<span class="tt-sw tex-${texture}" style="--c:${color}"></span>` : `<span class="tt-sw" style="background:${color}"></span>`,
    row: (k, v, swatch) =>
      `<div class="tt-row">${swatch ? `<span class="tt-sw" style="background:${swatch}"></span>` : ""}<span>${k}</span><b>${v}</b></div>`,
  };
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest || !e.target.closest("svg")) tipEl.hidden = true;
  });
  window.addEventListener("scroll", () => { if (lastPointer !== "touch") tipEl.hidden = true; }, { passive: true });

  /* ------------------------------------------------------------ linked state selection (S1-S5) */
  const listeners = [];
  U.state = {
    selected: null,
    set(s) {
      this.selected = this.selected === s ? null : s;
      listeners.forEach((fn) => fn(this.selected));
    },
    clear() { this.selected = null; listeners.forEach((fn) => fn(null)); },
    on(fn) { listeners.push(fn); },
  };

  /* ------------------------------------------------------------ misc */
  U.debounce = (fn, ms = 150) => {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  };
})();
