import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import { BUILDING_COLORS as C, MACHINE_GLOW } from './building-config.js';
import type { MachineLight } from './building-models.js';

// A working Clockwork Isle machine's windows and lamps at night (#874 C5c):
// ONE thin-instanced emissive mesh for every machine on the map, a unit box
// per window or lamp. It costs a single draw call, and none while there is
// nothing to light: by day only a powered Beacon's lantern (lit round the
// clock) is drawn; after dark every working machine's windows join it. The
// machines' own bodies already paint those windows warm; this adds the light.

/** One window's box as an instance matrix, on a machine placed by `placement`. */
export function lightMatrix(light: MachineLight, placement: Matrix): Matrix {
  const { grow, lift } = MACHINE_GLOW;
  return Matrix.Compose(
    new Vector3(light.w * grow, light.h * grow, light.d + lift * 2),
    Quaternion.Identity(),
    new Vector3(light.x, light.y, light.z),
  ).multiply(placement);
}

/** One light as an instance: its box's matrix, and whether it also shines by day. */
export interface GlowInstance {
  readonly matrix: Matrix;
  readonly always: boolean;
}

export class MachineGlow {
  readonly #mesh: Mesh;
  #lights: readonly GlowInstance[] = [];
  readonly #material: StandardMaterial;
  #night = false;

  constructor(scene: Scene) {
    const mesh = CreateBox('machine-glow', { size: 1 }, scene);
    const material = new StandardMaterial('machine-glow-mat', scene);
    material.disableLighting = true;
    material.diffuseColor = Color3.Black();
    material.specularColor = Color3.Black();
    material.emissiveColor = Color3.FromHexString(C.cwWindowNight)
      .toLinearSpace()
      .scale(MACHINE_GLOW.strength);
    material.alphaMode = Constants.ALPHA_DISABLE;
    mesh.material = material;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.setEnabled(false);
    this.#mesh = mesh;
    this.#material = material;
  }

  /** Replaces every light. By day only the ones lit round the clock are drawn. */
  set(lights: readonly GlowInstance[]): void {
    this.#lights = lights;
    this.#apply();
  }

  setNight(night: boolean): void {
    this.#night = night;
    this.#apply();
  }

  /** How many lights are drawn now, and whether the mesh is (a draw call) at all. */
  get stats(): { readonly lights: number; readonly drawn: boolean } {
    const lights = this.#shown().length;
    return { lights, drawn: lights > 0 };
  }

  #shown(): readonly GlowInstance[] {
    return this.#night ? this.#lights : this.#lights.filter((l) => l.always);
  }

  #apply(): void {
    const shown = this.#shown();
    const data = new Float32Array(shown.length * 16);
    shown.forEach((l, i) => {
      l.matrix.copyToArray(data, i * 16);
    });
    this.#mesh.thinInstanceSetBuffer('matrix', shown.length > 0 ? data : null, 16, false);
    this.#mesh.setEnabled(shown.length > 0);
  }

  dispose(): void {
    this.#mesh.dispose();
    this.#material.dispose();
  }
}
