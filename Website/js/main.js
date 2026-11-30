/* main.js - runs the page: fills the figures in the text ([data-stat]), mounts each chart
 * (.chart[data-chart]) and its toggles (.controls[data-chart]), links the state picker to S1-S5,
 * redraws on resize, and keeps the nav, progress bar and back-to-top button in step with scrolling.
 * Every chart file registers Charts.<id> = { render(el, D, opts), table(D, opts), defaults }.
 * The data is built in the browser from the CSVs by data.js (d3.csv); drawing starts once it has loaded.
 */
(function () {
  "use strict";
  const showAll = (cls, html) => document.querySelectorAll(".chart").forEach((el) => {
    el.innerHTML = `<p class="${cls}">${html}</p>`;
  });
  const whenReady = (fn) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn) : fn());
  if (!window.d3 || !window.U || !window.loadStoryData) {
    whenReady(() => showAll("chart-error", "Charts need js/d3.v7.min.js, constants.js, chart-helpers.js, interactions.js and data.js."));
    return;
  }
  whenReady(() => {
    showAll("chart-loading", "Loading data…");
    window.loadStoryData().then(start, (err) => {
      console.error("Chart data failed to load", err);
      showAll("chart-error", location.protocol === "file:"
        ? "The charts read their data from CSV files, which browsers block on a page opened straight from disk. "
          + "Open the site through a local web server instead: VS Code Live Server, or <code>python3 -m http.server</code> in the Website folder."
        : `The chart data could not be loaded (${err.message}).`);
    });
  });

  function start(D) {
    const { fmt } = U;
    const STATE_CHARTS = new Set(["s1", "s2", "s3", "s4", "s5"]);
    const entries = {};

    /* ---------------------------------------------------------- data-bound text
     * Any element with data-stat="key" gets its text from the loaded data, so the figures in
     * the prose always match the charts. */
    const find = (arr, k, v) => arr.find((d) => d[k] === v);
    const nw = (w) => find(D.national.windows, "window", w);
    const rus = (c) => find(D.national.roadUserSeverity, "category", c);
    const age = (c) => find(D.national.ageSeverity, "category", c);
    const ruw = (u, w) => D.national.roadUserWindows.find((d) => d.roadUser === u && d.window === w).pctChange;
    const stw = (s, w) => D.state.windows.find((d) => d.state === s && d.window === w).pctChange;
    const cyc = (s) => find(D.state.cyclists, "state", s);
    const mix = (arr, s, c) => arr.find((d) => d.state === s && d.category === c).shareOfT1;
    const remRU = (a, u) => D.national.remotenessRoadUser.find((d) => d.remoteness === a && d.roadUser === u).share;
    const yr = (y) => find(D.national.yearly, "year", y);

    const STATS = {
      h2021: () => fmt.int(yr(2021).hospitalisations),
      h2011: () => fmt.int(yr(2011).hospitalisations),
      natTotal: () => fmt.int(d3.sum(D.national.yearly, (d) => d.hospitalisations)),
      g1121: () => fmt.signed(nw("2011-2021").pctChange),
      g1821: () => fmt.signed(nw("2018-2021").pctChange),
      cyc1121: () => fmt.signed(ruw("Pedal cyclist", "2011-2021")),
      pedCases: () => fmt.pct(rus("Pedestrian").shareCases2011_2019),
      pedDeaths: () => fmt.pct(rus("Pedestrian").shareDeaths2011_2019),
      a75Cases: () => fmt.pct(age("75+").shareCases2011_2019),
      a75Deaths: () => fmt.pct(age("75+").shareDeaths2011_2019),
      cycCity: () => fmt.pct(remRU("Major Cities", "Pedal cyclist")),
      cycRemote: () => fmt.pct(remRU("Remote", "Pedal cyclist")),
      qld1821: () => fmt.signed(stw("Qld", "2018-2021")),
      nsw1821: () => fmt.signed(stw("NSW", "2018-2021")),
      // highest and lowest state growth since 2018 (computed, so the takeaway names the true ends of the range)
      hi1821: () => fmt.signed(d3.max(D.state.windows.filter((d) => d.window === "2018-2021"), (d) => d.pctChange)),
      lo1821: () => fmt.signed(d3.min(D.state.windows.filter((d) => d.window === "2018-2021"), (d) => d.pctChange)),
      hiName1821: () => U.STATE_NAMES[d3.greatest(D.state.windows.filter((d) => d.window === "2018-2021"), (d) => d.pctChange).state],
      loName1821: () => U.STATE_NAMES[d3.least(D.state.windows.filter((d) => d.window === "2018-2021"), (d) => d.pctChange).state],
      vicDrop12: () => {
        const h = (half) => D.state.halfYearly.find((d) => d.state === "Vic" && d.year === 2012 && d.half === half).hospitalisations;
        return fmt.pct(Math.abs(h("Jul-Dec") / h("Jan-Jun") - 1) * 100);
      },
      actCyc: () => fmt.signed(cyc("ACT").pctChange),
      waCyc: () => fmt.signed(cyc("WA").pctChange),
      actCycShare: () => fmt.pct(mix(D.state.roadUserMix, "ACT", "Pedal cyclist")),
      gapMin: () => fmt.pct(d3.min(D.state.reconciliation, (d) => d.gapPct)),
      gapMax: () => fmt.pct(d3.max(D.state.reconciliation, (d) => d.gapPct)),
      // ---- First Nations (firstNations.*; annual totals = workbook Table 1)
      ...fnStats(),
    };

    function fnStats() {
      const F = D.firstNations;
      if (!F) return {};
      const FN = "First Nations people", NI = "Non-Indigenous";
      const an = (y) => find(F.annual, "year", y);
      const tot = (p, y) => (p === FN ? an(y).firstNations : an(y).nonIndigenous);
      const mx = (arr, p, y, c) => arr.find((d) => d.population === p && d.year === y && d.category === c);
      const u26 = (p) => ["0-7", "8-16", "17-25"].reduce((s, a) => s + mx(F.ageMix, p, 2021, a).hospitalisations, 0) / tot(p, 2021) * 100;
      return {
        fnChg: () => fmt.signed((an(2021).firstNations / an(2011).firstNations - 1) * 100),
        niChg: () => fmt.signed((an(2021).nonIndigenous / an(2011).nonIndigenous - 1) * 100),
        fnU26: () => fmt.pct(u26(FN)),
        niU26: () => fmt.pct(u26(NI)),
        fnRemote: () => fmt.pct(mx(F.remotenessMix, FN, 2021, "Remote").share),
        niRemote: () => fmt.pct(mx(F.remotenessMix, NI, 2021, "Remote").share),
        fnUnknownRes: () => fmt.int(F.unknownResidence.find((d) => d.population === FN && d.year === 2021).hospitalisations),
        fnMotoShare2011: () => fmt.pct(mx(F.roadUserMix, FN, 2011, "Motorcyclist").share),
        fnMotoShare2021: () => fmt.pct(mx(F.roadUserMix, FN, 2021, "Motorcyclist").share),
      };
    }

    function bindStats() {
      document.querySelectorAll("[data-stat]").forEach((el) => {
        const f = STATS[el.dataset.stat];
        try { el.textContent = f ? f() : "?"; } catch (e) { el.textContent = "?"; console.error("stat", el.dataset.stat, e); }
      });
    }

    /* ---------------------------------------------------------- charts */
    function draw(id) {
      const e = entries[id];
      const w = Math.floor(e.el.clientWidth);
      if (!w) return;
      e.lastW = w;
      // controls built inside the chart (N2 legend, S4 sort chips) are rebuilt on redraw:
      // remember which one had keyboard focus and give it back afterwards.
      const f = document.activeElement;
      const refocus = f && f !== e.el && e.el.contains(f) && f.tagName === "BUTTON" ? f.textContent : null;
      const svgFocus = f && e.el.contains(f) && f.tagName.toLowerCase() === "svg";
      e.el.innerHTML = "";
      try {
        Charts[id].render(e.el, D, Object.assign(e.opts, { width: w, selectedState: U.state.selected, rerender: () => { draw(id); fillTable(id); syncControls(id); } }));
        e.el.querySelectorAll("svg").forEach(U.fitText);
        e.el.querySelectorAll("svg[role='img']").forEach(U.keynav);
        if (svgFocus) { const s = e.el.querySelector("svg[tabindex]"); if (s) s.focus(); }
      } catch (err) {
        console.error(`Chart ${id} failed`, err);
        e.el.innerHTML = `<p class="chart-error">This chart could not be drawn (${err.message}).</p>`;
      }
      if (refocus != null) {
        const b = Array.from(e.el.querySelectorAll("button")).find((x) => x.textContent === refocus);
        if (b) b.focus();
      }
    }
    function fillTable(id) {
      const t = document.getElementById("table-" + id);
      if (!t || !Charts[id].table) return;
      const spec = Charts[id].table(D, entries[id].opts);
      U.dataTable(t, spec.columns, spec.rows, spec.caption);
    }
    function syncControls(id) {
      document.querySelectorAll(`.controls[data-chart="${id}"] button[data-opt]`).forEach((b) => {
        b.setAttribute("aria-pressed", String(entries[id].opts[b.dataset.opt] === b.dataset.value));
      });
    }

    function mountCharts() {
      const ro = new ResizeObserver((items) => items.forEach((it) => {
        const id = it.target.dataset.chart;
        const e = entries[id];
        if (e && Math.abs(Math.floor(it.contentRect.width) - e.lastW) > 2) e.redraw();
      }));
      document.querySelectorAll(".chart[data-chart]").forEach((el) => {
        const id = el.dataset.chart;
        if (!Charts[id]) { console.error("Missing chart module", id); return; }
        entries[id] = { el, opts: Object.assign({}, Charts[id].defaults || {}), lastW: 0 };
        entries[id].redraw = U.debounce(() => draw(id), 150);
        draw(id); fillTable(id); syncControls(id);
        ro.observe(el);
      });
      // generic toggle buttons: <div class="controls" data-chart="n1"><button data-opt="mode" data-value="annual">
      document.querySelectorAll(".controls[data-chart] button[data-opt]").forEach((b) => {
        b.addEventListener("click", () => {
          const id = b.closest(".controls").dataset.chart;
          entries[id].opts[b.dataset.opt] = b.dataset.value;
          syncControls(id);
          entries[id].el.classList.remove("fade"); void entries[id].el.offsetWidth; entries[id].el.classList.add("fade");
          draw(id); fillTable(id);
        });
      });
    }

    /* ---------------------------------------------------------- linked state selection */
    function mountStateSelector() {
      const bar = document.getElementById("state-buttons");
      if (!bar) return;
      d3.select(bar).selectAll("button.chip").data(D.state.states).join("button")
        .attr("type", "button").attr("class", "chip").attr("data-state", (s) => s)
        .attr("aria-pressed", "false")
        .attr("aria-label", (s) => `${s}: highlight ${U.STATE_NAMES[s]} in charts S1 to S5`)
        .text((s) => s)
        .on("click", (ev, s) => U.state.set(s));
      const clear = document.getElementById("state-clear");
      clear.addEventListener("click", () => U.state.clear());
      const status = document.getElementById("state-status");
      U.state.on((sel) => {
        bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.state === sel)));
        clear.hidden = !sel;
        status.textContent = sel ? `Highlighting ${U.STATE_NAMES[sel]}` : "No state selected";
        STATE_CHARTS.forEach((id) => entries[id] && draw(id));
      });
    }

    /* ---------------------------------------------------------- methods: reconciliation table */
    function mountReconciliation() {
      const el = document.getElementById("recon-table");
      if (!el) return;
      U.dataTable(el, [
        { key: "year", label: "Year" },
        { key: "national", label: "National", num: true, fmt: fmt.int },
        { key: "sumOfStates", label: "Sum of 8 states", num: true, fmt: fmt.int },
        { key: "gap", label: "Gap", num: true, fmt: fmt.int },
        { key: "gapPct", label: "Gap %", num: true, fmt: (v) => fmt.pct(v, 2) },
      ], D.state.reconciliation, "National hospitalisations vs the sum of state T1 totals");
    }

    /* ---------------------------------------------------------- nav, progress bar, back to top */
    function mountNav() {
      const links = Array.from(document.querySelectorAll(".site-nav a[href^='#']"));
      const targets = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
      if (targets.length) {
        const io = new IntersectionObserver((items) => {
          items.forEach((it) => {
            if (!it.isIntersecting) return;
            links.forEach((a) => {
              const on = a.getAttribute("href") === "#" + it.target.id;
              a.classList.toggle("active", on);
              if (on) {
                a.setAttribute("aria-current", "true");
                const ul = a.closest("ul"); // on phones the nav scrolls sideways: keep the active link in view
                if (ul) ul.scrollLeft = Math.max(0, a.offsetLeft - 24);
              }
              else a.removeAttribute("aria-current");
            });
          });
        }, { rootMargin: "-40% 0px -55% 0px" });
        targets.forEach((t) => io.observe(t));
      }
      const bar = document.getElementById("progress");
      const toTop = document.querySelector(".to-top");
      const onScroll = () => {
        const h = document.documentElement;
        if (bar) bar.style.transform = `scaleX(${Math.min(1, h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight))})`;
        if (toTop) toTop.hidden = window.scrollY < window.innerHeight;
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    bindStats();
    mountCharts();
    mountStateSelector();
    mountReconciliation();
    mountNav();
  }
})();
