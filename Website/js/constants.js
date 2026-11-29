/* constants.js - shared settings for every chart. Loads first, after D3.
 *
 * Creates window.U (shared chart toolkit) and window.Charts (chart registry), then adds:
 *   U.fmt              number formatters (thousands, %, signed %, decimals)
 *   U.ROAD_USER_COLORS one colour per road user, the same in every chart
 *   U.C                semantic colours (navy volume, crimson severity, context grey, ...)
 *   U.divergingColor   S1 growth scale;  U.inkOn  dark or white text for a fill colour
 *   U.STATE_NAMES      full state and territory names
 *   U.halfDate, U.isNarrow
 * Drawing helpers live in chart-helpers.js; tooltip, keyboard, legend and linked state in interactions.js.
 */
(function () {
  "use strict";
  if (!window.d3) return; // main.js shows the "Charts need D3" message
  const U = {};

  /* ------------------------------------------------------------ formatters */
  const MINUS = "−";
  const comma = d3.format(",");
  U.fmt = {
    int: (v) => (v == null ? "n/a" : comma(Math.round(v)).replace("-", MINUS)),
    pct: (v, d = 1) => (v == null ? "n/a" : d3.format(`.${d}f`)(v).replace("-", MINUS) + "%"),
    signed: (v, d = 1) =>
      v == null ? "n/a" : (v > 0 ? "+" : v < 0 ? MINUS : "") + d3.format(`.${d}f`)(Math.abs(v)) + "%",
    dec: (v, d = 1) => (v == null ? "n/a" : d3.format(`.${d}f`)(v)),
    k: (v) => (Math.abs(v) >= 1000 ? d3.format(".1f")(v / 1000) + "k" : comma(v)),
  };

  /* ------------------------------------------------------------ colours */
  // Okabe-Ito based; each road user keeps the same colour in every chart.
  // The state "Car occupant" (driver, passenger or unknown) shares the car-driver blue.
  U.ROAD_USER_COLORS = {
    "Car driver": "#0072B2",
    "Car occupant": "#0072B2",
    "Car passenger": "#56B4E9",
    Motorcyclist: "#E69F00",
    "Pedal cyclist": "#009E73",
    Pedestrian: "#D55E00",
    Other: "#8C8C8C",
  };
  U.C = {
    navy: "#1F3A5F",      // hospitalisations, single series, highlight
    crimson: "#A1283B",   // deaths / severity only
    context: "#C8CCD2",   // non-selected / context
    annot: "#6B7280",     // annotations & break markers (blueprint §8; 4.8:1 on white)
    ink: "#1A1D23",
    ink2: "#4A5160",
    grid: "#E4E6EA",
    male: "#3F4E8C",
    female: "#C46A9B",
    np: "#EEF0F2",        // "Not published" cells
  };
  // S1: growth (bad outcome) is warm; the legend says so explicitly.
  U.divergingColor = (maxAbs) =>
    d3.scaleDiverging().domain([-maxAbs, 0, maxAbs]).interpolator((t) => d3.interpolateRgbBasis(["#2166AC", "#F7F7F7", "#B2182B"])(t));

  U.inkOn = (fill) => {
    const c = d3.rgb(fill);
    const lum = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * lum(c.r) + 0.7152 * lum(c.g) + 0.0722 * lum(c.b);
    // crossover where dark and white text give equal contrast is L ~ 0.179
    return L > 0.179 ? U.C.ink : "#FFFFFF";
  };

  U.STATE_NAMES = {
    NSW: "New South Wales", Vic: "Victoria", Qld: "Queensland", WA: "Western Australia",
    SA: "South Australia", Tas: "Tasmania", ACT: "Australian Capital Territory", NT: "Northern Territory",
  };

  /* ------------------------------------------------------------ layout */
  /** Date at the middle of a half-year ("H1" -> 1 Apr, "H2" -> 1 Oct). */
  U.halfDate = (year, half) => new Date(year, half === "H1" || half === "Jan-Jun" ? 3 : 9, 1);
  U.isNarrow = (w) => w < 560;

  window.U = U;
  window.Charts = window.Charts || {};
})();
