import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import {
  BUILDING_COLORS as C,
  MACHINE_SCALE,
  WINDMILL_BLADES,
} from '../procedural/buildings/building-config.js';
import { levelScale } from '../procedural/buildings/building-models.js';
import type { TerrainClock } from './terrain-plugin.js';

// Windmill blades on the map (#874 C5a, mockup M3 "m3-windmills"): every
// windmill's sails are ONE mesh, a thin instance per windmill, so the whole
// isle's blades are a single draw call, and none while it has no windmill.
// The mesh holds the most sails any level has (6), each pointing up from the
// hub with its own index; the vertex shader turns every sail about the hub's
// axle off the terrain clock and hides the indices past the windmill's own
// count (4 at level 1). Speed comes from the tile's wind (`PublicTile.wind`,
// the server's own number) and nothing else: this file works out no power.
// A resting windmill, reduced motion, a low tier and WebGPU (the plugin is
// GLSL only) stand still, as C4's wind arrows do. Under WebGPU the mesh is
// baked as four fixed sails for every level. Sails are cream wool on brass
// spars with a red stitch and, it being a frosty isle, snow along their rims.

/** One windmill's blades as the field draws them. */
export interface BladeSpot {
  /** Where its tower stands (the building's placement). */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** The building placement's scale and heading. */
  readonly scale: number;
  readonly yaw?: number;
  readonly level: number;
  /** The tile's wind, 1–3 (`PublicTile.wind`); anything else is the gentlest. */
  readonly wind: number | undefined;
  /** Napping (paused for upkeep and the like): the sails stand still. */
  readonly resting: boolean;
}

/** What the shader needs for one windmill. */
export interface BladeInstance {
  readonly matrix: Matrix;
  /** Where in its turn the sails start (0–1), so the windmills aren't in step. */
  readonly phase: number;
  /** Turns a second (0 while resting). */
  readonly rps: number;
  /** How many sails. */
  readonly count: number;
}

/** A windmill's own turn offset (0–1): the same every time for the same spot. */
export function bladePhase(x: number, z: number): number {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

/** Turns a second at a tile's wind: 1 gentle, 2 steady, 3 fast; no wind is the gentlest. */
export function bladeSpeed(wind: number | undefined): number {
  const i = Math.max(1, Math.min(3, Math.round(wind ?? 1))) - 1;
  return WINDMILL_BLADES.rps[i] ?? WINDMILL_BLADES.rps[0];
}

/** How many sails a level has (past the table, its last entry). */
export function bladeCount(level: number): number {
  const i = Math.max(0, Math.min(level, WINDMILL_BLADES.counts.length) - 1);
  return WINDMILL_BLADES.counts[i] ?? WINDMILL_BLADES.counts[0];
}

/** Where each windmill's sails hang and how they turn (pure, so it's unit-tested). */
export function bladeInstances(spots: readonly BladeSpot[]): BladeInstance[] {
  const hub = WINDMILL_BLADES.hub;
  // The tower stands at `MACHINE_SCALE` (the model is bigger than it is built), so its hub does too.
  const k = MACHINE_SCALE['windmill'] ?? 1;
  return spots.map((s) => {
    const { across, up } = levelScale(s.level);
    const yaw = s.yaw ?? 0;
    // The axle sits in front of the tower (-z at yaw 0); turn that offset with the building.
    const out = hub.z * across * s.scale * k;
    const matrix = Matrix.Compose(
      new Vector3(s.scale * across * k, s.scale * across * k, s.scale * across * k),
      Quaternion.RotationYawPitchRoll(yaw, 0, 0),
      new Vector3(
        s.x + Math.sin(yaw) * out,
        s.y + hub.y * up * s.scale * k,
        s.z + Math.cos(yaw) * out,
      ),
    );
    return {
      matrix,
      phase: bladePhase(s.x, s.z),
      rps: s.resting ? 0 : bladeSpeed(s.wind),
      count: bladeCount(s.level),
    };
  });
}

/** Per instance: its start phase, turns a second and sail count. */
export const SPIN_ATTRIBUTE = 'bladeSpin';
/** Per vertex: which sail it belongs to. */
export const INDEX_ATTRIBUTE = 'bladeIndex';

/** One box as flat-shaded vertex data (24 vertices, 12 triangles). */
function addBox(
  out: { p: number[]; n: number[]; c: number[]; i: number[] },
  size: readonly [number, number, number],
  at: readonly [number, number, number],
  color: string,
): void {
  const [w, h, d] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const col = Color3.FromHexString(color).toLinearSpace();
  const faces: readonly (readonly [number[], number[][]])[] = [
    [
      [0, 0, -1],
      [
        [-w, -h, -d],
        [-w, h, -d],
        [w, h, -d],
        [w, -h, -d],
      ],
    ],
    [
      [0, 0, 1],
      [
        [w, -h, d],
        [w, h, d],
        [-w, h, d],
        [-w, -h, d],
      ],
    ],
    [
      [-1, 0, 0],
      [
        [-w, -h, d],
        [-w, h, d],
        [-w, h, -d],
        [-w, -h, -d],
      ],
    ],
    [
      [1, 0, 0],
      [
        [w, -h, -d],
        [w, h, -d],
        [w, h, d],
        [w, -h, d],
      ],
    ],
    [
      [0, 1, 0],
      [
        [-w, h, -d],
        [-w, h, d],
        [w, h, d],
        [w, h, -d],
      ],
    ],
    [
      [0, -1, 0],
      [
        [-w, -h, d],
        [-w, -h, -d],
        [w, -h, -d],
        [w, -h, d],
      ],
    ],
  ];
  for (const [normal, corners] of faces) {
    const base = out.p.length / 3;
    for (const [x, y, z] of corners) {
      out.p.push((x ?? 0) + at[0], (y ?? 0) + at[1], (z ?? 0) + at[2]);
      out.n.push(normal[0] ?? 0, normal[1] ?? 0, normal[2] ?? 0);
      out.c.push(col.r, col.g, col.b, 1);
    }
    out.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/** One sail pointing up (+y) from the hub, facing -z: spar, wool, stitch, snow. */
function oneSail(): { p: number[]; n: number[]; c: number[]; i: number[] } {
  const sail = { p: [] as number[], n: [] as number[], c: [] as number[], i: [] as number[] };
  const len = WINDMILL_BLADES.length;
  // TUNE: every size below.
  addBox(sail, [0.03, len, 0.022], [0, len / 2, 0], C.cwBrass);
  addBox(sail, [0.115, len * 0.55, 0.012], [0.07, len * 0.62, 0.002], C.cwWool);
  addBox(sail, [0.014, len * 0.45, 0.014], [0.07, len * 0.62, -0.004], C.cwStitch);
  addBox(sail, [0.12, 0.024, 0.016], [0.07, len * 0.62 + len * 0.275, 0.002], C.cwSnow);
  addBox(sail, [0.05, 0.03, 0.03], [0, len + 0.005, 0], C.cwSnow);
  return sail;
}

/**
 * Every sail of the mesh: `slots` copies of one sail, each tagged with its
 * index. With `bake` they're turned into their places here (a fixed set, for
 * WebGPU, where no shader turns them); otherwise all point up and the shader
 * places them.
 */
export function bladeData(slots: number, bake: boolean): { data: VertexData; index: number[] } {
  const one = oneSail();
  const data = new VertexData();
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const index: number[] = [];
  const verts = one.p.length / 3;
  for (let k = 0; k < slots; k++) {
    const a = bake ? (k / slots) * Math.PI * 2 : 0;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    for (let v = 0; v < verts; v++) {
      const [x, y, z] = [one.p[v * 3] ?? 0, one.p[v * 3 + 1] ?? 0, one.p[v * 3 + 2] ?? 0];
      const [nx, ny, nz] = [one.n[v * 3] ?? 0, one.n[v * 3 + 1] ?? 0, one.n[v * 3 + 2] ?? 0];
      positions.push(cos * x - sin * y, sin * x + cos * y, z);
      normals.push(cos * nx - sin * ny, sin * nx + cos * ny, nz);
      index.push(k);
    }
    colors.push(...one.c);
    for (const i of one.i) indices.push(i + k * verts);
  }
  data.positions = positions;
  data.normals = normals;
  data.colors = colors;
  data.indices = indices;
  return { data, index };
}

class BladePlugin extends MaterialPluginBase {
  private readonly clock: TerrainClock;
  private readonly moving: () => boolean;

  constructor(material: Material, clock: TerrainClock, moving: () => boolean) {
    super(material, 'Blade', 220, { BLADE_SPIN: false });
    this.clock = clock;
    this.moving = moving;
    this._enable(true);
  }

  override getClassName(): string {
    return 'BladePlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL;
  }

  override prepareDefines(defines: MaterialDefines, _scene: Scene, mesh: AbstractMesh): void {
    defines['BLADE_SPIN'] = mesh.isVerticesDataPresent(SPIN_ATTRIBUTE);
  }

  override getAttributes(attributes: string[], _scene: Scene, mesh: AbstractMesh): void {
    if (mesh.isVerticesDataPresent(SPIN_ATTRIBUTE))
      attributes.push(SPIN_ATTRIBUTE, INDEX_ATTRIBUTE);
  }

  override getUniforms(): {
    ubo: { name: string; size: number; type: string }[];
    vertex: string;
    fragment: string;
  } {
    return {
      ubo: [
        { name: 'bladeTime', size: 1, type: 'float' },
        { name: 'bladeMoving', size: 1, type: 'float' },
      ],
      vertex: 'uniform float bladeTime;\nuniform float bladeMoving;',
      fragment: '',
    };
  }

  override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    uniformBuffer.updateFloat('bladeTime', this.clock.time);
    uniformBuffer.updateFloat('bladeMoving', this.moving() ? 1 : 0);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: /* glsl */ `
#ifdef BLADE_SPIN
attribute vec3 bladeSpin;
attribute float bladeIndex;
float bladeAngle = 0.0;
#endif
`,
      // Turn about the hub (the instance's own origin) in the x–y plane: the
      // sails face -z. Sails past this windmill's count collapse to the hub.
      CUSTOM_VERTEX_UPDATE_POSITION: /* glsl */ `
#ifdef BLADE_SPIN
{
  float bladeN = bladeSpin.z;
  if (bladeIndex > bladeN - 0.5) {
    positionUpdated = vec3(0.0);
  } else {
    float turns = bladeSpin.x + bladeMoving * bladeTime * bladeSpin.y + bladeIndex / bladeN;
    bladeAngle = fract(turns) * 6.2831853;
    float bc = cos(bladeAngle);
    float bs = sin(bladeAngle);
    positionUpdated = vec3(
      bc * positionUpdated.x - bs * positionUpdated.y,
      bs * positionUpdated.x + bc * positionUpdated.y,
      positionUpdated.z);
  }
}
#endif
`,
      CUSTOM_VERTEX_UPDATE_NORMAL: /* glsl */ `
#ifdef BLADE_SPIN
{
  float nc = cos(bladeAngle);
  float ns = sin(bladeAngle);
  normalUpdated = vec3(
    nc * normalUpdated.x - ns * normalUpdated.y,
    ns * normalUpdated.x + nc * normalUpdated.y,
    normalUpdated.z);
}
#endif
`,
    };
  }
}

/** The map's windmill sails: `set` redraws them all from the latest placements. */
export class BladeField {
  private readonly mesh: Mesh;
  private readonly material: PBRMaterial;
  private readonly spins: boolean;
  private drawn = 0;

  constructor(scene: Scene, clock: TerrainClock, moving: () => boolean) {
    const material = new PBRMaterial('windmill-blades-mat', scene);
    material.albedoColor = Color3.White(); // vertex colours multiply this
    material.metallic = 0;
    material.roughness = 0.45; // TUNE: the same soft vinyl as the buildings
    material.backFaceCulling = false;
    this.material = material;
    const spins = material.shaderLanguage === ShaderLanguage.GLSL;
    this.spins = spins;
    const { data, index } = bladeData(spins ? Math.max(...WINDMILL_BLADES.counts) : 4, !spins);
    const mesh = new Mesh('windmill-blades', scene);
    data.applyToMesh(mesh, false);
    if (spins) {
      mesh.setVerticesData(INDEX_ATTRIBUTE, index, false, 1);
      new BladePlugin(material, clock, moving);
    }
    mesh.material = material;
    mesh.isPickable = false;
    // Its own bounds are one sail at the origin: the windmills are all over the map.
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.setEnabled(false);
    this.mesh = mesh;
  }

  /** How many windmills' sails are drawn. */
  get count(): number {
    return this.drawn;
  }

  /** Redraws the sails; with none the mesh is switched off, so it costs no draw call. */
  set(spots: readonly BladeSpot[]): void {
    this.drawn = spots.length;
    if (spots.length === 0) {
      this.mesh.setEnabled(false);
      return;
    }
    const placed = bladeInstances(spots);
    const matrices = new Float32Array(placed.length * 16);
    const spin = new Float32Array(placed.length * 3);
    placed.forEach((b, i) => {
      b.matrix.copyToArray(matrices, i * 16);
      spin.set([b.phase, b.rps, b.count], i * 3);
    });
    this.mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
    if (this.spins) this.mesh.thinInstanceSetBuffer(SPIN_ATTRIBUTE, spin, 3, false);
    this.mesh.setEnabled(true);
  }

  /** The mesh, for tests and the dev hook. */
  get blades(): Mesh {
    return this.mesh;
  }

  dispose(): void {
    this.mesh.dispose(false, false);
    this.material.dispose();
  }
}
