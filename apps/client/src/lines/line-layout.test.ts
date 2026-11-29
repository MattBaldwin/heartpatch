import {
  HEX_DIRECTIONS,
  hexKey,
  hexNeighbors,
  hexToWorld,
  type HexKey,
  type PublicLine,
  type PublicTile,
} from '@heartpatch/shared';
import { describe, expect, it } from 'vitest';
import { testWildIsle, userId } from '../map/test-view.js';
import { FULL_MASK } from '../roads/road-layout.js';
import {
  armPlacements,
  DEPOT_ID,
  lineJoins,
  linePieces,
  railSides,
  sideDistance,
  hasMiddle,
  wireArm,
  ringedWires,
  mergePosts,
  loneRingedRail,
  loneRailTrack,
  segmentDistance,
  wireShift,
  type TilePoint,
} from './line-layout.js';
import { armYaw } from '../roads/road-layout.js';
import {
  LINE_RING,
  LONE_RAIL_OFFSET,
  POST_RAIL_CLEAR,
  WIRE_MERGE,
  WIRE_SHIFT,
} from './line-field.js';
import { HEX_SIZE, TILE_FILL } from '../map/map-config.js';
import { LINE_LOOK } from './line-meshes.js';

const ME = userId(1);
const THEM = userId(2);
const base = testWildIsle();
const land = base.tiles.filter((t) => t.terrain !== 'ocean' && t.terrain !== 'river');

/** A land tile with six land neighbours, all made mine. */
function patchAround(): { centre: PublicTile; tiles: Map<HexKey, PublicTile> } {
  const byKey = new Map<HexKey, PublicTile>(
    base.tiles.map((t) => [hexKey(t), { ...t, buildings: [...t.buildings] }]),
  );
  const centre = land.find(
    (t) =>
      hexNeighbors(t).every((n) => {
        const x = byKey.get(hexKey(n));
        return x && x.terrain !== 'ocean' && x.terrain !== 'river' && x.homeSlot === null;
      }) && t.homeSlot === null,
  );
  if (!centre) throw new Error('no centre');
  for (const h of [centre, ...hexNeighbors(centre)]) {
    const t = byKey.get(hexKey(h));
    if (t) t.ownerUserId = ME;
  }
  return { centre: byKey.get(hexKey(centre)) ?? centre, tiles: byKey };
}

const line = (
  q: number,
  r: number,
  kind: 'wire' | 'rail',
  extra: Partial<PublicLine> = {},
): PublicLine => ({
  q,
  r,
  kind,
  ownerUserId: ME,
  level: 1,
  ...extra,
});

const building = (buildingId: string) =>
  ({
    id: '0190a8c4-0000-7000-8000-0000000000b1',
    buildingId,
    kind: buildingId === DEPOT_ID ? 'depot' : 'works',
    level: 1,
    spot: 0,
    lit: null,
    safeRadius: null,
  }) as PublicTile['buildings'][number];

describe('wire and rail layout (#874 C4)', () => {
  it('joins my wires to my wires next door, side by side, like roads', () => {
    const { centre, tiles } = patchAround();
    const [n0, , , n3] = hexNeighbors(centre);
    if (!n0 || !n3) throw new Error('no neighbours');
    const pieces = linePieces(
      [line(centre.q, centre.r, 'wire'), line(n0.q, n0.r, 'wire'), line(n3.q, n3.r, 'wire')],
      tiles,
    );
    const mid = pieces.find((p) => p.q === centre.q && p.r === centre.r);
    expect(mid?.mask).toBe(0b001001);
    // The ends each join back to the middle only.
    expect(pieces.find((p) => p.q === n0.q && p.r === n0.r)?.mask).toBe(1 << 3);
  });

  it("never joins my wire to someone else's, or a wire to a rail", () => {
    const { centre, tiles } = patchAround();
    const [n0, n1] = hexNeighbors(centre);
    if (!n0 || !n1) throw new Error('no neighbours');
    const pieces = linePieces(
      [
        line(centre.q, centre.r, 'wire'),
        line(n0.q, n0.r, 'wire', { ownerUserId: THEM }),
        line(n1.q, n1.r, 'rail'),
      ],
      tiles,
    );
    expect(pieces.find((p) => p.q === centre.q && p.r === centre.r)?.mask).toBe(0);
  });

  it('runs a wire into my Windmill and machines, and a rail into my Rail Depot', () => {
    const { centre, tiles } = patchAround();
    const [n0, n1, n2] = hexNeighbors(centre);
    if (!n0 || !n1 || !n2) throw new Error('no neighbours');
    tiles.get(hexKey(n0))?.buildings.push(building('windmill'));
    tiles.get(hexKey(n1))?.buildings.push(building(DEPOT_ID));
    tiles.get(hexKey(n2))?.buildings.push(building('sorter'));
    expect(lineJoins(tiles.values(), 'wire', ME)).toEqual(new Set([hexKey(n0), hexKey(n2)]));
    expect(lineJoins(tiles.values(), 'rail', ME)).toEqual(new Set([hexKey(n1)]));
    // Not someone else's.
    expect(lineJoins(tiles.values(), 'wire', THEM).size).toBe(0);
    const [wire, rail] = linePieces(
      [line(centre.q, centre.r, 'wire'), line(centre.q, centre.r, 'rail')],
      tiles,
    );
    expect(wire?.mask).toBe(0b000101);
    expect(rail?.mask).toBe(0b000010);
  });

  it('lights a wire only when the server says it carries power; rails are never lit', () => {
    const { centre, tiles } = patchAround();
    const [lit, dark, unknown, rail] = linePieces(
      [
        line(centre.q, centre.r, 'wire', { powered: true }),
        line(centre.q, centre.r, 'wire', { powered: false }),
        line(centre.q, centre.r, 'wire'),
        line(centre.q, centre.r, 'rail', { powered: true }),
      ],
      tiles,
    );
    expect([lit?.lit, dark?.lit, unknown?.lit, rail?.lit]).toEqual([true, false, false, false]);
  });

  it('keeps to a ring round a building in the middle, and draws nothing on a tile it does not know', () => {
    const { centre, tiles } = patchAround();
    tiles.get(hexKey(centre))?.buildings.push(building('windmill'));
    const [piece] = linePieces([line(centre.q, centre.r, 'wire')], tiles);
    expect(piece?.ringed).toBe(true);
    expect(linePieces([line(999, 999, 'rail')], tiles)).toEqual([]);
  });

  it('draws a lone rail and a rail end as straight track', () => {
    expect(railSides(0)).toEqual([0, 3]);
    expect(railSides(1 << 4)).toEqual([4, 1]);
    expect(railSides(0b000011)).toEqual([0, 1]);
    expect(railSides(FULL_MASK)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('places arms from the middle, or from the ring round a building, to the side', () => {
    const full = sideDistance(1);
    expect(full).toBeCloseTo(Math.sqrt(3) / 2);
    const [open] = armPlacements([0], false, 0.5, 1);
    expect(open).toMatchObject({ side: 0, from: 0, length: 1 });
    const [ringed] = armPlacements([2], true, 0.5, 1);
    expect(ringed?.from).toBeCloseTo(full * 0.5);
    expect(ringed?.length).toBeCloseTo(0.5);
  });

  it('goes round a resource node or a trading post too, not only a building (render-check)', () => {
    const bare = { buildings: [], nodeResource: null, post: null };
    expect(hasMiddle(bare)).toBe(false);
    expect(hasMiddle({ ...bare, nodeResource: 'stone' })).toBe(true);
    expect(hasMiddle({ ...bare, post: { index: 0, name: 'Mossy Mailbox' } })).toBe(true);
    // An older server leaves `post` out: no post.
    expect(hasMiddle({ buildings: [], nodeResource: null })).toBe(false);
    expect(hasMiddle({ ...bare, buildings: [building('windmill')] })).toBe(true);
  });

  it('shifts wires towards a hex corner, off every rail arm line', () => {
    const shift = wireShift(0.2);
    expect(Math.hypot(shift.x, shift.z)).toBeCloseTo(0.2);
    for (let side = 0; side < 6; side++) {
      const yaw = armYaw(side);
      // Distance from the shifted post to the arm's line through the middle.
      const dx = Math.cos(yaw);
      const dz = -Math.sin(yaw);
      const off = Math.abs(shift.x * dz - shift.z * dx);
      expect(off).toBeGreaterThanOrEqual(0.099);
    }
  });

  it('keeps wire posts on their tile, and every half-wire forward and meeting its neighbour (rounds 6–7)', () => {
    const ring = 0.8;
    for (const size of [0.65, 1]) {
      const shift = wireShift(0.24 * size);
      const full = sideDistance(size);
      for (let side = 0; side < 6; side++) {
        const yaw = armYaw(side);
        const d = { x: Math.cos(yaw), z: -Math.sin(yaw) };
        const along = shift.x * d.x + shift.z * d.z;
        const meet = {
          x: d.x * full + (shift.x - along * d.x),
          z: d.z * full + (shift.z - along * d.z),
        };
        for (const ringed of [false, true]) {
          const arm = wireArm(side, shift, ringed, ring, size);
          // Always a forward half-wire (never a backwards, inside-out stub).
          expect(arm.length).toBeGreaterThanOrEqual(ringed ? 1 - ring - 1e-9 : 0.6);
          // It ends at the shared point, ringed or not, so neighbours meet.
          expect(arm.x + d.x * arm.length * full).toBeCloseTo(meet.x);
          expect(arm.z + d.z * arm.length * full).toBeCloseTo(meet.z);
          if (ringed) {
            // A ringed post stands on the ring along its arm, inside its hex.
            expect(arm.x * d.x + arm.z * d.z).toBeCloseTo(full * ring);
            expect(Math.hypot(arm.x, arm.z)).toBeLessThan(full);
          }
        }
        // The neighbour across this side agrees on the meeting point.
        const back = (side + 3) % 6;
        const other = armYaw(back);
        const e = { x: Math.cos(other), z: -Math.sin(other) };
        const alongBack = shift.x * e.x + shift.z * e.z;
        const theirs = {
          x: 2 * full * d.x + e.x * full + (shift.x - alongBack * e.x),
          z: 2 * full * d.z + e.z * full + (shift.z - alongBack * e.z),
        };
        expect(theirs.x).toBeCloseTo(meet.x);
        expect(theirs.z).toBeCloseTo(meet.z);
      }
    }
  });

  it('merges crowded ringed wire posts, and every half-wire still meets its neighbour (render-check)', () => {
    const size = 0.65;
    const ring = 0.8;
    const shift = wireShift(0.24);
    const merge = 0.3;
    const full = sideDistance(size);
    const subsets = [
      [0, 1],
      [0, 1, 2],
      [3, 4],
      [0, 1, 2, 3, 4, 5],
      [2, 5],
    ];
    for (const sides of subsets) {
      const { posts, spans } = ringedWires(sides, shift, ring, size, merge);
      // No two posts crowd each other.
      for (let a = 0; a < posts.length; a++) {
        for (let b = a + 1; b < posts.length; b++) {
          const pa = posts[a];
          const pb = posts[b];
          if (!pa || !pb) continue;
          expect(Math.hypot(pa.x - pb.x, pa.z - pb.z)).toBeGreaterThanOrEqual(merge);
        }
      }
      // Sides 0 and 1 sit 0.24 apart on their own, so they share a post.
      if (sides.includes(0) && sides.includes(1)) expect(posts.length).toBeLessThan(sides.length);
      // Every half-wire starts at a post and ends at the meeting point an unringed neighbour uses.
      expect(spans).toHaveLength(sides.length);
      sides.forEach((side, i) => {
        const span = spans[i];
        if (!span) throw new Error('no span');
        expect(posts.some((p) => p.x === span.from.x && p.z === span.from.z)).toBe(true);
        const open = wireArm(side, shift, false, ring, size);
        const yaw = armYaw(side);
        expect(span.to.x).toBeCloseTo(open.x + Math.cos(yaw) * open.length * full);
        expect(span.to.z).toBeCloseTo(open.z - Math.sin(yaw) * open.length * full);
        // Every post stays inside its hex.
        expect(Math.hypot(span.from.x, span.from.z)).toBeLessThan(full);
      });
    }
    // A lone wire: one post, no wire.
    const lone = ringedWires([], shift, ring, size, merge);
    expect(lone.posts).toHaveLength(1);
    expect(lone.spans).toEqual([]);
  });

  it('draws a lone rail by a node or post as one track right across the tile, beside it (render-check)', () => {
    const offset = LONE_RAIL_OFFSET;
    const mid = loneRingedRail(offset);
    expect(Math.hypot(mid.x, mid.z)).toBeCloseTo(offset);
    // Square to side 0's direction, so the track (along sides 0–3) passes beside the middle.
    const yaw = armYaw(0);
    expect(mid.x * Math.cos(yaw) - mid.z * Math.sin(yaw)).toBeCloseTo(0);
    // Its sleepers clear the middle (a node or post; never a building, which keeps its ring stubs).
    expect(offset - LINE_LOOK.rail.sleeper.length / 2).toBeGreaterThan(0.18);
    // And it stays inside the hex across its whole length (a pointy-top hex's side is flat out to half the corner radius).
    expect(offset).toBeLessThan(0.65 / 2);
  });

  it('merges posts that crowd each other, even across a shared side, and leaves the rest', () => {
    // Two ringed tiles' posts beside their shared side sit ~0.23 apart.
    const { at, group } = mergePosts(
      [
        { x: 0, z: 0 },
        { x: 0.23, z: 0 },
        { x: 1, z: 0 },
      ],
      0.3,
    );
    expect(at).toHaveLength(2);
    expect(group[0]).toBe(group[1]);
    expect(group[2]).not.toBe(group[0]);
    expect(at[group[0] ?? -1]?.x).toBeCloseTo(0.115);
    expect(at[group[2] ?? -1]).toEqual({ x: 1, z: 0 });
  });

  it('merges in about linear time on a big isle (rule 8: it runs on map updates)', () => {
    // 1500 posts on a grid, every other one with a crowding partner.
    const points = Array.from({ length: 1500 }, (_, i) => ({
      x: Math.floor((i % 50) / 2) * 0.8 + (i % 2) * 0.2,
      z: Math.floor(i / 50) * 0.6,
    }));
    const start = performance.now();
    const { at, group } = mergePosts(points, WIRE_MERGE);
    expect(performance.now() - start).toBeLessThan(100);
    expect(group).toHaveLength(points.length);
    expect(at.length).toBeLessThan(points.length);
  });

  it('keeps the shipped wire shift off every rail arm line by the sleepers and the cross bar', () => {
    expect(POST_RAIL_CLEAR).toBeGreaterThan(
      LINE_LOOK.rail.sleeper.length / 2 + LINE_LOOK.post.bar / 2,
    );
    for (let side = 0; side < 6; side++) {
      const yaw = armYaw(side);
      const off = Math.abs(WIRE_SHIFT.x * -Math.sin(yaw) - WIRE_SHIFT.z * Math.cos(yaw));
      expect(off).toBeGreaterThanOrEqual(POST_RAIL_CLEAR - 1e-9);
    }
  });

  /** A tile's wire posts for a mask, as the field stands them (shipped constants). */
  const postsFor = (mask: number, ringed: boolean): readonly TilePoint[] =>
    ringed
      ? ringedWires(sidesOf(mask), WIRE_SHIFT, LINE_RING, HEX_SIZE, WIRE_MERGE, POST_RAIL_CLEAR)
          .posts
      : [WIRE_SHIFT];
  const sidesOf = (mask: number) => [0, 1, 2, 3, 4, 5].filter((i) => (mask & (1 << i)) !== 0);
  /** Rail arm segments, as the field lays them from `at`. */
  const armSegments = (sides: readonly number[], ringed: boolean, at: TilePoint = { x: 0, z: 0 }) =>
    armPlacements(sides, ringed, LINE_RING, HEX_SIZE).map((arm) => {
      const d = { x: Math.cos(arm.yaw), z: -Math.sin(arm.yaw) };
      const full = sideDistance(HEX_SIZE);
      const end = arm.from + arm.length * full;
      return [
        { x: at.x + d.x * arm.from, z: at.z + d.z * arm.from },
        { x: at.x + d.x * end, z: at.z + d.z * end },
      ] as const;
    });
  const gap = (posts: readonly TilePoint[], segs: readonly (readonly [TilePoint, TilePoint])[]) =>
    Math.min(...posts.flatMap((p) => segs.map(([a, b]) => segmentDistance(p, a, b))));

  it('never stands a wire post on a rail sharing its tile (render-check round 4)', () => {
    for (const ringed of [false, true]) {
      for (let wire = 0; wire < 64; wire++) {
        for (let rail = 1; rail < 64; rail++) {
          const segs = armSegments(ringed ? sidesOf(rail) : railSides(rail), ringed);
          expect(gap(postsFor(wire, ringed), segs)).toBeGreaterThanOrEqual(POST_RAIL_CLEAR - 1e-9);
        }
        // An unringed lone rail runs straight through along sides 0–3.
        if (!ringed) {
          expect(
            gap(postsFor(wire, false), armSegments(railSides(0), false)),
          ).toBeGreaterThanOrEqual(POST_RAIL_CLEAR - 1e-9);
        }
      }
    }
  });

  it('lays a lone rail by a node clear of every wire post on its tile (render-check round 4)', () => {
    for (let wire = 0; wire < 64; wire++) {
      const posts = postsFor(wire, true);
      const track = loneRailTrack(posts, LONE_RAIL_OFFSET, POST_RAIL_CLEAR, HEX_SIZE);
      // No track beside the middle clears a crowded wire: the ring stubs stay.
      const segs = track
        ? armSegments([track.axis, track.axis + 3], false, track.mid)
        : armSegments([0, 3], true);
      expect(gap(posts, segs)).toBeGreaterThanOrEqual(POST_RAIL_CLEAR - 1e-9);
      if (track)
        expect(segmentDistance({ x: 0, z: 0 }, ...track.ends)).toBeCloseTo(LONE_RAIL_OFFSET);
    }
    // The render-check frame: a lone wire and a lone rail on a home tile with
    // a node. The rail is one track across, on the far side from the post.
    const lone = loneRailTrack(postsFor(0, true), LONE_RAIL_OFFSET, POST_RAIL_CLEAR, HEX_SIZE);
    expect(lone).not.toBeNull();
    expect(lone?.axis).toBe(0);
    expect(lone?.mid).toEqual(loneRingedRail(-LONE_RAIL_OFFSET, 0));
  });

  it("lays a lone rail clear of a ringed neighbour's wire posts too", () => {
    HEX_DIRECTIONS.forEach((dir) => {
      const c = hexToWorld(dir, HEX_SIZE);
      for (let wire = 0; wire < 64; wire++) {
        const theirs = postsFor(wire, true).map((p) => ({ x: p.x + c.x, z: p.z + c.z }));
        const posts = [...postsFor(0, true), ...theirs];
        const track = loneRailTrack(posts, LONE_RAIL_OFFSET, POST_RAIL_CLEAR, HEX_SIZE);
        const segs = track
          ? armSegments([track.axis, track.axis + 3], false, track.mid)
          : armSegments([0, 3], true);
        expect(gap(posts, segs)).toBeGreaterThanOrEqual(POST_RAIL_CLEAR - 1e-9);
      }
    });
  });

  it('stands every ringed post, cross bar and all, on its drawn tile (render-check round 4)', () => {
    // A pointy-top hex's drawn inradius; the bar may turn any way, so keep its half-length in.
    const inradius = sideDistance(HEX_SIZE) * TILE_FILL;
    const dirs = [0, 1, 2, 3, 4, 5].map((i) => armYaw(i));
    for (let wire = 0; wire < 64; wire++) {
      for (const p of postsFor(wire, true)) {
        const reach = Math.max(...dirs.map((y) => p.x * Math.cos(y) - p.z * Math.sin(y)));
        expect(reach + LINE_LOOK.post.bar / 2).toBeLessThanOrEqual(inradius);
      }
    }
  });

  it('leaves no two posts crowding once merged, even a post merged from two sides', () => {
    // A ringed tile wired on sides 0 and 1, and ringed neighbours across both
    // (review round 10: the first merge's post crowds both neighbours').
    const posts: TilePoint[] = [...postsFor(0b11, true)];
    for (const side of [0, 1]) {
      const c = hexToWorld(HEX_DIRECTIONS[side] ?? { q: 0, r: 0 }, HEX_SIZE);
      const back = (side + 3) % 6;
      for (const p of postsFor(1 << back, true)) posts.push({ x: p.x + c.x, z: p.z + c.z });
    }
    for (const merge of [WIRE_MERGE, WIRE_MERGE * 1.2]) {
      const { at } = mergePosts(posts, merge);
      for (let i = 0; i < at.length; i++) {
        for (let j = i + 1; j < at.length; j++) {
          const a = at[i];
          const b = at[j];
          if (a && b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(merge);
        }
      }
    }
  });
});
