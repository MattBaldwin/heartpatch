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

/**
 * The "Needs a wire" badge (#874 C5b). The real wire-a-Sorter flow needs the
 * Sorting research (2 h) and there is no dev route for it yet, so the home
 * reply is stood in: my real Windmill's entry reads as a Sorter, first
 * unpowered, then powered. The badge must show, then clear.
 */
test('a machine the server calls unpowered shows the wire badge, and it clears once powered (#874)', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const page = await newPlayer(browser, uniqueName('wire'));
  const lobby = page.getByTestId('lobby');
  await lobby.getByRole('button', { name: 'Make a patch' }).tap();
  await lobby.getByTestId('lobby-patch-type-clockwork-isle').tap();
  await lobby.getByLabel('Patch name').fill('Badge Cove');
  await lobby.getByRole('button', { name: 'Make it!' }).tap();
  await expect(lobby.getByTestId('lobby-clockwork-chip')).toHaveText('⚙️ Clockwork Isle');
  const maps = await api<{ maps: { id: string; name: string }[] }>(page, 'GET', '/maps');
  const mapId = maps.body.maps.find((m) => m.name === 'Badge Cove')!.id;
  const at = (await api<{ q: number; r: number }>(page, 'POST', `/maps/${mapId}/dev/homestead`))
    .body;
  const other = (await api<{ q: number; r: number }>(page, 'POST', `/maps/${mapId}/dev/homestead`))
    .body;
  await api(page, 'POST', `/maps/${mapId}/dev/items`, {
    items: { timber: 40, stone: 40, parts: 40 },
  });
  const built = await api(page, 'POST', `/maps/${mapId}/buildings`, {
    buildingId: 'windmill',
    q: at.q,
    r: at.r,
    spot: 1,
  });
  expect(built.status, JSON.stringify(built.body)).toBeLessThan(300);

  // The home reply, with the Windmill's entry read as a Sorter.
  let unpowered = true;
  await page.route(`**/maps/${mapId}/home`, async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as {
      buildings: { buildingId: string; unpowered?: true; production?: Record<string, unknown> }[];
    };
    for (const b of body.buildings) {
      if (b.buildingId !== 'windmill') continue;
      b.buildingId = 'sorter';
      if (unpowered) b.unpowered = true;
      else delete b.unpowered;
      if (b.production) {
        b.production['resource'] = 'treats';
        b.production['eats'] = { spark: 1, greens: 2 };
        b.production['short'] = {};
      }
    }
    await route.fulfill({ response: res, json: body });
  });

  await visitPatch(lobby);
  await expect(lobby).toBeHidden();
  await expect(page.locator('#game')).toHaveAttribute('data-ready', 'true');
  await waitForLiveMap(page, mapId);
  await selectTile(page, at);
  const badge = page.getByTestId('tile-works-unpowered');
  await expect(badge).toContainText('Needs a wire to a Windmill ⚡');
  await expect(badge).toContainText("Lay wires from land that's joined up to home!");

  // Powered now: the next read of home clears it.
  unpowered = false;
  await selectTile(page, other);
  await selectTile(page, at);
  await expect(page.getByTestId('tile-works-unpowered')).toHaveCount(0);
  await expect(page.getByTestId('tile-works-note')).toContainText('Turns');
  await page.context().close();
});
