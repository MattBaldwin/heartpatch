import { generateKeyPairSync } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';
import { pinMapTime } from './tests/e2e/map-time.js';

const isCI = Boolean(process.env['CI']);
const testDir = './tests/e2e';

/**
 * CI's e2e groups, one job each per device. Playwright's own --shard splits by
 * test count in file order, which put every heavy WebGL spec on shard 1 (12 min
 * on iPad). These are balanced by measured WebKit time on both devices (#408,
 * then spec-timing annotations below), simulating how
 * the 2 workers pull spec files in name order (a `parallel`-mode file,
 * friendly and tutorial-flow, hands out each test on its own). The minutes
 * above each group are that simulation on per-spec seconds from the
 * spec-timing annotations (tests/e2e/spec-timing-reporter.ts) of one green
 * run, 2026-10-27, c006b78 (it tracked each job's measured test time within
 * ~2 min). The specs had grown to ~275 min of iPad test time over 12
 * workers, ~237 of it outside friendly's group, so the other five can't go
 * much under ~24 min each. Add job time (about 3 min of image pull, install,
 * build and server start) to get a job's wall clock; a slow runner has taken
 * up to ~1.35 times as long (iPad groups 4-6: 26-28 min jobs in that run,
 * 30-37 min in others the same day).
 *
 * Two specs need room beyond their own time (#408):
 * - friendly runs its two-phone tests side by side, so it fills both workers
 *   with four pages and everything in its group runs about 1.3-2.5 times
 *   slower. Its group stays light.
 * - hollow-dusk waits on the wall clock for a time zone at dusk (map-time.ts),
 *   up to 10 min when it starts late in an hour. That wait costs no CPU, so
 *   its group is planned for the whole wait on one worker.
 * Rebalance from the spec-timing annotations (`gh api
 * repos/<owner>/<repo>/check-runs/<id>/annotations`, one per e2e job) when a
 * group gets slow (#246, #408).
 *
 * Every spec is listed in exactly one group; there is no catch-all, so a new
 * spec can't quietly pile onto one job (group 5 grew to 28 min that way, #296).
 * CI sets HP_E2E_GROUP=<i>/<n>: an unlisted or missing spec, a spec listed
 * twice, or a group count that doesn't match fails the run. Put a new spec in
 * the group with the least time, never friendly's or hollow-dusk's. Unset
 * (local runs) runs everything.
 */
const E2E_GROUPS = [
  // ~20.3 iPhone, ~24.2 iPad (spec-timing, c006b78), minus tutorial-flow (its own group below);
  // eve-thanks adds about 3 min (#37 X5b).
  [
    'accessory-everywhere',
    'admin',
    'boutique',
    'care',
    'dress-up',
    'eve-thanks',
    'explore',
    'hollow',
    'hollowed-explore',
    'hollowed-restore',
    'landscape-phone',
    'post-shop',
    'recipe-book',
    'squishy-gallery',
  ],
  // ~21.0 iPhone, ~24.1 iPad; patch-bar adds about 2 min (#37 X4).
  [
    'auth',
    'battle-ui',
    'boss-battle',
    'capture',
    'care-layout',
    'computer-friends',
    'hollowed-cellar',
    'house',
    'lobby',
    'patch-bar',
    'patch-line',
    'perf-report',
    'pwa',
    'roster',
  ],
  // friendly's group: ~18.5 iPhone, ~20.1 iPad, and friendly makes everything here 1.3-2.5 times slower, so keep it lighter than the rest. hollow-dusk's whole 10 min dusk wait is counted.
  [
    'battle',
    'friendly',
    'hollow-dusk',
    'jobs',
    'rare-reveal',
    'renderer-error',
    'trade-split',
    'tray-layout',
    'wild-picker',
    'boss-marker',
  ],
  // ~24.4 iPhone, ~24.2 iPad. A first attempt of trick-or-treat that times out adds a few more.
  [
    'clear-land',
    'factory',
    'far-hollow-bonus',
    'first-session',
    'gift-trade-swap-bar',
    'homestead-colour',
    'keeper-gallery',
    'lorebook',
    'map-hole',
    'milestones',
    'potions',
    'quality-budget',
    'roads',
    'sell-basket',
    'smoke',
    'taps',
    'trick-or-treat',
    'whats-new',
  ],
  // ~17.9 iPhone, ~24.2 iPad, before next-up (~2.5 min, #731); advent adds about 2 min (#37 1d);
  // patch-tree about 4 min (#37 2d, 6 tests, ~35 s each on iPhone Chromium locally).
  [
    'advent',
    'buildings-guide',
    'chat',
    'cinematic',
    'close-up',
    'far-hollow-house',
    'heart-coins',
    'layout-overlaps',
    'lines',
    'research-clockwork',
    'long-night',
    'map',
    'next-up',
    'patch-tree',
    'push',
    'raids',
    'territory',
    'wardrobe',
    'works',
  ],
  // ~23.6 iPhone, ~24.0 iPad; clockwork adds about 2 min (#874 C7, ~1.6 min on iPhone Chromium locally).
  [
    'account-help',
    'audio',
    'clockwork',
    'far-hollow-relight',
    'fences',
    'home',
    'inventory',
    'keeper',
    'short-screens',
    'starter',
    'trading-posts',
    'tutorial',
    'version',
  ],
  // tutorial-flow alone: two tests with setTimeout(900_000) run side by side. A pass takes
  // 4-13 min, but one #784 stall burns 15 min plus a 15 min retry, which pushed group 1 past
  // the 45 min job limit on most runs (log-less cancels). On its own it fails with a log.
  ['tutorial-flow'],
];

function e2eGroup(value: string | undefined): { testMatch?: string[] } {
  if (value === undefined || value === '') return {};
  const listed = E2E_GROUPS.flat();
  const match = /^(\d+)\/(\d+)$/.exec(value);
  const index = Number(match?.[1]);
  const total = Number(match?.[2]);
  if (!match || total !== E2E_GROUPS.length || index < 1 || index > total) {
    throw new Error(`HP_E2E_GROUP=${value}: expected <i>/${String(E2E_GROUPS.length)}`);
  }
  const duplicate = listed.find((spec, i) => listed.indexOf(spec) !== i);
  if (duplicate) throw new Error(`E2E_GROUPS lists ${duplicate}.spec.ts twice`);
  const onDisk = readdirSync(new URL(testDir, import.meta.url))
    .filter((file) => file.endsWith('.spec.ts'))
    .map((file) => file.slice(0, -'.spec.ts'.length));
  const missing = listed.filter((spec) => !onDisk.includes(spec));
  if (missing.length > 0) {
    throw new Error(`E2E_GROUPS lists missing specs: ${missing.join(', ')}`);
  }
  const unlisted = onDisk.filter((spec) => !listed.includes(spec));
  if (unlisted.length > 0) {
    throw new Error(
      `Add ${unlisted.map((spec) => `${spec}.spec.ts`).join(', ')} to a group in E2E_GROUPS (playwright.config.ts)`,
    );
  }
  return { testMatch: (E2E_GROUPS[index - 1] ?? []).map((spec) => `**/${spec}.spec.ts`) };
}

/**
 * Mobile Safari (WebKit) at iPhone and iPad sizes. Environments that can't
 * install WebKit can set PW_CHROMIUM_EXECUTABLE to run the same two viewports,
 * plus a laptop-sized window, in a local Chromium instead (CI always uses WebKit).
 */
const chromiumPath = process.env['PW_CHROMIUM_EXECUTABLE'];

// The family signup code the dev server starts with, so e2e can sign up. The
// server inherits it; a reused local server reads the same default from .env.
process.env['HP_SIGNUP_CODE'] ??= 'heartpatch-dev-family';
// Every device project signs up fresh players from this one IP, which the
// per-IP signup limit (10 an hour) can't cover; dev and tests only.
process.env['HP_DEV_SIGNUP_LIMIT_PER_IP'] ??= '500';
// The same for making patches (20 an hour per IP): every device project makes
// its own. Dev and tests only.
process.env['HP_DEV_MAP_CREATE_LIMIT_PER_IP'] ??= '500';
// Battles (#13) need a squishy and a wild opponent, which spawns (#14) and the
// tutorial's starter don't hand out yet; the dev routes do. Dev and tests only.
process.env['HP_DEV_SQUISHY_GRANTS'] ??= 'true';
// The Keeper's house (#381) ships behind HP_HOUSE (off by default); house.spec.ts
// needs it on, and stands in a home reply without it to check the off case.
process.env['HP_HOUSE'] ??= 'on';
// Wild Isle (#621) ships behind HP_WILD_ISLE (off by default); lobby.spec.ts
// needs it on to make one, and stands in a patch list without it for the off case.
process.env['HP_WILD_ISLE'] ??= 'on';
// Clockwork Isle (#874) ships behind HP_CLOCKWORK_ISLE (off by default);
// lobby.spec.ts makes one, so the e2e server runs with it on.
process.env['HP_CLOCKWORK_ISLE'] ??= 'on';
// The Long Night (#727) ships behind HP_LONG_NIGHT (off by default; testers
// after merge); long-night.spec.ts needs it on. The map-local day below is a
// Tuesday, 4 days from the default Saturday (past its 3-day notice), so other
// specs' nights stay ordinary and no "He'll come looking" line joins them.
process.env['HP_LONG_NIGHT'] ??= 'on';
/** A VAPID pair as web-push wants it: the P-256 public point and private scalar, base64url. */
function e2eVapidPair(): { publicKey: string; privateKey: string } {
  const jwk = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({
    format: 'jwk',
  });
  const point = Buffer.concat([
    Buffer.from([4]),
    Buffer.from(jwk.x ?? '', 'base64url'),
    Buffer.from(jwk.y ?? '', 'base64url'),
  ]);
  return { publicKey: point.toString('base64url'), privateKey: jwk.d ?? '' };
}
// Push nudges (#726) ship behind HP_PUSH (off by default; testers after the
// owner's real-phone test); push.spec.ts needs it on, with a VAPID pair made
// fresh for the run (the server refuses push on without one). A browser can't
// receive a real push, so the spec stands in the push service in the page.
if (process.env['HP_PUSH'] === undefined) {
  process.env['HP_PUSH'] = 'on';
  const vapid = e2eVapidPair();
  process.env['HP_VAPID_PUBLIC_KEY'] ??= vapid.publicKey;
  process.env['HP_VAPID_PRIVATE_KEY'] ??= vapid.privateKey;
  process.env['HP_VAPID_SUBJECT'] ??= 'mailto:e2e@example.com';
}
// Live battles (#29): short turns and a short away-grace, so friendly.spec.ts
// can try a timeout and a disconnect without waiting 30 s and 60 s (20 s still
// leaves a slow software-rendered phone time to play a turn back). Dev and
// tests only.
process.env['HP_DEV_LIVE_TURN_SECONDS'] ??= '20';
process.env['HP_DEV_LIVE_GRACE_SECONDS'] ??= '6';
// The game clock starts on a fixed map-local day inside the 2026 Halloween
// window (Oct 1 to Nov 9; packages/shared seasons), so the seasonal specs
// (trick-or-treat, recipe-book's Pumpkin Treats, the bag's Heart Charms) pass
// all year, not only while today is in season (#561). pinMapTime sets
// HP_DEV_NOW to that day in the suite's zone (a day either side of it in UTC
// near midnight UTC), so the map's weekday never hangs on the hour CI runs.
// The server inherits it. Dev and tests only.
// It keeps today's real UTC time of day, so the game clock is a whole number
// of days off the device's (less the few seconds the server takes to start):
// some client screens read map time from the device clock (the explore sky
// and a grey village's nightfall, explore-sky-look.ts `localMinuteIn`), and
// that way they agree with the server's map time and with pinMapTime's zone.
// Set once here in the main process; workers inherit it. An explicit
// HP_DEV_NOW still wins (a reused local server: see .env.example).
// Map time is the game clock in the patch's time zone, which the client takes
// from the device: pin the browser's zone so specs never meet dusk (#326).
const timezoneId = pinMapTime('2026-10-20'); // a Tuesday

// iPad runs are slower than iPhone ones on CI: in one run (#429), five of the six iPad groups took
// 1.1-1.7 times as long as the same-numbered iPhone group (the sixth was shorter), and 19 of the 26
// first-try failures in 7 runs were iPad, several of them a 5 s `expect` default running out. Give
// its assertions twice that. Specs that set their own timeout keep it; iPhone and laptop stay at 5 s.
const IPAD_EXPECT = { timeout: 10_000 };

const projects = chromiumPath
  ? [
      {
        name: 'iphone-chromium',
        use: {
          ...devices['iPhone 15'],
          browserName: 'chromium' as const,
          launchOptions: { executablePath: chromiumPath },
        },
      },
      {
        name: 'ipad-chromium',
        expect: IPAD_EXPECT,
        use: {
          ...devices['iPad Pro 11'],
          browserName: 'chromium' as const,
          launchOptions: { executablePath: chromiumPath },
        },
      },
      {
        // A laptop browser (the owner's playtests): a mouse on a big window.
        // Touch stays on so the specs' `tap()` calls work here too.
        name: 'desktop-chromium',
        use: {
          ...devices['Desktop Chrome'],
          viewport: { width: 1440, height: 900 },
          hasTouch: true,
          browserName: 'chromium' as const,
          launchOptions: { executablePath: chromiumPath },
        },
      },
    ]
  : [
      { name: 'iphone-webkit', use: { ...devices['iPhone 15'] } },
      { name: 'ipad-webkit', expect: IPAD_EXPECT, use: { ...devices['iPad Pro 11'] } },
    ];

export default defineConfig({
  testDir,
  ...e2eGroup(process.env['HP_E2E_GROUP']),
  forbidOnly: isCI,
  // End the run before ci.yml's 45-min e2e job limit does. A job GitHub cancels at its limit
  // keeps no log and uploads no report (upload-artifact runs on failure, not cancel), so the
  // group-2 hangs of 2026-11-27 left nothing to say which test hung. Stopped here, the run
  // fails with "Timed out waiting 2400s for the test suite to run"; a test still running counts
  // as "did not run" and is named on a ✘ line after the summary (Playwright 1.63 never marks
  // it "interrupted"), and the report is uploaded. Keep it a few minutes under the job limit
  // (the step starts ~1.3 min into the job).
  globalTimeout: isCI ? 40 * 60_000 : 0, // TUNE: with ci.yml e2e timeout-minutes
  retries: isCI ? 1 : 0,
  // In CI, list prints every test's duration in the job log, and spec-timing puts each spec's
  // time in a check-run annotation (readable when the log isn't), for balancing E2E_GROUPS.
  reporter: isCI
    ? [['github'], ['list'], ['html', { open: 'never' }], ['./tests/e2e/spec-timing-reporter.ts']]
    : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    // DOM snapshots and sources, but no screencast (#784). The screencast pulls composited
    // frames out of WebKit as JPEGs (~558x800 on the iPad, up to ~5 a second): work on CI's
    // software renderer for a picture nobody reads (the job's traces can't be downloaded from
    // sessions). It isn't what stalls pages: they stalled with it off too.
    trace: { mode: 'retain-on-failure', screenshots: false, snapshots: true, sources: true },
    timezoneId,
  },
  projects,
  webServer: [
    {
      command: 'pnpm --filter @heartpatch/server dev',
      url: 'http://localhost:3000/api/v1/health',
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
    {
      command: 'pnpm --filter @heartpatch/client dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
    {
      // A production build for the installed-app specs (pwa.spec.ts): the dev
      // server never registers the service worker. Proxies /api like dev.
      command:
        'pnpm --filter @heartpatch/client build && pnpm --filter @heartpatch/client preview --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
  ],
});
