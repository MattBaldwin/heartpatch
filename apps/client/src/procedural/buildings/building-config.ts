/**
 * Procedural building tunables (design doc §13, §19: soft vinyl toys). A
 * model is about 1 world unit across at scale 1 and stands on y = 0; scenes
 * scale it to their tiles. Colours are sRGB hex. All first guesses to judge
 * on the playtest devices.
 */
export const BUILDING_COLORS = {
  stone: '#d9cfe0', // TUNE: lavender-grey fire stones
  stoneDark: '#b9adc4', // TUNE
  log: '#b07a55', // TUNE
  logEnd: '#e8c39a', // TUNE
  flame: '#ff9b3d', // TUNE
  flameCore: '#ffe27a', // TUNE
  flameTip: '#ff6a2b', // TUNE: the flame's top (a gradient from the white-gold heart)
  flameHeart: '#fff6c8', // TUNE: hot enough to bloom
  fireWarm: '#ffbf7a', // TUNE: firelight on the stones' inner faces
  ash: '#9a8f99', // TUNE: a fire that's out
  pumpkin: '#ff9a3c', // TUNE
  pumpkinDark: '#e57a22', // TUNE
  stem: '#6aa84f', // TUNE
  face: '#ffd65c', // TUNE: a lit Jack-o'-Lantern's grin
  faceOut: '#5a3a2a', // TUNE
  den: '#ff8a6b', // TUNE: Ember Den dome
  denTrim: '#ffd1a6', // TUNE
  door: '#7a3b3b', // TUNE
  grass: '#9ed98a', // TUNE: Cozy Meadow
  fence: '#f3dcb0', // TUNE
  petal: '#ffb3d1', // TUNE
  petalAlt: '#fff0a8', // TUNE
  plain: '#e8dcf0', // TUNE: anything without its own model yet
  lantern: '#fff1b8', // TUNE: a level-3 Hearthfire's lantern posts (glow)
  window: '#ffd27a', // TUNE: a level-2 Ember Den's lit window (glow)
  mat: '#9fe3c8', // TUNE: Training Grounds practice mat
  matTrim: '#fdfbf4', // TUNE
  target: '#ff7aa8', // TUNE: the bouncy practice target
  targetRing: '#fff3b0', // TUNE
  post: '#c9a27e', // TUNE
  flag: '#7ab8ff', // TUNE: a level-2 Training Grounds' pennant
  workshop: '#f8cfa4', // TUNE: Crafting Factory walls (#294), a soft peach
  workshopRoof: '#e8709f', // TUNE: its rosy roof
  chimney: '#c98aa8', // TUNE
  puff: '#fff6fb', // TUNE: the chimney's little puffs
  porthole: '#cdeefa', // TUNE: round windows
  gear: '#7aa9c7', // TUNE: the gear in the big window, and the belt
  crate: '#ff8fb8', // TUNE: a little heart crate riding the belt
  // The Joy Lantern (#306 PR 5): an open lantern with a heart flame.
  joyBase: '#e9d6c4', // TUNE: its soft stone step
  joyFrame: '#a8716f', // TUNE: the posts
  joyRoof: '#e8709f', // TUNE: the rosy ring, like the Factory's roof
  joyFlame: '#ff7aa8', // TUNE: the heart flame, pink
  joyCore: '#ffe1ec', // TUNE: its hot heart, bright enough to bloom
  joyOut: '#9a8f99', // TUNE: a lantern that's out (the fire's ash)
  // Resource buildings (#601 PR 7): soft vinyl toys, one look per land.
  windowOut: '#8f7f9a', // TUNE: a napping building's dark window
  cabin: '#c98e62', // TUNE: the Woodcutter's Hut's log walls
  cabinRoof: '#6fbf8e', // TUNE: its mossy roof
  stump: '#a0704c', // TUNE
  axeHead: '#cfd8e3', // TUNE
  kiln: '#e58a64', // TUNE: the Ember Kiln's terracotta dome
  kilnTrim: '#f6c9a8', // TUNE
  ember: '#ff8a3d', // TUNE: its glowing mouth
  rock: '#c4bccb', // TUNE: the Stone Quarry's boulders
  rockDark: '#a69cb0', // TUNE
  cart: '#7aa9c7', // TUNE: its little cart
  ice: '#cfeefe', // TUNE: the Ice Cutter's blocks
  iceDeep: '#9fd6f5', // TUNE
  iceGlow: '#e9f8ff', // TUNE: its frosty lamp
  wellStone: '#d7cde2', // TUNE: the Water Well's ring
  water: '#7cc8f2', // TUNE
  bucket: '#e8a26a', // TUNE
  glass: '#cfeee4', // TUNE: the Greenhouse's panes
  glassFrame: '#fdfbf4', // TUNE
  leaf: '#7fcf7a', // TUNE
  leafDark: '#5fae64', // TUNE
  bloom: '#ffb3d1', // TUNE
  barn: '#e86f5c', // TUNE: the Pumpkin Barn's walls
  barnRoof: '#8a4d6e', // TUNE
  barnTrim: '#fff3e0', // TUNE
  hay: '#f2d27a', // TUNE
  // The Warehouse (#601 PR 9): a big soft storehouse with crates and parcels.
  store: '#cfdcf5', // TUNE: periwinkle walls
  storeRoof: '#8f9fe0', // TUNE: its deeper roof
  storeDoor: '#f2c48a', // TUNE: the honey roller door
  storeTrim: '#fdfbf4', // TUNE: door slats and the sign
  parcel: '#e8b27a', // TUNE: cardboard parcels
  ribbon: '#ff7aa8', // TUNE: their pink ribbons, and the sign's heart
  crateMint: '#9fe3c8', // TUNE
  // Wild Isle works (#621 W1-10): toys by the water.
  fish: '#ffab6b', // TUNE: a caught fish, peachy orange
  fishAlt: '#8fc7ff', // TUNE: a blue one
  salt: '#e6e0ea', // TUNE: salt heaps, off-white so they don't bloom
  brine: '#bfe9f2', // TUNE: the pans' shallow sea water
  soil: '#a8775a', // TUNE: the field's tilled earth
  wheel: '#d49a6a', // TUNE: the Watermill's wheel
  millWall: '#fde6c8', // TUNE: its creamy walls
  millRoof: '#7fb7c9', // TUNE: its blue-green roof
  hoop: '#8a96a8', // TUNE: the Rain Barrel's hoops, the vane's metal
  barrel: '#c98e62', // TUNE
  bank: '#8fd17e', // TUNE: the Levee's grassy bank
  clay: '#d9a07c', // TUNE: the Salt Pans' clay rims
  stave: '#a8734f', // TUNE: the lines between the Rain Barrel's staves
  riverStone: '#a89c90', // TUNE: the Levee's rounded grey-brown stones
  seaStone: '#97adc0', // TUNE: the Seawall's grey-blue blocks
  mortar: '#5f6b7d', // TUNE: the dark lines between them
  foam: '#eef8ff', // TUNE: the Seawall's splash, a soft blue-white
  beaconRed: '#e8584f', // TUNE: the Seawall beacon's stripes
  beaconWhite: '#f6f0f4', // TUNE
  brass: '#e6b85c', // TUNE: the Rain Barrel's tap
  napZ: '#e4dcff', // TUNE: the lilac "z z" over a napping works
  napDusk: '#6f6a8f', // TUNE: what a napping works' colours dim towards
  // Twinkle Lights (#37 2a): a candy-striped post with a garland and a gold
  // star, its string coiled at its foot. The bulbs are the map's BulbField.
  lightsPost: '#fff4ef', // TUNE
  lightsStripe: '#ff4d57', // TUNE: bright, so the stripes survive the night
  lightsGarland: '#3f8c4a', // TUNE
  lightsStar: '#ffcc4d', // TUNE
  lightsCord: '#2f6b3b', // TUNE
  // Clockwork Isle machines (#874 C5a, mockup M3): brick, painted wood,
  // riveted iron, copper going green, brass gauges, soft steam.
  cwBrick: '#c8574c', // TUNE: the Windmill's plinth, the Sorter's walls
  cwBrickLo: '#a2423a', // TUNE: the mortar courses between bricks
  cwCream: '#f6e7cc', // TUNE: a level-1 Windmill's painted planks, the Bench cabin
  cwCreamLo: '#d9c3a0', // TUNE
  cwTeal: '#62b5ae', // TUNE: a level-2 Windmill, the Depot shed
  cwTealLo: '#3c8883', // TUNE
  cwIron: '#58546a', // TUNE
  cwIronDark: '#38354a', // TUNE
  cwSlate: '#6c6a86', // TUNE: the Sorter's roof
  cwBrass: '#e3a93a', // TUNE
  cwCopper: '#cf7a43', // TUNE
  cwVerdigris: '#79c3a3', // TUNE: copper roofs gone green
  cwSnow: '#f4f8ff', // TUNE: it is a frosty isle
  cwDoor: '#8a5a34', // TUNE
  cwDoorBlue: '#5a7aa6', // TUNE
  cwWool: '#f7ecdc', // TUNE: the sails
  cwStitch: '#dc5a64', // TUNE
  cwDead: '#b3c2d0', // TUNE: windows, goodies and the Beacon's glass with no power
  cwGoodieRed: '#ff7a8a', // TUNE
  cwGoodieGreen: '#7fd18b', // TUNE
  cwGoodieYellow: '#f7c85a', // TUNE
  cwBlueprint: '#4f8fc0', // TUNE
  cwBolt: '#ffd23f', // TUNE: the "needs power" bolt
  cwBeaconGlass: '#ffe9a8', // TUNE
  cwWindowNight: '#ffcf6a', // TUNE: a working machine's window and lamp light at night (the shared glow mesh)
} as const;

/**
 * The Windmill's blades (#874 C5a): one thin-instanced mesh for every
 * windmill on the map (`map/blade-field.ts`), turned in the vertex shader.
 * `hub` is where the axle sits on a level-1 tower (model units, before
 * `LEVEL_SCALE`); `counts` is each level's number of sails; `rps` is
 * turns a second at wind 1, 2 and 3 (the server's `windPace`: 75, 100 and
 * 150 %). Resting windmills, reduced motion, a low tier and WebGPU stand still.
 */
export const WINDMILL_BLADES = {
  hub: { y: 1.42, z: -0.2 },
  counts: [4, 6],
  length: 0.56,
  rps: [0.18, 0.24, 0.36],
} as const; // TUNE

/** TUNE: how far a napping works' colours dim towards `napDusk` (0 none, 1 all). */
export const NAP_DIM = 0.5;

/**
 * How much bigger each building level stands (owner decision 2026-10-06:
 * every upgrade visibly changes the building). Index 0 is level 1. The
 * footprint grows a little (spots sit about 1.35 units apart in the home
 * view); most of the growth is height and detail.
 */
export const LEVEL_SCALE = [
  { across: 1, up: 1 },
  { across: 1.08, up: 1.3 },
  { across: 1.15, up: 1.6 },
  // Level 4 (#601 PR 7): resource buildings go one step further.
  { across: 1.2, up: 1.85 },
] as const; // TUNE

/**
 * How far a Wild Isle homestead building reaches from its tile's middle
 * (owner 2026-10-26: works fill their tile like the buildings already
 * there): its body's farthest point, any way round, in model units. The map
 * draws a homestead's building at `HEX_SIZE × MAP_OUTER_BUILDING_SCALE`
 * (1.15), so a drawn tile's inner radius is 0.95 × cos 30° / 1.15 ≈ 0.72
 * model units and its corners 0.83. At level 1 the resource buildings reach
 * 0.48–0.60 (the Greenhouse 0.43, the Warehouse 0.75). A model past `max`
 * shrinks as a whole, so its look stays; one short of `min` widens along x
 * and z. `maxTop` caps its level-4 reach the same way (theirs 0.66–0.86),
 * and `edge` keeps every level-4 part inside the drawn tile's flat edges.
 */
export const TILE_FOOTPRINT = { min: 0.5, max: 0.62, maxTop: 0.8, edge: 0.71 } as const; // TUNE

/** How strongly glowing parts (flames, a lit grin) shine. */
export const GLOW = 1.1; // TUNE

/**
 * The soft pool of firelight on the ground under a lit fire (owner decision
 * 2026-10-06: light falls on the stones and the ground). Radius in model
 * units (a level-1 fire is ~1 across), sRGB, and its alpha at the middle.
 */
export const FIRE_POOL = { radius: 1.1, color: '#ff8a3a', alpha: 0.38 } as const; // TUNE

/**
 * How much bigger each Clockwork Isle machine stands than it is modelled
 * (#874 C5a): next to the Ember Den, a Keeper and the dome they read at home
 * building scale, squat ones (Sorter, Depot, Bench, Wrapper) and tall ones
 * (Windmill, Beacon) alike. The windmill's hub and sails take the same factor
 * (`map/blade-field.ts`). The squat ones are also centred on their tile
 * first, so a conveyor or a cart doesn't pull the toy off the middle.
 */
export const MACHINE_SCALE: Readonly<Record<string, number>> = {
  windmill: 1.5,
  sorter: 1.3,
  'rail-depot': 1.25,
  'research-bench': 1.3,
  'clockwork-beacon': 1.2,
  'gift-wrapper': 1.4,
}; // TUNE

/** The machines whose body is centred on its tile before scaling (the rest are symmetric). */
export const MACHINE_CENTRED: ReadonlySet<string> = new Set([
  'sorter',
  'rail-depot',
  'research-bench',
  'gift-wrapper',
]);

/**
 * A working machine's windows and lamps at night (#874 C5c): ONE
 * thin-instanced emissive mesh for every machine on the map (one draw call,
 * and none by day or with no working machine). Each light is a box stood a
 * little proud of its window, `grow` times bigger across and `lift` deeper.
 */
export const MACHINE_GLOW = { grow: 1.18, lift: 0.012, strength: 1.25 } as const; // TUNE
