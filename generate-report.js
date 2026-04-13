const { chromium } = require('playwright');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

// ─── Configuration ───────────────────────────────────────────────────────────

const CHANNELS = [
  '1988drakel','2old4stream','aatonz','thegeenee','ashinyray','aussieantics','awecoop',
  'beardageddon','behavingbeardly','blurbs','boxyfresh','ligadojorel','cjshiz','cobbobles',
  'cocoontelevision','captain_falcore','dreadpiratedoug','eikarrramba','elmuchach0',
  'exodusablaze','freyline','gtimetv','goldiesg','toxiesinclaire','pufferson','hitbotc',
  'hwmalk','iannatv','idbz','impernal','sigy','jackdarius','jonbardcore','kingdomofmachine',
  'kaidawrath','kharites_','krotukk','ladyharadaniwa','ldsylvr','lelelein','miffoo',
  'miguelink','monkyjv','murmoshow','mystiqux','nateacuiki','ophieirl','pace22',
  'phuzzybond','itsplushka','poisonhearrt','procedural_','repaz','rocketmankian','saika',
  'samy','sandromeda','i_am_scorer','seaofconcepts','sicko1','smexi','sotus','spammals',
  'spar','spuleta','synn','szczurkowski','thaisavarez','thorgal006','vantastisch',
  'worldofchap','xboose100x','shumba','zackponch','zerstgaming','cliffterios',
  'briittybear','lokijimmyb','leator','mrslarissa','drfrenesy','gothicsnowangel',
  'its_bitz','shockwavez3r0','pushinwood','happykrakenx','rusty_cracker','elbat_TV',
  'raccoonlamundo','nessiedoes','cyborgangel','OffenddCamel','gameandgig','itswight',
  'mizterlucas','puddingb00m','shipbroman','theravenarmed','shotz','freasy1',
  'p4nzerblitz','enno','fi1es','ebacon1_','junkyard129','guunnerz','amnesya_tv',
  'vulvyqueen','flux','adropon85','keepinittwisted','intraventus','River',
  'connor_concon','bracubi','Fernwytch','knightenator','Jackbuzza','sponge',
  'toonafeesh','chloesaurascrafts','flotsam','drrumza','mrsam','lf_maverick','chorsot',
  'LeVraiDoffy','Esteri','schubenn1337','saint4sinner','Elbat_','parzival',
  'MeshaLKhaleDx','Podognon','jemmafoxsong','rainorshinegaming','valdaghan','bigfrankie22',
];

const THRESHOLDS = {
  avgViewers: 30,
  hoursStreamed: 20,
};

const EMAIL_TO = 'mylittlespartan@hotmail.com';

const MONTH_NAMES = [
  'january','february','march','april','may','june',
  'july','august','september','october','november','december',
];

const MONTH_NAMES_SHORT = [
  'Jan','Feb','Mar','Apr','May','Jun',
  'Jul','Aug','Sep','Oct','Nov','Dec',
];

// ─── Month helpers ───────────────────────────────────────────────────────────

function parseMonthArg(arg) {
  const match = arg.match(/^(\d{4})(january|february|march|april|may|june|july|august|september|october|november|december)$/i);
  if (!match) {
    console.error(`Invalid --month format: "${arg}". Expected format: 2026march`);
    process.exit(1);
  }
  return {
    year: parseInt(match[1], 10),
    month: MONTH_NAMES.indexOf(match[2].toLowerCase()),
  };
}

function getPreviousMonth(year, month) {
  if (month === 0) return { year: year - 1, month: 11 };
  return { year, month: month - 1 };
}

function getReportMonths(reportYear, reportMonth) {
  const m1 = { year: reportYear, month: reportMonth };
  const m2 = getPreviousMonth(m1.year, m1.month);
  const m3 = getPreviousMonth(m2.year, m2.month);
  return [m1, m2, m3];
}

function formatSullyMonth(year, month) {
  return `${year}${MONTH_NAMES[month]}`;
}

function formatDisplayMonth(year, month) {
  return `${MONTH_NAMES_SHORT[month]} '${String(year).slice(2)}`;
}

function formatFullMonth(year, month) {
  return `${MONTH_NAMES[month].charAt(0).toUpperCase() + MONTH_NAMES[month].slice(1)} ${year}`;
}

// ─── CLI ─────────────────────────────────────────────────────────────────────

function parseArgs() {
  const args = process.argv.slice(2);
  let reportYear, reportMonth;

  const monthIdx = args.indexOf('--month');
  if (monthIdx !== -1 && args[monthIdx + 1]) {
    const parsed = parseMonthArg(args[monthIdx + 1]);
    reportYear = parsed.year;
    reportMonth = parsed.month;
  } else {
    const now = new Date();
    const prev = getPreviousMonth(now.getFullYear(), now.getMonth());
    reportYear = prev.year;
    reportMonth = prev.month;
  }

  return { reportYear, reportMonth };
}

// ─── Scraper ─────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function randomDelay() {
  return 3000 + Math.random() * 2000; // 3-5 seconds
}

async function scrapeChannel(page, channel, year, month) {
  const sullyMonth = formatSullyMonth(year, month);
  const url = `https://sullygnome.com/channel/${channel}/${sullyMonth}/games`;
  const maxRetries = 3;
  const backoffs = [5000, 15000, 30000];

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

      // Wait for Cloudflare challenge to clear if present
      const title = await page.title();
      if (title.includes('Just a moment')) {
        await page.waitForFunction(
          () => !document.title.includes('Just a moment'),
          { timeout: 15000 }
        );
      }

      // Wait for the games table to appear
      const tableExists = await page.waitForSelector('#tblControl tbody tr', { timeout: 15000 }).then(() => true).catch(() => false);

      if (!tableExists) {
        return { avgViewers: 0, hoursStreamed: 0, hoursWatched: 0 };
      }

      // Extract Sea of Thieves row data
      const data = await page.evaluate(() => {
        const rows = document.querySelectorAll('#tblControl tbody tr');
        for (const row of rows) {
          const gameLink = row.querySelector('a[data-gamename]');
          if (gameLink && gameLink.getAttribute('data-gamename').toLowerCase() === 'sea of thieves') {
            const cells = row.querySelectorAll('td');
            // cells: [0]=rank, [1]=game, [2]=stream time, [3]=watch time, [4]=avg viewers, [5]=peak viewers
            const getValue = (cell) => {
              const b = cell.querySelector('.TableCellValue b');
              if (!b) return 0;
              return parseInt(b.textContent.replace(/,/g, ''), 10) || 0;
            };
            return {
              hoursStreamed: getValue(cells[2]),
              hoursWatched: getValue(cells[3]),
              avgViewers: getValue(cells[4]),
            };
          }
        }
        return null;
      });

      return data || { avgViewers: 0, hoursStreamed: 0, hoursWatched: 0 };

    } catch (err) {
      console.warn(`  [Attempt ${attempt + 1}/${maxRetries}] Error scraping ${channel} (${sullyMonth}): ${err.message}`);
      if (attempt < maxRetries - 1) {
        console.warn(`  Retrying in ${backoffs[attempt] / 1000}s...`);
        await sleep(backoffs[attempt]);
      }
    }
  }

  console.error(`  FAILED after ${maxRetries} attempts: ${channel} (${sullyMonth}) — recording zeros`);
  return { avgViewers: 0, hoursStreamed: 0, hoursWatched: 0 };
}

async function scrapeAllChannels(months) {
  const browser = await chromium.launch({
    headless: false,
    args: ['--window-size=1280,800'],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await context.newPage();

  const results = {};
  const total = CHANNELS.length;

  for (let i = 0; i < CHANNELS.length; i++) {
    const channel = CHANNELS[i];
    results[channel] = {};

    for (let m = 0; m < months.length; m++) {
      const { year, month } = months[m];
      const label = formatSullyMonth(year, month);
      console.log(`[${i + 1}/${total}] ${channel} — ${label}${m > 0 ? ' (history)' : ''}`);

      results[channel][label] = await scrapeChannel(page, channel, year, month);
      await sleep(randomDelay());
    }
  }

  await browser.close();
  return results;
}

// ─── Evaluator ───────────────────────────────────────────────────────────────

function evaluateResults(data, months) {
  const evaluated = [];

  for (const channel of CHANNELS) {
    const entry = { channel, months: {} };

    for (const { year, month } of months) {
      const key = formatSullyMonth(year, month);
      const stats = data[channel]?.[key] || { avgViewers: 0, hoursStreamed: 0, hoursWatched: 0 };
      const pass = stats.avgViewers >= THRESHOLDS.avgViewers && stats.hoursStreamed >= THRESHOLDS.hoursStreamed;
      entry.months[key] = { ...stats, pass };
    }

    evaluated.push(entry);
  }

  return evaluated;
}

// ─── HTML Report ─────────────────────────────────────────────────────────────

function generateHTML(evaluated, months) {
  const reportKey = formatSullyMonth(months[0].year, months[0].month);
  const histKey1 = formatSullyMonth(months[1].year, months[1].month);
  const histKey2 = formatSullyMonth(months[2].year, months[2].month);

  const reportLabel = formatFullMonth(months[0].year, months[0].month);
  const hist1Label = formatDisplayMonth(months[1].year, months[1].month);
  const hist2Label = formatDisplayMonth(months[2].year, months[2].month);

  const total = evaluated.length;
  const passing = evaluated.filter(e => e.months[reportKey].pass).length;
  const failing = total - passing;

  const now = new Date();
  const generatedDate = `${MONTH_NAMES[now.getMonth()].charAt(0).toUpperCase() + MONTH_NAMES[now.getMonth()].slice(1)} ${now.getDate()}, ${now.getFullYear()}`;

  function fmt(n) {
    return n.toLocaleString('en-US');
  }

  function viewerClass(val) {
    return val >= THRESHOLDS.avgViewers ? 'highlight-green' : 'highlight-red';
  }

  function streamedClass(val) {
    return val >= THRESHOLDS.hoursStreamed ? 'highlight-green' : 'highlight-red';
  }

  function pillHTML(pass) {
    return pass
      ? '<span class="pill pass">Pass</span>'
      : '<span class="pill fail">Fail</span>';
  }

  function historyHTML(pass) {
    return pass
      ? '<span class="tick">&#10003;</span>'
      : '<span class="cross">&#10007;</span>';
  }

  const rows = evaluated.map((entry, i) => {
    const r = entry.months[reportKey];
    const h1 = entry.months[histKey1];
    const h2 = entry.months[histKey2];
    const sullyUrl = `https://sullygnome.com/channel/${entry.channel}/${reportKey}/games`;
    const displayName = entry.channel;

    return `        <tr>
          <td class="num">${i + 1}</td>
          <td class="channel-name"><a href="${sullyUrl}" target="_blank">${displayName}</a></td>
          <td class="num ${viewerClass(r.avgViewers)}">${fmt(r.avgViewers)}</td>
          <td class="num ${streamedClass(r.hoursStreamed)}">${fmt(r.hoursStreamed)}</td>
          <td class="num hours-watched">${fmt(r.hoursWatched)}</td>
          <td class="num">${pillHTML(r.pass)}</td>
          <td class="history-cell">${historyHTML(h1.pass)}</td>
          <td class="history-cell">${historyHTML(h2.pass)}</td>
        </tr>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Sea of Thieves Partner Programme — Monthly Report</title>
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
    --sot-teal-dark: #1a7a6a;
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
    font-size: 18px;
    color: var(--sot-teal);
    margin-top: 16px;
  }

  .requirements-banner {
    background: var(--sot-bg-card);
    border: 1px solid var(--sot-border);
    border-radius: 4px;
    padding: 24px 32px;
    margin: 0 auto 40px;
    max-width: 800px;
    display: flex;
    justify-content: center;
    gap: 60px;
    flex-wrap: wrap;
  }

  .req-item { text-align: center; }

  .req-label {
    font-family: 'Cinzel', serif;
    font-size: 11px;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--sot-text-dim);
    margin-bottom: 6px;
  }

  .req-value {
    font-family: 'Cinzel', serif;
    font-weight: 700;
    font-size: 24px;
    color: var(--sot-gold-light);
  }

  .req-unit {
    font-size: 13px;
    color: var(--sot-text-dim);
    font-weight: 400;
  }

  .summary-row {
    display: flex;
    justify-content: center;
    gap: 32px;
    flex-wrap: wrap;
    margin-bottom: 40px;
  }

  .summary-card {
    background: var(--sot-bg-card);
    border: 1px solid var(--sot-border);
    border-radius: 4px;
    padding: 20px 28px;
    text-align: center;
    min-width: 140px;
  }

  .summary-card .num {
    font-family: 'Cinzel', serif;
    font-weight: 700;
    font-size: 32px;
    color: var(--sot-text-bright);
  }

  .summary-card .num.green { color: var(--sot-green); }
  .summary-card .num.red { color: var(--sot-red); }
  .summary-card .num.gold { color: var(--sot-gold); }

  .summary-card .label {
    font-size: 12px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--sot-text-dim);
    margin-top: 4px;
    font-family: 'Cinzel', serif;
  }

  .table-wrapper {
    background: var(--sot-bg-card);
    border: 1px solid var(--sot-border);
    border-radius: 4px;
    overflow: hidden;
  }

  .table-header-bar {
    background: linear-gradient(135deg, var(--sot-navy) 0%, var(--sot-navy-light) 100%);
    border-bottom: 2px solid var(--sot-gold-dim);
    padding: 16px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .table-header-bar h2 {
    font-family: 'Cinzel', serif;
    font-weight: 700;
    font-size: 16px;
    color: var(--sot-gold);
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }

  .table-header-bar .count {
    font-family: 'JetBrains Mono', monospace;
    font-size: 13px;
    color: var(--sot-text-dim);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }

  thead th {
    font-family: 'Cinzel', serif;
    font-weight: 600;
    font-size: 11px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--sot-gold-dim);
    padding: 14px 16px;
    text-align: left;
    border-bottom: 1px solid var(--sot-border-strong);
    position: sticky;
    top: 0;
    background: var(--sot-bg-card);
    white-space: nowrap;
  }

  thead th.center { text-align: center; }

  tbody tr {
    border-bottom: 1px solid var(--sot-border);
    transition: background 0.15s;
  }

  tbody tr:nth-child(odd) { background: var(--sot-bg-row); }
  tbody tr:nth-child(even) { background: var(--sot-bg-row-alt); }
  tbody tr:hover { background: rgba(44, 180, 156, 0.05); }

  td {
    padding: 12px 16px;
    vertical-align: middle;
  }

  td.channel-name {
    font-family: 'Crimson Text', serif;
    font-weight: 600;
    font-size: 15px;
    color: var(--sot-text-bright);
    white-space: nowrap;
  }

  td.channel-name a {
    color: inherit;
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: border-color 0.2s, color 0.2s;
  }

  td.channel-name a:hover {
    color: var(--sot-teal);
    border-bottom-color: var(--sot-teal);
  }

  td.num {
    font-family: 'JetBrains Mono', monospace;
    font-size: 13px;
    text-align: center;
    color: var(--sot-text);
  }

  td.num.hours-watched { color: var(--sot-gold-light); }

  .pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 4px 12px;
    border-radius: 3px;
    font-family: 'Cinzel', serif;
    font-weight: 700;
    font-size: 11px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .pill.pass {
    background: var(--sot-green-bg);
    color: var(--sot-green);
    border: 1px solid rgba(61, 184, 106, 0.25);
  }

  .pill.fail {
    background: var(--sot-red-bg);
    color: var(--sot-red);
    border: 1px solid rgba(201, 68, 68, 0.25);
  }

  .history-cell {
    text-align: center;
    font-size: 18px;
  }

  .tick { color: var(--sot-green); }
  .cross { color: var(--sot-red); }

  td.highlight-green { color: var(--sot-green) !important; }
  td.highlight-red { color: var(--sot-red) !important; }

  .report-footer {
    text-align: center;
    margin-top: 48px;
    padding-top: 24px;
    border-top: 1px solid var(--sot-border);
    font-size: 13px;
    color: var(--sot-text-dim);
    font-style: italic;
  }

  .report-footer a {
    color: var(--sot-teal);
    text-decoration: none;
  }

  .legend {
    display: flex;
    gap: 24px;
    justify-content: center;
    flex-wrap: wrap;
    margin-bottom: 32px;
    font-size: 13px;
    color: var(--sot-text-dim);
  }

  .legend-item {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .legend-swatch {
    width: 12px;
    height: 12px;
    border-radius: 2px;
  }

  .legend-swatch.green { background: var(--sot-green); }
  .legend-swatch.red { background: var(--sot-red); }
  .legend-swatch.gold { background: var(--sot-gold); }

  @media (max-width: 900px) {
    .table-wrapper { overflow-x: auto; }
    table { min-width: 800px; }
    .container { padding: 20px 12px 60px; }
  }
</style>
</head>
<body>
<div class="container">

  <div class="report-header">
    <div class="report-title">Partner Programme<br>Monthly Report</div>
    <div class="report-subtitle">Sea of Thieves &mdash; Streaming Requirements</div>
    <div class="report-period">Report for ${reportLabel} &bull; Generated ${generatedDate}</div>
  </div>

  <div class="requirements-banner">
    <div class="req-item">
      <div class="req-label">Average Viewers</div>
      <div class="req-value">&ge;${THRESHOLDS.avgViewers}</div>
    </div>
    <div class="req-item">
      <div class="req-label">Hours Streamed</div>
      <div class="req-value">&ge;${THRESHOLDS.hoursStreamed} <span class="req-unit">hrs/month</span></div>
    </div>
  </div>

  <div class="summary-row">
    <div class="summary-card">
      <div class="num gold">${total}</div>
      <div class="label">Total Creators</div>
    </div>
    <div class="summary-card">
      <div class="num green">${passing}</div>
      <div class="label">Meeting Reqs</div>
    </div>
    <div class="summary-card">
      <div class="num red">${failing}</div>
      <div class="label">Not Meeting</div>
    </div>
  </div>

  <div class="legend">
    <div class="legend-item"><div class="legend-swatch green"></div> Meets requirement</div>
    <div class="legend-item"><div class="legend-swatch red"></div> Below requirement</div>
    <div class="legend-item"><div class="legend-swatch gold"></div> Hours watched</div>
    <div class="legend-item"><span class="tick">&#10003;</span> Previous month met</div>
    <div class="legend-item"><span class="cross">&#10007;</span> Previous month missed</div>
  </div>

  <div class="table-wrapper">
    <div class="table-header-bar">
      <h2>Creator Performance &mdash; ${reportLabel}</h2>
      <span class="count">${total} creators</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Creator</th>
          <th class="center">Avg Viewers</th>
          <th class="center">Hrs Streamed</th>
          <th class="center">&#9733; Hrs Watched</th>
          <th class="center">Status</th>
          <th class="center">${hist1Label}</th>
          <th class="center">${hist2Label}</th>
        </tr>
      </thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>

  <div class="report-footer">
    Data sourced from <a href="https://sullygnome.com" target="_blank">SullyGnome.com</a> &bull;
    Requirements per <a href="https://www.seaofthieves.com/partner-programme" target="_blank">Sea of Thieves Partner Programme</a><br>
    Report generated by Claude &bull; Sent to ${EMAIL_TO}
  </div>

</div>
</body>
</html>`;
}

// ─── Email ───────────────────────────────────────────────────────────────────

async function sendReport(html, reportLabel) {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    console.warn('SMTP credentials not configured (SMTP_HOST, SMTP_USER, SMTP_PASS). Skipping email.');
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: user,
    to: EMAIL_TO,
    subject: `Sea of Thieves Partner Report — ${reportLabel}`,
    html,
  });

  console.log(`Email sent to ${EMAIL_TO}`);
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const { reportYear, reportMonth } = parseArgs();
  const months = getReportMonths(reportYear, reportMonth);
  const reportKey = formatSullyMonth(months[0].year, months[0].month);

  console.log(`Report month: ${formatFullMonth(months[0].year, months[0].month)}`);
  console.log(`History:      ${formatDisplayMonth(months[1].year, months[1].month)}, ${formatDisplayMonth(months[2].year, months[2].month)}`);
  console.log(`Channels:     ${CHANNELS.length}`);
  console.log('');

  // Phase 1: Scrape
  const data = await scrapeAllChannels(months);

  // Phase 2: Evaluate
  const evaluated = evaluateResults(data, months);

  const passing = evaluated.filter(e => e.months[reportKey].pass).length;
  const failing = evaluated.length - passing;
  console.log(`\nResults: ${passing} passing, ${failing} failing out of ${evaluated.length}`);

  // Phase 3: Generate HTML
  const html = generateHTML(evaluated, months);
  const filename = `sot-report-${reportKey}.html`;
  fs.writeFileSync(filename, html, 'utf-8');
  console.log(`Report saved to ${filename}`);

  // Phase 4: Email
  await sendReport(html, formatFullMonth(months[0].year, months[0].month));
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
