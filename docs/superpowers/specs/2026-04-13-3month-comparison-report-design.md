# 3-Month Comparison Report — Design Spec

## Overview

A standalone Node.js script (`generate-comparison.js`) that reads 3 existing single-month HTML report files, extracts per-channel data, and produces a new comparison HTML report. The report shows each partner as a card with their 3-month history, with a dropdown filter to show All / Failing Only / Passing Only.

## CLI Interface

```bash
node generate-comparison.js april
```

- Accepts a single argument: the target month name (case-insensitive)
- Also accepts an optional year argument (defaults to current year): `node generate-comparison.js april 2026`
- The script resolves the previous 2 months automatically (e.g., "april" → February, March, April)
- Handles year boundaries (e.g., "february" → December 2025, January 2026, February 2026)

## Input

Three HTML report files in the current directory, following the existing naming convention:

```
sot-report-2026february.html
sot-report-2026march.html
sot-report-2026april.html
```

If any of the 3 files is missing, the script exits with an error message naming the missing file(s).

## Data Extraction

Each report file has a consistent HTML table structure. Per row:

```html
<tr>
  <td class="num">1</td>
  <td class="channel-name"><a href="...">channelname</a></td>
  <td class="num highlight-green|highlight-red">50</td>   <!-- avg viewers -->
  <td class="num highlight-green|highlight-red">24</td>   <!-- hrs streamed -->
  <td class="num hours-watched">4,973</td>                <!-- hrs watched -->
  <td class="num"><span class="pill pass|fail">Pass|Fail</span></td>
</tr>
```

The script parses each file to extract: channel name, avg viewers, hours streamed, hours watched, and pass/fail status.

Parsing approach: use `cheerio` (lightweight HTML parser) to query the table rows and extract cell values. No regex on raw HTML.

## Pass/Fail Evaluation

Uses the same thresholds as the existing report:
- Avg Viewers >= 30
- Hours Streamed >= 20

A partner is marked **FAILING** in the comparison if they failed in **any** of the 3 months. Otherwise **PASSING**.

## Output

A standalone HTML file: `sot-comparison-april-2026.html`

### Layout

**Header:**
- Title: "Partner Programme — 3-Month Comparison"
- Date range: "February — April 2026"

**Filter toolbar:**
- Shows count: "Showing X of Y creators"
- Dropdown with options: "All Creators", "Failing Only (any month)", "Passing Only"
- Filter operates client-side via JavaScript — hides/shows cards and updates the count
- Default selection: "All Creators"

**Partner cards** (one per channel, sorted alphabetically):
- Card header: channel name (linked to SullyGnome), "— Sea of Thieves" label, FAILING/PASSING badge
- 3-row table inside each card:
  - Columns: Month, Avg Viewers, Hrs Streamed, Hrs Watched, Status
  - Rows ordered oldest to newest
  - Avg Viewers: green if >= 30, red if < 30
  - Hrs Streamed: green if >= 20, red if < 20
  - Hrs Watched: always gold
  - Status: green ✓ if passed that month, red ✗ if failed

### Styling

Matches the existing report theme (Sea of Thieves dark nautical):
- Same CSS variables, fonts (Cinzel, Crimson Text, JetBrains Mono), and color scheme
- Cards use `--sot-bg-card` background with gold border
- Alternating row backgrounds within each card table

## Dependencies

- `cheerio` — for HTML parsing (add to package.json)
- `fs` and `path` — Node.js built-ins

No other dependencies needed.
