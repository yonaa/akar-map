# Akar Map

Drop in an Excel file and see where a gap comes from. *Akar* is Indonesian for root.

Introduction: https://yonaa.github.io/akar-map/

Demo: https://yonaa.github.io/akar-map/demo/

**The sample is fictional.** Tirta Karsa and every number in `sample.xlsx` are invented. Files you open stay in your browser and are never uploaded.

## What it does

- **Reads** `.xlsx`, `.xlsm`, `.csv` and `.tsv`: finds the heading row, guesses dates, groups, numbers and targets, leaves out total rows, fills merged labels. Everything can be corrected on the Columns page.
- **Map:** the selected metric in the middle, what it comes from on the left, what it feeds into on the right.
- **Metric:** trend against target, last year or the month before, and each part's share of the gap.
- **Strategy:** the road from a gap to its deepest cause, with sliders for how much you close and how much passes on.
- **Summary:** the same finding in plain sentences, plus fixes under way.
- **Links:** suggests metrics that move together. Only links a person confirms, or that the file lists, count as causes.

## What your file needs

One table per sheet, one row per month and item.

| Needed | Helps |
|---|---|
| One or more number columns | A date column |
| One or more group columns (region, product…) | A target column per number, e.g. `Revenue target` |
| | A `Links` sheet: Cause, Effect |
| | An `Actions` sheet: Metric, Action, Owner, Progress, Due |

A long layout with a `Metric` or `KPI` column also works.

**Months across the columns** are turned into rows when the file opens. It reads `Jan 2026`, Excel dates or plain `Jan` with the year in a title, a row above, a `Year` column or the file name; Actual and Target side by side, in a row under each month, or as separate rows; and several measures next to each other. Total, year-to-date and variance columns are left out. The Columns page says what was changed.

## What it cannot tell you

Shares show where a gap sits, not why it happened. Suggested links are correlations and may be coincidence. "Passes on" is a straight-line estimate. Averages count every row equally.

## Files

`src/engine.js` file reading and all calculations · `src/app.js` interface · `sample.py` makes the sample workbook

```sh
./build.sh                                   # makes demo/index.html, one file, no dependencies
JSDOM_PATH=/path/to/jsdom node smoke.js      # 72 checks
```

Font: Libre Franklin, SIL Open Font License.

Motion: the light pulse and rolling number follow ideas from [React Bits](https://reactbits.dev) (David Haz, MIT + Commons Clause), rewritten without React. They stay off when the device asks for reduced motion.

## Spacing

Comfort or Compact, in the same menu as the theme. Compact is the default with a mouse on a wide window; touch screens start on Comfort and phones always use it. Test: `node smoke-density.js`.
