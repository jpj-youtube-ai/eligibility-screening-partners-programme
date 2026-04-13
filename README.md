# Sea of Thieves Partner Programme Eligibility Monitor

Scrapes Twitch streamer performance data from [SullyGnome](https://sullygnome.com), evaluates channels against the Sea of Thieves Partner Programme requirements, and generates styled HTML reports. Includes a 3-month comparison tool for tracking trends.

## Requirements

- **Node.js** (v18+)
- **Microsoft Edge** (used for scraping via remote debugging)
- **Resend API key** (for emailing reports) - get one at [resend.com](https://resend.com)

## Setup

1. **Clone and install dependencies:**

   ```bash
   git clone <repo-url>
   cd agent-partner-program-eligibility
   npm install
   ```

2. **Set your Resend API key:**

   ```bash
   export RESEND_API_KEY=re_your_key_here
   ```

   On Windows (PowerShell):
   ```powershell
   $env:RESEND_API_KEY = "re_your_key_here"
   ```

3. **Launch Edge with remote debugging enabled:**

   ```bash
   # Windows
   "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --remote-debugging-port=9222

   # macOS
   /Applications/Microsoft\ Edge.app/Contents/MacOS/Microsoft\ Edge --remote-debugging-port=9222
   ```

   Keep this browser window open. The scraper connects to it via CDP (Chrome DevTools Protocol) on `localhost:9222`.

## Generating a Monthly Report

### Configuration

Before running, update these values in `generate-report.js`:

- **`REPORT_PERIOD`** (line 51) - The month to scrape, format `{year}{month}` all lowercase:
  ```javascript
  const REPORT_PERIOD = '2026april';
  ```

- **`ALL_CHANNELS`** (lines 8-30) - Array of Twitch channel names to check. Add or remove as needed:
  ```javascript
  const ALL_CHANNELS = [
    'channelname1', 'channelname2', ...
  ];
  ```

- **`EMAIL_TO`** (line 39) - Recipient email address:
  ```javascript
  const EMAIL_TO = 'your-email@example.com';
  ```

- **`THRESHOLDS`** (lines 34-37) - Pass/fail criteria:
  ```javascript
  const THRESHOLDS = {
    avgViewers: 30,      // Minimum average viewers
    hoursStreamed: 20,    // Minimum hours streamed (Sea of Thieves) per month
  };
  ```

### Running

```bash
node generate-report.js
```

**Important:** On the first channel, SullyGnome will show a Cloudflare challenge in the Edge browser window. You need to **manually solve it** (click the checkbox). The script waits up to 2 minutes for this. Once solved, all subsequent channels load automatically.

The script will:
1. Scrape each channel's stats from SullyGnome (3-5 second delay between channels)
2. Evaluate each channel against the thresholds
3. Generate a styled HTML report
4. Save it as `sot-report-{REPORT_PERIOD}.html` (e.g., `sot-report-2026april.html`)
5. Email the report via Resend

Expect the full scrape to take a while with 130+ channels (roughly 10-15 minutes).

### Output

The report includes:
- Summary cards (total creators, passing, failing)
- A table with every channel's stats, color-coded green/red based on thresholds
- Hours watched displayed in gold (informational, not part of pass/fail)
- Links to each channel's SullyGnome page

## 3-Month Comparison Report

After generating reports for at least 3 consecutive months, you can create a comparison report that shows trends.

### Running

```bash
node generate-comparison.js <month> [year]
```

The script looks at the specified month and the **2 months before it**. For example:

```bash
node generate-comparison.js april 2026
# Looks for: sot-report-2026february.html, sot-report-2026march.html, sot-report-2026april.html

node generate-comparison.js march 2026
# Looks for: sot-report-2026january.html, sot-report-2026february.html, sot-report-2026march.html

node generate-comparison.js february 2026
# Looks for: sot-report-2025december.html, sot-report-2026january.html, sot-report-2026february.html
```

Year defaults to the current year if omitted:
```bash
node generate-comparison.js march
```

All 3 report files must exist or the script will error telling you which ones are missing.

### Output

Saves to `sot-comparison-{month}-{year}.html` (e.g., `sot-comparison-march-2026.html`).

The comparison report shows:
- A card for each partner with their 3-month stats table
- Green/red coloring on viewers and hours streamed based on thresholds
- A checkmark or cross per month showing if they met requirements
- A **FAILING** badge if they failed any of the 3 months, **PASSING** if they passed all 3
- **Dropdown filter** at the top: "All Creators" / "Failing Only (any month)" / "Passing Only"

## Typical Monthly Workflow

1. Update `REPORT_PERIOD` in `generate-report.js` to the current month
2. Launch Edge with `--remote-debugging-port=9222`
3. Run `node generate-report.js`
4. Solve the Cloudflare challenge when prompted
5. Wait for the scrape to complete
6. Once you have 3+ months of reports, run the comparison:
   ```bash
   node generate-comparison.js <current-month> <year>
   ```
7. Open the comparison HTML and use the filter to focus on failing creators

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "Cannot connect to localhost:9222" | Make sure Edge is running with `--remote-debugging-port=9222` |
| Cloudflare challenge never resolves | Manually click the challenge checkbox in the Edge window |
| All channels show 0 stats | SullyGnome page structure may have changed; check selectors |
| Email not sending | Verify `RESEND_API_KEY` environment variable is set |
| "Missing report files" | The comparison script needs 3 consecutive monthly reports to exist |
| Scraping very slow or timing out | Normal - there's a 3-5 second delay per channel to avoid rate limiting |

## Project Structure

```
agent-partner-program-eligibility/
  generate-report.js        # Main scraper + single-month report generator + emailer
  generate-comparison.js    # 3-month comparison report generator
  package.json              # Dependencies
  sot-report-*.html         # Generated monthly reports (after running)
  sot-comparison-*.html     # Generated comparison reports (after running)
```
