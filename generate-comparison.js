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
