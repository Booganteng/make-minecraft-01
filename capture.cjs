// Captures the four competition screenshots plus entry.png from the staged scenes.
// Run with: NODE_PATH=$(npm root -g) node capture.cjs  (or point NODE_PATH at a Playwright install)
// The game must be served first: `node serve.ts`.
const { chromium } = require('playwright');

const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080';
const SHOTS = [
  { name: '1-title.jpg', query: '?shot=title&seed=7' },
  { name: '2-build.jpg', query: '?shot=build&seed=7' },
  { name: '3-mine.jpg', query: '?shot=mine&seed=7' },
  { name: '4-night.jpg', query: '?shot=night&seed=7' },
];

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  for (const shot of SHOTS) {
    await page.goto(`${BASE}/${shot.query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
    await page.screenshot({ path: `screenshots/${shot.name}`, type: 'jpeg', quality: 86 });
    if (shot.name === '1-title.jpg') {
      await page.screenshot({ path: 'entry.png', type: 'png' });
    }
    console.log('captured', shot.name);
  }
  await browser.close();
  if (errors.length) {
    console.error('CONSOLE ERRORS:\n' + errors.join('\n'));
    process.exit(1);
  }
})();
