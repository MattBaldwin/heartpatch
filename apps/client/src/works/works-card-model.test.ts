import { findAvoidedWords, type BuildingProduction, type MyBuilding } from '@heartpatch/shared';
import { describe, expect, it, vi } from 'vitest';
import type { BuildingPortraits } from '../procedural/portraits.js';
import { WORKS_BUILDINGS } from './works-model.js';
import { askPortrait } from './works-card.js';
import {
  CLOCKWORK_TEXT,
  WORKS_CARD_TEXT,
  WORKS_PORTRAIT_PX,
  benchCard,
  unpoweredLines,
  worksCard,
  worksChip,
  worksDescription,
  worksHere,
  worksPortraitLook,
} from './works-card-model.js';

const NOW = Date.parse('2026-10-26T12:00:00Z');
const joined = { homestead: 'joined' as const };

const production = (over: Partial<BuildingProduction> = {}): BuildingProduction => ({
  resource: 'flour',
  perCycle: 1,
  cycleSeconds: 300,
  ready: { flour: 109 },
  cycles: 109,
  maxCycles: 288,
  full: false,
  nextReadyAt: new Date(NOW + 3 * 60_000).toISOString(),
  upkeep: 14,
  paidThrough: null,
  pausedAt: null,
  upkeepRank: null,
  delivering: false,
  eats: { greens: 2 },
  short: {},
  ...over,
});

const mill = (over: Partial<BuildingProduction> = {}) => ({
  buildingId: 'watermill',
  level: 1,
  production: production(over),
});

const data = (id: string) => {
  const b = WORKS_BUILDINGS.find((x) => x.id === id);
  if (b?.kind !== 'works') throw new Error(`no works ${id}`);
  return b;
};

describe('the works tile card (#621 W1-10c)', () => {
  it('says what a working Watermill turns into what, with its meter and next batch', () => {
    const card = worksCard(mill(), joined, NOW);
    expect(card).toMatchObject({
      state: 'running',
      stored: 109,
      max: 288,
      percent: 38,
      meter: '🌾 109 of 288',
      line: "Turns 🌿\u00a0Greens into 🌾\u00a0Flour, even while you're away!",
      next: 'Next batch in 3m',
      upkeep: '💛 14 each morning',
      collect: true,
      // The Watermill ignores the weather: the server sends no `weather`, so no chip.
      chip: null,
    });
  });

  it('asks for Greens when the server says the bag is short, with no weather chip', () => {
    const card = worksCard(mill({ short: { greens: 2 }, weather: 'same' }), joined, NOW);
    expect(card).toMatchObject({
      state: 'short',
      line: 'Out of Greens! Bring some for the mill\u00a0🌿',
      next: 'Each batch takes 2\u00a0🌿',
      chip: null,
    });
    // An empty bag says the same.
    expect(worksCard(mill({ short: { greens: 2 } }), joined, NOW, { greens: 0 })?.line).toBe(
      'Out of Greens! Bring some for the mill\u00a0🌿',
    );
  });

  it('says how many more when the bag has some, but not enough', () => {
    const card = worksCard(mill({ short: { greens: 7 } }), joined, NOW, { greens: 7 });
    expect(card).toMatchObject({
      state: 'short',
      line: 'Need 7 more Greens for the mill\u00a0🌿',
      next: 'Each batch takes 2\u00a0🌿',
    });
  });

  it('naps or pauses before it asks for anything', () => {
    const short = { short: { greens: 2 } };
    expect(worksCard(mill(short), { homestead: 'paused' }, NOW)).toMatchObject({
      state: 'napping',
      upkeep: 'Free while it sleeps',
    });
    expect(
      worksCard(mill({ ...short, pausedAt: new Date(NOW).toISOString() }), joined, NOW),
    ).toMatchObject({ state: 'paused' });
  });

  it('is full before it is running, and is null for a building with no production', () => {
    expect(worksCard(mill({ full: true }), joined, NOW)?.state).toBe('full');
    expect(worksCard({ buildingId: 'watermill', production: null }, joined, NOW)).toBeNull();
    expect(worksCard({ buildingId: 'seawall', production: production() }, joined, NOW)).toBeNull();
  });

  it('says one Green, not one Greens, when the mill needs just one more', () => {
    expect(worksCard(mill({ short: { greens: 1 } }), joined, NOW, { greens: 1 })?.line).toBe(
      'Need 1 more Green for the mill\u00a0🌿',
    );
  });

  it('shows no "filling up!" chip on a full Rain Barrel, but keeps a full Pier\'s fog chip', () => {
    const full = production({ full: true, weather: 'same' });
    expect(
      worksCard({ buildingId: 'rain-barrel', production: full }, joined, NOW)?.chip,
    ).toBeNull();
    const pier = production({ full: true, weather: 'faster' });
    expect(
      worksCard({ buildingId: 'fishing-pier', production: pier }, joined, NOW)?.chip?.text,
    ).toBe('🌫️ Foggy: fish bite faster!');
  });

  it('reads an older server with no `short` as having enough', () => {
    const older = production();
    delete older.short;
    expect(worksCard({ buildingId: 'watermill', production: older }, joined, NOW)?.state).toBe(
      'running',
    );
  });
});

describe('the weather chip (#621 W1-10c)', () => {
  it('names the sky that speeds a works up or slows it down, from the server’s effect', () => {
    expect(worksChip(data('fishing-pier'), 'faster')).toEqual({
      text: '🌫️ Foggy: fish bite faster!',
      tone: 'up',
    });
    expect(worksChip(data('irrigated-field'), 'faster')?.text).toBe('🌧️ Rainy: growing faster!');
    expect(worksChip(data('irrigated-field'), 'slower')).toEqual({
      text: '🌞 Dry: growing slower',
      tone: 'down',
    });
    expect(worksChip(data('fishing-pier'), 'same')).toEqual({
      text: WORKS_CARD_TEXT.usual,
      tone: 'same',
    });
  });

  it('has the Rain Barrel filling under rain and waiting without it', () => {
    expect(worksChip(data('rain-barrel'), 'same')?.text).toBe('🌧️ Rainy: filling up!');
    expect(worksChip(data('rain-barrel'), 'waiting')).toEqual({
      text: 'Dry here: waiting for rain ☔',
      tone: 'waiting',
    });
    expect(worksChip(data('salt-pans'), undefined)).toBeNull();
  });

  it('keeps every chip short enough for one line on a small phone', () => {
    const texts = WORKS_BUILDINGS.flatMap((b) =>
      b.kind === 'works'
        ? (['faster', 'slower', 'same', 'waiting'] as const).flatMap((w) => {
            const chip = worksChip(b, w);
            return chip ? [chip.text] : [];
          })
        : [],
    );
    const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts)
      expect(Array.from(graphemes.segment(t)).length, t).toBeLessThanOrEqual(30);
  });
});

describe('the building’s picture (#621 W1-10c, owner decision A)', () => {
  it('asks for the building’s own portrait at its level, asleep while it naps', () => {
    const b = { buildingId: 'seawall', level: 2, production: null };
    expect(worksPortraitLook(b, joined)).toEqual({
      buildingId: 'seawall',
      level: 2,
      asleep: false,
      size: WORKS_PORTRAIT_PX,
    });
    expect(worksPortraitLook(b, { homestead: 'paused' }).asleep).toBe(true);
    expect(worksPortraitLook(mill({ pausedAt: new Date(NOW).toISOString() }), joined).asleep).toBe(
      true,
    );
    // Small and cheap: at most 96 CSS px (drawn at the capped pixel ratio).
    expect(WORKS_PORTRAIT_PX).toBeLessThanOrEqual(96);
  });

  it('is what the card asks the shared portraits for, and shows', async () => {
    const building = vi.fn<BuildingPortraits['building']>().mockResolvedValue('data:image/png;x');
    const show = vi.fn<(url: string) => void>();
    const look = worksPortraitLook(mill(), joined);
    await askPortrait({ building }, look, show);
    expect(building).toHaveBeenCalledWith({
      buildingId: 'watermill',
      level: 1,
      asleep: false,
      size: WORKS_PORTRAIT_PX,
    });
    expect(show).toHaveBeenCalledWith('data:image/png;x');
    // An empty first draw is asked for once more.
    building.mockClear().mockResolvedValueOnce(null);
    show.mockClear();
    await askPortrait({ building }, look, show, 0);
    expect(building).toHaveBeenCalledTimes(2);
    expect(show).toHaveBeenCalledWith('data:image/png;x');
    // No engine (no picture): the soft square stays, and nothing breaks.
    building.mockClear().mockResolvedValue(null);
    show.mockClear();
    await askPortrait({ building }, look, show, 0);
    await askPortrait(undefined, look, show, 0);
    expect(building).toHaveBeenCalledTimes(2);
    expect(show).not.toHaveBeenCalled();
  });
});

describe('which buildings get the card', () => {
  const at = (buildingId: string, q = 1, r = 0) => ({ buildingId, q, r }) as unknown as MyBuilding;

  it('finds my works, canal, shelter or vane on the tile, and nothing else', () => {
    const home = { buildings: [at('stone-quarry', 1, 0), at('seawall', 2, 0)] };
    expect(worksHere(home, { q: 1, r: 0 })).toBeUndefined();
    expect(worksHere(home, { q: 2, r: 0 })?.buildingId).toBe('seawall');
    expect(worksDescription('seawall')).toContain('wall');
  });
});

describe('Clockwork Isle cards (#874 C5b)', () => {
  const sorter = (over: Partial<BuildingProduction> = {}, unpowered?: true) => ({
    buildingId: 'sorter',
    level: 1,
    production: production({
      resource: 'treats',
      perCycle: 3,
      eats: { spark: 1, greens: 2 },
      upkeep: 0,
      ...over,
    }),
    ...(unpowered ? { unpowered } : {}),
  });

  it('a Sorter the server says is unpowered shows the wire badge, whatever the bag holds', () => {
    const card = worksCard(sorter({ short: { spark: 1 } }, true), joined, NOW);
    expect(card).toMatchObject({
      state: 'unpowered',
      line: 'Needs a wire to a Windmill ⚡',
      hint: "Lay wires from land that's joined up to home!",
      next: null,
      chip: null,
      upkeep: 'No upkeep. Free to run ✨',
    });
    // Napping still says it sleeps free.
    expect(worksCard(sorter({}, true), { homestead: 'paused' }, NOW)?.upkeep).toBe(
      'Free while it sleeps',
    );
  });

  it('a machine with no upkeep offers no Upkeep button; a Wild Isle works with upkeep still does', () => {
    expect(worksCard(sorter(), joined, NOW)?.owesUpkeep).toBe(false);
    expect(worksCard(mill(), joined, NOW)?.owesUpkeep).toBe(true);
  });

  it('the badge clears the moment the server stops saying it', () => {
    const card = worksCard(sorter(), joined, NOW);
    expect(card?.state).toBe('running');
    expect(card?.hint).toBeNull();
    expect(card?.line).toContain('Turns');
  });

  it('a napping homestead or paused upkeep outranks the badge', () => {
    expect(worksCard(sorter({}, true), { homestead: 'paused' }, NOW)?.state).toBe('napping');
  });

  it('a Windmill wears a wind chip by its tile wind, and none without a wind', () => {
    const mill = {
      buildingId: 'windmill',
      level: 1,
      production: production({ resource: 'spark', eats: undefined, upkeep: 0 }),
    };
    expect(worksCard(mill, { ...joined, wind: 3 }, NOW)?.wind).toEqual({
      text: '❄️ Brrr! Fast',
      tone: 'wind',
    });
    expect(worksCard(mill, { ...joined, wind: 1 }, NOW)?.wind?.text).toBe('💨 Slow wind');
    expect(worksCard(mill, joined, NOW)?.wind).toBeNull();
    // Only a Windmill (a wind building) has one.
    expect(worksCard(sorter(), { ...joined, wind: 3 }, NOW)?.wind).toBeNull();
  });

  it('the Bench card: idle, going with a countdown, then ready', () => {
    expect(benchCard({}, NOW)).toEqual({ state: 'idle', line: 'Tinker up new blueprints!' });
    const going = {
      research: { nodeId: 'sorting', readyAt: new Date(NOW + 2 * 3600_000).toISOString() },
    };
    expect(benchCard(going, NOW)).toEqual({ state: 'going', line: 'Tinkering… ready in 2h' });
    expect(benchCard(going, NOW + 3 * 3600_000)).toEqual({
      state: 'ready',
      line: 'Ta-da! New blueprints in your bag 📜',
    });
  });

  it('a machine without production (the Beacon) still gets the wire lines when unpowered', () => {
    expect(unpoweredLines({})).toEqual([]);
    expect(unpoweredLines({ unpowered: true })).toEqual([
      CLOCKWORK_TEXT.needsWire,
      CLOCKWORK_TEXT.wireHint,
    ]);
  });

  it('keeps every Clockwork line short and kind (style guide)', () => {
    const lines = [
      CLOCKWORK_TEXT.needsWire,
      CLOCKWORK_TEXT.free,
      CLOCKWORK_TEXT.wireHint,
      ...Object.values(CLOCKWORK_TEXT.wind),
      CLOCKWORK_TEXT.benchIdle,
      CLOCKWORK_TEXT.openBench,
      CLOCKWORK_TEXT.benchReady,
      CLOCKWORK_TEXT.benchGoing('2h'),
    ];
    for (const line of lines) {
      expect(line.length, line).toBeLessThanOrEqual(60);
      expect(findAvoidedWords(line), line).toEqual([]);
    }
  });
});
