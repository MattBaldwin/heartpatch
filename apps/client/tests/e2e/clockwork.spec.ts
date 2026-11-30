import type { Page } from '@playwright/test';
import { expect, test } from './test.js';
import { hexKey, hexNeighbors, isWaterTerrain, type Hex } from '@heartpatch/shared';
import { selectTile } from './claim-land.js';
import { api, hook, waitForLiveMap } from './dev-hook.js';
import { newPlayer, uniqueName, visitPatch } from './players.js';

/**
 * The Clockwork Isle fresh-patch smoke (#874 C7, plan gate G6): a new
 * Clockwork Isle made from the lobby, its wind on the map and on a
 * Windmill's card, and a wire laid tile by tile from the Windmill to a
 * Sorter, which goes from "Needs a wire" to powered. Every check reads the
 * game's own state (the server's replies and the dev hooks), never pixels.
 * The real server judges costs, reach and power (CLAUDE.md rule 1); the dev
 * routes only hand over homesteads, items and the Sorting research (its
 * real wait is two hours). The e2e server runs `HP_CLOCKWORK_ISLE=on`
 * (playwright.config.ts); the `testers` gate is the server's own tests.
 */

interface ViewTile extends Hex {
  terrain: string;
  ownerUserId: string | null;
  wind?: number;
}
interface LinesView {
  lines: { q: number; r: number; kind: 'wire' | 'rail'; powered?: boolean }[];
}
interface HomeView {
  buildings: { buildingId: string; q: number; r: number; unpowered?: true }[];
}
interface LinesDebug {
  lines: number;
  loaded: boolean;
  drawn: { wires: number; litWires: number; rails: number } | null;
}

const linesDebug = (page: Page) => hook<LinesDebug>(page, 'lines');
const windDebug = (page: Page) => hook<{ shown: boolean; tiles: number[] }>(page, 'wind');

/**
 * The fewest of my dry tiles to wire, in order, from one next to `from` to
 * one next to `to` (neither end itself): a wire next to a Windmill carries
 * power, and a machine next to a carrying wire runs (`poweredSet`).
 */
function wirePath(tiles: readonly ViewTile[], from: Hex, to: Hex): Hex[] {
  const ends = new Set([hexKey(from), hexKey(to)]);
  const land = new Map(
    tiles
      .filter((t) => t.ownerUserId !== null && !isWaterTerrain(t.terrain) && !ends.has(hexKey(t)))
      .map((t) => [hexKey(t), t]),
  );
  const nextTo = (h: Hex, target: Hex) => hexNeighbors(h).some((n) => hexKey(n) === hexKey(target));
  const back = new Map<string, Hex | null>();
  let frontier: Hex[] = [...land.values()].filter((t) => nextTo(t, from));
  for (const t of frontier) back.set(hexKey(t), null);
  while (frontier.length > 0) {
    const done = frontier.find((t) => nextTo(t, to));
    if (done) {
      const path: Hex[] = [];
      for (let at: Hex | null = done; at; at = back.get(hexKey(at)) ?? null) path.unshift(at);
      return path;
    }
    const next: Hex[] = [];
    for (const t of frontier) {
      for (const n of hexNeighbors(t)) {
        const k = hexKey(n);
        if (!land.has(k) || back.has(k)) continue;
        back.set(k, t);
        next.push(land.get(k)!);
      }
    }
    frontier = next;
  }
  return [];
}

test('makes a fresh Clockwork Isle, sees the wind, and wires a Windmill to a Sorter (#874)', async ({
  browser,
}) => {
  // One signup through the Keeper picker and a handful of Build sheet trips; CI renders in software.
  test.setTimeout(300_000);
  const page = await newPlayer(browser, uniqueName('spark'));
  const lobby = page.getByTestId('lobby');

  // A fresh Clockwork Isle from the lobby.
  await lobby.getByRole('button', { name: 'Make a patch' }).tap();
  await lobby.getByTestId('lobby-patch-type-clockwork-isle').tap();
  await lobby.getByLabel('Patch name').fill('Spark Cove');
  await lobby.getByRole('button', { name: 'Make it!' }).tap();
  await expect(lobby.getByTestId('lobby-clockwork-chip')).toHaveText('⚙️ Clockwork Isle');
  const maps = await api<{ maps: { id: string; name: string }[] }>(page, 'GET', '/maps');
  const made = maps.body.maps.find((m) => m.name === 'Spark Cove');
  expect(made, 'the new patch in my list').toBeDefined();
  const mapId = made!.id;

  // Two homesteads (never next to each other, so the Sorter starts dark), the
  // Sorting research, the Parts, Timber and Stone to build and wire, and the
  // Spark Jars and Greens a running Sorter eats.
  const homestead = async () => {
    const res = await api<Hex>(page, 'POST', `/maps/${mapId}/dev/homestead`);
    expect(res.status).toBe(201);
    return { q: res.body.q, r: res.body.r };
  };
  const millAt = await homestead();
  const sorterAt = await homestead();
  expect(
    (await api(page, 'POST', `/maps/${mapId}/dev/research`, { nodeId: 'sorting' })).status,
  ).toBe(201);
  expect(
    (
      await api(page, 'POST', `/maps/${mapId}/dev/items`, {
        items: { timber: 60, stone: 30, parts: 40, blueprints: 2, spark: 4, greens: 10 },
      })
    ).status,
  ).toBe(201);

  // The server's wind: every dry tile of a Clockwork Isle has one.
  const view = (await api<{ tiles: ViewTile[] }>(page, 'GET', `/maps/${mapId}/view`)).body.tiles;
  const dry = view.filter((t) => !isWaterTerrain(t.terrain));
  expect(dry.length).toBeGreaterThan(0);
  expect(dry.every((t) => t.wind !== undefined && t.wind >= 1 && t.wind <= 3)).toBe(true);
  const path = wirePath(view, millAt, sorterAt);
  expect(path.length, 'a run of my land from the Windmill to the Sorter').toBeGreaterThan(0);

  await visitPatch(lobby);
  await expect(lobby).toBeHidden();
  await expect(page.locator('#game')).toHaveAttribute('data-ready', 'true');
  await waitForLiveMap(page, mapId);
  await expect.poll(() => linesDebug(page)).toMatchObject({ loaded: true, lines: 0 });

  // The wind on the map: the 💨 chip shows it over the land.
  const chip = page.getByTestId('wind-chip');
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await chip.tap();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await windDebug(page))?.shown).toBe(true);
  expect(((await windDebug(page))?.tiles ?? []).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  await chip.tap();
  await expect.poll(async () => (await windDebug(page))?.shown).toBe(false);

  // Build from the tile's Build sheet, as a player would.
  const build = async (at: Hex, card: string) => {
    await selectTile(page, at);
    await page.getByTestId('tile-build').tap();
    await page.locator(`[data-build="${card}"]`).tap();
    await page.getByTestId('build-go').tap();
    await expect(page.getByTestId('tile-build-note')).toBeVisible();
  };

  // A Windmill, its card wearing its tile's wind.
  await build(millAt, 'windmill');
  await expect(page.getByTestId('tile-build-note')).toHaveText(
    'Built! Your Windmill is getting to work 🔨',
  );
  await selectTile(page, millAt);
  await expect(page.getByTestId('tile-works-wind')).toHaveText(/Slow wind|Good breeze|Brrr! Fast/);

  // A Sorter, out of the Windmill's reach: the server calls it unpowered.
  await build(sorterAt, 'sorter');
  await expect(page.getByTestId('tile-build-note')).toHaveText(
    'Built! Your Sorter is getting to work 🔨',
  );
  const sorter = async () =>
    (await api<HomeView>(page, 'GET', `/maps/${mapId}/home`)).body.buildings.find(
      (b) => b.buildingId === 'sorter',
    );
  expect(await sorter()).toMatchObject({ q: sorterAt.q, r: sorterAt.r, unpowered: true });
  await selectTile(page, sorterAt);
  await expect(page.getByTestId('tile-works-unpowered')).toContainText(
    'Needs a wire to a Windmill ⚡',
  );

  // The wire, tile by tile from the Windmill toward the Sorter; each one lit.
  for (const [i, at] of path.entries()) {
    await build(at, 'line-wire');
    await expect.poll(async () => (await linesDebug(page))?.drawn?.wires).toBe(i + 1);
  }
  const wires = (await api<LinesView>(page, 'GET', `/maps/${mapId}/lines`)).body.lines;
  expect(wires.map((w) => [hexKey(w), w.powered])).toEqual(
    expect.arrayContaining(path.map((p) => [hexKey(p), true])),
  );
  expect(wires).toHaveLength(path.length);
  await expect.poll(async () => (await linesDebug(page))?.drawn?.litWires).toBe(path.length);

  // The Sorter runs now: the server says so, and its card drops the badge
  // and says what it turns into what.
  await expect.poll(async () => (await sorter())?.unpowered).toBeUndefined();
  await selectTile(page, millAt);
  await selectTile(page, sorterAt);
  await expect(page.getByTestId('tile-works-note')).toContainText('Turns');
  await expect(page.getByTestId('tile-works-unpowered')).toHaveCount(0);
  await page.context().close();
});
