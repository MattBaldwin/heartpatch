import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { GAME_DATA } from '@heartpatch/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { buildFence } from '../../map/fence-props.js';
import { fenceLength } from '../../map/fence-layout.js';
import { HEX_SIZE } from '../../map/map-config.js';
import { BUILDING_COLORS, LEVEL_SCALE, TILE_FOOTPRINT } from './building-config.js';
import {
  buildBuildingModel,
  footprintEdgeReach,
  footprintReach,
  levelScale,
  plainMarkers,
  WILD_HOMESTEAD,
} from './building-models.js';

const RESOURCE = GAME_DATA.buildings.filter((b) => b.kind === 'resource').map((b) => b.id);

describe('resource building models (#601 PR 7)', () => {
  const engine = new NullEngine({
    renderWidth: 390,
    renderHeight: 844,
    textureSize: 1,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  });
  afterEach(() => {
    for (const scene of [...engine.scenes]) scene.dispose();
  });

  const vertices = (scene: Scene, id: string, level: number, look: 'plain' | 'out' = 'plain') => {
    const { body, glow } = buildBuildingModel(scene, id, look, level);
    return { body: body.getTotalVertices(), glow: glow?.getTotalVertices() ?? 0, mesh: body };
  };

  it('gives LEVEL_SCALE a fourth step, each taller than the last', () => {
    expect(LEVEL_SCALE).toHaveLength(4);
    expect(levelScale(4).up).toBeGreaterThan(levelScale(3).up);
    expect(levelScale(9)).toEqual(levelScale(4));
  });

  it('has its own model for each of the seven, not the plain marker', () => {
    const scene = new Scene(engine);
    const marker = vertices(scene, 'no-such-building', 1).body;
    expect(RESOURCE).toHaveLength(7);
    for (const id of RESOURCE) expect(vertices(scene, id, 1).body, id).toBeGreaterThan(marker);
  });

  it('adds detail at every level, L1 to L4, and stands taller', () => {
    const scene = new Scene(engine);
    for (const id of RESOURCE) {
      const sizes = [1, 2, 3, 4].map((l) => {
        const v = vertices(scene, id, l);
        return { parts: v.body + v.glow, height: v.mesh.getBoundingInfo().boundingBox.maximum.y };
      });
      for (let i = 1; i < sizes.length; i++) {
        expect(sizes[i]?.parts, `${id} L${String(i + 1)}`).toBeGreaterThan(
          sizes[i - 1]?.parts ?? 0,
        );
        expect(sizes[i]?.height, `${id} L${String(i + 1)}`).toBeGreaterThan(
          sizes[i - 1]?.height ?? 0,
        );
      }
    }
  });

  it('glows while it works and goes dark while it naps', () => {
    const scene = new Scene(engine);
    for (const id of RESOURCE) {
      expect(vertices(scene, id, 1, 'plain').glow, id).toBeGreaterThan(0);
      expect(vertices(scene, id, 1, 'out').glow, id).toBe(0);
    }
  });

  it('draws the Warehouse (PR 9) as its own toy that glows awake and goes dark asleep', () => {
    const scene = new Scene(engine);
    const marker = vertices(scene, 'no-such-building', 1).body;
    expect(vertices(scene, 'warehouse', 1).body).toBeGreaterThan(marker);
    expect(vertices(scene, 'warehouse', 1, 'plain').glow).toBeGreaterThan(0);
    expect(vertices(scene, 'warehouse', 1, 'out').glow).toBe(0);
    const before = scene.meshes.length;
    buildBuildingModel(scene, 'warehouse', 'plain', 1);
    expect(scene.meshes.length - before).toBeLessThanOrEqual(2);
  });

  it('is one body mesh and at most one glow mesh, so a kind is one or two draw calls', () => {
    const scene = new Scene(engine);
    const before = scene.meshes.length;
    buildBuildingModel(scene, 'greenhouse', 'plain', 4);
    expect(scene.meshes.length - before).toBeLessThanOrEqual(2);
  });
});

describe('Wild Isle travel models (#621 W1-6)', () => {
  const engine = new NullEngine({
    renderWidth: 390,
    renderHeight: 844,
    textureSize: 1,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  });
  afterEach(() => {
    for (const scene of [...engine.scenes]) scene.dispose();
  });

  it('builds a bridge that lies along +x and a dock with a lamp, not the plain box', () => {
    const scene = new Scene(engine);
    const plain = buildBuildingModel(scene, 'mystery', 'plain', 1).body;
    const bridge = buildBuildingModel(scene, 'bridge', 'plain', 1);
    const dock = buildBuildingModel(scene, 'ferry-dock', 'plain', 1);
    expect(bridge.body.getTotalVertices()).toBeGreaterThan(plain.getTotalVertices());
    expect(dock.body.getTotalVertices()).toBeGreaterThan(plain.getTotalVertices());
    // The lamps glow.
    expect(bridge.glow).not.toBeNull();
    expect(dock.glow).not.toBeNull();
    // Longer than wide, so the map can turn it bank to bank.
    const size = bridge.body.getBoundingInfo().boundingBox.extendSize;
    expect(size.x).toBeGreaterThan(size.z * 2);
  });
});

describe('Wild Isle works models (#621 W1-10)', () => {
  const engine = new NullEngine({
    renderWidth: 390,
    renderHeight: 844,
    textureSize: 1,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  });
  afterEach(() => {
    for (const scene of [...engine.scenes]) scene.dispose();
  });

  /** Every Wild Isle building that stands on a homestead spot (bridges sit on rivers). */
  const WILD = GAME_DATA.buildings
    .filter(
      (b) => b.patchTypes?.includes('wild-isle') && b.id !== 'bridge' && b.id !== 'ferry-dock',
    )
    .map((b) => b.id);
  const WORKS = GAME_DATA.buildings
    .filter((b) => b.kind === 'works' && b.patchTypes?.includes('wild-isle'))
    .map((b) => b.id);
  /** TUNE: about the Greenhouse's; a homestead shows a handful at once. */
  const TRIANGLE_CAP = 6000;

  const triangles = (m: { body: Mesh; glow: Mesh | null }) =>
    (m.body.getTotalIndices() + (m.glow?.getTotalIndices() ?? 0)) / 3;

  it('has its own model for each, not the plain marker', () => {
    const scene = new Scene(engine);
    const marker = buildBuildingModel(
      scene,
      'no-such-building',
      'plain',
      1,
    ).body.getTotalVertices();
    expect(WILD).toHaveLength(11);
    for (const id of WILD) {
      expect(buildBuildingModel(scene, id, 'plain', 1).body.getTotalVertices(), id).toBeGreaterThan(
        marker,
      );
    }
  });

  it('gives every one its own shape (no two the same size and part count)', () => {
    const scene = new Scene(engine);
    const shapes = new Map<string, string>();
    for (const id of [...WILD, 'water-well']) {
      const { body } = buildBuildingModel(scene, id, 'plain', 1);
      const e = body.getBoundingInfo().boundingBox.extendSize;
      const shape = [body.getTotalVertices(), e.x, e.y, e.z].map((n) => n.toFixed(2)).join(',');
      expect(shapes.get(shape), `${id} looks like ${shapes.get(shape) ?? ''}`).toBeUndefined();
      shapes.set(shape, id);
    }
  });

  it('adds detail at every level of a works, L1 to L4, and stands taller', () => {
    const scene = new Scene(engine);
    expect(WORKS).toHaveLength(6);
    for (const id of WORKS) {
      let last = { parts: 0, height: 0 };
      for (const l of [1, 2, 3, 4]) {
        const m = buildBuildingModel(scene, id, 'plain', l);
        const now = {
          parts: m.body.getTotalVertices() + (m.glow?.getTotalVertices() ?? 0),
          height: m.body.getBoundingInfo().boundingBox.maximum.y,
        };
        expect(now.parts, `${id} L${String(l)}`).toBeGreaterThan(last.parts);
        expect(now.height, `${id} L${String(l)}`).toBeGreaterThan(last.height);
        last = now;
      }
    }
  });

  it('lights its lamp while it works and goes dark while it naps', () => {
    const scene = new Scene(engine);
    for (const id of WILD.filter((i) => i !== 'canal' && i !== 'levee')) {
      expect(buildBuildingModel(scene, id, 'plain', 1).glow, id).not.toBeNull();
      // A napping works' only glow is its lilac "z z"; the rest go fully dark.
      const out = buildBuildingModel(scene, id, 'out', 1).glow;
      if (!WORKS.includes(id)) {
        expect(out, id).toBeNull();
        continue;
      }
      const colors = out?.getVerticesData(VertexBuffer.ColorKind) ?? [];
      const z = Color3.FromHexString(BUILDING_COLORS.napZ).toLinearSpace();
      expect(colors.length, id).toBeGreaterThan(0);
      for (let i = 0; i < colors.length; i += 4) {
        expect(colors[i], id).toBeCloseTo(z.r, 4);
        expect(colors[i + 2], id).toBeCloseTo(z.b, 4);
      }
    }
  });

  it('dims a napping works and floats its "z z" above its top, at every level', () => {
    const scene = new Scene(engine);
    for (const id of WORKS) {
      for (const l of [1, 4]) {
        const awake = buildBuildingModel(scene, id, 'plain', l).body;
        const { body, glow } = buildBuildingModel(scene, id, 'out', l);
        const brightness = (m: Mesh) => {
          const c = m.getVerticesData(VertexBuffer.ColorKind) ?? [];
          let sum = 0;
          for (let i = 0; i < c.length; i += 4)
            sum += (c[i] ?? 0) + (c[i + 1] ?? 0) + (c[i + 2] ?? 0);
          return sum / Math.max(1, c.length / 4);
        };
        expect(brightness(body), `${id} L${String(l)}`).toBeLessThan(brightness(awake) * 0.9);
        const top = body.getBoundingInfo().boundingBox.maximum.y;
        expect(glow?.getBoundingInfo().boundingBox.minimum.y ?? 0, id).toBeGreaterThan(top);
      }
    }
  });

  it('fills its tile like the buildings already in the game (owner 2026-10-26)', () => {
    const scene = new Scene(engine);
    const reach = (id: string, level: number) =>
      footprintReach(buildBuildingModel(scene, id, 'plain', level).body);
    const kinds = ['habitat', 'training-grounds', 'factory', 'resource', 'warehouse'];
    const existing = GAME_DATA.buildings.filter((b) => kinds.includes(b.kind)).map((b) => b.id);
    expect([...WILD_HOMESTEAD].sort()).toEqual([...WILD].sort());
    for (const level of [1, 4]) {
      const band = existing.map((id) => reach(id, level));
      const [low, high] = [Math.min(...band), Math.max(...band)];
      if (level === 1) {
        // The target sits inside the band the existing buildings span.
        expect(TILE_FOOTPRINT.min).toBeGreaterThanOrEqual(low);
        expect(TILE_FOOTPRINT.max).toBeLessThanOrEqual(high);
      } else {
        expect(TILE_FOOTPRINT.maxTop).toBeLessThanOrEqual(high);
      }
      for (const id of WILD) {
        const r = reach(id, level);
        expect(r, `${id} L${String(level)}`).toBeGreaterThanOrEqual(
          level === 1 ? TILE_FOOTPRINT.min - 0.005 : low,
        );
        expect(r, `${id} L${String(level)}`).toBeLessThanOrEqual(
          level === 1 ? TILE_FOOTPRINT.max + 0.005 : Math.min(high, TILE_FOOTPRINT.maxTop + 0.005),
        );
      }
    }
  });

  it('keeps every part inside its tile at levels 3 and 4 (supervisor, v4 screens)', () => {
    // The River Well's L4 tower once stood on the next tile east: its plain
    // reach was inside the corners, but past the flat edge.
    const scene = new Scene(engine);
    const inner = (0.95 * Math.cos(Math.PI / 6)) / 1.15;
    expect(TILE_FOOTPRINT.edge).toBeLessThanOrEqual(inner);
    for (const id of WILD) {
      for (const level of [3, 4]) {
        // Every mesh, flat ground pieces and glowing parts included.
        const { body, glow } = buildBuildingModel(scene, id, 'plain', level);
        for (const mesh of glow ? [body, glow] : [body]) {
          expect(footprintEdgeReach(mesh), `${id} L${String(level)}`).toBeLessThanOrEqual(
            TILE_FOOTPRINT.edge + 1e-6,
          );
        }
      }
    }
  });

  it('stays one or two meshes and under the triangle cap at its biggest', () => {
    // Level 4 for the works; one-level buildings (the Seawall, the Canal…) add no
    // detail past L1, so their count is the same.
    const scene = new Scene(engine);
    for (const id of WILD) {
      const before = scene.meshes.length;
      const m = buildBuildingModel(scene, id, 'plain', 4);
      expect(scene.meshes.length - before, id).toBeLessThanOrEqual(2);
      expect(triangles(m), id).toBeLessThanOrEqual(TRIANGLE_CAP);
    }
  });
});

describe('every building has a model (#715)', () => {
  const engine = new NullEngine({
    renderWidth: 390,
    renderHeight: 844,
    textureSize: 1,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  });
  afterEach(() => {
    for (const scene of [...engine.scenes]) scene.dispose();
  });

  it('counts an unknown id as the plain marker', () => {
    buildBuildingModel(new Scene(engine), 'no-such-building', 'plain', 1);
    expect(plainMarkers.has('no-such-building')).toBe(true);
  });

  it('gives every building in BUILDINGS its own model, not the plain marker', () => {
    const scene = new Scene(engine);
    for (const b of GAME_DATA.buildings) {
      // Clockwork Isle rows (#874 C0) get their models with lane C5 (mockup
      // M3); C5 takes this skip out.
      if (b.patchTypes?.includes('clockwork-isle')) continue;
      const { body, glow } = buildBuildingModel(scene, b.id, 'plain', 1);
      body.dispose();
      glow?.dispose();
      expect(plainMarkers.has(b.id), b.id).toBe(false);
    }
  });

  it("draws each fence as the map's own segment, at every level", () => {
    const scene = new Scene(engine);
    const fences = GAME_DATA.buildings.filter((b) => b.kind === 'fence').map((b) => b.id);
    expect(fences).toHaveLength(8);
    for (const id of fences) {
      for (const level of [1, 2, 3]) {
        const { body, glow } = buildBuildingModel(scene, id, 'plain', level);
        const map = buildFence(scene, id, level, fenceLength(HEX_SIZE));
        expect(body.getTotalVertices(), `${id} L${String(level)}`).toBe(map.getTotalVertices());
        // The same size too: no extra level scale on top of the fence's own.
        const size = (m: Mesh) => m.getBoundingInfo().boundingBox.extendSize;
        expect(size(body).y, `${id} L${String(level)} height`).toBeCloseTo(size(map).y, 5);
        expect(size(body).x, `${id} L${String(level)} length`).toBeCloseTo(size(map).x, 5);
        expect(glow, id).toBeNull();
      }
    }
  });
});

describe('Clockwork Isle machine models (#874 C5a)', () => {
  const engine = new NullEngine({
    renderWidth: 390,
    renderHeight: 844,
    textureSize: 1,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  });
  afterEach(() => {
    for (const scene of [...engine.scenes]) scene.dispose();
  });

  /** TUNE: a machine is a vinyl toy, not a diorama (mobile budget, CLAUDE.md rule 8). */
  const TRIANGLE_CAP = 3000;
  const IDS = [
    'windmill',
    'sorter',
    'rail-depot',
    'research-bench',
    'clockwork-beacon',
    'gift-wrapper',
  ];
  const MACHINES = GAME_DATA.buildings.filter((b) => IDS.includes(b.id));
  const looks = ['plain', 'out', 'unpowered'] as const;
  const triangles = (m: { body: Mesh; glow: Mesh | null }) =>
    (m.body.getTotalIndices() + (m.glow?.getTotalIndices() ?? 0)) / 3;

  it('covers every building only a Clockwork Isle has', () => {
    const only = GAME_DATA.buildings
      .filter((b) => b.patchTypes?.length === 1 && b.patchTypes[0] === 'clockwork-isle')
      .map((b) => b.id);
    expect(MACHINES.map((b) => b.id).sort((a, b) => (a < b ? -1 : 1))).toEqual(
      only.sort((a, b) => (a < b ? -1 : 1)),
    );
  });

  it('has a model of its own for every Clockwork building, at every level and look', () => {
    const scene = new Scene(engine);
    for (const b of MACHINES) {
      for (let level = 1; level <= b.levels.length; level++) {
        for (const look of looks) {
          buildBuildingModel(scene, b.id, look, level);
        }
      }
    }
    expect([...plainMarkers].filter((id) => MACHINES.some((b) => b.id === id))).toEqual([]);
  });

  it('keeps each look under the triangle cap and to one body and one glow mesh', () => {
    const scene = new Scene(engine);
    for (const b of MACHINES) {
      for (let level = 1; level <= b.levels.length; level++) {
        for (const look of looks) {
          const before = scene.meshes.length;
          const model = buildBuildingModel(scene, b.id, look, level);
          expect(triangles(model), `${b.id} L${String(level)} ${look}`).toBeLessThanOrEqual(
            TRIANGLE_CAP,
          );
          expect(scene.meshes.length - before).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it('stands Sorter, Depot and Bench squat, Windmills and the Beacon tall', () => {
    const scene = new Scene(engine);
    const height = (id: string, level = 1) =>
      buildBuildingModel(scene, id, 'plain', level).body.getBoundingInfo().boundingBox.maximum.y;
    for (const squat of ['sorter', 'rail-depot', 'research-bench', 'gift-wrapper']) {
      expect(height(squat), squat).toBeLessThan(1.05);
    }
    expect(height('windmill')).toBeGreaterThan(2.4);
    expect(height('windmill', 2)).toBeGreaterThan(height('windmill', 1));
    expect(height('clockwork-beacon')).toBeGreaterThan(2.4);
    // The skyline (#874 C5c, mockup M3): windmills about 3x the Sorter, the Beacon a slim tall lattice.
    expect(height('windmill')).toBeGreaterThan(height('sorter') * 2.6);
    expect(height('windmill', 2)).toBeGreaterThan(height('sorter') * 3.3);
    expect(height('clockwork-beacon')).toBeGreaterThan(height('sorter') * 2.7);
  });

  it('sits centred on its tile, inside the tile', () => {
    const scene = new Scene(engine);
    for (const b of MACHINES) {
      const { body } = buildBuildingModel(scene, b.id, 'plain', 1);
      // The Depot's cart and rail stub run out to one side; everything stays on the tile.
      expect(footprintReach(body), b.id).toBeLessThan(0.7);
      expect(footprintEdgeReach(body), b.id).toBeLessThan(TILE_FOOTPRINT.edge + 0.05);
    }
  });

  it('centres every machine on its tile: the body box is centred on the origin in x and z', () => {
    const scene = new Scene(engine);
    for (const b of MACHINES) {
      for (const look of looks) {
        const { body, glow } = buildBuildingModel(scene, b.id, look, 1);
        let [lo, hi, near, far] = [Infinity, -Infinity, Infinity, -Infinity];
        for (const mesh of [body, glow]) {
          if (!mesh) continue;
          mesh.refreshBoundingInfo();
          const box = mesh.getBoundingInfo().boundingBox;
          lo = Math.min(lo, box.minimum.x);
          hi = Math.max(hi, box.maximum.x);
          near = Math.min(near, box.minimum.z);
          far = Math.max(far, box.maximum.z);
        }
        // The Windmill's hub stands out in front of its tower (-z), and sails hang on it.
        const zSlack = b.id === 'windmill' ? 0.16 : 0.05;
        expect(Math.abs((lo + hi) / 2), `${b.id} ${look} x`).toBeLessThan(0.05);
        expect(Math.abs((near + far) / 2), `${b.id} ${look} z`).toBeLessThan(zSlack);
      }
    }
  });

  it('shows working, resting and needs-power as three different looks', () => {
    const scene = new Scene(engine);
    for (const id of ['windmill', 'sorter', 'gift-wrapper', 'clockwork-beacon']) {
      const colours = looks.map((look) => {
        const { body, glow } = buildBuildingModel(scene, id, look, 1);
        const sum = (m: Mesh | null) =>
          [...(m?.getVerticesData(VertexBuffer.ColorKind) ?? [])].reduce((a, v) => a + v, 0);
        return `${sum(body).toFixed(2)}/${String(glow?.getTotalVertices() ?? 0)}`;
      });
      expect(new Set(colours).size, id).toBe(3);
    }
  });

  it('floats a gold bolt over a machine with no power, in the body (no glow mesh to pay for)', () => {
    const scene = new Scene(engine);
    const c = Color3.FromHexString(BUILDING_COLORS.cwBolt).toLinearSpace();
    const gold = (m: Mesh | null) =>
      (m?.getVerticesData(VertexBuffer.ColorKind) ?? []).some(
        (v, i, all) =>
          i % 4 === 0 &&
          Math.abs(v - c.r) < 1e-4 &&
          Math.abs((all[i + 1] ?? 0) - c.g) < 1e-4 &&
          Math.abs((all[i + 2] ?? 0) - c.b) < 1e-4,
      );
    for (const id of ['sorter', 'clockwork-beacon', 'gift-wrapper']) {
      expect(gold(buildBuildingModel(scene, id, 'unpowered', 1).body), id).toBe(true);
      expect(gold(buildBuildingModel(scene, id, 'plain', 1).body), `${id} working`).toBe(false);
    }
  });

  it('keeps the Windmill body free of sails: the BladeField turns them', () => {
    const scene = new Scene(engine);
    const l1 = buildBuildingModel(scene, 'windmill', 'plain', 1).body;
    const reach = footprintReach(l1);
    // Sails would stretch it well past the tower's own base.
    expect(reach).toBeLessThan(0.45);
  });

  it('lights the windows and lamps of a working machine only, in model space', () => {
    const scene = new Scene(engine);
    const working = (id: string) => buildBuildingModel(scene, id, 'plain', 1).lights;
    for (const id of ['windmill', 'sorter', 'rail-depot', 'research-bench', 'gift-wrapper']) {
      const working = buildBuildingModel(scene, id, 'plain', 1);
      expect(working.lights.length, id).toBeGreaterThan(0);
      const { body } = working;
      body.refreshBoundingInfo();
      const box = body.getBoundingInfo().boundingBox;
      for (const l of working.lights) {
        expect(l.w).toBeGreaterThan(0);
        expect(l.y, id).toBeGreaterThan(0);
        expect(l.y, id).toBeLessThan(box.maximum.y);
        expect(Math.abs(l.x), id).toBeLessThan(0.8);
      }
      for (const look of ['out', 'unpowered'] as const) {
        expect(buildBuildingModel(scene, id, look, 1).lights, `${id} ${look}`).toEqual([]);
      }
    }
    // The Beacon's lantern is a light in the shared mesh, lit by day too, so it has no glow mesh of its own.
    const beacon = buildBuildingModel(scene, 'clockwork-beacon', 'plain', 1);
    expect(beacon.glow).toBeNull();
    expect(beacon.lights.filter((l) => l.always)).toHaveLength(1);
    expect(working('windmill').filter((l) => l.always)).toEqual([]);
    expect(buildBuildingModel(scene, 'hearthfire', 'lit', 1).lights).toEqual([]);
  });

  it('keeps the lights where the model is: scaled with it and a level taller', () => {
    const scene = new Scene(engine);
    const one = buildBuildingModel(scene, 'windmill', 'plain', 1).lights;
    const two = buildBuildingModel(scene, 'windmill', 'plain', 2).lights;
    expect(two).toHaveLength(one.length);
    expect(two[0]?.y ?? 0).toBeGreaterThan(one[0]?.y ?? 0);
  });
});
