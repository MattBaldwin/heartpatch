import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { hexKey, hexNeighbors, hexToWorld, worldToHex, type MapView } from '@heartpatch/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BORDER,
  CHRISTMAS,
  HEX_SIZE,
  MAP_DETAIL,
  OCEAN,
  PLAYER_COLORS,
  type PropKind,
} from './map-config.js';
import { findHomeBases } from './map-layout.js';
import {
  buildProp,
  homeNodeShown,
  LAND_NODES,
  MapScene,
  tileScreenRectOf,
  type MapSceneOptions,
} from './map-scene.js';
import { testPatch, testView, testWildIsle, userId, withPatchTree } from './test-view.js';
import { CAMERA } from '../engine/config.js';
import { burstMesh } from './tree-field.js';
import { wildMarkers } from './wild-markers.js';

describe('MapScene', () => {
  const engine = new NullEngine({
    renderWidth: 400,
    renderHeight: 800,
    textureSize: 1,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  });
  afterEach(() => {
    for (const scene of [...engine.scenes]) scene.dispose();
  });

  function build(view: MapView = testView(1), options: MapSceneOptions = {}) {
    const scene = new Scene(engine);
    const map = new MapScene(scene, view, options);
    const mesh = (name: string) => scene.getMeshByName(name) as Mesh | null;
    const instances = (name: string) => {
      const m = mesh(name);
      return m?.isEnabled() ? m.thinInstanceCount : 0;
    };
    return { scene, map, mesh, instances };
  }

  it('draws every tile with one instanced mesh per terrain look', () => {
    const { scene, map } = build();
    // At either detail (#318); the other level's meshes are switched off.
    const tileMeshes = scene.meshes.filter(
      (m) => m.name.startsWith('tiles-') && m.isEnabled(),
    ) as Mesh[];
    expect(map.stats.tiles).toBe(469);
    expect(tileMeshes).toHaveLength(map.stats.tileMeshes);
    // 9 terrains (trading posts too, #269) plus home tiles, however many tiles there are.
    expect(tileMeshes.length).toBeLessThanOrEqual(10);
    expect(scene.getMeshByName('tiles-trading-post')).toBeTruthy();
    expect(tileMeshes.reduce((n, m) => n + m.thinInstanceCount, 0)).toBe(469);
    expect(scene.getMeshByName('tiles-home')).toBeTruthy();
  });

  it("draws cleared land (#242) in the meadow's tile mesh, in its own colour, with no draw call of its own", () => {
    const plain = build(testPatch());
    const before = plain.map.stats.tileMeshes;
    // No Hollowed villages (#306): their grey is cool, not sandy, but tells nothing here.
    const view = { ...testPatch(), communities: [] };
    const cleared = view.tiles
      .filter((t) => t.homeSlot === null && t.terrain === 'forest')
      .slice(0, 3);
    const tiles = view.tiles.map((t) =>
      cleared.includes(t) ? { ...t, terrain: 'clearing', nodeResource: null } : t,
    );
    // Tile colours live in the 'color' instance buffer, filled after it's set.
    const setBuffer = vi.spyOn(Mesh.prototype, 'thinInstanceSetBuffer');
    const { scene, map } = build({ ...view, tiles });
    const buffers = new Map<string, Float32Array>();
    setBuffer.mock.calls.forEach(([kind, data], i) => {
      const mesh = setBuffer.mock.contexts[i] as Mesh;
      if (kind === 'color' && data) buffers.set(mesh.name, data);
    });
    setBuffer.mockRestore();
    expect(map.stats.tileMeshes).toBe(before);
    expect(scene.getMeshByName('tiles-clearing')).toBeNull();
    const meadow = scene.getMeshByName('tiles-meadow') as Mesh;
    const meadows = tiles.filter((t) => t.homeSlot === null && t.terrain === 'meadow').length;
    expect(meadow.thinInstanceCount).toBe(meadows + cleared.length);
    // Sandy, not meadow green: the red channel outweighs the green one.
    const colors = buffers.get('tiles-meadow');
    expect(colors).toBeTruthy();
    const sandy = Array.from({ length: meadow.thinInstanceCount }, (_, i) => i).filter(
      (i) => (colors?.[i * 4] ?? 0) > (colors?.[i * 4 + 1] ?? 0),
    );
    expect(sandy).toHaveLength(cleared.length);
  });

  it('draws every wild-squishy tuft from one instanced mesh, swaying on the terrain clock (#209)', () => {
    const view = testView(1);
    const { scene, map, mesh, instances } = build(view);
    expect(instances('wild-tuft')).toBe(0);
    expect(mesh('wild-tuft')?.isEnabled()).toBe(false);
    const tiles = new Map(view.tiles.map((t) => [`${String(t.q)},${String(t.r)}`, t]));
    const hints = view.tiles.slice(0, 12).map(({ q, r }) => ({ q, r }));
    const before = scene.meshes.length;

    map.setWild(wildMarkers(hints, (key) => tiles.get(key)));
    expect(instances('wild-tuft')).toBe(12);
    expect(map.stats.wildMarkers).toBe(12);
    expect(scene.meshes.length).toBe(before);
    // Each tuft sways in the map's breeze: the terrain plugin's sway turns on
    // for a mesh with per-instance `terrainAmbient` (terrain-plugin.ts).
    expect(mesh('wild-tuft')!.isVerticesDataPresent('terrainAmbient')).toBe(true);

    // Fewer, then none: same mesh, nothing left over.
    map.setWild(wildMarkers(hints.slice(0, 3), (key) => tiles.get(key)));
    expect(instances('wild-tuft')).toBe(3);
    map.setWild([]);
    expect(instances('wild-tuft')).toBe(0);
    expect(map.stats.wildMarkers).toBe(0);
    expect(scene.meshes.length).toBe(before);
  });

  it("glows a porch lantern by a lit patch-mate's Heart Seed from the lantern's own mesh (#515)", () => {
    const { scene, map, instances } = build(testView(3));
    const before = map.stats;
    expect(before.porchLanterns).toBe(0);

    map.setPorchLanterns(new Set([userId(2)]));
    expect(map.stats.porchLanterns).toBe(1);
    // Not one of the view's buildings, nor a fire that keeps land safe.
    expect(map.stats.buildings).toBe(before.buildings);
    expect(map.stats.litFires).toBe(before.litFires);
    expect(instances('building-fire-pool')).toBe(before.litFires + 1);
    const meshes = scene.meshes.length;

    // A second lit home is one more instance of the same meshes.
    map.setPorchLanterns(new Set([userId(2), userId(3)]));
    expect(map.stats.porchLanterns).toBe(2);
    expect(instances('building-fire-pool')).toBe(before.litFires + 2);
    expect(scene.meshes.length).toBe(meshes);

    // A redraw from a newer view keeps them; someone with no home gets none.
    map.update(testView(3));
    expect(map.stats.porchLanterns).toBe(2);
    map.setPorchLanterns(new Set([userId(9)]));
    expect(map.stats.porchLanterns).toBe(0);
    expect(instances('building-fire-pool')).toBe(before.litFires);
  });

  it('keeps the whole map to a few dozen meshes (draw calls)', () => {
    // About 30 before the terrain visual pass; its props, motes and backdrop
    // add one each per kind, however many tiles.
    for (const halloween of [false, true]) {
      const { scene } = build(testView(4), { halloween });
      // Trading posts (#269) add two: their tile look and the hut.
      expect(scene.meshes.filter((m) => m.isEnabled()).length).toBeLessThan(57);
    }
  });

  it('draws a won village as a second home with no new mesh or material (#306 PR 3)', () => {
    const view = testView(1);
    const [village, ...rest] = view.communities ?? [];
    if (!village) throw new Error('no village');
    const { scene, map, instances } = build(view);
    const enabled = () => scene.meshes.filter((m) => m.isEnabled()).length;
    const before = {
      meshes: scene.meshes.length,
      materials: scene.materials.length,
      enabled: enabled(),
      seeds: instances('heart-seed'),
      homeTiles: instances('tiles-home'),
      grey: map.stats.hollowedTiles,
    };
    const ring = new Set([village.square, ...hexNeighbors(village.square)].map(hexKey));
    map.update({
      ...view,
      tiles: view.tiles.map((t) =>
        ring.has(hexKey(t)) && t.homeSlot === null
          ? { ...t, ownerUserId: userId(1), homeSlot: 0, communityId: village.id }
          : t,
      ),
      communities: [{ ...village, ownerUserId: userId(1), named: false }, ...rest],
    });
    // Its own Heart Seed is one more instance of the seed mesh; the ring
    // moves into the home tile mesh (instance data of meshes already built).
    expect(instances('heart-seed')).toBe(before.seeds + 1);
    // The ring's new home tiles join the home tile mesh, as instances.
    expect(instances('tiles-home')).toBe(before.homeTiles + ring.size);
    expect(map.stats.hollowedTiles).toBe(before.grey - village.tiles.length);
    expect(scene.meshes.length).toBe(before.meshes);
    expect(scene.materials.length).toBe(before.materials);
    expect(enabled()).toBe(before.enabled);
  });

  it('draws a ring back as plain land when its winner leaves (#306 PR 3)', () => {
    const view = testView(1);
    const [village, ...rest] = view.communities ?? [];
    if (!village) throw new Error('no village');
    const { scene, map } = build(view);
    const before = {
      muted: map.stats.mutedTiles,
      grey: map.stats.hollowedTiles,
      meshes: scene.meshes.length,
    };
    const ring = new Set([village.square, ...hexNeighbors(village.square)].map(hexKey));
    const won: MapView = {
      ...view,
      tiles: view.tiles.map((t) =>
        ring.has(hexKey(t)) && t.homeSlot === null
          ? { ...t, ownerUserId: userId(1), homeSlot: 0, communityId: village.id }
          : t,
      ),
      communities: [{ ...village, ownerUserId: userId(1), named: false }, ...rest],
    };
    map.update(won);
    expect(map.stats.mutedTiles).toBeLessThan(before.muted);
    // The winner left: the ring is wild land again (the village stays, restored).
    map.update({
      ...view,
      communities: [
        { ...village, restored: village.tiles.length, restoredTiles: village.tiles },
        ...rest,
      ],
    });
    expect(map.stats.mutedTiles).toBe(before.muted);
    expect(scene.meshes.length).toBe(before.meshes);
    // Won back: home again, with no new instance.
    map.update(won);
    expect(map.stats.mutedTiles).toBeLessThan(before.muted);
    expect(before.grey).toBeGreaterThan(0);
  });

  it('keeps the triangles drawn near what the map drew before its dressing', () => {
    // About 570k on this 4-player map before the terrain visual pass; small
    // parts use few segments so twice the props cost about a fifth more.
    for (const halloween of [false, true]) {
      const { scene } = build(testView(4), { halloween });
      let triangles = 0;
      for (const m of scene.meshes as Mesh[]) {
        if (!m.isEnabled()) continue;
        triangles += (m.getTotalIndices() / 3) * (m.hasThinInstances ? m.thinInstanceCount : 1);
      }
      expect(triangles).toBeLessThan(720_000);
    }
  });

  it('draws six Keepers apart, and every open home as one dashed outline (#318)', () => {
    const { scene, map } = build(testView(5, 'six-seats', 6));
    expect(map.stats.tiles).toBe(817);
    expect(map.stats).toMatchObject({ homes: 6, claimedHomes: 5, borderMeshes: 5 });
    // Each Keeper's own colour, line and icon: none repeats on a 6-seat patch.
    const looks = [0, 1, 2, 3, 4, 5].map(
      (slot) => `${PLAYER_COLORS[slot]!}/${BORDER.lines[slot]!}/${BORDER.icons[slot]!}`,
    );
    expect(new Set(looks).size).toBe(6);
    // The open home: one mesh for its 7 tiles, never a Keeper's.
    expect(map.stats.openHomeTiles).toBe(7);
    expect(scene.getMeshByName('border-open')?.isEnabled()).toBe(true);
    // A sixth Keeper joins: the outline goes, their own border comes.
    const view = testView(6, 'six-seats', 6);
    map.update(view);
    expect(map.stats).toMatchObject({ claimedHomes: 6, borderMeshes: 6, openHomeTiles: 0 });
    expect(scene.getMeshByName('border-open')?.isEnabled()).toBe(false);
  });

  it('swaps to low-detail tiles and props when zoomed out, with the same draw calls (#318)', () => {
    const { scene, map } = build(testView(4));
    const camera = new TargetCamera('cam', new Vector3(0, 17, -10), scene);
    camera.setTarget(Vector3.Zero());
    scene.activeCamera = camera;
    // The map camera is made after the map and moves in its own
    // before-render step, so the map sees each frame's height only then.
    let height = 17;
    scene.onBeforeRenderObservable.add(() => {
      camera.position.y = height;
    });
    const drawn = () => {
      const active = scene.getActiveMeshes();
      return Array.from({ length: active.length }, (_, i) => active.data[i]!) as Mesh[];
    };
    const names = () => new Set(drawn().map((m) => m.name));
    const triangles = () =>
      drawn().reduce(
        (n, m) => n + (m.getTotalIndices() / 3) * (m.hasThinInstances ? m.thinInstanceCount : 1),
        0,
      );
    /** One drawn frame at `to`: a single pinch or wheel step that then stops. */
    const frameAt = (to: number) => {
      height = to;
      scene.render();
      return map.stats.detail;
    };
    expect(map.stats.detail).toBe('near');
    expect(frameAt(17)).toBe('near');
    const near = { meshes: drawn().length, triangles: triangles() };
    expect(names()).toContain('prop-shadows');
    expect(map.stats.activeTriangles).toBe(Math.round(near.triangles));

    // One frame straight out: that very frame draws low detail, mesh for
    // mesh, without the speck-sized contact shadows, at about half the triangles.
    expect(frameAt(32)).toBe('far');
    expect(names()).toContain('tiles-meadow-far');
    expect(names()).not.toContain('tiles-meadow');
    expect(names()).not.toContain('prop-shadows');
    expect(drawn()).toHaveLength(near.meshes - 1);
    expect(triangles()).toBeLessThan(near.triangles * 0.6);
    expect(map.stats.props).toBeGreaterThan(1000); // the same props, drawn simpler

    // One frame straight back in draws full detail again.
    expect(frameAt(17)).toBe('near');
    expect(names()).toContain('tiles-meadow');
    expect(names()).not.toContain('tiles-meadow-far');
    expect(names()).toContain('prop-shadows');

    // A pinch hovering near the switch doesn't flicker it.
    const { farHeight, hysteresis } = MAP_DETAIL;
    expect(frameAt(farHeight + hysteresis + 0.5)).toBe('far');
    expect(frameAt(farHeight - 1)).toBe('far');
    expect(frameAt(farHeight - hysteresis - 0.5)).toBe('near');
    expect(frameAt(farHeight + 1)).toBe('near');
  });

  it('mutes both detail levels together when land changes hands (#318)', () => {
    const view = testView(1);
    const { scene, map } = build(view);
    // A wild meadow tile with props on it: claiming it un-mutes its tile and props.
    const tile = view.tiles.find(
      (t) => t.ownerUserId === null && t.homeSlot === null && t.terrain === 'meadow',
    )!;
    const uploads = new Map<string, string[]>();
    for (const m of scene.meshes as Mesh[]) {
      vi.spyOn(m, 'thinInstanceBufferUpdated').mockImplementation((kind: string) => {
        uploads.set(m.name, [...(uploads.get(m.name) ?? []), kind]);
      });
    }
    const before = map.stats.mutedProps;
    map.update({
      ...view,
      tiles: view.tiles.map((t) => (t === tile ? { ...t, ownerUserId: userId(1) } : t)),
    });
    expect(map.stats.mutedProps).toBeLessThan(before);
    expect(uploads.get('tiles-meadow')).toContain('color');
    expect(uploads.get('tiles-meadow-far')).toContain('color');
    // Every prop kind re-muted up close is re-muted zoomed out too, and back.
    const props = [...uploads].filter(([, kinds]) => kinds.includes('terrainAmbient'));
    expect(props.length).toBeGreaterThan(0);
    for (const [name] of props) {
      const twin = name.endsWith('-far') ? name.slice(0, -'-far'.length) : `${name}-far`;
      expect(uploads.get(twin), twin).toContain('terrainAmbient');
    }
  });

  it('draws fence segments with one instanced mesh per look and level, in budget', () => {
    // Every home tile of a 4-player map fenced on all six edges, every look
    // and level in turn: far more fence than a real map carries.
    const looks = [
      'hedge',
      'moat',
      'stone-wall',
      'emberwood-palisade',
      'glimmer-rail',
      'lantern-fence',
      'bramble-hedge',
      'ice-wall',
    ];
    let n = 0;
    const base = testView(4);
    const view: MapView = {
      ...base,
      tiles: base.tiles.map((t) =>
        t.ownerUserId === null
          ? t
          : {
              ...t,
              fences: [0, 1, 2, 3, 4, 5].map((edge) => {
                n++;
                return {
                  id: `0190a8c4-0000-7000-8000-${String(n).padStart(12, '0')}`,
                  edge,
                  buildingId: looks[n % looks.length] ?? 'hedge',
                  level: (n % 3) + 1,
                  hp: 70,
                  maxHp: 70,
                };
              }),
            },
      ),
    };
    const { scene, map } = build(view);
    expect(n).toBeGreaterThan(24);
    expect(map.stats.fences).toBe(n);
    const fenceMeshes = scene.meshes.filter((m) => m.name.startsWith('fence-')) as Mesh[];
    expect(fenceMeshes.length).toBeLessThanOrEqual(24);
    expect(fenceMeshes.reduce((sum, m) => sum + m.thinInstanceCount, 0)).toBe(n);
    // Fences have their own budget on top of the map's: a few hundred
    // triangles a segment, so even this much fence costs under 50k.
    const triangles = fenceMeshes.reduce(
      (sum, m) => sum + (m.getTotalIndices() / 3) * m.thinInstanceCount,
      0,
    );
    expect(triangles).toBeLessThan(50_000);
    // Taking them all down clears every segment.
    map.update(base);
    expect(map.stats.fences).toBe(0);
    expect(fenceMeshes.reduce((sum, m) => sum + m.thinInstanceCount, 0)).toBe(0);
  });

  it('starts still under reduced motion and off on the low tier, before any frame', () => {
    expect(build(testView(1), { reducedMotion: true }).map.stats).toMatchObject({
      ambient: 'still',
      motes: { sparkles: expect.any(Number) as number },
    });
    expect(build(testView(1), { reducedMotion: true }).map.stats.motes.pollen).toBeUndefined();
    expect(build(testView(1), { tier: 'low' }).map.stats).toMatchObject({
      ambient: 'off',
      motes: {},
    });
  });

  it('dresses the map with many kinds of prop, one mesh per kind', () => {
    const { scene, map } = build();
    expect(map.stats.props).toBeGreaterThan(1000);
    expect(map.stats.propKinds).toBeGreaterThanOrEqual(18);
    for (const kind of ['flowers', 'grass', 'lily-pad', 'reeds', 'pine', 'snow-peak', 'crystal']) {
      const mesh = scene.getMeshByName(kind) as Mesh | null;
      expect(mesh?.thinInstanceCount ?? 0, kind).toBeGreaterThan(0);
    }
  });

  it('builds every prop kind (the battle arenas use these too)', () => {
    const scene = new Scene(engine);
    const kinds: PropKind[] = [
      'tree',
      'old-tree',
      'rock',
      'peak',
      'pumpkin',
      'pine',
      'tall-tree',
      'stump',
      'log',
      'bush',
      'grass',
      'flowers',
      'mushroom',
      'lily-pad',
      'reeds',
      'stones',
      'dock',
      'snow-peak',
      'crystal',
      'hay-bale',
      'jack-o-lantern',
      'shell',
      'driftwood',
    ];
    for (const kind of kinds) {
      const { mesh, shadow } = buildProp(scene, kind);
      expect(mesh.getTotalVertices(), kind).toBeGreaterThan(0);
      expect(shadow, kind).toBeGreaterThanOrEqual(0);
    }
  });

  it('draws wild land muted, and brings the colour back as land is claimed', () => {
    const { map } = build(testView(1));
    const muted = map.stats.mutedTiles;
    const mutedProps = () => map.stats.mutedProps;
    const before = mutedProps();
    // Everything but the home ring, the Gap and the 4 trading posts (#269) is wild.
    expect(muted).toBe(469 - 7 - 7 - 4);
    expect(before).toBeGreaterThan(0);
    // Someone claims a forest tile: it and its trees come back in colour.
    const view = testView(1);
    const forest = view.tiles.find((t) => t.terrain === 'forest' && t.homeSlot === null)!;
    const claimed = {
      ...view,
      tiles: view.tiles.map((t) => (t === forest ? { ...t, ownerUserId: userId(1) } : t)),
    };
    map.update(claimed);
    expect(map.stats.mutedTiles).toBe(muted - 1);
    expect(mutedProps()).toBeLessThan(before);
    // Lost again: muted again.
    map.update(testView(1));
    expect(map.stats.mutedTiles).toBe(muted);
    expect(mutedProps()).toBe(before);
  });

  it("dresses for Halloween only while it's on", () => {
    const off = build(testView(1), { halloween: false });
    expect(off.map.stats.halloween).toBe(false);
    expect(off.mesh('jack-o-lantern')).toBeNull();
    expect(off.map.stats.motes.bats ?? 0).toBe(0);
    expect(off.map.stats.motes.fog ?? 0).toBe(0);

    const on = build(testView(1), { halloween: true });
    expect(on.map.stats.halloween).toBe(true);
    expect(on.instances('jack-o-lantern')).toBeGreaterThan(0);
    expect(on.map.stats.motes.bats ?? 0).toBeGreaterThan(0);
    expect(on.map.stats.motes.fog ?? 0).toBeGreaterThan(0);
  });

  describe('the Patch Tree (#37 2d)', () => {
    const enabled = (scene: Scene) =>
      scene.meshes.filter((m) => m.isEnabled() && m.isVisible && m.material !== null).length;

    it('draws nothing until the server plants it', () => {
      const { map, mesh } = build(testView(1));
      expect(map.stats.tree).toBeNull();
      expect(mesh('patch-tree')).toBeNull();
    });

    it("stands at the server's post as one mesh, its ornaments and star in it", () => {
      const bare = build(testView(1));
      const planted = withPatchTree(testView(1), 6, false);
      const { scene, map, mesh } = build(planted);
      const tree = planted.christmas?.tree;
      expect(map.stats.tree).toMatchObject({
        postIndex: tree?.postIndex,
        ornaments: 6,
        starLit: false,
        lit: false,
      });
      // One more mesh to draw than the same map without it: +1 draw call (plan §1).
      expect(enabled(scene)).toBe(enabled(bare.scene) + 1);
      const post = planted.posts?.find((p) => p.index === tree?.postIndex);
      const at = hexToWorld(post ?? { q: 0, r: 0 }, HEX_SIZE);
      const m = mesh('patch-tree');
      expect(m?.isEnabled()).toBe(true);
      expect(Math.hypot((m?.position.x ?? 0) - at.x, (m?.position.z ?? 0) - at.z)).toBeLessThan(
        HEX_SIZE * 0.5,
      );
      expect(m?.isVerticesDataPresent('treeGlow')).toBe(true);
    });

    it("gives every vertex a real normal, the lit star's glow rays included", () => {
      const { mesh } = build(withPatchTree(testView(1), 12, true));
      const normals = mesh('patch-tree')?.getVerticesData('normal') ?? [];
      expect(normals.length).toBeGreaterThan(0);
      const short: number[] = [];
      for (let i = 0; i < normals.length; i += 3) {
        const len = Math.hypot(normals[i] ?? 0, normals[i + 1] ?? 0, normals[i + 2] ?? 0);
        if (Math.abs(len - 1) > 0.01) short.push(i / 3);
      }
      // A zero normal turns to NaN in the shader on iPhone and iPad GPUs.
      expect(short).toEqual([]);
      // …and the glow rays' own point straight out of their faces (towards or away from the
      // camera), not wherever two opposite faces' sum left them.
      const rays = burstMesh(new Scene(engine)).getVerticesData('normal') ?? [];
      expect(rays.length).toBeGreaterThan(0);
      const tilt = CAMERA.pitch * 0.85;
      const facing = [0, Math.sin(tilt), -Math.cos(tilt)];
      for (let i = 0; i < rays.length; i += 3) {
        const dot =
          (rays[i] ?? 0) * (facing[0] ?? 0) +
          (rays[i + 1] ?? 0) * (facing[1] ?? 0) +
          (rays[i + 2] ?? 0) * (facing[2] ?? 0);
        expect(Math.abs(dot)).toBeCloseTo(1, 2);
      }
    });

    it('grows with live decorations, lights the star when the server says, and glows at night', () => {
      const view = withPatchTree(testView(1), 0, false);
      const { map } = build(view);
      expect(map.stats.tree?.ornaments).toBe(0);
      const tree = view.christmas?.tree;
      if (!tree) throw new Error('no tree');
      map.update({
        ...view,
        christmas: { presentWaiting: false, tree: { ...tree, ornaments: 12 } },
      });
      // 12 ornaments but the server hasn't lit it: no star yet.
      expect(map.stats.tree).toMatchObject({ ornaments: 12, starLit: false });
      map.update({
        ...view,
        christmas: { presentWaiting: false, tree: { ...tree, ornaments: 40, starLit: true } },
      });
      expect(map.stats.tree).toMatchObject({ ornaments: 18, starLit: true, lit: false });
      map.setNight(true);
      // Reduced motion here (no ambient life under NullEngine's clock): lit, steady.
      expect(map.stats.tree?.lit).toBe(true);
      // Taken away (a view with no tree): nothing drawn.
      map.update({ ...view, christmas: { presentWaiting: false } });
      expect(map.stats.tree).toBeNull();
    });
  });

  describe('Christmas snow (#37)', () => {
    const CHRISTMAS_ON = { seasons: ['christmas'] } as const;
    /** Meshes that would draw (a proxy for draw calls under NullEngine). */
    const drawn = (scene: Scene) =>
      scene.meshes.filter((m) => m.isEnabled() && m.isVisible && m.material !== null).length;
    /** Mean luminance of a mesh's instance colours (the buffer is kept and recoloured in place). */
    const tileLum = (build: () => { scene: Scene }, name: string): number => {
      const setBuffer = vi.spyOn(Mesh.prototype, 'thinInstanceSetBuffer');
      build();
      let colors: Float32Array | undefined;
      setBuffer.mock.calls.forEach(([kind, data], i) => {
        const m = setBuffer.mock.contexts[i] as Mesh;
        if (kind === 'color' && data && m.name === name) colors = data;
      });
      setBuffer.mockRestore();
      if (!colors) return -1;
      let sum = 0;
      for (let i = 0; i < colors.length; i += 4)
        sum +=
          0.2126 * (colors[i] ?? 0) + 0.7152 * (colors[i + 1] ?? 0) + 0.0722 * (colors[i + 2] ?? 0);
      return sum / (colors.length / 4);
    };

    it('snows every tile and the island ground, only in its season', () => {
      const off = build(testView(1));
      const on = build(testView(1), CHRISTMAS_ON);
      expect(off.map.stats.snow).toBeNull();
      expect(on.map.stats.snow).toBe(1);
      const before = tileLum(() => build(testView(1)), 'tiles-meadow');
      const after = tileLum(() => build(testView(1), CHRISTMAS_ON), 'tiles-meadow');
      expect(after).toBeGreaterThan(before + 0.1);
      const ground = (m: Mesh | null) => {
        const c = (m?.material as { albedoColor?: { r: number; g: number; b: number } } | null)
          ?.albedoColor;
        return c ? 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b : -1;
      };
      expect(ground(on.mesh('island'))).toBeGreaterThan(ground(off.mesh('island')) + 0.2);
    });

    it('sets the snow uniform from the first frame: caps by day, the moon lift only at night', () => {
      const { map } = build(testView(1), CHRISTMAS_ON);
      expect(map.snowUniform).toEqual({ cover: 1, lift: 0 });
      map.setNight(true);
      expect(map.snowUniform).toEqual({ cover: 1, lift: CHRISTMAS.night.lift });
      map.setNight(false);
      expect(map.snowUniform).toEqual({ cover: 1, lift: 0 });
      // Out of season it stays off; while the first snow fades it follows the fade.
      expect(build(testView(1)).map.snowUniform).toEqual({ cover: 0, lift: 0 });
      const fading = build(testView(1), { ...CHRISTMAS_ON, snowFade: true });
      expect(fading.map.snowUniform.cover).toBe(0);
      fading.map.tick(0);
      fading.map.tick(CHRISTMAS.fadeMs / 2);
      expect(fading.map.snowUniform.cover).toBeCloseTo(fading.map.stats.snow ?? -1);
    });

    it('swaps pollen, leaves and fireflies for snowfall, day and night, with no more draws', () => {
      const off = build(testView(1));
      const on = build(testView(1), CHRISTMAS_ON);
      for (const night of [false, true]) {
        off.map.setNight(night);
        on.map.setNight(night);
        const motes = on.map.stats.motes;
        expect(motes.snow ?? 0, `night ${String(night)}`).toBeGreaterThan(0);
        expect(motes.pollen ?? 0).toBe(0);
        expect(motes.leaves ?? 0).toBe(0);
        expect(motes.fireflies ?? 0).toBe(0);
        expect(drawn(on.scene), `night ${String(night)}`).toBeLessThanOrEqual(drawn(off.scene));
      }
      // Out of season: no snowfall at all.
      expect(off.map.stats.motes.snow ?? 0).toBe(0);
      expect(off.mesh('mote-snow')).toBeNull();
    });

    it('fades the first snow in over the first live seconds; reduced motion snaps', () => {
      const { map } = build(testView(1), { ...CHRISTMAS_ON, snowFade: true });
      expect(map.stats.snow).toBe(0);
      map.tick(10_000);
      expect(map.stats.snow).toBe(0);
      map.tick(10_000 + CHRISTMAS.fadeMs / 2);
      expect(map.stats.snow ?? 0).toBeGreaterThan(0.4);
      expect(map.stats.snow ?? 1).toBeLessThan(0.6);
      map.tick(10_000 + CHRISTMAS.fadeMs);
      expect(map.stats.snow).toBe(1);

      expect(
        build(testView(1), { ...CHRISTMAS_ON, snowFade: true, reducedMotion: true }).map.stats.snow,
      ).toBe(1);
      // Reduced motion turned on mid-fade: the snow is just there.
      const mid = build(testView(1), { ...CHRISTMAS_ON, snowFade: true });
      mid.map.tick(0);
      mid.map.tick(CHRISTMAS.fadeMs / 4);
      mid.map.setAmbient('high', true);
      expect(mid.map.stats.snow).toBe(1);
      // A device judged slow mid-fade (the older iPads): ambient life stops and the snow snaps in.
      const slow = build(testView(1), { ...CHRISTMAS_ON, snowFade: true });
      let t = 0;
      for (; t <= 2100; t += 16) slow.map.tick(t);
      for (let i = 0; i < 40; i++) slow.map.tick((t += 100));
      expect(slow.map.stats.ambient).toBe('off');
      expect(slow.map.stats.snow).toBe(1);
      // The low tier (no ambient life) snaps too.
      expect(
        build(testView(1), { ...CHRISTMAS_ON, snowFade: true, tier: 'low' }).map.stats.snow,
      ).toBe(1);
    });
  });

  it('swaps daytime motes for fireflies at night', () => {
    const { map } = build();
    expect(map.stats.motes.pollen ?? 0).toBeGreaterThan(0);
    expect(map.stats.motes.fireflies ?? 0).toBe(0);
    map.setNight(true);
    expect(map.stats).toMatchObject({ night: true });
    expect(map.stats.motes.pollen ?? 0).toBe(0);
    expect(map.stats.motes.fireflies ?? 0).toBeGreaterThan(0);
  });

  it('runs ambient life by tier and reduced motion, asking for frames only while live', () => {
    const { map } = build();
    expect(map.setAmbient('high', false)).toBe(false);
    expect(map.stats.ambient).toBe('live');
    expect(map.tick(1000)).toBe(true);

    // Reduced motion: still. Nothing drifts and nothing asks for frames.
    expect(map.setAmbient('high', true)).toBe(true);
    expect(map.stats.ambient).toBe('still');
    expect(map.stats.motes.pollen ?? 0).toBe(0);
    expect(map.tick(2000)).toBe(false);

    // Medium: live with fewer motes; low: off, no motes at all.
    map.setAmbient('high', false);
    const all = map.stats.motes.pollen ?? 0;
    map.setAmbient('medium', false);
    expect(map.stats.motes.pollen ?? 0).toBeLessThan(all);
    map.setAmbient('low', false);
    expect(map.stats.ambient).toBe('off');
    expect(Object.keys(map.stats.motes)).toEqual([]);
    expect(map.tick(3000)).toBe(false);
  });

  it('draws each player’s land in their slot colour, one border mesh each (#278)', () => {
    const { map, mesh } = build(testView(1));
    expect(map.stats).toMatchObject({ tinted: 7, borderMeshes: 1 });
    expect(mesh('border-0')?.isEnabled()).toBe(true);

    map.update(testView(2));
    expect(map.stats).toMatchObject({ tinted: 14, borderMeshes: 2 });
    expect(mesh('border-1')?.isEnabled()).toBe(true);
  });

  it('clears a leaver’s border when their land goes wild', () => {
    const { map, mesh } = build(testView(2));
    map.update(testView(1));
    expect(map.stats).toMatchObject({ tinted: 7, borderMeshes: 1 });
    expect(mesh('border-1')?.isEnabled()).toBe(false);
  });

  it('leaves tiles owned by someone outside the member list uncoloured', () => {
    const view = testView(1);
    const stray = {
      ...view,
      tiles: view.tiles.map((t) => (t.homeSlot === 2 ? { ...t, ownerUserId: userId(7) } : t)),
    };
    const { map } = build(stray);
    expect(map.stats).toMatchObject({ tinted: 7, borderMeshes: 1 });
  });

  it('keeps a busy 4-Keeper patch’s borders to 4 draw calls and about 33k triangles (#278)', () => {
    const view = testPatch();
    const { scene, map } = build(view);
    const owned = view.tiles.filter((t) => t.ownerUserId !== null).length;
    expect(owned).toBeGreaterThan(200);
    expect(map.stats.tinted).toBe(owned);
    const borders = scene.meshes.filter((m) => m.name.startsWith('border-') && m.isEnabled());
    expect(borders).toHaveLength(4);
    expect(map.stats.borderMeshes).toBe(4);
    // About 34k: one mesh each, never per tile, following the tile's top
    // closely enough to clear a lake's waves. The per-tile tint it replaced
    // drew 216 a tile (47.5k on this patch).
    // Hollowed villages' outlines (#306) ride in those meshes: no draw call,
    // and a few thousand triangles at most. The Keepers' own stay as they were.
    const bare = build({ ...view, communities: [] }).map.stats.borderTriangles;
    expect(bare).toBeLessThan(35_000);
    expect(bare).toBeGreaterThan(20_000);
    expect(map.stats.borderTriangles - bare).toBeGreaterThan(0);
    expect(map.stats.borderTriangles - bare).toBeLessThan(3_000);
    expect(map.stats.hollowedTiles).toBeGreaterThan(0);
  });

  it('rebuilds only the borders whose land changed', () => {
    const view = testPatch();
    const { map, mesh } = build(view);
    const before = [0, 1, 2, 3].map((s) =>
      mesh(`border-${String(s)}`)?.getVerticesData('position'),
    );
    // Bramble (slot 1) loses a tile to the wild; nobody else's land changes.
    const lost = view.tiles.find((t) => t.ownerUserId === userId(2) && t.homeSlot === null);
    map.update({
      ...view,
      tiles: view.tiles.map((t) => (t === lost ? { ...t, ownerUserId: null } : t)),
    });
    const after = [0, 1, 2, 3].map((s) => mesh(`border-${String(s)}`)?.getVerticesData('position'));
    expect(after[1]).not.toBe(before[1]);
    for (const s of [0, 2, 3]) expect(after[s]).toBe(before[s]);
  });

  it('dims the borders at night, so the fire light reads (#277)', () => {
    const { map, mesh } = build(testView(1));
    const material = () => mesh('border-0')?.material as StandardMaterial;
    expect(material().emissiveColor.r).toBe(1);
    map.setNight(true);
    expect(material().emissiveColor.r).toBeCloseTo(1 - BORDER.night);
    map.setNight(false);
    expect(material().emissiveColor.r).toBe(1);
  });

  it('marks claimed home bases with a Heart Seed and free ones with an empty plot', () => {
    const { map, instances } = build(testView(1));
    expect(map.stats).toMatchObject({ homes: 4, claimedHomes: 1 });
    expect(instances('heart-seed')).toBe(1);
    expect(instances('home-plot')).toBe(3);
    map.update(testView(4));
    expect(instances('heart-seed')).toBe(4);
    expect(instances('home-plot')).toBe(0);
  });

  it('stands each member’s Keeper by their Heart Seed, and only theirs', () => {
    const { scene, map } = build(testView(1));
    expect(map.stats.keepers).toBe(1);
    map.update(testView(3));
    expect(map.stats.keepers).toBe(3);
    // A member who hasn't picked one (the gate switched off) shows no Keeper.
    const view = testView(3);
    const noKeeper = {
      ...view,
      members: view.members.map((m, i) => (i === 1 ? { ...m, keeper: null } : m)),
    };
    map.update(noKeeper);
    expect(map.stats.keepers).toBe(2);
    map.update(testView(1));
    expect(map.stats.keepers).toBe(1);
    // Instanced: Keepers share a handful of meshes, however many there are.
    const keeperMeshes = scene.meshes.filter((m) => m.name.startsWith('keeper-'));
    expect(keeperMeshes.length).toBeLessThanOrEqual(5);
  });

  it('starts the camera at my Heart Seed, or the centre for a visitor', () => {
    const view = testView(2);
    const { map } = build(view);
    const seed = findHomeBases(view.tiles).find((h) => h.slot === 1)!.seed;
    expect(map.homeOf(view, userId(2))).toEqual(hexToWorld(seed, HEX_SIZE));
    expect(map.homeOf(view, null)).toEqual({ x: 0, z: 0 });
  });

  it('picks the tile under a screen point', () => {
    const view = testView(1);
    const { scene, map } = build(view);
    const seed = findHomeBases(view.tiles)[0]!.seed;
    const p = hexToWorld(seed, HEX_SIZE);
    const camera = new TargetCamera('cam', new Vector3(p.x, 12, p.z - 6), scene);
    camera.setTarget(new Vector3(p.x, 0.27, p.z));
    scene.activeCamera = camera;
    const picked = map.pick(200, 400);
    expect(picked).toMatchObject({ q: seed.q, r: seed.r });
    // Looking at the sky (top edge, far off the island) picks nothing.
    camera.setTarget(new Vector3(p.x, 12, p.z + 50));
    expect(map.pick(200, 0)).toBeNull();
  });

  it('rings the selected tile', () => {
    const view = testView(1);
    const { map, mesh } = build(view);
    map.select(view.tiles[10]!);
    expect(mesh('selection')!.isEnabled()).toBe(true);
    map.select(null);
    expect(mesh('selection')!.isEnabled()).toBe(false);
  });

  it('puts Juniper’s Gap’s tree on the centre tile', () => {
    const { mesh } = build();
    expect(mesh('junipers-gap-tree')).toBeTruthy();
  });
  it('projects a tile to the screen for DOM overlays, and nothing behind the camera', () => {
    const { scene } = build();
    const view = testView(1);
    const middle = view.tiles.find((t) => t.q === 0 && t.r === 0)!;
    const camera = new TargetCamera('test', new Vector3(0, 40, -40), scene);
    camera.setTarget(Vector3.Zero());
    scene.activeCamera = camera;
    // NullEngine has no canvas: give it a phone-sized box to project onto.
    const box = { left: 0, top: 0, width: 400, height: 800 };
    vi.spyOn(scene.getEngine(), 'getRenderingCanvas').mockReturnValue({
      getBoundingClientRect: () => box,
    } as unknown as HTMLCanvasElement);
    scene.render();
    const rect = tileScreenRectOf(scene, middle);
    expect(rect).not.toBeNull();
    expect(rect!.width).toBeGreaterThan(0);
    // The middle tile under a camera looking at the middle sits mid-screen.
    expect(rect!.x + rect!.width / 2).toBeCloseTo(200, 0);
    camera.position = new Vector3(0, 40, 40);
    camera.setTarget(new Vector3(0, 40, 80));
    scene.render();
    expect(tileScreenRectOf(scene, middle)).toBeNull();
  });
});

describe('Wild Isle on the map (#621 W1-4)', () => {
  const engine = new NullEngine({
    renderWidth: 400,
    renderHeight: 800,
    textureSize: 1,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  });
  afterEach(() => {
    for (const scene of [...engine.scenes]) scene.dispose();
  });
  const view = testWildIsle();
  const ocean = view.tiles.filter((t) => t.terrain === 'ocean');

  function build(v: MapView = view) {
    const scene = new Scene(engine);
    const map = new MapScene(scene, v);
    const enabled = (prefix: string) =>
      scene.meshes.filter((m) => m.name.startsWith(prefix) && m.isEnabled()) as Mesh[];
    return { scene, map, enabled };
  }

  it('draws the ocean as one sea, never as tile instances or props', () => {
    const { scene, map, enabled } = build();
    expect(ocean.length).toBeGreaterThan(150);
    // Every tile is still on the map (taps find them) ...
    expect(map.stats.tiles).toBe(1027);
    // ... but only land, rivers and lakes are tile instances.
    const instanced = enabled('tiles-').reduce((n, m) => n + m.thinInstanceCount, 0);
    expect(instanced).toBe(1027 - ocean.length);
    // Rivers and lakes borrow the lake's tiles, the coast the meadow's: no new tile mesh.
    expect(scene.getMeshByName('tiles-river')).toBeNull();
    expect(scene.getMeshByName('tiles-wild-lake')).toBeNull();
    expect(scene.getMeshByName('tiles-coast')).toBeNull();
    expect(map.stats.tileMeshes).toBeLessThanOrEqual(10);
    const sea = scene.getMeshByName('sea')!;
    expect(sea.isEnabled()).toBe(true);
    expect(sea.position.y).toBe(OCEAN.level);
    // The island is the sea's grass plate and beach; Cozy's round island isn't built.
    expect(scene.getMeshByName('island-beach')).toBeTruthy();
    expect(scene.getMeshByName('island-rim')).toBeNull();
    // No prop stands out at sea.
    const oceanKeys = new Set(ocean.map(hexKey));
    const props = scene.meshes.filter(
      (m): m is Mesh => m instanceof Mesh && m.thinInstanceCount > 0 && m.name.endsWith('-far'),
    );
    expect(props.length).toBeGreaterThan(10);
    for (const m of props.filter((x) => !x.name.startsWith('tiles-'))) {
      for (const matrix of m.thinInstanceGetWorldMatrices()) {
        const t = matrix.getTranslation();
        expect(oceanKeys.has(hexKey(worldToHex({ x: t.x, z: t.z }, HEX_SIZE))), m.name).toBe(false);
      }
    }
  });

  it('adds only a few draw calls over a Cozy patch however big the sea', () => {
    const wild = build().scene.meshes.filter((m) => m.isEnabled()).length;
    const cozy = build(testView(6, 'map-render-test', 6)).scene.meshes.filter((m) =>
      m.isEnabled(),
    ).length;
    // The sea and beach (Cozy's island and rim go), shells and driftwood.
    expect(wild - cozy).toBeLessThanOrEqual(4);
  });

  it('puts Cozy maps on the same round island as before, with no sea', () => {
    const { scene } = build(testView(4));
    expect(scene.getMeshByName('sea')).toBeNull();
    expect(scene.getMeshByName('island')).toBeTruthy();
    expect(scene.getMeshByName('island-rim')).toBeTruthy();
    expect(scene.getMeshByName('island-beach')).toBeNull();
  });

  it('dresses the coast with shells and driftwood', () => {
    const { scene } = build();
    expect((scene.getMeshByName('shell') as Mesh | null)?.thinInstanceCount ?? 0).toBeGreaterThan(
      20,
    );
    expect(
      (scene.getMeshByName('driftwood') as Mesh | null)?.thinInstanceCount ?? 0,
    ).toBeGreaterThan(5);
  });

  it('picks an ocean tile and rings it clear of the beach', () => {
    const { scene, map } = build();
    const tile = ocean[0]!;
    const p = hexToWorld(tile, HEX_SIZE);
    const camera = new TargetCamera('cam', new Vector3(p.x, 12, p.z - 6), scene);
    camera.setTarget(new Vector3(p.x, OCEAN.level, p.z));
    scene.activeCamera = camera;
    expect(map.pick(200, 400)).toMatchObject({ q: tile.q, r: tile.r, terrain: 'ocean' });
    map.select(tile);
    // At the island's top, above the beach that fills the coast's notches.
    expect(scene.getMeshByName('selection')!.position.y).toBe(OCEAN.markTop);
    expect(OCEAN.markTop).toBeGreaterThan(-0.02);
  });

  it('stands each isle tile out at sea on its own sand skirt', () => {
    const { scene } = build();
    const sand = scene.getMeshByName('isle-sand') as Mesh;
    // Two isles of four tiles, one skirt each, at the tiles' feet.
    expect(sand.thinInstanceCount).toBe(8);
    for (const m of sand.thinInstanceGetWorldMatrices()) {
      expect(m.getTranslation().y).toBeGreaterThanOrEqual(0);
      expect(m.getTranslation().y).toBeLessThanOrEqual(2 * OCEAN.sandStep + 1e-9);
    }
  });

  it('builds no isle sand on a Cozy map', () => {
    expect(build(testView(4)).scene.getMeshByName('isle-sand')).toBeNull();
  });
});

describe('homeNodeShown (owner decision 2026-10-06)', () => {
  it('shows year-round nodes always, and seasonal ones only in their season', () => {
    const october = new Set(['halloween']);
    expect(homeNodeShown('timber', new Set())).toBe(true);
    expect(homeNodeShown('pumpkins', october)).toBe(true);
    expect(homeNodeShown('pumpkins', new Set(['thanksgiving']))).toBe(false);
    expect(homeNodeShown('magic-fallen-leaves', october)).toBe(false);
    expect(homeNodeShown('magic-fallen-leaves', new Set(['thanksgiving']))).toBe(true);
  });
});

describe('Hollowed villages on the map (#306)', () => {
  const engine = new NullEngine();
  afterEach(() => {
    for (const scene of [...engine.scenes]) scene.dispose();
  });

  /** Builds `view`, keeping each mesh's instance colours. */
  function build(view: MapView) {
    const setBuffer = vi.spyOn(Mesh.prototype, 'thinInstanceSetBuffer');
    const scene = new Scene(engine);
    const map = new MapScene(scene, view);
    const colors = new Map<string, Float32Array>();
    setBuffer.mock.calls.forEach(([kind, data], i) => {
      const mesh = setBuffer.mock.contexts[i] as Mesh;
      if (kind === 'color' && data) colors.set(mesh.name, data);
    });
    setBuffer.mockRestore();
    const enabled = scene.meshes.filter((m) => m.isEnabled()).length;
    const huts = (scene.getMeshByName('trading-post') as Mesh | null)?.thinInstanceCount ?? 0;
    return { scene, map, colors, enabled, huts };
  }

  const view = testPatch();
  const villages = view.communities ?? [];
  const bare = { ...view, communities: [] };

  it('has villages to draw on the test patch', () => {
    expect(villages.length).toBeGreaterThanOrEqual(2);
  });

  it('greys, rings and dresses them with no mesh or draw call of their own', () => {
    const plain = build(bare);
    const grey = build(view);
    expect(grey.enabled).toBe(plain.enabled);
    expect(grey.map.stats.tileMeshes).toBe(plain.map.stats.tileMeshes);
    expect(grey.map.stats.borderMeshes).toBe(plain.map.stats.borderMeshes);
    expect(grey.map.stats.hollowedTiles).toBe(villages.reduce((n, c) => n + c.tiles.length, 0));
    expect(plain.map.stats.hollowedTiles).toBe(0);
  });

  it('draws village tiles drained: darker and greyer than the wild land they were', () => {
    const plain = build(bare).colors;
    const grey = build(view).colors;
    let drained = 0;
    for (const [name, before] of plain) {
      if (!name.startsWith('tiles-') || name.endsWith('-far')) continue;
      const after = grey.get(name);
      expect(after).toBeTruthy();
      for (let i = 0; i < before.length / 4; i++) {
        const a = [...before.slice(i * 4, i * 4 + 3)];
        const b = [...(after?.slice(i * 4, i * 4 + 3) ?? [])];
        if (a.every((v, k) => v === b[k])) continue;
        drained++;
        const sum = (c: number[]) => c.reduce((n, v) => n + v, 0);
        const spread = (c: number[]) => Math.max(...c) - Math.min(...c);
        expect(sum(b)).toBeLessThan(sum(a) * 0.9);
        expect(spread(b)).toBeLessThan(spread(a));
      }
    }
    // The near and far meshes share one buffer, so each tile counts once.
    expect(drained).toBe(villages.reduce((n, c) => n + c.tiles.length, 0));
  });

  it("puts each village's broken building on its square", () => {
    // A lakeside spot (a well, greens, ice) there keeps the middle.
    const node = (c: (typeof villages)[number]) =>
      view.tiles.find((t) => t.q === c.square.q && t.r === c.square.r)?.nodeResource ?? '';
    const huts = villages.filter((c) => c.kind !== 'old-well' && !LAND_NODES.has(node(c))).length;
    expect(huts).toBeGreaterThan(0);
    expect(build(view).huts - build(bare).huts).toBe(huts);
  });

  it('draws a won village in colour again, with no outline', () => {
    const { map } = build(view);
    const before = map.stats.borderTriangles;
    map.update({
      ...view,
      communities: villages.map((c) => ({ ...c, ownerUserId: userId(1) })),
    });
    expect(map.stats.hollowedTiles).toBe(0);
    expect(map.stats.borderTriangles).toBeLessThan(before);
  });
});
