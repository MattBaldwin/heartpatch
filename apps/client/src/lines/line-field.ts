import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import {
  hexKey,
  hexToWorld,
  type HexKey,
  type PublicLine,
  type PublicTile,
} from '@heartpatch/shared';
import { HEX_SIZE } from '../map/map-config.js';
import { DOME, meshFrom, setInstances, topOf, vinyl } from '../map/map-scene.js';
import { armYaw, maskSides } from '../roads/road-layout.js';
import {
  armPlacements,
  linePieces,
  loneRailTrack,
  mergePosts,
  railSides,
  ringedWires,
  wireArm,
  type TilePoint,
  wireShift,
  type ArmPlacement,
} from './line-layout.js';
import {
  LINE_LOOK,
  postArrays,
  RAIL_METAL,
  railArmArrays,
  SIDE,
  spanArrays,
  WIRE_TINT,
} from './line-meshes.js';

// Wires and rails on a Clockwork Isle's map (#874 C4, mockup M2): every
// wire post on the isle is one thin-instanced mesh, every half-wire another
// (tinted per instance: a warm glow when the server says it carries power,
// a cold copper cable when it doesn't), and every half-rail one per level
// (iron Rails, brass Tidy rails). So all the isle's lines are four draw calls at most,
// none for a kind nobody has laid (CLAUDE.md rule 8). A line on a tile with
// a building keeps to a ring round it, so the building stays in the middle.

const LIFT = DOME + 0.006; // TUNE: a hair above the tile's domed top (under the roads' LIFT)
/** On a tile with a building, posts and rails start this far out (a share of the way to the side). TUNE */
export const LINE_RING = 0.8;
/**
 * A wire post's middle keeps this far from a rail's middle line (world units):
 * half a sleeper, half the post's cross bar, and a hair (render-check round 4).
 */
export const POST_RAIL_CLEAR = LINE_LOOK.rail.sleeper.length / 2 + LINE_LOOK.post.bar / 2 + 0.01; // TUNE: the hair
/**
 * Wires stand this far towards a hex corner from a tile's middle line (world
 * units): twice `POST_RAIL_CLEAR`, as the corner is 30° off each rail arm, so
 * a post stands `POST_RAIL_CLEAR` beside the nearest arm.
 */
export const WIRE_SHIFT = wireShift(2 * POST_RAIL_CLEAR);
/** Ringed wire posts closer than this (world units) share one post. TUNE */
export const WIRE_MERGE = 0.3;
/** A lone rail by something in a tile's middle runs this far to one side of it. TUNE */
export const LONE_RAIL_OFFSET = 0.27;

/** What the field draws now (the dev hook and tests). */
export interface LineFieldStats {
  readonly wires: number;
  readonly litWires: number;
  readonly rails: number;
  readonly posts: number;
  readonly spans: number;
  readonly railArms: number;
}

const NONE: LineFieldStats = { wires: 0, litWires: 0, rails: 0, posts: 0, spans: 0, railArms: 0 };

export class LineField {
  private readonly posts: Mesh;
  private readonly spans: Mesh;
  /** Rail arms by level: iron, then brass. */
  private readonly rails: Mesh[];
  private stats: LineFieldStats = NONE;

  constructor(scene: Scene) {
    const wood = vinyl(scene, 'line-mat', { color: '#ffffff' });
    wood.roughness = 0.6;
    wood.backFaceCulling = false;
    this.posts = meshFrom(scene, 'wire-posts', postArrays());
    this.posts.material = wood;
    this.rails = RAIL_METAL.map((_, i) => {
      const mesh = meshFrom(scene, `rail-arms-${String(i + 1)}`, railArmArrays(i + 1));
      mesh.material = wood;
      return mesh;
    });
    // The wire is drawn unlit: its tint is its colour, so a powered wire
    // glows the same by day and at night, and a dark one stays dark.
    const cable = new StandardMaterial('wire-mat', scene);
    cable.disableLighting = true;
    cable.diffuseColor = Color3.White();
    cable.emissiveColor = Color3.White();
    cable.specularColor = Color3.Black();
    cable.backFaceCulling = false;
    this.spans = meshFrom(scene, 'wire-spans', spanArrays());
    this.spans.material = cable;
    for (const mesh of [this.posts, this.spans, ...this.rails]) mesh.setEnabled(false);
  }

  /** Draws every line on a known tile. */
  draw(lines: readonly PublicLine[], tiles: ReadonlyMap<HexKey, PublicTile>): void {
    const posts: Matrix[] = [];
    const spans: Matrix[] = [];
    const spanTint: number[] = [];
    const wirePosts: { x: number; z: number; y: number }[] = [];
    const wireSpans: {
      /** Index into `wirePosts` of the post this half-wire starts at. */
      post: number;
      to: TilePoint;
      y: number;
      tint: readonly [number, number, number];
    }[] = [];
    const rails: Matrix[][] = RAIL_METAL.map(() => []);
    /** Lone rails by a node or post: laid once the wire posts stand (so they pass clear of them). */
    const loneRails: { x: number; y: number; z: number; list: Matrix[] | undefined }[] = [];
    let wires = 0;
    let litWires = 0;
    let railCount = 0;
    const turn = new Quaternion();
    /** An arm's matrix: turned to its side, moved out to where it starts, shortened to fit. */
    const armAt = (x: number, y: number, z: number, arm: ArmPlacement): Matrix => {
      Quaternion.RotationYawPitchRollToRef(arm.yaw, 0, 0, turn);
      const ox = Math.cos(arm.yaw) * arm.from;
      const oz = -Math.sin(arm.yaw) * arm.from;
      return Matrix.Compose(
        new Vector3(arm.length, 1, 1),
        turn.clone(),
        new Vector3(x + ox, y, z + oz),
      );
    };
    /** A half-wire from one point to another on a tile (relative to its middle). */
    const between = (x: number, y: number, z: number, from: TilePoint, to: TilePoint): Matrix => {
      const vx = to.x - from.x;
      const vz = to.z - from.z;
      Quaternion.RotationYawPitchRollToRef(Math.atan2(-vz, vx), 0, 0, turn);
      return Matrix.Compose(
        new Vector3(Math.hypot(vx, vz) / SIDE, 1, 1),
        turn.clone(),
        new Vector3(x + from.x, y, z + from.z),
      );
    };
    for (const piece of linePieces(lines, tiles)) {
      const tile = tiles.get(hexKey(piece));
      if (!tile) continue;
      const centre = hexToWorld(piece, HEX_SIZE);
      const y = topOf(tile) + LIFT;
      // Wires shift off the middle line (`WIRE_SHIFT`), so a post never stands on a rail.
      if (piece.kind === 'wire') {
        wires += 1;
        if (piece.lit) litWires += 1;
        const tint = piece.lit ? WIRE_TINT.lit : WIRE_TINT.dark;
        const sides = maskSides(piece.mask);
        // Posts and half-wires are gathered in world space and drawn after
        // the loop, so crowded posts merge even across a shared side.
        const local = piece.ringed
          ? ringedWires(sides, WIRE_SHIFT, LINE_RING, HEX_SIZE, WIRE_MERGE, POST_RAIL_CLEAR)
          : {
              posts: [WIRE_SHIFT],
              spans: sides.map((side) => {
                const arm = wireArm(side, WIRE_SHIFT, false, LINE_RING, HEX_SIZE);
                const yaw = armYaw(side);
                return {
                  from: WIRE_SHIFT,
                  to: {
                    x: arm.x + Math.cos(yaw) * arm.length * SIDE,
                    z: arm.z - Math.sin(yaw) * arm.length * SIDE,
                  },
                };
              }),
            };
        const first = wirePosts.length;
        for (const post of local.posts) {
          wirePosts.push({ x: centre.x + post.x, z: centre.z + post.z, y });
        }
        for (const span of local.spans) {
          const at = local.posts.findIndex((p) => p.x === span.from.x && p.z === span.from.z);
          wireSpans.push({
            post: first + Math.max(0, at),
            to: { x: centre.x + span.to.x, z: centre.z + span.to.z },
            y,
            tint,
          });
        }
      } else {
        railCount += 1;
        const list = rails[Math.min(Math.max(piece.level, 1), rails.length) - 1];
        const sides = maskSides(piece.mask);
        if (piece.ringed && sides.length === 0 && tile.buildings.length === 0) {
          // A lone rail by a node or trading post: one track across, beside it,
          // laid after the loop. (A building is too big to pass beside: its ring stubs stay.)
          loneRails.push({ x: centre.x, y, z: centre.z, list });
        } else {
          // Ringed: only the joined sides, from the ring (no stub off on its own);
          // a lone rail by a building keeps its two ring stubs.
          const drawn = piece.ringed && sides.length > 0 ? sides : railSides(piece.mask);
          for (const arm of armPlacements(drawn, piece.ringed, LINE_RING, HEX_SIZE)) {
            list?.push(armAt(centre.x, y, centre.z, arm));
          }
        }
      }
    }
    // Crowded posts (in a tile or across a side) share one; each half-wire
    // starts at the post its own post merged into. A merged post stands on
    // its lower tile, so it never floats.
    const merged = mergePosts(wirePosts, WIRE_MERGE);
    const base = merged.at.map(() => Infinity);
    wirePosts.forEach((p, i) => {
      const g = merged.group[i] ?? -1;
      base[g] = Math.min(base[g] ?? Infinity, p.y);
    });
    merged.at.forEach((p, g) => {
      posts.push(Matrix.Translation(p.x, base[g] ?? 0, p.z));
    });
    // Each lone rail takes the first track beside its middle that keeps clear
    // of every post on its tile or next door; with none (a wire joined on
    // four or more sides), its two ring stubs, which the posts stand beside.
    // Posts are binned by `reach`-sized cells, so each lone rail looks at
    // the 3×3 cells round it, not every post on the isle (rule 8).
    const reach = SIDE * 2 + POST_RAIL_CLEAR;
    const cellOf = (v: number) => Math.floor(v / reach);
    const bins = new Map<string, TilePoint[]>();
    if (loneRails.length > 0) {
      for (const p of merged.at) {
        const key = `${String(cellOf(p.x))},${String(cellOf(p.z))}`;
        const bin = bins.get(key);
        if (bin) bin.push(p);
        else bins.set(key, [p]);
      }
    }
    for (const rail of loneRails) {
      const near: TilePoint[] = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const bin = bins.get(`${String(cellOf(rail.x) + dx)},${String(cellOf(rail.z) + dz)}`);
          for (const p of bin ?? []) {
            if (Math.hypot(p.x - rail.x, p.z - rail.z) < reach) {
              near.push({ x: p.x - rail.x, z: p.z - rail.z });
            }
          }
        }
      }
      const track = loneRailTrack(near, LONE_RAIL_OFFSET, POST_RAIL_CLEAR, HEX_SIZE);
      const axis = track?.axis ?? 0;
      const at = track?.mid ?? { x: 0, z: 0 };
      for (const arm of armPlacements([axis, axis + 3], track === null, LINE_RING, HEX_SIZE)) {
        rail.list?.push(armAt(rail.x + at.x, rail.y, rail.z + at.z, arm));
      }
    }
    for (const span of wireSpans) {
      const from = merged.at[merged.group[span.post] ?? -1];
      if (!from) continue;
      // Two posts merged on a shared side leave nothing to hang between them.
      if (Math.hypot(span.to.x - from.x, span.to.z - from.z) < 1e-4) continue;
      spans.push(between(0, span.y, 0, from, span.to));
      spanTint.push(span.tint[0], span.tint[1], span.tint[2], 1);
    }
    setInstances(this.posts, posts, true);
    setInstances(this.spans, spans, true);
    this.rails.forEach((mesh, i) => {
      setInstances(mesh, rails[i] ?? [], true);
    });
    if (spans.length > 0)
      this.spans.thinInstanceSetBuffer('color', new Float32Array(spanTint), 4, false);
    this.stats = {
      wires,
      litWires,
      rails: railCount,
      posts: posts.length,
      spans: spans.length,
      railArms: rails.reduce((n, list) => n + list.length, 0),
    };
  }

  get debug(): LineFieldStats {
    return this.stats;
  }
}
