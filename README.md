# Website: Hospitalised Injuries from Road Crashes in Australia, 2011–2021

COS30045 Data Visualisation · Team Loong (Pham Tien Dat, Tran Trung Tin)

**Live:** <https://chky-m.github.io/COS30045---Project-Group-1/>

## Run it

The charts load their data from CSV files with `d3.csv`, so the page must be served over HTTP. Browsers block those requests on a page opened straight from disk.

- **VS Code:** right-click `index.html` → *Open with Live Server*.
- **Terminal:** from this `Website/` folder run `python3 -m http.server 8000`, then open <http://localhost:8000>.

No build step is needed, and D3 is bundled.

## Structure

```
Website/
├── index.html                the whole site (one page)
├── css/
│   ├── style.css             page layout and typography
│   └── charts.css            chart containers, controls, SVG text, legends, data tables, tooltip
├── js/
│   ├── d3.v7.min.js          D3 v7 (bundled)
│   ├── constants.js          formatters, colours, state names; creates U and the Charts registry
│   ├── chart-helpers.js      shared D3 drawing helpers (svg, axes, annotations, F2/F3 mix bars)
│   ├── interactions.js       tooltip, keyboard access, legends, data tables, linked state selection
│   ├── data.js               loads the CSVs with d3.csv and builds the chart data (d3.rollup / d3.sum)
│   ├── main.js               waits for the data, fills the page figures, draws and redraws the charts
│   └── charts/
│       ├── national.js               N1 national trend
│       ├── road-users.js             N2 road-user trends · N3 volume vs severity
│       ├── age-sex.js                N4 age and sex
│       ├── remoteness.js             N5 national remoteness · F3 First Nations remoteness
│       ├── state-trends.js           S1 growth · S2 half-yearly · S3 cyclists by state
│       ├── state-burden.js           S5 bed days per hospitalisation
│       ├── road-user-heatmap.js      S4 injury-profile heatmap
│       ├── first-nations-trends.js   F1 First Nations trend
│       ├── first-nations-age.js      F2 First Nations age mix
│       └── motorcyclists.js          F4 road user and crash type (motorcyclist shift)
└── data/
    ├── national_hospitalised_injury_counts_processed.csv
    ├── Table1_Annual_Hospitalisations.csv
    ├── Table2_Road_User.csv
    ├── Table4_Age_Group.csv
    ├── Table5_Counterparty.csv
    └── first_nations_{road_user,age_group,remoteness,counterparty}.csv
```

Scripts load in that order: D3, `constants.js`, `chart-helpers.js`, `interactions.js`, `data.js`, the chart files, then `main.js`.

The CSVs are copies of the KNIME output in `DataVisualisation_Analysis_and_Preprocessing/Dataset/Processed/` (the First Nations tables t2–t5 renamed `first_nations_*.csv`). If that output changes, copy the files here again. The charts and page figures recompute on the next load.

## Page layout

The nav bar has an **Overview** button, then one link per dataset. Each dataset's charts follow its link.

| Section | Contents |
|---|---|
| Overview | Key figures, why this matters, audience, purpose, the three datasets |
| National | N1 Trend · N2 Road users · N3 Severity · N4 Age & sex · N5 Remoteness |
| State & Territory | S1 Growth · S2 Half-yearly · S3 Cyclists · S4 Injury profiles · S5 Bed days, with a state highlight that is linked across all five charts |
| First Nations | F1 Trend · F2 Age · F3 Usual residence · F4 Road user & crash type |
| Takeaways | Five key findings, and what the data can't tell us |
| Methods | Measures, reporting breaks, and national-vs-states reconciliation |

## Data

`js/data.js` documents every measure (hospitalisations, deaths per 1,000, bed days per case, state shares with the "Not published" remainder). Numbers in the page text are filled from the same data through `data-stat` attributes, so the text always matches the charts. The validated figures are in `../Documentation/Analysis_Findings.md`.
