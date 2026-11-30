# Hospitalised Injuries from Road Crashes in Australia

## 1. Project Overview

This project focuses on analysing and visualising hospitalised injuries resulting from road traffic crashes in Australia between 2011 and 2021.

The main objective is to identify meaningful patterns, trends, and differences in hospitalised road crash injuries and communicate these findings through an interactive web-based data visualisation.

**Data Source:** Bureau of Infrastructure and Transport Research Economics (BITRE)

**Dataset:** [BITRE – Hospitalised Injury Data](https://www.bitre.gov.au/publications/ongoing/hospitalised-injury)

**Live website:** <https://chky-m.github.io/COS30045---Project-Group-1/> (GitHub Pages). To run it locally, see [`Website/README.md`](Website/README.md).

**Team Loong:** Pham Tien Dat (105975420) · Tran Trung Tin (106200136)

## 2. Project Objectives

- Explore and understand the provided datasets.
- Identify meaningful patterns and trends in hospitalised injuries.
- Perform data cleaning, processing, and exploratory data analysis.
- Design appropriate data visualisations using D3.js.
- Develop an interactive website to communicate analytical insights.
- Conduct usability testing and evaluate the final visualisation.

## 3. Dataset Information

The project uses three primary datasets provided by BITRE.

| Dataset | Description | Period |
|---|---|---|
| National Hospitalised Injury Counts | National injury statistics across Australia | 2011–2021 |
| State and Territory Hospitalised Injury Counts | Injury statistics across Australian states and territories | 2011–2021 |
| First Nations People Hospitalised Injury Counts | Injury statistics relating to First Nations people | 2011–2021 |

An accompanying Data Dictionary provides descriptions of dataset attributes, classifications, and statistical definitions.

### 3.1 Dataset Files

The downloaded source files are:

1. `hospitalisation_injury_publication_sep2023.xlsx`
2. `state-and-territory-hospitalisation-injury-publication-2023.xlsx`
3. `First-Nations-hospitalised-injuries-2023.xlsx`
4. `hospitalised-injury-data-dictionary-september-2023.pdf`

Original files will be preserved in the Raw directory.

## 4. Project Workflow

The project will follow these main stages:

1. Dataset Collection and Understanding
2. Data Quality Inspection
3. Data Processing and Cleaning
4. Exploratory Data Analysis (EDA)
5. Research Questions and Insight Identification
6. Data Story and Visualisation Design
7. Interactive Website Development using D3.js
8. Testing and Usability Evaluation
9. Final Documentation and Deployment

## 5. Dataset Exploration and Inspection

Each dataset will be inspected independently before conducting cross-dataset analysis.

KNIME will be used for initial data exploration, while Python may be used for additional processing and analysis when necessary.

### 5.1 National Dataset

**Source:** `hospitalisation_injury_publication_sep2023.xlsx`

**Inspection objectives:**
- Understand workbook structure and available worksheets.
- Identify the relevant raw data sheet.
- Examine the number of rows and columns.
- Understand attributes and their data types.
- Identify missing values and potential inconsistencies.
- Examine unique values and categorical distributions.
- Identify potential analytical variables.

**Inspection status:**
- [x] Load the Excel workbook into KNIME.
- [x] Identify the raw worksheet.
- [x] Inspect the initial table structure.
- [x] Generate initial column statistics.
- [x] Review attributes using the Data Dictionary.
- [x] Investigate missing values.
- [x] Check potential duplicate records.
- [x] Identify potential analytical variables.
- [x] Document inspection findings.

### 5.2 State and Territory Dataset

**Source:** `state-and-territory-hospitalisation-injury-publication-2023.xlsx`

**Inspection objectives:**
- Understand workbook structure and available worksheets.
- Identify state and territory classifications.
- Examine the number of rows and columns.
- Review attributes and data types.
- Identify missing values and inconsistencies.
- Examine geographical and temporal distributions.
- Identify opportunities for regional comparisons.

**Inspection status:**
- [x] Load the dataset into KNIME.
- [x] Identify relevant worksheets.
- [x] Inspect table structure.
- [x] Generate initial column statistics.
- [x] Review attributes using the Data Dictionary.
- [x] Investigate missing and unpublished values.
- [x] Check duplicate records.
- [x] Investigate consistency between the five tables.
- [x] Document inspection findings.
- [x] Establish preprocessing decisions.
- [x] Export processed tables to CSV.

**Processing outputs:**

The State and Territory dataset was separated into five tables:

| Table | Output file |
|---|---|
| Annual Hospitalisations | `Table1_Annual_Hospitalisations.csv` |
| Road User | `Table2_Road_User.csv` |
| Sex | `Table3_Sex.csv` |
| Age Group | `Table4_Age_Group.csv` |
| Counterparty | `Table5_Counterparty.csv` |

An additional enhanced Sex dataset was created:

- `Table3_Sex_Enhanced.csv`

The enhanced dataset contains two derived attributes representing residual differences between the Annual totals and combined Male and Female values.

### 5.3 First Nations Dataset

**Source:** `First-Nations-hospitalised-injuries-2023.xlsx`

**Inspection objectives:**
- Understand workbook structure and available worksheets.
- Examine the number of rows and columns.
- Understand specific attributes and classifications.
- Review missing values and data consistency.
- Examine injury patterns and demographic distributions.
- Identify potential analytical variables.

**Inspection status:**
- [x] Load the dataset into KNIME.
- [x] Identify relevant worksheets.
- [x] Inspect table structure.
- [x] Generate column statistics.
- [x] Review attributes using the Data Dictionary.
- [x] Investigate missing values.
- [x] Check potential duplicate records (a duplicated age block was found and removed).
- [x] Document inspection findings.
- [x] Export processed tables t1–t5 to CSV (t1 repeats the t3 age table and is not used by the website).

### 5.4 Cross-Dataset Comparison

After inspecting all three datasets:

- Compare common attributes and classifications.
- Identify differences in data structure and coverage.
- Examine overlapping time periods.
- Identify opportunities for combining or comparing datasets.
- Determine which datasets are suitable for each research question.

**Note:** Datasets will not be combined until their structures, definitions, and statistical measures have been properly understood.

## 6. Project Structure

```text
COS30045---Project-Group-1/
├── DataVisualisation_Analysis_and_Preprocessing/
│   ├── Analysis/
│   │   ├── Data_Inspection/                  inspection notes for each workbook
│   │   ├── Week1_Dataset_Exploration/        KNIME workflow (all three datasets)
│   │   └── Week1_Dataset_Exploration.knwf    exported workflow
│   └── Dataset/
│       ├── Raw/                              original BITRE workbooks (unchanged)
│       ├── Processed/                        cleaned CSVs written by KNIME
│       └── Data_Dictionary/
├── Website/                                  D3.js data story (see Website/README.md)
├── Documentation/
│   ├── Analysis_Findings.md                  validated figures used in the story
│   ├── Week11_Design_Draft.md                Week 11 design plan (and what changed)
│   └── Design_Book_Figures/                  before/after screenshots for the design book
└── README.md
```

## 7. Technical Tools

| Tool | Purpose |
|---|---|
| Python | Data inspection and analysis |
| KNIME | Data exploration and processing |
| D3.js | Interactive data visualisation |
| HTML / CSS / JavaScript | Website development |
| VS Code | Development environment |
| GitHub | Version control and teamwork |

## 8. Project Progress

### Week 1 – Dataset Exploration

- [x] Identify the official BITRE data source, the three datasets and the Data Dictionary.
- [x] Download all datasets and create the project structure.
- [x] Inspect the National, State and Territory, and First Nations datasets in KNIME.
- [x] Complete the cross-dataset comparison (state totals sit 1.2–2.5% below national; category schemes differ).
- [x] Identify research questions (one per chart, N1–N5, S1–S5, F1–F4).

### Week 2 – Data Story and Visualisation Design

- [x] Identify key analytical insights (`Documentation/Analysis_Findings.md`).
- [x] Define research questions and the data story.
- [x] Create website wireframes (Whimsical) and a storyboard.
- [x] Select chart types (`Documentation/Week11_Design_Draft.md`).

### Week 3 – Website Development

- [x] Develop the website structure.
- [x] Implement 14 visualisations with D3.js.
- [x] Implement interactions: tooltips, toggles, linked state selection, keyboard access, data tables.

### Week 4 – Testing and Refinement

- [x] Test website functionality on desktop and a 375 px phone.
- [x] Accessibility checks: contrast, keyboard, colour-blindness simulation, Lighthouse and axe.
- [x] Usability walkthrough with AI-simulated personas (protocol ready for real participants).
- [x] Refine visualisations and interface (F4 three versions, N3 redesign, plain-language rewrite).

### Week 5 – Finalisation

- [x] Complete the website.
- [x] Deploy the website (GitHub Pages).
- [x] Complete the Visualisation Design Book.
- [ ] KNIME: switch the reader and writer nodes from absolute `C:\Users\…` paths to workflow-relative `knime://knime.workflow/…` paths and re-export the `.knwf` with data (Dat).

## 9. Important Notes

- Original datasets must be preserved in the Raw directory.
- Each dataset should be inspected independently before cross-dataset analysis.
- All data transformations should be documented.
- The Data Dictionary must be consulted when interpreting dataset attributes and statistical definitions.
- Visualisations on the website must be built using D3.js.
- Analytical findings must be supported by actual dataset evidence.
- The datasets report absolute injury counts. Comparisons between regions should consider differences in population size.
- Missing values must be investigated before deciding whether to remove, replace, or retain them.
- Processed datasets should be stored separately from the original files in the Raw directory.
- The State and Territory dataset has been investigated and exported as five individual CSV files, with an additional enhanced Sex dataset.
- KNIME workflows should be retained alongside the processed datasets to support reproducibility.

## 10. Use of Generative AI

- **Pham Tien Dat:** ChatGPT Go, to help draft Visualisation Design Book text and collect sources. Drafts were edited and every source was checked.
- **Tran Trung Tin:** Claude, to help build the D3 charts in different styles. Code that was drafted with Claude is marked with a `GenAI-assisted (Claude)` comment (for example `Website/js/charts/state-trends.js`, `Website/js/charts/motorcyclists.js`, `Website/js/interactions.js`); every chart was checked against the processed CSVs.
