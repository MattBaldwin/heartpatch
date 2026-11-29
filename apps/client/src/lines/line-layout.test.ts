import {
  hexKey,
  hexNeighbors,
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
  wireShift,
} from './line-layout.js';
import { armYaw } from '../roads/road-layout.js';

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
});
