import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, describe, expect, it } from 'vitest';
import { MACHINE_SCALE, WINDMILL_BLADES } from '../procedural/buildings/building-config.js';
import { levelScale } from '../procedural/buildings/building-models.js';
import {
  BladeField,
  bladeCount,
  bladeData,
  bladeInstances,
  bladePhase,
  bladeSpeed,
  type BladeSpot,
} from './blade-field.js';
import { TerrainClock } from './terrain-plugin.js';

const spot = (over: Partial<BladeSpot> = {}): BladeSpot => ({
  x: 1,
  y: 0.2,
  z: -2,
  scale: 1.2,
  level: 1,
  wind: 2,
  resting: false,
  ...over,
});

describe('windmill blades (#874 C5a)', () => {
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

  it('turns faster the windier the tile, in the server pace ratio 75 : 100 : 150', () => {
    const [a, b, c] = [bladeSpeed(1), bladeSpeed(2), bladeSpeed(3)];
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(a / b).toBeCloseTo(0.75, 2);
    expect(c / b).toBeCloseTo(1.5, 2);
    // No wind number: the gentlest, never a stopped or a runaway mill.
    expect(bladeSpeed(undefined)).toBe(a);
    expect(bladeSpeed(9)).toBe(c);
  });

  it('has four sails at level 1 and six at level 2, and a mesh that holds the most', () => {
    expect(bladeCount(1)).toBe(4);
    expect(bladeCount(2)).toBe(6);
    expect(bladeCount(7)).toBe(6);
    const { data, index } = bladeData(Math.max(...WINDMILL_BLADES.counts), false);
    expect(new Set(index)).toEqual(new Set([0, 1, 2, 3, 4, 5]));
    expect(index).toHaveLength((data.positions ?? []).length / 3);
    // Cheap: six sails stay a few hundred triangles.
    expect((data.indices ?? []).length / 3).toBeLessThan(500);
  });

  it('hangs the sails on the tower hub, scaled and turned with the building', () => {
    const [one] = bladeInstances([spot({ level: 2, yaw: 0 })]);
    const { across, up } = levelScale(2);
    const k = MACHINE_SCALE['windmill'] ?? 1;
    const m = one?.matrix.m ?? [];
    expect(m[12]).toBeCloseTo(1);
    expect(m[13]).toBeCloseTo(0.2 + WINDMILL_BLADES.hub.y * up * 1.2 * k);
    expect(m[14]).toBeCloseTo(-2 + WINDMILL_BLADES.hub.z * across * 1.2 * k);
    expect(one?.count).toBe(6);
    // Turned a quarter, the axle's offset swings to the side.
    const [turned] = bladeInstances([spot({ yaw: Math.PI / 2 })]);
    expect(turned?.matrix.m[12]).toBeCloseTo(1 + WINDMILL_BLADES.hub.z * 1.2 * k);
    expect(turned?.matrix.m[14]).toBeCloseTo(-2, 5);
  });

  it('reads speed only from the tile wind, and stands a resting windmill still', () => {
    const [windy, calm, resting] = bladeInstances([
      spot({ wind: 3 }),
      spot({ wind: 1 }),
      spot({ wind: 3, resting: true }),
    ]);
    expect(windy?.rps).toBeGreaterThan(calm?.rps ?? 0);
    expect(resting?.rps).toBe(0);
  });

  it('gives each windmill its own phase, the same every time', () => {
    expect(bladePhase(1, 2)).toBe(bladePhase(1, 2));
    expect(bladePhase(1, 2)).not.toBe(bladePhase(2, 1));
    expect(bladePhase(1, 2)).toBeGreaterThanOrEqual(0);
    expect(bladePhase(1, 2)).toBeLessThan(1);
  });

  it('is one mesh with one instance each, and no draw call with no windmill', () => {
    const scene = new Scene(engine);
    const field = new BladeField(scene, new TerrainClock(), () => false);
    expect(field.blades.isEnabled()).toBe(false);
    field.set([spot(), spot({ x: 5, level: 2 }), spot({ x: 9, wind: 3 })]);
    expect(field.count).toBe(3);
    expect(field.blades.isEnabled()).toBe(true);
    expect(field.blades.thinInstanceCount).toBe(3);
    expect(scene.meshes.filter((m) => m.name === 'windmill-blades')).toHaveLength(1);
    field.set([]);
    expect(field.count).toBe(0);
    expect(field.blades.isEnabled()).toBe(false);
  });
});
