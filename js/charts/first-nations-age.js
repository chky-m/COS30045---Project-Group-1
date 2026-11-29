/* charts/first-nations-age.js - First Nations age mix (F2). */

/* F2 - First Nations vs non-Indigenous: age at admission, 2011 and 2021
 * Data:  D.firstNations.ageMix rows {population, year, category, hospitalisations, share}
 * Chart: 100% stacked bars drawn by U.populationMixChart (chart-helpers.js).
 */
(function () {
  Charts.f2 = U.populationMixChart({
    key: "ageMix", order: "ageOrder", title: "Share of patients by age group (%)",
    colors: { "0-7": "#E3EAF3", "8-16": "#C0D0E4", "17-25": "#8FAACD", "26-39": "#5F83B3", "40-64": "#365C8D", "65+": "#1F3A5F" }, // one hue, light to dark (no section purple inside charts)
    label: (c) => c,
  });
})();
