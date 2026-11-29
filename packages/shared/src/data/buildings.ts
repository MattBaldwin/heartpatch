import type { Building } from '../schemas/data/buildings.js';
import { WEATHER_RULES } from './weather.js';

/**
 * Buildings (design doc §13–15). Ids are stored in `buildings` rows: add
 * freely, never rename or remove one. `placement` says where one can stand
 * (#202) and `slot` which spots it takes on a tile (#204).
 */
export const BUILDINGS: Building[] = [
  {
    id: 'hearthfire',
    kind: 'hearthfire',
    name: 'Hearthfire',
    description: 'Keeps squishies out on your land safe from the Hollow Man at night.',
    // #202: on captured land, one a tile, in its middle (#204). Never at
    // home: the Heart Seed keeps home safe (owner decision 2026-10-07).
    placement: 'land',
    maxPerTile: 1, // TUNE:
    slot: 'centre',
    fuelResource: 'emberwood',
    fuelPerNight: 1, // TUNE:
    maxFuelNights: 8, // TUNE: owner decision 2026-10-08 (#277): a full week away, home after 7 PM, keeps every fire lit
    levels: [
      // Radii 1 / 1 / 2 (owner decision 2026-10-08, #277): every bit of land
      // needs a fire's light, so one fire covers less.
      { cost: { timber: 5, stone: 5 }, safeRadius: 1 }, // TUNE:
      { cost: { timber: 10, stone: 10 }, safeRadius: 1 }, // TUNE:
      { cost: { timber: 20, stone: 15, glimmer: 1 }, safeRadius: 2 }, // TUNE: Glimmer 2 → 1 (#277 sim gate margin)
    ],
  },
  {
    // Built from the crafted item (#17's recipe), only around Halloween (§15).
    id: 'jack-o-lantern-hearthfire',
    kind: 'hearthfire',
    name: "Jack-o'-Lantern Hearthfire",
    description: 'A grinning pumpkin fire. Its light keeps the Hollow Man away!',
    season: 'halloween',
    placement: 'land', // like the Hearthfire (owner decision 2026-10-07)
    maxPerTile: 1, // TUNE:
    slot: 'centre',
    // The carved pumpkin was a lot of work: it always comes back whole.
    refundPercent: 100, // TUNE:
    fuelResource: 'emberwood',
    fuelPerNight: 1, // TUNE:
    maxFuelNights: 8, // TUNE: same as a plain Hearthfire
    // TUNE: owner decision 2026-10-08 (#277): lights its ring, like a new Hearthfire.
    levels: [{ cost: { 'jack-o-lantern-hearthfire': 1 }, safeRadius: 1 }],
  },
  {
    // Rekindled (#306 PR 5): built from the crafted kit, whose recipe page
    // opens only with a Joy Ember found in a Hollowed village. A stronger
    // fire: its light reaches a tile past its ring, like a top-level
    // Hearthfire, from the start.
    id: 'joy-lantern',
    kind: 'hearthfire',
    name: 'Joy Lantern',
    description: 'A happy heart flame. Its light reaches one tile further than a new Hearthfire!',
    placement: 'land', // like every Hearthfire (owner decision 2026-10-07)
    maxPerTile: 1, // TUNE:
    slot: 'centre',
    // The Joy Ember was a lucky find: the kit always comes back whole.
    refundPercent: 100, // TUNE:
    fuelResource: 'emberwood',
    fuelPerNight: 1, // TUNE:
    maxFuelNights: 8, // TUNE: same as a plain Hearthfire
    levels: [{ cost: { 'joy-lantern': 1 }, safeRadius: 2 }], // TUNE: a Hearthfire's level 3 light
  },
  {
    id: 'ember-den',
    kind: 'habitat',
    name: 'Ember Den',
    description: 'A warm home. Fire and Cozy squishies grow faster here.',
    maxPerHome: 4, // TUNE: owner 2026-10-18 (#537); one building a tile still bounds the total
    placement: 'home',
    slot: 'ring',
    tags: { elements: ['fire'], feelings: ['cozy'] },
    levels: [
      { cost: { timber: 5, stone: 3 }, capacity: 3 }, // TUNE:
      { cost: { timber: 10, stone: 6 }, capacity: 5 }, // TUNE:
    ],
  },
  {
    id: 'cozy-meadow',
    kind: 'habitat',
    name: 'Cozy Meadow',
    description: 'A sunny nap spot. Leaf, Cozy and Sleepy squishies grow faster here.',
    maxPerHome: 4, // TUNE: owner 2026-10-18 (#537); one building a tile still bounds the total
    placement: 'home',
    slot: 'ring',
    tags: { elements: ['leaf'], feelings: ['cozy', 'sleepy'] },
    levels: [
      { cost: { timber: 4, stone: 2 }, capacity: 3 }, // TUNE:
      { cost: { timber: 8, stone: 4 }, capacity: 5 }, // TUNE:
    ],
  },
  {
    id: 'training-grounds',
    kind: 'training-grounds',
    name: 'Training Grounds',
    description: 'Squishies practice here and earn XP all by themselves.',
    // On a homestead only (owner decision 4 on #277): trainees sleep out
    // there, so they need a fire's light like a gatherer.
    placement: 'homestead',
    maxPerTile: 1, // TUNE:
    slot: 'ring',
    levels: [
      { cost: { timber: 8, stone: 8 }, capacity: 2, xpPerHour: 5 }, // TUNE:
      { cost: { timber: 16, stone: 16 }, capacity: 3, xpPerHour: 8 }, // TUNE:
    ],
  },
  {
    // #294 (owner decision 2026-10-08): batches of the pot's recipes that
    // go on while the kid is away. Home is always safe, so nothing stops them.
    id: 'crafting-factory',
    kind: 'factory',
    name: 'Crafting Factory',
    description: "Makes lots of things at once, even while you're away!",
    maxPerHome: 1, // one per player per patch, home or homestead
    // A homestead building (#295, owner decision 2026-10-11): one building a
    // tile, so it moved off the crowded home base.
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    // Costs from the #294 mockup (`pnpm sim:factory`): a casual kid builds
    // level 1 in their first week and level 2 (no Glimmer, owner decision
    // 2026-10-08) around day 6, guarded by day 10; Glimmer paces level 3.
    levels: [
      { cost: { timber: 30, stone: 20 }, queues: 2 }, // TUNE:
      { cost: { timber: 60, stone: 50 }, queues: 3 }, // TUNE:
      { cost: { timber: 120, stone: 90, glimmer: 12 }, queues: 4 }, // TUNE:
    ],
  },
  // Fences (#203; owner decisions 2026-10-07, second mockup): one per
  // element, made from that element's stuff and weak to whatever beats it
  // in ELEMENT_MATRIX. Every fence has the same energy and toughness at a
  // level, so only the element differs and no fence is simply best.
  {
    id: 'hedge',
    kind: 'fence',
    name: 'Hedge',
    description:
      'A leafy hedge that keeps other Keepers out. Fire and Frost squishies get through it fast!',
    placement: 'owned',
    slot: 'edge',
    maxPerTile: 6, // one a hex edge
    maxPerHome: 42, // not read for fences: one segment per edge is their only cap
    element: 'leaf',
    levels: [
      { cost: { greens: 8, timber: 1 }, hp: 70, defense: 14 }, // TUNE:
      { cost: { greens: 10, timber: 2 }, hp: 100, defense: 18 }, // TUNE:
      { cost: { greens: 12, glimmer: 2 }, hp: 140, defense: 22 }, // TUNE:
    ],
  },
  {
    id: 'moat',
    kind: 'fence',
    name: 'Moat',
    description:
      'A splashy moat that keeps other Keepers out. Leaf and Spark squishies cross it fast!',
    placement: 'owned',
    slot: 'edge',
    maxPerTile: 6, // one a hex edge
    maxPerHome: 42, // not read for fences: one segment per edge is their only cap
    element: 'water',
    levels: [
      { cost: { water: 8, stone: 2 }, hp: 70, defense: 14 }, // TUNE:
      { cost: { water: 10, stone: 4 }, hp: 100, defense: 18 }, // TUNE:
      { cost: { water: 12, stone: 4, glimmer: 2 }, hp: 140, defense: 22 }, // TUNE:
    ],
  },
  {
    id: 'stone-wall',
    kind: 'fence',
    name: 'Stone Wall',
    description:
      'A sturdy wall that keeps other Keepers out. Water and Leaf squishies wash it away!',
    placement: 'owned',
    slot: 'edge',
    maxPerTile: 6, // one a hex edge
    maxPerHome: 42, // not read for fences: one segment per edge is their only cap
    element: 'stone',
    levels: [
      { cost: { stone: 8, timber: 3 }, hp: 70, defense: 14 }, // TUNE:
      { cost: { stone: 10, timber: 5 }, hp: 100, defense: 18 }, // TUNE:
      { cost: { stone: 12, timber: 5, glimmer: 2 }, hp: 140, defense: 22 }, // TUNE:
    ],
  },
  {
    id: 'emberwood-palisade',
    kind: 'fence',
    name: 'Emberwood Palisade',
    description:
      'Warm log stakes that keep other Keepers out. Water and Stone squishies topple them fast!',
    placement: 'owned',
    slot: 'edge',
    maxPerTile: 6, // one a hex edge
    maxPerHome: 42, // not read for fences: one segment per edge is their only cap
    element: 'fire',
    levels: [
      { cost: { emberwood: 6, timber: 2 }, hp: 70, defense: 14 }, // TUNE:
      { cost: { emberwood: 8, timber: 4 }, hp: 100, defense: 18 }, // TUNE:
      { cost: { emberwood: 10, timber: 4, glimmer: 2 }, hp: 140, defense: 22 }, // TUNE:
    ],
  },
  {
    id: 'glimmer-rail',
    kind: 'fence',
    name: 'Glimmer Rail',
    description:
      'A fizzy rail that keeps other Keepers out. Stone and Shadow squishies fizzle it fast!',
    placement: 'owned',
    slot: 'edge',
    maxPerTile: 6, // one a hex edge
    maxPerHome: 42, // not read for fences: one segment per edge is their only cap
    element: 'spark',
    levels: [
      { cost: { glimmer: 2, timber: 4 }, hp: 70, defense: 14 }, // TUNE:
      { cost: { glimmer: 3, timber: 6 }, hp: 100, defense: 18 }, // TUNE:
      { cost: { glimmer: 5, timber: 6 }, hp: 140, defense: 22 }, // TUNE:
    ],
  },
  {
    id: 'lantern-fence',
    kind: 'fence',
    name: 'Lantern Fence',
    description:
      'Glowing lanterns that keep other Keepers out. Spark and Shadow squishies dim them fast!',
    placement: 'owned',
    slot: 'edge',
    maxPerTile: 6, // one a hex edge
    maxPerHome: 42, // not read for fences: one segment per edge is their only cap
    element: 'light',
    levels: [
      { cost: { glimmer: 2, timber: 5 }, hp: 70, defense: 14 }, // TUNE:
      { cost: { glimmer: 3, timber: 6, emberwood: 2 }, hp: 100, defense: 18 }, // TUNE:
      { cost: { glimmer: 4, timber: 6, emberwood: 4 }, hp: 140, defense: 22 }, // TUNE:
    ],
  },
  {
    id: 'bramble-hedge',
    kind: 'fence',
    name: 'Bramble Hedge',
    description:
      'A curly purple tangle that keeps other Keepers out. Frost and Light squishies get through it fast!',
    placement: 'owned',
    slot: 'edge',
    maxPerTile: 6, // one a hex edge
    maxPerHome: 42, // not read for fences: one segment per edge is their only cap
    element: 'shadow',
    levels: [
      { cost: { greens: 6, emberwood: 3 }, hp: 70, defense: 14 }, // TUNE:
      { cost: { greens: 8, emberwood: 4 }, hp: 100, defense: 18 }, // TUNE:
      { cost: { greens: 8, emberwood: 4, 'witch-dust': 2 }, hp: 140, defense: 22 }, // TUNE:
    ],
  },
  {
    id: 'ice-wall',
    kind: 'fence',
    name: 'Ice Wall',
    description:
      'Chunky ice blocks that keep other Keepers out. Fire and Light squishies melt them fast!',
    placement: 'owned',
    slot: 'edge',
    maxPerTile: 6, // one a hex edge
    maxPerHome: 42, // not read for fences: one segment per edge is their only cap
    element: 'frost',
    levels: [
      { cost: { ice: 6, stone: 2 }, hp: 70, defense: 14 }, // TUNE:
      { cost: { ice: 8, stone: 3 }, hp: 100, defense: 18 }, // TUNE:
      { cost: { ice: 10, stone: 3, glimmer: 2 }, hp: 140, defense: 22 }, // TUNE:
    ],
  },
  // Resource buildings (#601, owner decisions 2026-10-22): one for each
  // land, standing on a homestead tile of that land (or land cleared from
  // it). Each works by itself at 3–4× a squishy gatherer's pace and holds
  // a day or more of output. Upkeep is about a fifth of what a day's output
  // sells for (`pnpm sim:patch-economy` guards it). Buildable since their
  // client (PR 7) put `resource` in `HOME_BASE_RULES.buildableKinds`.
  {
    id: 'woodcutters-hut',
    kind: 'resource',
    name: "Woodcutter's Hut",
    description: 'Chops Timber all by itself, much faster than a squishy!',
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    terrain: 'forest',
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 17 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 20 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 23,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 23,
      }, // TUNE:
    ],
  },
  {
    id: 'ember-kiln',
    kind: 'resource',
    name: 'Ember Kiln',
    description: 'Bakes warm Emberwood all by itself, much faster than a squishy!',
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    terrain: 'old-forest',
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 10 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 11 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 13,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 13,
      }, // TUNE:
    ],
  },
  {
    id: 'stone-quarry',
    kind: 'resource',
    name: 'Stone Quarry',
    description: 'Digs Stone all by itself, much faster than a squishy!',
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    terrain: 'hills',
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 17 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 20 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 23,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 23,
      }, // TUNE:
    ],
  },
  {
    id: 'ice-cutter',
    kind: 'resource',
    name: 'Ice Cutter',
    description: 'Saws Ice all by itself, much faster than a squishy!',
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    terrain: 'mountains',
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 14 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 17 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 19,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 19,
      }, // TUNE:
    ],
  },
  {
    id: 'water-well',
    kind: 'resource',
    name: 'Water Well',
    description: 'Draws Water all by itself, much faster than a squishy!',
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    terrain: 'lake',
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 17 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 20 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 23,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 23,
      }, // TUNE:
    ],
  },
  {
    id: 'greenhouse',
    kind: 'resource',
    name: 'Greenhouse',
    description: 'Grows Greens all by itself, much faster than a squishy!',
    weatherproof: true, // Wild Isle (#621, owner answer Q4): storms never knock it
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    terrain: 'meadow',
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 17 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 20 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 23,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 23,
      }, // TUNE:
    ],
  },
  {
    id: 'pumpkin-barn',
    kind: 'resource',
    name: 'Pumpkin Barn',
    description: 'Grows Pumpkins all by itself around Halloween!',
    season: 'halloween', // built around Halloween only; one built stays (dormant out of season)
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    terrain: 'pumpkin-fields',
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 14 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 17 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 19,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 19,
      }, // TUNE:
    ],
  },
  {
    // Christmas (#37 2a, owner answer 4): bulbs strung round an owned tile's
    // edges and its buildings' eaves, lit every December night. On
    // `glowNights` (Dec 24-25) a tile holding one counts as light against the
    // Hollow Man (its own tile, lane 2b) and towards the Christmas Eve patch
    // bar's head start (X2 counts `buildings.kind = 'lights'`). The kind id
    // must stay `lights` (pinned in christmas.test.ts).
    id: 'twinkle-lights',
    kind: 'lights',
    name: 'Twinkle Lights',
    description: 'Twinkly bulbs for your land. So cozy on a snowy night!',
    season: 'christmas', // built Dec 1-31 only; one built stays
    placement: 'owned',
    // TUNE: two a Keeper keeps a full patch under the map's bulb cap (600,
    // `CHRISTMAS.bulbs` on the client; checked in bulb-layout.test.ts).
    maxPerHome: 2,
    // Out on the land; at home only the home count is checked, so both may
    // share a home tile (the map lights that tile once).
    maxPerTile: 1,
    slot: 'ring',
    glowNights: ['12-24', '12-25'], // TUNE:
    safeRadius: 0, // its own tile only
    levels: [{ cost: { timber: 12, glimmer: 2 } }], // TUNE:
  },
  {
    // #601: with one paid and standing, level 3+ resource buildings deliver
    // straight to the bag and never fill up. Costly to build on purpose. A
    // month of its upkeep is about what one 5-day trip's saved output is
    // worth at sell price; the daily sell cap means it isn't cashed
    // (`pnpm sim:patch-economy`).
    id: 'warehouse',
    kind: 'warehouse',
    name: 'Warehouse',
    description: 'Your best resource buildings send everything straight to your bag!',
    maxPerHome: 1, // one per player per patch
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    levels: [{ cost: { timber: 600, stone: 450, glimmer: 20 }, upkeep: 20 }], // TUNE:
  },
  // Wild Isle (#621). Only on a Wild Isle (`patchTypes`), never through
  // `HOME_BASE_RULES.buildableKinds` (the client's exhaustive kind names):
  // the server builds them by the map's patch type (`isBuildableOn`; bridges
  // and ferry docks since W1-5b, the water works since W1-8). Waystations
  // are still refused.
  {
    id: 'bridge',
    kind: 'travel',
    role: 'bridge',
    name: 'Bridge',
    description: 'Hop across the river! Every Keeper on the patch can use it.',
    // Clockwork Isles have rivers too (#874): the same bridge crosses them.
    patchTypes: ['wild-isle', 'clockwork-isle'],
    placement: 'land', // it stands on a river tile (`onWater`), not owned land
    onWater: 'river',
    maxPerTile: 1,
    slot: 'ring',
    levels: [{ cost: { timber: 30, stone: 20 } }], // TUNE:
  },
  {
    id: 'waystation',
    kind: 'travel',
    role: 'waystation',
    name: 'Waystation',
    description: 'A cozy stop that keeps far-off land joined up to home.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    reach: 3, // TUNE:
    levels: [{ cost: { timber: 40, stone: 30 } }], // TUNE:
  },
  {
    id: 'ferry-dock',
    kind: 'travel',
    role: 'ferry-dock',
    name: 'Ferry Dock',
    description: 'Reach the far shore of this lake.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    needsWater: ['lake'],
    maxPerTile: 1,
    slot: 'ring',
    levels: [{ cost: { timber: 40, stone: 10 } }], // TUNE:
  },
  {
    // Wild Isle's Water Well (revision 1, owner answer Q1): lakes there are
    // water, so it draws from a river or lake next door. Cozy's `water-well`
    // is unchanged and never fits on Wild Isle (no lake land).
    id: 'river-well',
    kind: 'works',
    name: 'Water Well',
    description: 'Draws Water from the river.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    needsWater: ['river', 'lake'],
    // TUNE: a Cozy lake's yield (2) plus the homestead's +1, so it keeps
    // level with the Cozy Water Well (works add no +1 of their own, W1-8).
    makes: { resource: 'water', quantity: 3, seconds: 15 * 60 },
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 17 }, // TUNE: as the Cozy well
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 20 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 23,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 23,
      }, // TUNE:
    ],
  },

  // Wild Isle works (#621 W1-8): homestead buildings that make things by
  // the water, no squishy needed. Each `makes` is what one cycle gives (no
  // homestead +1 of its own); levels work as a resource building's, and
  // upkeep is about a fifth of what a day's output sells for (`pnpm
  // sim:wild-isle` guards it). Built on a Wild Isle only, by the map's patch
  // type (`isBuildableOn`), never from `buildableKinds`.
  {
    id: 'fishing-pier',
    kind: 'works',
    name: 'Fishing Pier',
    description: 'Catches Fish all by itself. Fish love a foggy day!',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1, // it fills its tile
    slot: 'ring',
    needsWater: ['deep', 'river', 'lake'],
    makes: { resource: 'fish', quantity: 2, seconds: 30 * 60 }, // TUNE: Ice's pace, two a cycle
    // The one source of the fog bonus: the weather's own `pierPercent`.
    weather: { ...WEATHER_RULES.effects.pierPercent },
    levels: [
      { cost: { timber: 25, stone: 10 }, pacePercent: 300, storageHours: 24, upkeep: 10 }, // TUNE:
      { cost: { timber: 45, stone: 25 }, pacePercent: 350, storageHours: 48, upkeep: 11 }, // TUNE:
      {
        cost: { timber: 85, stone: 50, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 13,
      }, // TUNE:
      {
        cost: { timber: 125, stone: 80, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 13,
      }, // TUNE:
    ],
  },
  {
    id: 'salt-pans',
    kind: 'works',
    name: 'Salt Pans',
    description: 'Dries sea water into crunchy Salt in the sun.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    needsWater: ['deep'], // only by the sea
    makes: { resource: 'salt', quantity: 2, seconds: 30 * 60 }, // TUNE:
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 10 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 11 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 13,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 13,
      }, // TUNE:
    ],
  },
  {
    id: 'watermill',
    kind: 'works',
    name: 'Watermill',
    description: 'The river turns its wheel to grind Greens into Flour.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    needsWater: ['river'],
    eats: { greens: 2 }, // TUNE: per cycle, from the bag at the settle
    makes: { resource: 'flour', quantity: 1, seconds: 15 * 60 }, // TUNE:
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 14 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 17 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 19,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 19,
      }, // TUNE:
    ],
  },
  {
    id: 'irrigated-field',
    kind: 'works',
    name: 'Irrigated Field',
    description: 'Grows Greens with water from next door. Fields love the rain!',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    needsWater: ['deep', 'river', 'lake', 'canal'],
    makes: { resource: 'greens', quantity: 3, seconds: 15 * 60 }, // TUNE: a homestead meadow's
    weather: { rain: 150, drought: 50 }, // TUNE:
    levels: [
      { cost: { timber: 20, stone: 15 }, pacePercent: 300, storageHours: 24, upkeep: 17 }, // TUNE:
      { cost: { timber: 40, stone: 30 }, pacePercent: 350, storageHours: 48, upkeep: 20 }, // TUNE:
      {
        cost: { timber: 80, stone: 60, glimmer: 4 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 23,
      }, // TUNE:
      {
        cost: { timber: 120, stone: 90, glimmer: 10 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 23,
      }, // TUNE:
    ],
  },
  {
    id: 'rain-barrel',
    kind: 'works',
    name: 'Rain Barrel',
    description: 'Fills up with Water when it rains.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    onlyWhile: 'rain',
    // TUNE: rain covers a tile only minutes a day on average (`pnpm sim:wild-isle`),
    // so each rainy minute fills it fast: a downpour's worth.
    makes: { resource: 'water', quantity: 15, seconds: 3 * 60 },
    levels: [
      { cost: { timber: 10, stone: 5 }, pacePercent: 300, storageHours: 24, upkeep: 2 }, // TUNE:
      { cost: { timber: 20, stone: 10 }, pacePercent: 350, storageHours: 48, upkeep: 2 }, // TUNE:
      {
        cost: { timber: 40, stone: 20, glimmer: 2 },
        pacePercent: 400,
        storageHours: 72,
        upkeep: 2,
      }, // TUNE:
      {
        cost: { timber: 60, stone: 30, glimmer: 4 },
        pacePercent: 400,
        storageHours: 96,
        upkeep: 2,
      }, // TUNE:
    ],
  },
  {
    // Carries water inland to an Irrigated Field (`canalReach`).
    id: 'canal',
    kind: 'canal',
    name: 'Canal',
    description: 'Carries water to fields further from the shore.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    maxRun: 4, // TUNE: canals in a row from the water
    levels: [{ cost: { stone: 6, timber: 2 } }], // TUNE: cheap
  },
  {
    id: 'levee',
    kind: 'shelter',
    name: 'Levee',
    description: 'A grassy bank that keeps storms and floods off your buildings by the river.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    needsWater: ['river'],
    protects: { radius: 1, from: ['storm', 'flood'] }, // TUNE:
    levels: [{ cost: { stone: 30, timber: 10 } }], // TUNE:
  },
  {
    id: 'seawall',
    kind: 'shelter',
    name: 'Seawall',
    description: 'A sturdy stone wall that keeps storms and waves off your buildings by the sea.',
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    needsWater: ['deep'],
    protects: { radius: 1, from: ['storm', 'flood'] }, // TUNE:
    levels: [{ cost: { stone: 40, timber: 10 } }], // TUNE:
  },
  {
    // The forecast's vane (W1-7 finds any `vane` kind on land its owner holds).
    id: 'weather-vane',
    kind: 'vane',
    name: 'Weather Vane',
    description: "Spins in the wind and knows tomorrow's weather!",
    patchTypes: ['wild-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    levels: [{ cost: { timber: 15, glimmer: 2 } }], // TUNE:
  },
  // Clockwork Isle (#874 plan §6): a Wild Isle you wire up. Built on a
  // Clockwork Isle only, by the map's patch type (`isBuildableOn`), never
  // from `buildableKinds`; nothing builds them until lanes C2 and C3 wire
  // the server. No upkeep in Wave 1 (`pnpm sim:clockwork`, C6, sets it).
  {
    // The generator: makes Spark, faster on a blowy tile (`POWER_RULES.windPace`).
    id: 'windmill',
    kind: 'works',
    name: 'Windmill',
    description: 'Brrr! The colder the wind, the faster it spins. Makes Spark Jars.',
    patchTypes: ['clockwork-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    wind: true,
    generator: true,
    // TUNE: 2 Spark Jars an hour at wind 2: works cycles run at
    // `JOB_RULES.work.cyclePercent` (200 %), so 15 min is a 30 min cycle.
    makes: { resource: 'spark', quantity: 1, seconds: 15 * 60 },
    levels: [
      { cost: { timber: 12, stone: 6, parts: 4 }, pacePercent: 100, storageHours: 24, upkeep: 0 }, // TUNE:
      { cost: { timber: 24, stone: 12, parts: 10 }, pacePercent: 150, storageHours: 48, upkeep: 0 }, // TUNE:
    ],
  },
  {
    // One machine for Wave 1: the cooking pot's Treats, hands-free, on Spark.
    id: 'sorter',
    kind: 'works',
    name: 'Sorter',
    description: 'Whirr, clank! Sorts Greens into yummy Treats, all by itself.',
    patchTypes: ['clockwork-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    needsPower: true,
    requiresResearch: 'sorting',
    eats: { spark: 1, greens: 2 }, // TUNE: per cycle, from the bag at the settle
    makes: { resource: 'treats', quantity: 3, seconds: 15 * 60 }, // TUNE:
    levels: [
      {
        cost: { timber: 8, parts: 10, blueprints: 1 },
        pacePercent: 100,
        storageHours: 24,
        upkeep: 0,
      }, // TUNE:
      {
        cost: { timber: 16, parts: 20, blueprints: 2 },
        pacePercent: 150,
        storageHours: 48,
        upkeep: 0,
      }, // TUNE:
    ],
  },
  {
    id: 'research-bench',
    kind: 'research',
    name: 'Research Bench',
    description: 'Tinker with Parts and Spark Jars to dream up new builds!',
    patchTypes: ['clockwork-isle'],
    placement: 'homestead',
    maxPerHome: 1, // one bench a Keeper's patch; one research at a time anyway
    maxPerTile: 1,
    slot: 'ring',
    levels: [
      { cost: { timber: 10, stone: 8, parts: 6 }, pacePercent: 100 }, // TUNE:
      { cost: { timber: 20, stone: 16, parts: 12, blueprints: 1 }, pacePercent: 150 }, // TUNE:
    ],
  },
  {
    // Rail-joined gatherers deliver straight to the bag, holding more for it.
    id: 'rail-depot',
    kind: 'depot',
    name: 'Rail Depot',
    description: 'Little carts roll what your squishies gather all the way home.',
    patchTypes: ['clockwork-isle'],
    placement: 'homestead',
    maxPerHome: 1,
    maxPerTile: 1,
    slot: 'ring',
    levels: [
      { cost: { timber: 14, parts: 8 }, waitingCycles: 12 }, // TUNE:
      {
        cost: { timber: 28, parts: 16, blueprints: 1 },
        waitingCycles: 24,
        requiresResearch: 'tidy-rails',
      }, // TUNE:
    ],
  },
  {
    // A powered light (plan §6): every night (no `glowNights`), no fuel. A
    // `lights` row, so a lit one warms the Christmas Eve bar too (supervisor
    // ruling 2026-11-28: a lit tile is a lit tile).
    id: 'clockwork-beacon',
    kind: 'lights',
    name: 'Clockwork Beacon',
    description: 'The Beacon hums. The Hollow Man keeps his distance.',
    patchTypes: ['clockwork-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    needsPower: true,
    requiresResearch: 'bright-bulbs',
    safeRadius: 2,
    levels: [{ cost: { stone: 10, glimmer: 1, parts: 12, blueprints: 2 } }], // TUNE:
  },
  {
    // The presents tie-in (plan R1.1, owner yes 2026-11-28): a machine-made
    // present opens with the same roll as a gifted one. Built in December.
    id: 'gift-wrapper',
    kind: 'works',
    name: 'Gift Wrapper',
    description: 'Snip, fold, ribbon! Wraps Treats and Parts into a present.',
    season: 'christmas',
    patchTypes: ['clockwork-isle'],
    placement: 'homestead',
    maxPerTile: 1,
    slot: 'ring',
    needsPower: true,
    requiresResearch: 'wrapping',
    eats: { spark: 1, parts: 2, treats: 2 }, // TUNE: per cycle, from the bag at the settle
    makes: { resource: 'presents', quantity: 1, seconds: 8 * 3600 }, // TUNE:
    levels: [
      {
        cost: { timber: 10, parts: 10, blueprints: 1 },
        pacePercent: 100,
        storageHours: 24,
        upkeep: 0,
      }, // TUNE:
    ],
  },
];
