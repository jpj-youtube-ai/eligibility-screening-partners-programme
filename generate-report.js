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

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const { reportYear, reportMonth } = parseArgs();
  const months = getReportMonths(reportYear, reportMonth);

  console.log(`Report month: ${formatFullMonth(months[0].year, months[0].month)}`);
  console.log(`History:      ${formatDisplayMonth(months[1].year, months[1].month)}, ${formatDisplayMonth(months[2].year, months[2].month)}`);
  console.log(`Channels:     ${CHANNELS.length}`);
  console.log(`SullyGnome URL sample: https://sullygnome.com/channel/${CHANNELS[0]}/${formatSullyMonth(months[0].year, months[0].month)}/games`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
