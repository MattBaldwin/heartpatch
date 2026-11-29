import {
  GAME_DATA,
  GUIDE_GROUPS,
  type BuildingGuideEntry,
  type GuideGroup,
  type GuidePlace,
  type GuideValue,
  type ItemCounts,
  type PatchType,
  type PublicTile,
  type WeatherKind,
} from '@heartpatch/shared';
import { itemName } from '../inventory/bag-view.js';
import { ELEMENT_GLYPH } from '../ui/glyphs.js';
import { shortNumber } from '../ui/short-number.js';
import { canAfford, type BuildCard } from './build-model.js';

// The Buildings guide's words (#715): the shared `buildingGuide` facts, each
// worded for a kid, and whether the picked tile fits. "Fits" never has a rule
// of its own: it reads the Build sheet's own cards (`BuildSource.cards`), so
// the guide and the sheet can't disagree. Pure, so every line is unit-tested.

const TERRAIN_NAMES = new Map(GAME_DATA.terrains.map((t) => [t.id, t.name]));
const SEASON_NAMES = new Map(GAME_DATA.seasons.map((s) => [s.id, s.name]));
const ELEMENT_NAMES = new Map(GAME_DATA.elements.map((e) => [e.id, e.name]));
const FEELING_NAMES = new Map(GAME_DATA.feelings.map((f) => [f.id, f.name]));

const plural = (n: number, one: string, many: string) =>
  `${shortNumber(n)} ${n === 1 ? one : many}`;
const list = (words: readonly string[]) =>
  words.length <= 1
    ? (words[0] ?? '')
    : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1] ?? ''}`;
const orList = (words: readonly string[]) =>
  words.length <= 1
    ? (words[0] ?? '')
    : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1] ?? ''}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const WATER_WORDS: Record<string, string> = {
  river: 'river',
  lake: 'lake',
  deep: 'sea',
  canal: 'Canal',
};
const WEATHER_WORDS: Record<WeatherKind, string> = {
  clear: 'sunshine',
  rain: 'rain',
  storm: 'storms',
  fog: 'fog',
  drought: 'a drought',
};
const PATCH_NAMES: Record<PatchType, string> = {
  cozy: 'Cozy Patch',
  'wild-isle': 'Wild Isle',
  'clockwork-isle': 'Clockwork Isle', // #874: the working name (owner answer Q4)
};

// Player-facing text (style guide: cozy, short, kid-readable).
export const GUIDE_TEXT = {
  seeAll: 'See all buildings ›',
  title: 'All buildings',
  back: '‹ Build',
  close: 'Close the buildings guide',
  yourTile: 'Your tile:',
  why: 'Why build it',
  where: 'Where it goes',
  fitsFilter: (n: number) => `Fits this tile · ${String(n)}`,
  allFilter: (n: number) => `All · ${String(n)}`,
  fits: '✓ Fits this tile',
  fitCount: (n: number) => (n === 1 ? 'Fits 1 of your tiles' : `Fits ${String(n)} of your tiles`),
  buildHere: 'Build here',
  needMore: 'Need more',
  atHome: '🏡 Build it at your home',
  goHome: 'Go home',
  recipeBook: '📖 Recipe book',
  perEdge: 'an edge',
  groupFits: (n: number) => (n === 0 ? 'none fit here' : `${String(n)} fit here`),
  groupHome: 'Built at your home',
  later: 'Coming later',
  laterNote: "Can't build these yet",
  laterChip: 'Later',
  backNext: (season: string) => `Back next ${season}`,
  nothingFits: 'Nothing fits this tile yet. Peek at All!',
  groups: {
    fires: 'Fires',
    home: 'Home',
    helpers: 'Helpers',
    resources: 'Resources',
    water: 'Water works',
    shelters: 'Shelters',
    travel: 'Travel',
    fences: 'Fences',
  } satisfies Record<GuideGroup, string>,
} as const;

/**
 * The Clockwork Isle machines' own "why build it" lines (#874 C5a). The shared
 * facts have no wording for a Research Bench or a Depot, and read a Beacon as
 * Twinkle Lights and a Gift Wrapper as "0 Presents an hour", so these say it
 * right. Short, cozy and kid-readable (style guide). Every number and item
 * comes from the building's data row (`eats`, `safeRadius`), so retuning it
 * retunes the guide.
 */
function clockworkWhy(id: string): string[] | null {
  const def = GAME_DATA.buildings.find((b) => b.id === id);
  const eatsItems = def && 'eats' in def ? def.eats : undefined;
  const eats = eatsItems === undefined ? [] : [`Eats ${costWords(eatsItems)} each time`];
  const radius = def && 'safeRadius' in def ? def.safeRadius : undefined;
  const wire = `Needs a wire to a Windmill ${ELEMENT_GLYPH['spark'] ?? ''}`;
  switch (id) {
    case 'windmill':
      return [
        'Spins in the wind and makes Spark Jars',
        'The colder the wind, the faster it spins',
        'Wire it to your machines to power them',
      ];
    case 'sorter':
      return ['Sorts Greens into yummy Treats, all by itself', ...eats, wire];
    case 'research-bench':
      return [
        'Tinker with Parts and Spark Jars to dream up new builds',
        'One bright idea at a time',
      ];
    case 'rail-depot':
      return [
        'Little carts roll what your squishies gather all the way home',
        'Join your gatherers to it with a rail',
      ];
    case 'clockwork-beacon':
      return [
        'The Hollow Man keeps his distance from its light',
        ...(radius === undefined
          ? []
          : [`Keeps squishies safe ${plural(radius, 'tile', 'tiles')} around it`]),
        wire,
      ];
    case 'gift-wrapper':
      return ['Wraps Treats and Parts into a present', ...eats, wire];
    default:
      return null;
  }
}

/** The guide's "why build it" lines for one entry: a machine's own words, else the facts'. */
export function guideLines(entry: Pick<BuildingGuideEntry, 'id' | 'value'>): string[] {
  return clockworkWhy(entry.id) ?? valueLines(entry.value);
}

/** Why build one, as short lines (fences say "energy", style guide §9). */
export function valueLines(value: readonly GuideValue[]): string[] {
  return value.flatMap((v): string[] => {
    switch (v.kind) {
      case 'safe':
        return [`Keeps squishies safe ${plural(v.radius, 'tile', 'tiles')} around it`];
      case 'burns':
        return [
          `Burns ${shortNumber(v.perNight)} ${itemName(v.resource)} a night, holds ${plural(v.nights, 'night', 'nights')}`,
        ];
      case 'lights':
        return [`Level ${String(v.level)} lights ${plural(v.radius, 'tile', 'tiles')} around`];
      case 'grows': {
        const who = [
          ...v.elements.map((e) => ELEMENT_NAMES.get(e) ?? e),
          ...v.feelings.map((f) => FEELING_NAMES.get(f) ?? f),
        ];
        return [`${list(who)} squishies grow faster here`];
      }
      case 'room':
        return [`Room for ${plural(v.capacity, 'squishy', 'squishies')}`];
      case 'training':
        return [
          `${plural(v.capacity, 'squishy trains', 'squishies train')} at once`,
          `Each earns ${shortNumber(v.xpPerHour)} XP an hour, even while you nap`,
        ];
      case 'fence':
        return ['Keeps other Keepers off this edge', `Starts with ${shortNumber(v.hp)} energy`];
      case 'batches':
        return [`Cooks ${plural(v.queues, 'recipe', 'recipes')} at once, even while you're away`];
      case 'produces':
        return [
          `Makes ${shortNumber(v.perHour)} ${itemName(v.resource)} an hour, all by itself`,
          `Holds ${shortNumber(v.perHour * v.storageHours)} ${itemName(v.resource)}`,
          ...upkeepLine(v.upkeep),
        ];
      case 'delivers':
        return [
          `Level ${String(v.fromLevel)}+ buildings send stuff straight to your bag`,
          ...upkeepLine(v.upkeep),
        ];
      case 'eats':
        return [`Eats ${costWords(v.items)} each time`];
      case 'weather':
        return (Object.keys(WEATHER_WORDS) as WeatherKind[]).flatMap((kind) => {
          const pct = v.percent[kind];
          if (pct === undefined) return [];
          if (pct > 100) return [`Extra fast in ${WEATHER_WORDS[kind]}!`];
          if (pct < 100) return [`Sleepy in ${WEATHER_WORDS[kind]}`];
          return [];
        });
      case 'only-while':
        return [`Only works in ${WEATHER_WORDS[v.weather]}`];
      case 'carries-water':
        return [`Carries water up to ${plural(v.maxRun, 'tile', 'tiles')} inland`];
      case 'shelters':
        return [
          `Keeps ${list(v.from.map((f) => (f === 'storm' ? 'storms' : 'floods')))} off ${plural(v.radius, 'tile', 'tiles')} around`,
        ];
      case 'forecast':
        return ["Shows tomorrow's weather"];
      case 'weatherproof':
        return ['Storms never knock it over'];
      case 'travel':
        if (v.role === 'bridge') return ['Every Keeper on the patch can cross here'];
        if (v.role === 'ferry-dock') return ['Hop to the far shore of the lake'];
        return [`Keeps land up to ${plural(v.reach ?? 1, 'tile', 'tiles')} away joined to home`];
      case 'refund-all':
        return ['Pack it up and get the whole thing back'];
      case 'twinkles':
        return [
          v.season === 'christmas'
            ? 'Strings twinkly bulbs round its tile every December night'
            : 'Strings twinkly bulbs round its tile at night',
        ];
    }
  });
}

function upkeepLine(coins: number): string[] {
  return coins > 0 ? [`Upkeep: ${shortNumber(coins)} Heart Coins a morning`] : [];
}

function costWords(items: ItemCounts): string {
  return list(Object.entries(items).map(([id, n]) => `${shortNumber(n)} ${itemName(id)}`));
}

const waterWords = (water: readonly string[]) => orList(water.map((w) => WATER_WORDS[w] ?? w));

/** Where it goes, as chips. */
export function placeChips(place: readonly GuidePlace[]): string[] {
  const edges = place.some((p) => p.kind === 'edges');
  return place.flatMap((p): string[] => {
    switch (p.kind) {
      case 'placement':
        if (edges) return ['Edges of your tiles'];
        return [
          {
            home: 'At your home',
            land: 'Your land',
            owned: 'Any tile you own',
            homestead: 'Your homestead',
          }[p.placement],
        ];
      case 'centre':
        return ['Middle spot'];
      case 'on-water':
        return [`On a ${WATER_WORDS[p.water] ?? p.water} tile`, 'Next to your land'];
      case 'terrain':
        return [`${TERRAIN_NAMES.get(p.terrain) ?? p.terrain} land`];
      case 'needs-water':
        return [`${capital(waterWords(p.water))} next door`];
      case 'edges':
        return ['Priced per edge'];
      case 'per-tile':
        return [p.max === 1 ? '1 per tile' : `Up to ${String(p.max)} a tile`];
      case 'per-home':
        return [p.atHome ? `Up to ${String(p.max)}` : `${String(p.max)} per patch`];
      case 'patch':
        return [`${list(p.patchTypes.map((t) => PATCH_NAMES[t]))} only`];
      case 'season':
        return [`${SEASON_NAMES.get(p.season) ?? p.season} only`];
    }
  });
}

/** The "Coming later" shelf's label, or null for a building you can build now. */
export function gateLabel(entry: Pick<BuildingGuideEntry, 'gate'>): string | null {
  if (!entry.gate) return null;
  return GUIDE_TEXT.backNext(SEASON_NAMES.get(entry.gate.season) ?? entry.gate.season);
}

/** Whether the picked tile takes it: the Build sheet's own card says. */
export type GuideFit =
  | { readonly kind: 'later'; readonly label: string }
  | { readonly kind: 'fits'; readonly card: BuildCard }
  /** Built from the home screen, never from a tile's Build sheet (the habitats). */
  | { readonly kind: 'home' }
  | { readonly kind: 'no'; readonly reason: string };

/**
 * `here` is every card the Build sheet offers on the picked tile. A card
 * there and not blocked fits; a blocked one says its own why; no card at
 * all says what the building needs, from its data.
 */
export function fitHere(entry: BuildingGuideEntry, here: readonly BuildCard[]): GuideFit {
  // A card the sheet offers unblocked wins: the server's season beats the phone's date.
  const card = here.find((c) => c.id === entry.id);
  if (card && card.blocked === null) return { kind: 'fits', card };
  // A card the sheet offers but blocks says its own why (the tile's reason),
  // not "Back next…": the sheet knows the season, the phone's date only guesses.
  if (card?.blocked) return { kind: 'no', reason: card.blocked };
  const label = gateLabel(entry);
  if (label !== null) return { kind: 'later', label };
  if (entry.place.some((p) => p.kind === 'placement' && p.placement === 'home')) {
    return { kind: 'home' };
  }
  return { kind: 'no', reason: needsLine(entry.place) };
}

/** One shelf of the list: a group, or "Coming later". */
export interface GuideShelf {
  readonly key: GuideGroup | 'later';
  readonly items: readonly BuildingGuideEntry[];
  /** How many of its cards fit the picked tile. */
  readonly fits: number;
  /** How many are built from home instead (the habitats). */
  readonly home: number;
}

/**
 * The list's shelves. Cards go on "Coming later" by their fit, not the
 * entry's gate, so a card the sheet offers (the server's season) never sits
 * there and always counts toward Fits. "Coming later" shows under All only.
 */
export function guideShelves(
  entries: readonly BuildingGuideEntry[],
  fit: ReadonlyMap<string, GuideFit>,
  filter: 'fits' | 'all',
): { readonly fitting: number; readonly shelves: GuideShelf[] } {
  const kind = (e: BuildingGuideEntry) => fit.get(e.id)?.kind;
  const now = entries.filter((e) => kind(e) !== 'later');
  const fitting = now.filter((e) => kind(e) === 'fits');
  const later = entries.filter((e) => kind(e) === 'later');
  const listed = filter === 'fits' ? fitting : now;
  const shelves: GuideShelf[] = GUIDE_GROUPS.flatMap((g) => {
    const items = listed.filter((e) => e.group === g);
    if (items.length === 0) return [];
    const fits = items.filter((e) => kind(e) === 'fits').length;
    const home = items.filter((e) => kind(e) === 'home').length;
    return [{ key: g, items, fits, home }];
  });
  if (filter === 'all' && later.length > 0) {
    shelves.push({ key: 'later', items: later, fits: 0, home: 0 });
  }
  return { fitting: fitting.length, shelves };
}

/** A group shelf's note: how many fit, or that they're built at home. */
export function shelfNote(shelf: Pick<GuideShelf, 'fits' | 'home'>): string {
  return shelf.fits === 0 && shelf.home > 0
    ? GUIDE_TEXT.groupHome
    : GUIDE_TEXT.groupFits(shelf.fits);
}

/** What a building needs that this tile doesn't have, from its data. */
export function needsLine(place: readonly GuidePlace[]): string {
  for (const p of place) {
    if (p.kind === 'on-water') return `Goes on a ${WATER_WORDS[p.water] ?? p.water} tile`;
    if (p.kind === 'terrain') return `Needs ${TERRAIN_NAMES.get(p.terrain) ?? p.terrain} land`;
    if (p.kind === 'needs-water') return `Needs ${waterWords(p.water)} next door`;
  }
  const at = place.find((p) => p.kind === 'placement');
  if (at?.kind === 'placement') {
    if (at.placement === 'home') return 'Goes at your home';
    if (at.placement === 'homestead') return 'Goes on a homestead';
    if (at.placement === 'land') return 'Goes on your land past home';
  }
  return "Doesn't fit this tile";
}

/** What the card's button does. */
export type GuideAction = 'build' | 'short' | 'craft' | 'home' | 'off' | 'none';

export function guideAction(fit: GuideFit, bag: ItemCounts | null): GuideAction {
  if (fit.kind === 'later') return 'none';
  if (fit.kind === 'home') return 'home';
  if (fit.kind === 'no') return 'off';
  if (fit.card.craft !== null) return 'craft';
  if (bag && !canAfford(bag, fit.card.cost)) return 'short';
  return 'build';
}

/**
 * How many tiles each building fits on: one pass over the map, asking the
 * Build sheets' sources (`cardsAt`) for each tile's cards.
 */
export function fitCounts(
  tiles: readonly PublicTile[],
  cardsAt: (tile: PublicTile) => readonly BuildCard[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const tile of tiles) {
    for (const id of new Set(cardsAt(tile).flatMap((c) => (c.blocked === null ? [c.id] : [])))) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return counts;
}

/** The "Your tile" strip: what every ✓ and ✗ is measured against. */
export function tileLine(
  tile: Pick<PublicTile, 'terrain' | 'homeSlot'> & { homestead?: unknown },
): string {
  const where =
    tile.homeSlot !== null ? 'Your home' : tile.homestead === 'joined' ? 'Homestead' : null;
  const land = TERRAIN_NAMES.get(tile.terrain) ?? tile.terrain;
  return where ? `${where} · ${land}` : land;
}

/** A cost line's parts, through `shortNumber`, each marked when the bag is short of it. */
export function costParts(
  cost: ItemCounts,
  bag: ItemCounts | null,
): { readonly id: string; readonly count: string; readonly short: boolean }[] {
  return Object.entries(cost).map(([id, n]) => ({
    id,
    count: shortNumber(n),
    short: bag !== null && (bag[id] ?? 0) < n,
  }));
}
