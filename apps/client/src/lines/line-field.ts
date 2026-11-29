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
  railSides,
  ringedWireArm,
  wireShift,
  type ArmPlacement,
} from './line-layout.js';
import { postArrays, RAIL_METAL, railArmArrays, spanArrays, WIRE_TINT } from './line-meshes.js';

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
/** Wires stand this far to one side of a tile's middle line (world units), clear of a rail's sleepers. TUNE */
export const WIRE_SHIFT = wireShift(0.24);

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
    const rails: Matrix[][] = RAIL_METAL.map(() => []);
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
    for (const piece of linePieces(lines, tiles)) {
      const tile = tiles.get(hexKey(piece));
      if (!tile) continue;
      const centre = hexToWorld(piece, HEX_SIZE);
      const y = topOf(tile) + LIFT;
      // Wires shift off the middle line, so a post never stands on a rail.
      const p =
        piece.kind === 'wire' ? { x: centre.x + WIRE_SHIFT.x, z: centre.z + WIRE_SHIFT.z } : centre;
      if (piece.kind === 'wire') {
        wires += 1;
        if (piece.lit) litWires += 1;
        const tint = piece.lit ? WIRE_TINT.lit : WIRE_TINT.dark;
        const sides = maskSides(piece.mask);
        if (!piece.ringed) {
          // One post in the (shifted) middle, a half-wire to each joined side.
          posts.push(Matrix.Translation(p.x, y, p.z));
          for (const arm of armPlacements(sides, false, LINE_RING, HEX_SIZE)) {
            spans.push(armAt(p.x, y, p.z, arm));
            spanTint.push(tint[0], tint[1], tint[2], 1);
          }
        } else {
          // Round a building, node or post: each arm hangs from its own post on
          // the tile's ring (a lone wire: one post), shifted sideways only.
          for (const side of sides.length > 0 ? sides : [0]) {
            const arm = ringedWireArm(side, WIRE_SHIFT, LINE_RING, HEX_SIZE);
            const x = centre.x + arm.x;
            const z = centre.z + arm.z;
            posts.push(Matrix.Translation(x, y, z));
            if (sides.length === 0) continue;
            const yaw = armYaw(side);
            spans.push(armAt(x, y, z, { side, yaw, from: 0, length: arm.length }));
            spanTint.push(tint[0], tint[1], tint[2], 1);
          }
        }
      } else {
        railCount += 1;
        const list = rails[Math.min(Math.max(piece.level, 1), rails.length) - 1];
        for (const arm of armPlacements(railSides(piece.mask), piece.ringed, LINE_RING, HEX_SIZE)) {
          list?.push(armAt(p.x, y, p.z, arm));
        }
      }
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
