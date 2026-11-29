import {
  hexKey,
  hexToWorld,
  HEX_DIRECTIONS,
  isGenerator,
  needsPower,
  type HexKey,
  type LineKind,
  type PublicLine,
  type PublicTile,
} from '@heartpatch/shared';
import { armYaw, maskSides, neighbourMask } from '../roads/road-layout.js';

// Where a Clockwork Isle's wires and rails draw (#874 C4). A line is a tile
// attribute like a road (owner answer Q3), so it reuses the roads' join
// masks: bit i is set when the neighbour in `HEX_DIRECTIONS[i]` joins. A
// wire joins its owner's wires and the tiles of its owner's Windmills and
// machines; a rail joins its owner's rails and Rail Depots. Pure, so the
// layout is unit-tested without a GPU.

/** A line as the layer draws it: where, its mask, and (wires) whether it carries power. */
export interface LinePiece {
  readonly q: number;
  readonly r: number;
  readonly kind: LineKind;
  readonly level: number;
  readonly mask: number;
  /** Wires: joined to one of its owner's Windmills (the server's view). Rails: false. */
  readonly lit: boolean;
  /**
   * Something stands in the tile's middle (a building, a resource node such
   * as a home's boulder, a trading post), so the line keeps to a ring round it.
   */
  readonly ringed: boolean;
}

/** A Rail Depot's content id (tests and the gallery); the layout reads its kind. */
export const DEPOT_ID = 'rail-depot';

type Met = Pick<PublicTile['buildings'][number], 'buildingId' | 'kind'>;

/** Does a wire meet this building (a Windmill or a machine that needs power)? */
const wireMeets = (b: Met): boolean => isGenerator(b.buildingId) || needsPower(b.buildingId);

/** Does a rail meet this building (a Rail Depot, `kind: 'depot'`)? */
const railMeets = (b: Met): boolean => b.kind === 'depot';

/**
 * The tiles a line of `kind` owned by `owner` runs into besides its own
 * kind: the owner's tiles with a building it meets end on.
 */
export function lineJoins(tiles: Iterable<PublicTile>, kind: LineKind, owner: string): Set<HexKey> {
  const meets = kind === 'wire' ? wireMeets : railMeets;
  const joins = new Set<HexKey>();
  for (const tile of tiles) {
    if (tile.ownerUserId !== owner) continue;
    if (tile.buildings.some(meets)) joins.add(hexKey(tile));
  }
  return joins;
}

/**
 * Every line on a known tile, with its mask. A line joins its owner's lines
 * of the same kind next door and the buildings it meets (`lineJoins`); two
 * Keepers' wires never join, as one's power never reaches the other.
 */
export function linePieces(
  lines: readonly PublicLine[],
  tiles: ReadonlyMap<HexKey, PublicTile>,
): LinePiece[] {
  const joinsOf = new Map<string, Set<HexKey>>();
  const keyOf = (kind: LineKind, owner: string) => `${kind}|${owner}`;
  for (const line of lines) {
    const key = keyOf(line.kind, line.ownerUserId);
    let joins = joinsOf.get(key);
    if (!joins) {
      joins = lineJoins(tiles.values(), line.kind, line.ownerUserId);
      joinsOf.set(key, joins);
    }
    joins.add(hexKey(line));
  }
  return lines.flatMap((line) => {
    const tile = tiles.get(hexKey(line));
    if (!tile) return [];
    const joins = joinsOf.get(keyOf(line.kind, line.ownerUserId)) ?? new Set<HexKey>();
    return [
      {
        q: line.q,
        r: line.r,
        kind: line.kind,
        level: line.level,
        mask: neighbourMask(line, joins),
        lit: line.kind === 'wire' && line.powered === true,
        ringed: hasMiddle(tile),
      },
    ];
  });
}

/** Does something stand in this tile's middle that a line must go round? */
export function hasMiddle(
  tile: Pick<PublicTile, 'buildings' | 'nodeResource'> & { readonly post?: unknown },
): boolean {
  return tile.buildings.length > 0 || tile.nodeResource !== null || tile.post != null;
}

/**
 * The world offset (x, z) every wire is drawn at: `distance` towards a hex
 * corner, a direction no rail arm ever runs along, so a wire post never
 * stands on a rail's line. The same offset on every tile, so two tiles'
 * half-wires still meet at their shared side.
 */
export function wireShift(distance: number): { x: number; z: number } {
  const a = armYaw(0);
  const b = armYaw(1);
  // Halfway between two neighbouring sides' directions (Babylon yaw: +x → (cos, −sin)).
  const mid = Math.atan2(-Math.sin(a) - Math.sin(b), Math.cos(a) + Math.cos(b));
  return { x: Math.cos(mid) * distance, z: Math.sin(mid) * distance };
}

/** One wire arm, relative to the tile's middle: where its half-wire starts, and how long it is. */
export interface WireArm {
  /** Where the half-wire starts (a ringed arm's post stands here). */
  readonly x: number;
  readonly z: number;
  /** The half-wire's length as a share of a full arm (middle to side); always > 0. */
  readonly length: number;
}

/**
 * Where a wire arm runs (review rounds 6–7). Every half-wire ends at the
 * side's middle plus the sideways part of the wire shift, a point both tiles
 * of a side agree on (the sideways part is the same seen from either side).
 * Unringed, it starts at the tile's shifted middle, which puts it parallel
 * to its arm with length `(side − along) / side`. Ringed (`hasMiddle`), it
 * starts at its own post on the tile's ring, shifted sideways only, so the
 * post never leaves its tile or crowds the middle. A ringed post stands at
 * most `sideways` off its arm's line (render-check round 4: sides 2 and 5
 * would otherwise put its cross bar over the gap between tiles); its
 * half-wire still ends at the shared point.
 */
export function wireArm(
  side: number,
  shift: { readonly x: number; readonly z: number },
  ringed: boolean,
  ring: number,
  size: number,
  sideways = Infinity,
): WireArm {
  const yaw = armYaw(side);
  const dx = Math.cos(yaw);
  const dz = -Math.sin(yaw);
  const full = sideDistance(size);
  const along = shift.x * dx + shift.z * dz;
  if (!ringed) {
    return { x: shift.x, z: shift.z, length: full > 0 ? (full - along) / full : 0 };
  }
  const from = full * ring;
  const sx = shift.x - along * dx;
  const sz = shift.z - along * dz;
  const off = Math.hypot(sx, sz);
  const k = off > sideways ? sideways / off : 1;
  return {
    x: from * dx + sx * k,
    z: from * dz + sz * k,
    length: full > 0 ? (full - from) / full : 0,
  };
}

/** A point on a tile, relative to its middle. */
export interface TilePoint {
  readonly x: number;
  readonly z: number;
}

/**
 * Posts closer than `merge` become one post at their middle (render-check:
 * two posts with a little loop of wire between). Candidate pairs come from a
 * spatial hash with `merge`-sized cells, so the cost grows with the number
 * of posts, not its square (rule 8: this runs on map updates); each pass
 * merges pairs nearest first, each post at most once, and passes repeat
 * until no two posts crowd (a post merged from two sides can still crowd a
 * neighbour's; each pass at least halves what merges, so it ends quickly).
 * `group[i]` is the merged post that point `i` became.
 */
export function mergePosts(
  points: readonly TilePoint[],
  merge: number,
): { at: TilePoint[]; group: number[] } {
  let at: TilePoint[] = [...points];
  let group = points.map((_, i) => i);
  for (;;) {
    const next = mergeOnce(at, merge);
    if (next.at.length === at.length) return { at, group };
    group = group.map((g) => next.group[g] ?? g);
    at = next.at;
  }
}

/** One pass of `mergePosts`: pairs closer than `merge`, nearest first, each post at most once. */
function mergeOnce(
  points: readonly TilePoint[],
  merge: number,
): { at: TilePoint[]; group: number[] } {
  const cell = (v: number) => Math.floor(v / merge);
  const grid = new Map<string, number[]>();
  points.forEach((p, i) => {
    const key = `${String(cell(p.x))},${String(cell(p.z))}`;
    const list = grid.get(key);
    if (list) list.push(i);
    else grid.set(key, [i]);
  });
  const pairs: { a: number; b: number; d: number }[] = [];
  points.forEach((p, a) => {
    const cx = cell(p.x);
    const cz = cell(p.z);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const b of grid.get(`${String(cx + dx)},${String(cz + dz)}`) ?? []) {
          if (b <= a) continue;
          const q = points[b];
          if (!q) continue;
          const d = Math.hypot(p.x - q.x, p.z - q.z);
          if (d < merge) pairs.push({ a, b, d });
        }
      }
    }
  });
  pairs.sort((x, y) => x.d - y.d || x.a - y.a || x.b - y.b);
  const partner = new Map<number, number>();
  for (const { a, b } of pairs) {
    if (partner.has(a) || partner.has(b)) continue;
    partner.set(a, b);
    partner.set(b, a);
  }
  const at: TilePoint[] = [];
  const group: number[] = [];
  points.forEach((p, i) => {
    if (group[i] !== undefined) return;
    const j = partner.get(i);
    const q = j === undefined ? undefined : points[j];
    group[i] = at.length;
    if (j !== undefined && q) {
      group[j] = at.length;
      at.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 });
    } else {
      at.push(p);
    }
  });
  return { at, group };
}

/** A ringed tile's wires: its posts, and each half-wire from a post to its side. */
export interface RingedWires {
  readonly posts: readonly TilePoint[];
  readonly spans: readonly { readonly from: TilePoint; readonly to: TilePoint }[];
}

/**
 * A ringed tile's wire posts and half-wires (render-check): each arm's post
 * on the ring (`wireArm`), but posts closer than `merge` become one post at
 * their middle, so two never crowd each other with a little loop of wire
 * between. Every half-wire still ends where its neighbour's does. A lone
 * wire is one post on side 0's ring.
 */
export function ringedWires(
  sides: readonly number[],
  shift: TilePoint,
  ring: number,
  size: number,
  merge: number,
  sideways = Infinity,
): RingedWires {
  const full = sideDistance(size);
  const arms = (sides.length > 0 ? sides : [0]).map((side) => {
    const arm = wireArm(side, shift, true, ring, size, sideways);
    // Its half-wire ends at the shared point (the unclamped arm's end).
    const end = wireArm(side, shift, true, ring, size);
    const yaw = armYaw(side);
    const d = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    return {
      post: { x: arm.x, z: arm.z },
      to: { x: end.x + d.x * end.length * full, z: end.z + d.z * end.length * full },
    };
  });
  const merged = mergePosts(
    arms.map((a) => a.post),
    merge,
  );
  return {
    posts: merged.at,
    spans:
      sides.length === 0
        ? []
        : arms.map((a, i) => ({ from: merged.at[merged.group[i] ?? -1] ?? a.post, to: a.to })),
  };
}

/**
 * A lone rail on a ringed tile (render-check): one straight track right
 * across the tile along sides `axis` and `axis + 3`, set `offset` to one side
 * of the middle (a negative offset is the other side) so it passes beside
 * the node or post instead of two stubs at the tile's edges. Returns the
 * track's middle (relative to the tile's middle).
 */
export function loneRingedRail(offset: number, axis = 0): TilePoint {
  const yaw = armYaw(axis);
  // Square to the axis's direction (Babylon yaw: +x → (cos, −sin)).
  return { x: Math.sin(yaw) * offset, z: Math.cos(yaw) * offset };
}

/** How far `p` is from the segment `a`–`b`. */
export function segmentDistance(p: TilePoint, a: TilePoint, b: TilePoint): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

/** A lone ringed rail's track: the axis it runs along (sides `axis`, `axis + 3`) and its middle. */
export interface LoneRailTrack {
  readonly axis: number;
  readonly mid: TilePoint;
  /** The track's two ends, at the tile's sides (relative to the tile's middle). */
  readonly ends: readonly [TilePoint, TilePoint];
}

/**
 * Where a lone ringed rail runs (render-check round 4): the first of the six
 * tracks beside the middle (three axes, either side, side 0's axis first)
 * whose line keeps `clear` from every wire post nearby (`posts`, relative to
 * the tile's middle: its own and its neighbours'), so a post never stands on
 * the rail. If none does (a wire joined on four or more sides), null: the
 * rail keeps its two ring stubs, which a post on the ring stands beside.
 */
export function loneRailTrack(
  posts: readonly TilePoint[],
  offset: number,
  clear: number,
  size: number,
): LoneRailTrack | null {
  const full = sideDistance(size);
  for (const axis of [0, 1, 2]) {
    for (const sign of [1, -1]) {
      const mid = loneRingedRail(offset * sign, axis);
      const yaw = armYaw(axis);
      const d = { x: Math.cos(yaw) * full, z: -Math.sin(yaw) * full };
      const ends: [TilePoint, TilePoint] = [
        { x: mid.x - d.x, z: mid.z - d.z },
        { x: mid.x + d.x, z: mid.z + d.z },
      ];
      const gap = Math.min(Infinity, ...posts.map((p) => segmentDistance(p, ends[0], ends[1])));
      if (gap >= clear) return { axis, mid, ends };
    }
  }
  return null;
}

/**
 * The sides a rail draws arms to: its joined sides, and a lone rail or a
 * rail's end runs straight on through the opposite side, so every rail reads
 * as a bit of track (never a lone dot).
 */
export function railSides(mask: number): number[] {
  const sides = maskSides(mask);
  if (sides.length === 0) return [0, 3];
  const first = sides[0];
  if (sides.length === 1 && first !== undefined) return [first, (first + 3) % 6];
  return sides;
}

/** How far it is from a tile's middle to the middle of the side it shares with a neighbour. */
export function sideDistance(size: number): number {
  const d = HEX_DIRECTIONS[0];
  if (!d) return 0;
  const w = hexToWorld(d, size);
  return Math.hypot(w.x, w.z) / 2;
}

/** One arm as the layer places it: which way it turns, where it starts out from the middle, how long. */
export interface ArmPlacement {
  readonly side: number;
  readonly yaw: number;
  /** Distance from the tile's middle where the arm starts (a ring round a building, or 0). */
  readonly from: number;
  /** How much of the full arm (middle to side) it covers: `(side - from) / side`. */
  readonly length: number;
}

/** Where each of `sides`' arms goes on a tile, given the ring (as a share of the side distance) on a ringed tile. */
export function armPlacements(
  sides: readonly number[],
  ringed: boolean,
  ring: number,
  size: number,
): ArmPlacement[] {
  const full = sideDistance(size);
  const from = ringed ? full * ring : 0;
  return sides.map((side) => ({
    side,
    yaw: armYaw(side),
    from,
    length: full > 0 ? (full - from) / full : 0,
  }));
}
