# 3-Month Comparison Report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone script that reads 3 monthly HTML reports and generates a comparison report with per-partner cards and client-side filtering.

**Architecture:** Single-file Node.js script (`generate-comparison.js`) that uses `cheerio` to parse existing `sot-report-{year}{month}.html` files, extracts per-channel data, and outputs a self-contained HTML comparison report with embedded CSS and JavaScript for filtering.

**Tech Stack:** Node.js, cheerio (HTML parsing), fs/path (built-ins)

---

## File Structure

- **Create:** `generate-comparison.js` — CLI script: parses args, reads 3 HTML reports, extracts data, generates comparison HTML, writes output file
- **Modify:** `package.json` — add `cheerio` dependency

---

### Task 1: Add cheerio dependency

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install cheerio**

Run:
```bash
npm install cheerio
```

Expected: `cheerio` added to `dependencies` in `package.json`

- [ ] **Step 2: Verify installation**

Run:
```bash
node -e "const cheerio = require('cheerio'); console.log('cheerio OK');"
```

Expected: `cheerio OK`

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add cheerio dependency for HTML parsing"
```

---

### Task 2: CLI argument parsing and month resolution

**Files:**
- Create: `generate-comparison.js`

- [ ] **Step 1: Create the script with CLI parsing and month resolution**

Create `generate-comparison.js` with:

```javascript
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');

// ─── Configuration ──────────────────────────────────────────────────────────

const THRESHOLDS = {
  avgViewers: 30,
  hoursStreamed: 20,
};

const MONTH_NAMES = [
  'january','february','march','april','may','june',
  'july','august','september','october','november','december',
];

const MONTH_DISPLAY = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

// ─── CLI Parsing ────────────────────────────────────────────────────────────

function parseArgs() {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.error('Usage: node generate-comparison.js <month> [year]');
    console.error('Example: node generate-comparison.js april 2026');
    process.exit(1);
  }

  const monthInput = args[0].toLowerCase();
  const monthIndex = MONTH_NAMES.indexOf(monthInput);
  if (monthIndex === -1) {
    console.error(`Unknown month: "${args[0]}". Use full month name (e.g., april).`);
    process.exit(1);
  }

  const year = args[1] ? parseInt(args[1], 10) : new Date().getFullYear();
  if (isNaN(year)) {
    console.error(`Invalid year: "${args[1]}".`);
    process.exit(1);
  }

  return { monthIndex, year };
}

// ─── Month Resolution ───────────────────────────────────────────────────────

function resolveMonths(monthIndex, year) {
  const months = [];
  for (let i = 2; i >= 0; i--) {
    let m = monthIndex - i;
    let y = year;
    if (m < 0) {
      m += 12;
      y -= 1;
    }
    months.push({ monthIndex: m, year: y, name: MONTH_NAMES[m], display: MONTH_DISPLAY[m] });
  }
  return months;
}
```

- [ ] **Step 2: Test CLI parsing manually**

Run:
```bash
node generate-comparison.js
```

Expected: Usage error message and exit code 1.

Run:
```bash
node generate-comparison.js april 2026
```

Expected: No output yet (script doesn't do anything beyond parsing), clean exit or error about missing next steps. Since the script has no `main()` call yet, it should just exit cleanly.

- [ ] **Step 3: Commit**

```bash
git add generate-comparison.js
git commit -m "feat: add CLI parsing and month resolution for comparison script"
```

---

### Task 3: HTML report parsing with cheerio

**Files:**
- Modify: `generate-comparison.js`

- [ ] **Step 1: Add file validation and HTML parsing functions**

Append after the `resolveMonths` function:

```javascript
// ─── File Validation ────────────────────────────────────────────────────────

function resolveFilenames(months) {
  return months.map(m => ({
    ...m,
    filename: `sot-report-${m.year}${m.name}.html`,
  }));
}

function validateFiles(months) {
  const missing = months.filter(m => !fs.existsSync(m.filename));
  if (missing.length > 0) {
    console.error('Missing report files:');
    missing.forEach(m => console.error(`  - ${m.filename}`));
    process.exit(1);
  }
}

// ─── HTML Parsing ───────────────────────────────────────────────────────────

function parseReport(month) {
  const html = fs.readFileSync(month.filename, 'utf-8');
  const $ = cheerio.load(html);
  const channels = [];

  $('table tbody tr').each((_, row) => {
    const cells = $(row).find('td');
    if (cells.length < 6) return;

    const channelName = $(cells[1]).find('a').text().trim();
    if (!channelName) return;

    const avgViewers = parseInt($(cells[2]).text().replace(/,/g, ''), 10) || 0;
    const hoursStreamed = parseInt($(cells[3]).text().replace(/,/g, ''), 10) || 0;
    const hoursWatched = parseInt($(cells[4]).text().replace(/,/g, ''), 10) || 0;
    const pass = $(cells[5]).find('.pill').hasClass('pass');

    channels.push({ channel: channelName, avgViewers, hoursStreamed, hoursWatched, pass });
  });

  return channels;
}

function parseAllReports(months) {
  const data = {};

  for (const month of months) {
    const channels = parseReport(month);
    for (const ch of channels) {
      if (!data[ch.channel]) {
        data[ch.channel] = [];
      }
      data[ch.channel].push({
        month: `${month.display} ${month.year}`,
        avgViewers: ch.avgViewers,
        hoursStreamed: ch.hoursStreamed,
        hoursWatched: ch.hoursWatched,
        pass: ch.pass,
      });
    }
  }

  return data;
}
```

- [ ] **Step 2: Add a temporary main to test parsing**

Append at the bottom of the file:

```javascript
// ─── Main ───────────────────────────────────────────────────────────────────

function main() {
  const { monthIndex, year } = parseArgs();
  const months = resolveMonths(monthIndex, year);
  const withFiles = resolveFilenames(months);

  console.log('Months:', withFiles.map(m => `${m.display} ${m.year}`).join(', '));
  console.log('Files:', withFiles.map(m => m.filename).join(', '));

  validateFiles(withFiles);

  const data = parseAllReports(withFiles);
  const channelNames = Object.keys(data).sort();
  console.log(`Parsed ${channelNames.length} channels`);
  // Show first 3 as sample
  channelNames.slice(0, 3).forEach(name => {
    console.log(`\n${name}:`);
    data[name].forEach(m => {
      console.log(`  ${m.month}: viewers=${m.avgViewers}, streamed=${m.hoursStreamed}, watched=${m.hoursWatched}, pass=${m.pass}`);
    });
  });
}

main();
```

- [ ] **Step 3: Test parsing against real report**

Run:
```bash
node generate-comparison.js january 2026
```

This will look for november 2025, december 2025, and january 2026. Since only january exists, it should error with "Missing report files". This confirms validation works.

To test actual parsing, you need at least the january report. If only `sot-report-2026january.html` exists, temporarily test by adjusting the script or creating dummy files. The important verification is that it can parse the January file and extract channel data correctly.

- [ ] **Step 4: Commit**

```bash
git add generate-comparison.js
git commit -m "feat: add HTML report parsing with cheerio"
```

---

### Task 4: HTML comparison report generation

**Files:**
- Modify: `generate-comparison.js`

- [ ] **Step 1: Add the HTML generation function**

Add this function before `main()`:

```javascript
// ─── HTML Generation ────────────────────────────────────────────────────────

function generateComparisonHTML(data, months) {
  const channelNames = Object.keys(data).sort();
  const totalCreators = channelNames.length;

  const dateRange = `${months[0].display} — ${months[months.length - 1].display} ${months[months.length - 1].year}`;

  function fmt(n) {
    return (n || 0).toLocaleString('en-US');
  }

  // Build cards
  const cards = channelNames.map(name => {
    const entries = data[name];
    const failedAny = entries.some(e => !e.pass);
    const status = failedAny ? 'failing' : 'passing';
    const badgeClass = failedAny ? 'badge-fail' : 'badge-pass';
    const badgeText = failedAny ? 'FAILING' : 'PASSING';

    const rows = entries.map((e, i) => {
      const viewerClass = e.avgViewers >= THRESHOLDS.avgViewers ? 'highlight-green' : 'highlight-red';
      const streamedClass = e.hoursStreamed >= THRESHOLDS.hoursStreamed ? 'highlight-green' : 'highlight-red';
      const statusIcon = e.pass
        ? '<span class="status-pass">&#10003;</span>'
        : '<span class="status-fail">&#10007;</span>';
      const rowBg = i % 2 === 0 ? 'row-even' : 'row-odd';

      return `            <tr class="${rowBg}">
              <td class="cell-month">${e.month}</td>
              <td class="cell-num ${viewerClass}">${fmt(e.avgViewers)}</td>
              <td class="cell-num ${streamedClass}">${fmt(e.hoursStreamed)}</td>
              <td class="cell-num cell-watched">${fmt(e.hoursWatched)}</td>
              <td class="cell-num cell-status">${statusIcon}</td>
            </tr>`;
    }).join('\n');

    const sullyUrl = `https://sullygnome.com/channel/${name}`;

    return `      <div class="partner-card" data-status="${status}">
        <div class="card-header">
          <div class="card-title">
            <a href="${sullyUrl}" target="_blank" class="channel-name">${name}</a>
            <span class="game-label">— Sea of Thieves</span>
          </div>
          <span class="badge ${badgeClass}">${badgeText}</span>
        </div>
        <table class="card-table">
          <thead>
            <tr>
              <th class="th-month">Month</th>
              <th class="th-num">Avg Viewers</th>
              <th class="th-num">Hrs Streamed</th>
              <th class="th-num">Hrs Watched</th>
              <th class="th-num">Status</th>
            </tr>
          </thead>
          <tbody>
${rows}
          </tbody>
        </table>
      </div>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Sea of Thieves Partner Programme — 3-Month Comparison</title>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700;900&family=Crimson+Text:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
  :root {
    --sot-bg: #0a0e14;
    --sot-bg-card: #111820;
    --sot-bg-row: #141c26;
    --sot-bg-row-alt: #0f1620;
    --sot-gold: #c9a44a;
    --sot-gold-light: #e4c76e;
    --sot-gold-dim: #8a6d2b;
    --sot-teal: #2cb49c;
    --sot-navy: #1a2535;
    --sot-navy-light: #243040;
    --sot-text: #d4cfc0;
    --sot-text-dim: #7a7568;
    --sot-text-bright: #f0ead8;
    --sot-green: #3db86a;
    --sot-green-bg: rgba(61, 184, 106, 0.12);
    --sot-red: #c94444;
    --sot-red-bg: rgba(201, 68, 68, 0.12);
    --sot-border: rgba(201, 164, 74, 0.15);
    --sot-border-strong: rgba(201, 164, 74, 0.3);
  }

  * { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    background: var(--sot-bg);
    color: var(--sot-text);
    font-family: 'Crimson Text', Georgia, serif;
    font-size: 16px;
    line-height: 1.6;
    min-height: 100vh;
  }

  body::before {
    content: '';
    position: fixed;
    inset: 0;
    background:
      radial-gradient(ellipse at 20% 0%, rgba(44, 180, 156, 0.04) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 100%, rgba(201, 164, 74, 0.03) 0%, transparent 60%);
    pointer-events: none;
    z-index: 0;
  }

  .container {
    position: relative;
    z-index: 1;
    max-width: 1200px;
    margin: 0 auto;
    padding: 40px 24px 80px;
  }

  .report-header {
    text-align: center;
    padding: 60px 20px 50px;
    position: relative;
  }

  .report-header::after {
    content: '';
    display: block;
    width: 120px;
    height: 2px;
    background: linear-gradient(90deg, transparent, var(--sot-gold), transparent);
    margin: 30px auto 0;
  }

  .report-title {
    font-family: 'Cinzel', serif;
    font-weight: 900;
    font-size: clamp(28px, 5vw, 48px);
    color: var(--sot-gold);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    line-height: 1.2;
    text-shadow: 0 2px 20px rgba(201, 164, 74, 0.2);
  }

  .report-subtitle {
    font-family: 'Cinzel', serif;
    font-weight: 400;
    font-size: clamp(14px, 2vw, 18px);
    color: var(--sot-text-dim);
    letter-spacing: 0.15em;
    text-transform: uppercase;
    margin-top: 12px;
  }

  .report-period {
    font-family: 'Crimson Text', serif;
    font-style: italic;
    font-size: 16px;
    color: var(--sot-gold-dim);
    margin-top: 8px;
  }

  /* ─── Filter Toolbar ───────────────────────────────────────────── */

  .toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
    padding: 12px 16px;
    background: var(--sot-bg-card);
    border-radius: 8px;
    border: 1px solid var(--sot-border);
  }

  .toolbar-count {
    color: var(--sot-gold);
    font-size: 14px;
  }

  .toolbar-count strong {
    font-weight: 700;
  }

  .toolbar-filter {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .toolbar-filter label {
    color: var(--sot-text-dim);
    font-size: 13px;
  }

  .toolbar-filter select {
    background: var(--sot-navy);
    color: var(--sot-text);
    border: 1px solid var(--sot-border-strong);
    border-radius: 6px;
    padding: 6px 12px;
    font-size: 13px;
    font-family: 'Crimson Text', serif;
    cursor: pointer;
  }

  .toolbar-filter select:focus {
    outline: 1px solid var(--sot-gold);
  }

  /* ─── Partner Cards ────────────────────────────────────────────── */

  .partner-card {
    background: var(--sot-bg-card);
    border-radius: 8px;
    border: 1px solid var(--sot-border);
    margin-bottom: 16px;
    overflow: hidden;
  }

  .partner-card.hidden {
    display: none;
  }

  .card-header {
    padding: 12px 16px;
    background: var(--sot-bg-row);
    border-bottom: 1px solid rgba(201, 164, 74, 0.1);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .card-title {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  a.channel-name {
    color: var(--sot-gold);
    font-weight: 600;
    font-size: 16px;
    font-family: 'Crimson Text', serif;
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: border-color 0.2s, color 0.2s;
  }

  a.channel-name:hover {
    color: var(--sot-teal);
    border-bottom-color: var(--sot-teal);
  }

  .game-label {
    color: var(--sot-text-dim);
    font-size: 13px;
  }

  .badge {
    padding: 3px 10px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 600;
    font-family: 'Cinzel', serif;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .badge-pass {
    background: var(--sot-green-bg);
    color: var(--sot-green);
    border: 1px solid rgba(61, 184, 106, 0.25);
  }

  .badge-fail {
    background: var(--sot-red-bg);
    color: var(--sot-red);
    border: 1px solid rgba(201, 68, 68, 0.25);
  }

  /* ─── Card Table ───────────────────────────────────────────────── */

  .card-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }

  .card-table thead tr {
    border-bottom: 1px solid rgba(201, 164, 74, 0.1);
  }

  .card-table th {
    padding: 10px 16px;
    color: var(--sot-text-dim);
    font-weight: 500;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    font-family: 'Crimson Text', serif;
  }

  .th-month { text-align: left; }
  .th-num { text-align: right; }

  .cell-month {
    padding: 8px 16px;
    color: var(--sot-text);
    font-family: 'Crimson Text', serif;
  }

  .cell-num {
    padding: 8px 16px;
    text-align: right;
    font-family: 'JetBrains Mono', monospace;
    font-size: 13px;
  }

  .cell-watched { color: var(--sot-gold-light) !important; }

  .cell-status { text-align: center !important; }

  .highlight-green { color: var(--sot-green) !important; }
  .highlight-red { color: var(--sot-red) !important; }

  .status-pass { color: var(--sot-green); font-size: 16px; }
  .status-fail { color: var(--sot-red); font-size: 16px; }

  .row-even { background: var(--sot-bg-row-alt); }
  .row-odd { background: var(--sot-bg-row); }
</style>
</head>
<body>
<div class="container">

  <div class="report-header">
    <div class="report-title">Partner Programme</div>
    <div class="report-subtitle">3-Month Comparison</div>
    <div class="report-period">${dateRange}</div>
  </div>

  <div class="toolbar">
    <div class="toolbar-count">Showing <strong id="visible-count">${totalCreators}</strong> of <strong>${totalCreators}</strong> creators</div>
    <div class="toolbar-filter">
      <label for="filter-select">Filter:</label>
      <select id="filter-select" onchange="applyFilter()">
        <option value="all">All Creators</option>
        <option value="failing">Failing Only (any month)</option>
        <option value="passing">Passing Only</option>
      </select>
    </div>
  </div>

  <div id="cards-container">
${cards}
  </div>

</div>

<script>
function applyFilter() {
  var filter = document.getElementById('filter-select').value;
  var cards = document.querySelectorAll('.partner-card');
  var visible = 0;

  cards.forEach(function(card) {
    var status = card.getAttribute('data-status');
    var show = filter === 'all'
      || (filter === 'failing' && status === 'failing')
      || (filter === 'passing' && status === 'passing');

    if (show) {
      card.classList.remove('hidden');
      visible++;
    } else {
      card.classList.add('hidden');
    }
  });

  document.getElementById('visible-count').textContent = visible;
}
</script>
</body>
</html>`;
}
```

- [ ] **Step 2: Update main() to generate and write the HTML**

Replace the existing `main()` function and the `main()` call at the bottom with:

```javascript
// ─── Main ───────────────────────────────────────────────────────────────────

function main() {
  const { monthIndex, year } = parseArgs();
  const months = resolveMonths(monthIndex, year);
  const withFiles = resolveFilenames(months);

  console.log('Months:', withFiles.map(m => `${m.display} ${m.year}`).join(', '));
  console.log('Files:', withFiles.map(m => m.filename).join(', '));

  validateFiles(withFiles);

  const data = parseAllReports(withFiles);
  const channelNames = Object.keys(data).sort();
  const failingCount = channelNames.filter(name => data[name].some(e => !e.pass)).length;
  const passingCount = channelNames.length - failingCount;

  console.log(`\nParsed ${channelNames.length} channels: ${passingCount} passing, ${failingCount} failing`);

  const html = generateComparisonHTML(data, withFiles);
  const targetMonth = MONTH_NAMES[monthIndex];
  const outputFile = `sot-comparison-${targetMonth}-${year}.html`;
  fs.writeFileSync(outputFile, html, 'utf-8');
  console.log(`\nComparison report saved to ${outputFile}`);
}

main();
```

- [ ] **Step 3: Test with the January report**

Since only `sot-report-2026january.html` exists, this will fail on missing files (which is correct). Test the error path:

Run:
```bash
node generate-comparison.js january 2026
```

Expected: Error listing `sot-report-2025november.html` and `sot-report-2025december.html` as missing.

For a full end-to-end test, you'll need 3 consecutive month reports. If you have them, run:
```bash
node generate-comparison.js <latest-month> 2026
```

Expected: `sot-comparison-<month>-2026.html` written, open in browser to verify layout, filter, and data.

- [ ] **Step 4: Commit**

```bash
git add generate-comparison.js
git commit -m "feat: add 3-month comparison report generator with filtering"
```

---

### Task 5: Manual end-to-end verification

- [ ] **Step 1: Generate the comparison report**

Run the script with 3 available monthly reports. If you only have January, create the February and March reports first using `generate-report.js`, then run:

```bash
node generate-comparison.js march 2026
```

- [ ] **Step 2: Open the output HTML in a browser**

Open `sot-comparison-march-2026.html` and verify:
1. Header shows "Partner Programme / 3-Month Comparison / January — March 2026"
2. All partner cards are visible with 3-row tables
3. Green/red coloring is correct on viewer and streamed numbers
4. Gold coloring on hours watched
5. Tick/cross status icons match pass/fail
6. FAILING/PASSING badges are correct (FAILING = failed any of the 3 months)

- [ ] **Step 3: Test the dropdown filter**

1. Select "Failing Only (any month)" — only cards with FAILING badge should show, count updates
2. Select "Passing Only" — only cards with PASSING badge should show, count updates
3. Select "All Creators" — all cards visible again, count matches total

- [ ] **Step 4: Final commit if any fixes were needed**

If any adjustments were made during verification:
```bash
git add generate-comparison.js
git commit -m "fix: polish comparison report after manual testing"
```
