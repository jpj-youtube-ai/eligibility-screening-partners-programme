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
