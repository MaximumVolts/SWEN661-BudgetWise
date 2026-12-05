// Builds docs/accessibility/axe-report.html from the axe audit's results (test-results/a11y/*.json,
// written by web/e2e/a11y.spec.ts) and screenshots its summary to docs/accessibility/axe-summary.png.
//
//   npx playwright test web/e2e/a11y.spec.ts && node web/scripts/a11y-report.mjs
import { chromium } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const RESULTS = path.join(ROOT, 'test-results/a11y');
const OUT = path.join(ROOT, 'docs/accessibility');
const axeVersion = createRequire(import.meta.url)('axe-core/package.json').version;

const runs = readdirSync(RESULTS)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(path.join(RESULTS, f), 'utf8')));
const BROWSERS = [
  ['chromium', 'Chrome (Chromium)'],
  ['firefox', 'Firefox'],
  ['webkit', 'Safari (WebKit)'],
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const perBrowser = BROWSERS.map(([id, label]) => {
  const mine = runs.filter((r) => r.browser === id);
  const states = mine.flatMap((r) => r.checked.map((c) => ({ ...c, part: r.part })));
  const findings = mine.flatMap((r) => r.findings);
  return { id, label, states, findings, passes: states.reduce((a, s) => a + s.passes, 0) };
});
const reference = perBrowser.find((b) => b.states.length) ?? perBrowser[0];
const total = perBrowser.reduce((a, b) => a + b.findings.length, 0);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Pace: axe accessibility audit</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; color: #1b1d0f; background: #fbfaf6; margin: 0; padding: 32px; }
  main { max-width: 1100px; margin: 0 auto; }
  h1 { font-size: 28px; margin: 0 0 4px; }
  .sub { color: #4a4d3a; margin: 0 0 24px; }
  .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 28px; }
  .card { background: #fff; border: 1px solid #d9d8cf; border-radius: 16px; padding: 20px; }
  .card h2 { font-size: 17px; margin: 0 0 12px; }
  .big { font-size: 44px; font-weight: 700; line-height: 1; color: #1f6b2f; }
  .big.bad { color: #a4161a; }
  .label { font-weight: 600; }
  .muted { color: #4a4d3a; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #d9d8cf; border-radius: 12px; overflow: hidden; }
  th, td { text-align: left; padding: 7px 12px; border-bottom: 1px solid #ecebe4; font-size: 14px; }
  th { background: #22260a; color: #fff; font-weight: 600; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .ok { color: #1f6b2f; font-weight: 700; }
  .fail { color: #a4161a; font-weight: 700; }
</style>
</head>
<body>
<main>
  <h1>axe accessibility audit: ${total === 0 ? '0 violations' : `${total} violations`}</h1>
  <p class="sub">Pace for the web, production build. axe-core ${esc(axeVersion)} (the engine of axe DevTools) with WCAG 2.0, 2.1 and 2.2 A and AA rules, plus best practices, run by Playwright on every page and state. ${esc(new Date().toISOString().slice(0, 10))}.</p>
  <div class="cards" id="summary">
    ${perBrowser
      .map(
        (b) => `<section class="card" aria-label="${esc(b.label)}">
      <h2>${esc(b.label)}</h2>
      <p class="big${b.findings.length ? ' bad' : ''}">${b.findings.length}</p>
      <p class="label">violations</p>
      <p class="muted">${b.states.length} pages and states checked · ${b.passes.toLocaleString('en-US')} rule checks passed</p>
    </section>`,
      )
      .join('\n    ')}
  </div>
  <table>
    <caption class="muted" style="caption-side: top; text-align: left; padding-bottom: 8px">Every page and state checked (rule checks passed in ${esc(reference.label)})</caption>
    <thead><tr><th scope="col">Page or state</th><th scope="col">Part</th><th scope="col" class="num">Rules passed</th>${BROWSERS.map(([, l]) => `<th scope="col" class="num">${esc(l)}</th>`).join('')}</tr></thead>
    <tbody>
      ${reference.states
        .map((s) => {
          const cells = perBrowser.map((b) => {
            const checked = b.states.some((x) => x.state === s.state);
            const n = b.findings.filter((f) => f.state === s.state).length;
            return `<td class="num ${!checked ? '' : n ? 'fail' : 'ok'}">${!checked ? 'not run' : n ? `${n} ✗` : '0 ✓'}</td>`;
          });
          return `<tr><td>${esc(s.state)}</td><td>${esc(s.part)}</td><td class="num">${s.passes}</td>${cells.join('')}</tr>`;
        })
        .join('\n      ')}
    </tbody>
  </table>
</main>
</body>
</html>
`;

mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, 'axe-report.html');
writeFileSync(file, html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1180, height: 800 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(file).href);
const summary = await page.locator('#summary').boundingBox();
await page.screenshot({ path: path.join(OUT, 'axe-summary.png'), clip: { x: 0, y: 0, width: 1180, height: summary.y + summary.height + 24 } });
await page.screenshot({ path: path.join(OUT, 'axe-all-states.png'), fullPage: true });
await browser.close();
console.log(`axe report: ${perBrowser.map((b) => `${b.label} ${b.states.length} states, ${b.findings.length} violations`).join('; ')}`);
