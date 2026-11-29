import {
  BUILDINGS,
  EXPLORE_RULES,
  HOME_BASE_RULES,
  JOB_RULES,
  RESOURCE_BUILDING_RULES,
  buildingGuide,
  type BuildingGuideEntry,
  type PublicTile,
} from '@heartpatch/shared';
import { itemName } from '../inventory/bag-view.js';
import { describe, expect, it } from 'vitest';
import type { BuildCard } from './build-model.js';
import {
  GUIDE_TEXT,
  costParts,
  fitCounts,
  fitHere,
  gateLabel,
  guideAction,
  guideShelves,
  needsLine,
  placeChips,
  shelfNote,
  tileLine,
  guideLines,
  valueLines,
} from './buildings-guide-model.js';

const ECONOMY = {
  jobs: JOB_RULES,
  explore: EXPLORE_RULES,
  resourceBuildings: RESOURCE_BUILDING_RULES,
};
const entry = (
  id: string,
  seasons: readonly string[] = ['halloween'],
  patchType: 'cozy' | 'wild-isle' | 'clockwork-isle' = 'wild-isle',
): BuildingGuideEntry => {
  const b = BUILDINGS.find((x) => x.id === id);
  const g = b && buildingGuide(b, { patchType, seasons, rules: HOME_BASE_RULES, economy: ECONOMY });
  if (!g) throw new Error(id);
  return g;
};
const card = (id: string, over: Partial<BuildCard> = {}): BuildCard => ({
  id,
  icon: 'hammer',
  name: id,
  effect: '',
  cost: { timber: 5 },
  area: 'spot',
  blocked: null,
  craft: null,
  ...over,
});

describe('Clockwork Isle guide rows (#874 C5a)', () => {
  const ONLY = BUILDINGS.filter(
    (b) => b.patchTypes?.length === 1 && b.patchTypes[0] === 'clockwork-isle',
  );

  it('words every Clockwork-only building in its own lines, the Bench and Depot too', () => {
    expect(ONLY.map((b) => b.id)).toEqual(
      expect.arrayContaining([
        'windmill',
        'sorter',
        'research-bench',
        'rail-depot',
        'clockwork-beacon',
        'gift-wrapper',
      ]),
    );
    for (const b of ONLY) {
      const lines = guideLines(entry(b.id, ['christmas'], 'clockwork-isle'));
      expect(lines.length, b.id).toBeGreaterThanOrEqual(2);
      for (const line of lines) {
        expect(line, b.id).not.toMatch(/undefined|NaN|\bHP\b|damage|Makes 0|twinkly bulbs/);
      }
    }
  });

  it('says the Clockwork Isle only, on your homestead, as chips', () => {
    for (const b of ONLY) {
      const chips = placeChips(entry(b.id, ['christmas'], 'clockwork-isle').place);
      expect(chips, b.id).toContain('Clockwork Isle only');
      expect(chips, b.id).toContain('Your homestead');
    }
  });

  it('takes its numbers from the data, so a retune retunes the guide', () => {
    const sorter = BUILDINGS.find((b) => b.id === 'sorter');
    const beacon = BUILDINGS.find((b) => b.id === 'clockwork-beacon');
    const wrapper = BUILDINGS.find((b) => b.id === 'gift-wrapper');
    const eatsOf = (b: (typeof BUILDINGS)[number] | undefined) =>
      b && 'eats' in b ? b.eats : undefined;
    const radiusOf = (b: (typeof BUILDINGS)[number] | undefined) =>
      b && 'safeRadius' in b ? b.safeRadius : undefined;
    expect(eatsOf(sorter)).toBeDefined();
    expect(guideLines(entry('sorter', [], 'clockwork-isle'))).toContain(
      `Eats ${Object.entries(eatsOf(sorter) ?? {})
        .map(([id, n]) => `${String(n)} ${itemName(id)}`)
        .join(' and ')} each time`,
    );
    expect(guideLines(entry('clockwork-beacon', [], 'clockwork-isle')).join(' ')).toContain(
      `safe ${String(radiusOf(beacon))} tile`,
    );
    expect(eatsOf(wrapper)).toBeDefined();
  });

  it('tells a kid which machines need a wire', () => {
    for (const id of ['sorter', 'clockwork-beacon', 'gift-wrapper']) {
      expect(guideLines(entry(id, ['christmas'], 'clockwork-isle')).join(' '), id).toContain(
        'wire',
      );
    }
    for (const id of ['windmill', 'research-bench', 'rail-depot']) {
      expect(guideLines(entry(id, ['christmas'], 'clockwork-isle')).join(' '), id).not.toContain(
        'Needs a wire',
      );
    }
  });
});

describe('buildings guide words (#715)', () => {
  it('words every building of every kind with at least one why line and one where chip', () => {
    for (const patchType of ['cozy', 'wild-isle', 'clockwork-isle'] as const) {
      for (const b of BUILDINGS) {
        const g = buildingGuide(b, {
          patchType,
          seasons: [],
          rules: HOME_BASE_RULES,
          economy: ECONOMY,
        });
        if (!g) continue;
        expect(guideLines(g).length, b.id).toBeGreaterThan(0);
        expect(placeChips(g.place).length, b.id).toBeGreaterThan(0);
        for (const line of [...guideLines(g), ...placeChips(g.place)]) {
          expect(line, b.id).not.toMatch(/undefined|NaN|\bHP\b|damage/);
        }
      }
    }
  });

  it('hearthfire: safe tiles, its fuel by name, your land, the middle spot, one a tile', () => {
    const g = entry('hearthfire');
    expect(valueLines(g.value)).toEqual([
      'Keeps squishies safe 1 tile around it',
      'Burns 1 Emberwood a night, holds 8 nights',
      'Level 3 lights 2 tiles around',
    ]);
    expect(placeChips(g.place)).toEqual(['Your land', 'Middle spot', '1 per tile']);
  });

  it('Twinkle Lights (#37 2a): twinkly bulbs every December night, two a Keeper, Christmas only', () => {
    const g = entry('twinkle-lights', ['christmas'], 'cozy');
    expect(valueLines(g.value)).toEqual([
      'Strings twinkly bulbs round its tile every December night',
    ]);
    expect(g.gate).toBeNull();
    expect(entry('twinkle-lights', [], 'cozy').gate).toEqual({
      kind: 'season',
      season: 'christmas',
    });
  });

  it('a Joy Lantern names its fuel too', () => {
    const g = entry('joy-lantern');
    expect(valueLines(g.value)).toContain('Burns 1 Emberwood a night, holds 8 nights');
    expect(placeChips(g.place).slice(0, 2)).toEqual(['Your land', 'Middle spot']);
  });

  it('habitat and training read as rooms and XP', () => {
    expect(valueLines(entry('ember-den').value)).toContain('Room for 3 squishies');
    expect(placeChips(entry('ember-den').place)).toEqual(['At your home', 'Up to 4']);
    expect(valueLines(entry('training-grounds').value)).toEqual(
      expect.arrayContaining([expect.stringMatching(/XP an hour, even while you nap$/)]),
    );
  });

  it('fences say energy, never HP (style guide §9)', () => {
    const g = entry('hedge');
    expect(valueLines(g.value)).toContain('Keeps other Keepers off this edge');
    expect(valueLines(g.value).some((l) => l.endsWith('energy'))).toBe(true);
    expect(placeChips(g.place)).toEqual(
      expect.arrayContaining(['Edges of your tiles', 'Priced per edge']),
    );
  });

  it('a factory caps the whole patch', () => {
    expect(placeChips(entry('crafting-factory').place)).toContain('1 per patch');
  });

  it('resource and works: what they make, hold and cost a morning, with shortNumber', () => {
    const lines = valueLines(entry('greenhouse').value);
    expect(lines[0]).toMatch(/^Makes \d+ Greens an hour, all by itself$/);
    expect(lines.some((l) => /^Holds [\d.]+k? Greens$/.test(l))).toBe(true);
    expect(lines).toContain('Storms never knock it over');
    expect(placeChips(entry('greenhouse').place)).toContain('Meadow land');
    const mill = valueLines(entry('watermill').value);
    expect(mill.some((l) => l.startsWith('Eats '))).toBe(true);
    expect(mill.some((l) => l.startsWith('Upkeep: '))).toBe(true);
    expect(placeChips(entry('watermill').place)).toEqual(
      expect.arrayContaining(['River next door', 'Wild Isle only']),
    );
  });

  it('warehouse, canal, shelter, vane and travel all say what they do', () => {
    expect(valueLines(entry('warehouse').value)[0]).toMatch(/straight to your bag$/);
    expect(valueLines(entry('canal').value)[0]).toMatch(/^Carries water up to \d+ tiles inland$/);
    expect(valueLines(entry('levee').value)[0]).toMatch(/^Keeps .* off 1 tile around$/);
    expect(valueLines(entry('weather-vane').value)).toContain("Shows tomorrow's weather");
    expect(valueLines(entry('bridge').value)).toContain('Every Keeper on the patch can cross here');
    expect(placeChips(entry('bridge').place).slice(0, 2)).toEqual([
      'On a river tile',
      'Next to your land',
    ]);
    expect(valueLines([{ kind: 'travel', role: 'waystation', reach: 3 }])[0]).toBe(
      'Keeps land up to 3 tiles away joined to home',
    );
  });

  it('labels the Coming later shelf by season', () => {
    expect(gateLabel(entry('pumpkin-barn', [], 'cozy'))).toBe('Back next Halloween');
    expect(gateLabel(entry('pumpkin-barn', ['halloween'], 'cozy'))).toBeNull();
  });

  it('fits only when the Build sheet offers the card unblocked', () => {
    const mill = entry('watermill');
    expect(fitHere(mill, [card('watermill')])).toMatchObject({ kind: 'fits' });
    expect(fitHere(mill, [card('watermill', { blocked: 'Needs the river 🌊' })])).toEqual({
      kind: 'no',
      reason: 'Needs the river 🌊',
    });
    expect(fitHere(mill, [])).toEqual({ kind: 'no', reason: 'Needs river next door' });
  });

  it('a habitat is built at home, never from a tile sheet', () => {
    const den = entry('ember-den');
    expect(fitHere(den, [])).toEqual({ kind: 'home' });
    expect(guideAction({ kind: 'home' }, {})).toBe('home');
    expect(GUIDE_TEXT.atHome).toBe('🏡 Build it at your home');
  });

  it('a card the sheet offers unblocked wins over the phone-date season gate', () => {
    const barn = entry('pumpkin-barn', [], 'cozy');
    expect(fitHere(barn, [])).toEqual({ kind: 'later', label: 'Back next Halloween' });
    expect(fitHere(barn, [card('pumpkin-barn')])).toMatchObject({ kind: 'fits' });
  });

  it("a seasonal card the sheet blocks for the tile shows the sheet's reason, not Back next", () => {
    const barn = entry('pumpkin-barn', [], 'cozy');
    expect(fitHere(barn, [card('pumpkin-barn', { blocked: 'Needs a grass tile 🌱' })])).toEqual({
      kind: 'no',
      reason: 'Needs a grass tile 🌱',
    });
  });

  it('shelves by fit, so an offered seasonal card leaves Coming later and counts as fitting', () => {
    const barn = entry('pumpkin-barn', [], 'cozy');
    const den = entry('ember-den');
    const entries = [barn, den];
    const fitsOf = (here: readonly BuildCard[]) =>
      new Map(entries.map((e) => [e.id, fitHere(e, here)]));
    const keys = (shelves: readonly { key: string; items: readonly { id: string }[] }[]) =>
      shelves.map((s) => [s.key, s.items.map((e) => e.id)]);

    // Phone date has Halloween over and the sheet doesn't offer it: Coming later.
    const off = guideShelves(entries, fitsOf([]), 'all');
    expect(off.fitting).toBe(0);
    expect(keys(off.shelves).at(-1)).toEqual(['later', ['pumpkin-barn']]);

    // The server's sheet offers it unblocked: off Coming later, into Fits.
    const on = fitsOf([card('pumpkin-barn')]);
    const all = guideShelves(entries, on, 'all');
    expect(all.fitting).toBe(1);
    expect(all.shelves.map((s) => s.key)).not.toContain('later');
    expect(all.shelves.find((s) => s.items.includes(barn))).toMatchObject({ fits: 1 });
    expect(keys(guideShelves(entries, on, 'fits').shelves)).toEqual([
      [barn.group, ['pumpkin-barn']],
    ]);
  });

  it('a shelf of habitats says they are built at home, not none fit here', () => {
    expect(shelfNote({ fits: 0, home: 2 })).toBe('Built at your home');
    expect(shelfNote({ fits: 1, home: 2 })).toBe('1 fit here');
    expect(shelfNote({ fits: 0, home: 0 })).toBe('none fit here');
    const den = entry('ember-den');
    const { shelves } = guideShelves([den], new Map([[den.id, fitHere(den, [])]]), 'all');
    expect(shelves).toEqual([{ key: den.group, items: [den], fits: 0, home: 1 }]);
  });

  it('says what a missing building needs, from its data', () => {
    expect(needsLine(entry('greenhouse').place)).toBe('Needs Meadow land');
    expect(needsLine(entry('bridge').place)).toBe('Goes on a river tile');
    expect(needsLine(entry('ember-den').place)).toBe('Goes at your home');
    expect(needsLine(entry('training-grounds').place)).toBe('Goes on a homestead');
  });

  it('the button: build, need more, recipe book, off, or none', () => {
    const fits = { kind: 'fits', card: card('hearthfire') } as const;
    expect(guideAction(fits, { timber: 9 })).toBe('build');
    expect(guideAction(fits, null)).toBe('build');
    expect(guideAction(fits, { timber: 1 })).toBe('short');
    expect(guideAction({ kind: 'fits', card: card('j', { craft: 'Make it first' }) }, {})).toBe(
      'craft',
    );
    expect(guideAction({ kind: 'no', reason: 'x' }, {})).toBe('off');
    expect(guideAction({ kind: 'later', label: 'x' }, {})).toBe('none');
  });

  it('counts tiles each building fits, once a tile, blocked cards left out', () => {
    const tiles = [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      { q: 2, r: 0 },
    ] as unknown as PublicTile[];
    const counts = fitCounts(tiles, (t) =>
      t.q === 0
        ? [card('hedge'), card('hedge'), card('watermill')]
        : t.q === 1
          ? [card('hedge'), card('watermill', { blocked: 'no' })]
          : [],
    );
    expect(Object.fromEntries(counts)).toEqual({ hedge: 2, watermill: 1 });
  });

  it('the tile strip and the cost parts', () => {
    expect(tileLine({ terrain: 'meadow', homeSlot: null, homestead: 'joined' })).toBe(
      'Homestead · Meadow',
    );
    expect(tileLine({ terrain: 'meadow', homeSlot: 1 })).toBe('Your home · Meadow');
    expect(costParts({ timber: 1200, stone: 5 }, { timber: 10, stone: 9 })).toEqual([
      { id: 'timber', count: '1.2k', short: true },
      { id: 'stone', count: '5', short: false },
    ]);
    expect(costParts({ timber: 5 }, null)[0]?.short).toBe(false);
    expect(GUIDE_TEXT.fitCount(1)).toBe('Fits 1 of your tiles');
  });
});
