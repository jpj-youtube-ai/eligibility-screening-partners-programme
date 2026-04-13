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

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const { reportYear, reportMonth } = parseArgs();
  const months = getReportMonths(reportYear, reportMonth);

  console.log(`Report month: ${formatFullMonth(months[0].year, months[0].month)}`);
  console.log(`History:      ${formatDisplayMonth(months[1].year, months[1].month)}, ${formatDisplayMonth(months[2].year, months[2].month)}`);
  console.log(`Channels:     ${CHANNELS.length}`);
  console.log('');

  // Phase 1: Scrape
  const data = await scrapeAllChannels(months);

  // Debug: print first channel result
  const first = CHANNELS[0];
  console.log(`\nSample result for ${first}:`, JSON.stringify(data[first], null, 2));
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
