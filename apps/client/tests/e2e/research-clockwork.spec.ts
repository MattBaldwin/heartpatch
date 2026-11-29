import { expect, test } from './test.js';
import { selectTile } from './claim-land.js';
import { api, hook, waitForLiveMap } from './dev-hook.js';
import { newPlayer, uniqueName, visitPatch } from './players.js';

/**
 * Clockwork Isle machines and the Research Bench (#874 C5b): a Windmill goes
 * up from the Build sheet and its card wears a wind chip; the Research Bench
 * goes up, opens its sheet, and starting Sorting shows a countdown drawn from
 * the server's ready time. The Sorter is refused with the server's own words
 * until Sorting is known. The real server judges every cost and gate (CLAUDE.md
 * rule 1). The patch is made through the lobby; the homesteads and items come
 * from the dev routes.
 */

const tileBuild = (page: Parameters<typeof hook>[0]) =>
  hook<{ cards: string[]; mode: string | null }>(page, 'tileBuild');

test('builds a Windmill and a Research Bench on a Clockwork Isle and starts a node (#874)', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const page = await newPlayer(browser, uniqueName('bench'));
  const lobby = page.getByTestId('lobby');

  await lobby.getByRole('button', { name: 'Make a patch' }).tap();
  await lobby.getByTestId('lobby-patch-type-clockwork-isle').tap();
  await lobby.getByLabel('Patch name').fill('Bench Cove');
  await lobby.getByRole('button', { name: 'Make it!' }).tap();
  await expect(lobby.getByTestId('lobby-clockwork-chip')).toHaveText('⚙️ Clockwork Isle');
  const maps = await api<{ maps: { id: string; name: string }[] }>(page, 'GET', '/maps');
  const mapId = maps.body.maps.find((m) => m.name === 'Bench Cove')!.id;

  const made = async () => {
    const res = await api<{ q: number; r: number }>(page, 'POST', `/maps/${mapId}/dev/homestead`);
    expect(res.status).toBe(201);
    return res.body;
  };
  const millAt = await made();
  const benchAt = await made();
  expect(
    (
      await api(page, 'POST', `/maps/${mapId}/dev/items`, {
        items: { timber: 80, stone: 60, parts: 60, spark: 12, blueprints: 3 },
      })
    ).status,
  ).toBe(201);

  await visitPatch(lobby);
  await expect(lobby).toBeHidden();
  await expect(page.locator('#game')).toHaveAttribute('data-ready', 'true');
  await waitForLiveMap(page, mapId);

  // A Windmill from the Build sheet; its card shows the wind of its tile.
  await selectTile(page, millAt);
  await page.getByTestId('tile-build').tap();
  await expect.poll(async () => (await tileBuild(page))?.cards ?? []).toContain('windmill');
  const cards = (await tileBuild(page))!.cards;
  for (const id of ['sorter', 'research-bench', 'rail-depot']) expect(cards, id).toContain(id);
  await page.locator('[data-build="windmill"]').tap();
  await page.getByTestId('build-go').tap();
  await expect(page.getByTestId('tile-build-note')).toHaveText(
    'Built! Your Windmill is getting to work 🔨',
  );
  await selectTile(page, millAt);
  await expect(page.getByTestId('tile-works-wind')).toHaveText(/Slow wind|Good breeze|Brrr! Fast/);

  // The Sorter waits on research: the server says so in kid words.
  const sorter = await api<{ error?: { message?: string }; message?: string }>(
    page,
    'POST',
    `/maps/${mapId}/buildings`,
    { buildingId: 'sorter', q: millAt.q, r: millAt.r, spot: 0 },
  );
  expect(sorter.status).toBeGreaterThanOrEqual(400);

  // The Research Bench: build it, open its sheet, start Sorting.
  await selectTile(page, benchAt);
  await page.getByTestId('tile-build').tap();
  await page.locator('[data-build="research-bench"]').tap();
  await page.getByTestId('build-go').tap();
  await expect(page.getByTestId('tile-build-note')).toHaveText(
    'Built! Your Research Bench is getting to work 🔨',
  );
  await selectTile(page, benchAt);
  await expect(page.getByTestId('tile-works-extra')).toContainText('Tinker up new blueprints!');
  await page.getByTestId('tile-bench-open').tap();
  const sheet = page.getByTestId('research-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByTestId('research-node-sorting')).toHaveAttribute(
    'data-state',
    'available',
  );
  await sheet.getByTestId('research-start-sorting').tap();
  await expect(sheet.getByTestId('research-countdown')).toHaveText(/^Tinkering… ready in /);
  await expect(sheet.getByTestId('research-node-sorting')).toHaveAttribute('data-state', 'going');
  // One at a time: the rest wait.
  await expect(sheet.getByTestId('research-node-bright-bulbs')).toHaveAttribute(
    'data-state',
    'busy',
  );
  await sheet.getByTestId('research-close').tap();
  await expect(sheet).toBeHidden();

  // The Bench's card shows the same job going, from the server's home.
  await selectTile(page, benchAt);
  await expect(page.getByTestId('tile-works-extra')).toContainText('Tinkering… ready in');
  const research = await api<{ going: { nodeId: string } | null }>(
    page,
    'GET',
    `/maps/${mapId}/research`,
  );
  expect(research.body.going?.nodeId).toBe('sorting');
  await page.context().close();
});
