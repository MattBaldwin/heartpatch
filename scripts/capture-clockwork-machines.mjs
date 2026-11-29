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

const devices = [
  ['iphone15', { width: 393, height: 852 }, 3],
  ['ipadpro11', { width: 834, height: 1194 }, 2],
];
// A wide view, a close-up on the first Keeper's land, and the same at night.
const close = 'patch=clockwork&built=1&machines=1&tier=high&dist=7';
const shots = [
  ['isle', 'patch=clockwork&lines=1&wind=1&built=1&machines=1&tier=high'],
  ['isle-night', 'patch=clockwork&lines=1&wind=1&built=1&machines=1&tier=high&night=1'],
  // Two windmills, the Sorter working and without power, a Depot and a Bench.
  ['machines', `${close}&focus=-8,-2`],
  ['machines-night', `${close}&focus=-8,-2&night=1`],
  // The Beacon, the Gift Wrapper, a Sorter without power and two more windmills.
  ['beacon-wrapper', `${close}&focus=-10,8`],
  ['beacon-wrapper-night', `${close}&focus=-10,8&night=1`],
];

const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
for (const [name, viewport, deviceScaleFactor] of devices) {
  const context = await browser.newContext({ viewport, deviceScaleFactor, hasTouch: true });
  const page = await context.newPage();
  for (const [shot, query] of shots) {
    await page.goto(`${base}/island.html?${query}`);
    await page.waitForFunction(() => window.__islandMap?.ready() === true, null, {
      timeout: 90_000,
    });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${name}-${shot}.png` });
    console.log(`${name}-${shot}`);
  }
  await context.close();
}
await browser.close();
