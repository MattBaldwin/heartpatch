// Captures the Clockwork Isle machines (#874 C5a) from the dev island page:
// every machine and look at once (`machines=1`), at the iPhone 15 and iPad
// Pro 11 sizes, near and close up, day and night. Chromium (WebKit isn't
// installed in lanes), tier high, no dev HUD (the island page draws none).
//
//   pnpm --filter @heartpatch/client dev --port 5199 &
//   BASE=http://localhost:5199 OUT=captures node scripts/capture-clockwork-machines.mjs
//
// Dev only; it is not part of CI.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../apps/client/package.json', import.meta.url));
const { chromium } = require('playwright');

const base = process.env.BASE ?? 'http://localhost:5199';
const out = process.env.OUT ?? 'captures';
const executablePath = process.env.PW_CHROMIUM_EXECUTABLE ?? '/opt/pw-browsers/chromium';
mkdirSync(out, { recursive: true });

// `dist` is how far the camera stands for the machines shots: the phone is narrow, so it pulls back
// further to keep both windmills and the Beacon in view.
const devices = [
  ['iphone15', { width: 393, height: 852 }, 3, 17, '-8.25,-2.5'],
  ['ipadpro11', { width: 834, height: 1194 }, 2, 12, '-9,-1'],
];
// A wide view, a close-up on the first Keeper's land, and the same at night.
// The Beacon stands at -7,-1 and is the tallest piece, so the view is centred between the two windmills (-10,-2) and the Beacon (-7,-1) and pulled back.
const tier = 'high';
const close = (dist, focus) => `patch=clockwork&built=1&tier=${tier}&dist=${dist}&focus=${focus}`;
const shots = [
  ['isle', 'patch=clockwork&lines=1&wind=1&built=1&machines=1&tier=high'],
  ['isle-night', 'patch=clockwork&lines=1&wind=1&built=1&machines=1&tier=high&night=1'],
  // Two windmills, both Sorters (working, and without power), a Depot, a Bench, a Beacon, a Wrapper.
  ['machines', (d, f) => `${close(d, f)}&machines=1`],
  ['machines-night', (d, f) => `${close(d, f)}&machines=1&night=1`],
  // The same view with no machines: the baseline for the red tile rims (not ours).
  ['baseline-no-machines', (d, f) => close(d, f)],
];

const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
for (const [name, viewport, deviceScaleFactor, dist, focus] of devices) {
  const context = await browser.newContext({ viewport, deviceScaleFactor, hasTouch: true });
  const page = await context.newPage();
  for (const [shot, query] of shots) {
    await page.goto(
      `${base}/island.html?${typeof query === 'function' ? query(dist, focus) : query}`,
    );
    await page.waitForFunction('window.__islandMap?.ready() === true', null, {
      timeout: 90_000,
    });
    await page.waitForTimeout(1500);
    // The quality tier is part of the name, so a capture can't be mistaken for another tier's.
    await page.screenshot({ path: `${out}/${name}-${shot}-${tier}.png` });
    console.log(`${name}-${shot}`);
  }
  await context.close();
}
await browser.close();
