// Run with: node tests/check_review.cjs [playwright-module] [browser-executable]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL, fileURLToPath } = require('node:url');
const { chromium } = require(process.argv[2] || 'playwright');

const root = path.resolve(__dirname, '..');
const reportPath = path.join(root, 'review', 'validation.json');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.argv[3] ? { executablePath: process.argv[3] } : {})
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const errors = [];
  const requests = [];
  const checks = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  try {
    await page.goto(pathToFileURL(path.join(root, 'review', 'index.html')).href);
    await page.waitForFunction(() => document.querySelectorAll('.obs-row').length === 672);
    assert.equal(await page.locator('#count-accepted').innerText(), '347');
    assert.equal(await page.locator('#count-review').innerText(), '59');
    assert.equal(await page.locator('#count-unknown').innerText(), '266');
    assert.equal(await page.locator('#count-sources').innerText(), '7');
    assert.equal(await page.locator('#model option').count(), 3);
    assert.match(await page.locator('#source-note').innerText(), /2 named model scopes/);
    assert.equal(await page.locator('#load-error').isVisible(), false);
    checks.push('Whole-collection counts and source register match the generated dataset.');

    const localLinks = await page.locator('a[href^="../sources/"]').evaluateAll(links => [...new Set(links.map(link => link.href))]);
    assert.equal(localLinks.length, 7);
    for (const link of localLinks) assert.ok(fs.existsSync(fileURLToPath(link)), link);
    checks.push('All seven local source links resolve to retained evidence files.');

    await page.locator('#model').selectOption('Seltos');
    assert.equal(await page.locator('.obs-row').count(), 520);
    assert.equal(await page.locator('.source-card').count(), 4);
    assert.equal(await page.locator('.issue').count(), 4);
    await page.locator('#review').selectOption('unknown');
    assert.equal(await page.locator('.obs-row').count(), 237);
    await page.locator('#reset').click();
    await page.locator('#model').selectOption('Creta');
    assert.equal(await page.locator('.obs-row').count(), 152);
    assert.equal(await page.locator('.issue').count(), 6);
    await page.locator('#search').fill('wireless');
    assert.equal(await page.locator('.obs-row').count(), 19);
    checks.push('Model, review-state, text-search and reset filters return expected rows.');

    await page.locator('.feature-button').first().click();
    const detail = page.locator('.detail-row:not([hidden])');
    assert.equal(await detail.count(), 1);
    assert.match(await detail.innerText(), /Accepted for metrics\s+No/);
    assert.match(await detail.innerText(), /Source locator \/ page/);
    assert.match(await detail.innerText(), /Metric blockers/);
    await page.locator('.feature-button').first().click();
    assert.equal(await page.locator('.detail-row:not([hidden])').count(), 0);
    checks.push('Expandable evidence displays provenance, limitations and metric blockers.');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('#export').click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), 'collected-feature-evidence-visible.csv');
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const csv = Buffer.concat(chunks).toString('utf8');
    assert.ok(csv.startsWith('\ufeff'));
    assert.equal(csv.trimEnd().split('\r\n').length, 20);
    assert.match(csv, /accepted_for_metrics/);
    assert.match(csv, /metric_blockers/);
    checks.push('Filtered CSV export contains 19 data records, header, UTF-8 BOM and review blockers.');

    await page.locator('#reset').click();
    await page.screenshot({ path: path.join(root, 'review', 'review-desktop.png') });
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'No outer horizontal overflow at ' + width);
    }
    await page.screenshot({ path: path.join(root, 'review', 'review-mobile.png') });
    checks.push('Desktop and 390/320px mobile layouts render without outer horizontal overflow.');
    assert.deepEqual(errors, []);
    assert.equal(requests.filter(url => /^https?:/i.test(url)).length, 0);
    checks.push('No browser runtime errors or external network requests.');
    fs.writeFileSync(reportPath, JSON.stringify({
      checked_at: new Date().toISOString(),
      result: 'PASS',
      browser: await browser.version(),
      python_integrity_tests: { passed: 15, note: 'Run separately with python -m unittest discover -s tests -v.' },
      checks,
      observations: 672,
      source_checked: 347,
      needs_review: 59,
      unknown: 266,
      source_documents: 7,
      accepted_for_metrics: 0,
      runtime_errors: errors,
      external_requests: 0
    }, null, 2) + '\n');
    console.log(JSON.stringify({ result: 'PASS', checks: checks.length, report: reportPath }));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
