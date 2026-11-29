import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, describe, expect, it } from 'vitest';
import { BuildingField, type BuildingPlacement } from './building-field.js';

describe('BuildingField machine lights (#874 C5c)', () => {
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

  const machine = (id: string, i: number, extra: Partial<BuildingPlacement> = {}) =>
    ({ buildingId: id, lit: null, x: i * 2, z: 0, ...extra }) satisfies BuildingPlacement;
  const ids = ['windmill', 'sorter', 'rail-depot', 'research-bench', 'gift-wrapper'];

  it('draws every working machine light in ONE shared mesh, at night only', () => {
    const field = new BuildingField(new Scene(engine));
    field.set(ids.map((id, i) => machine(id, i)));
    const day = field.stats.meshes;
    field.setNight(true);
    expect(field.stats.meshes).toBe(day + 1);
    // Twice the machines, the same one mesh.
    field.set([...ids, ...ids].map((id, i) => machine(id, i)));
    expect(field.stats.meshes).toBe(day + 1);
    field.setNight(false);
    expect(field.stats.meshes).toBe(day);
  });

  it('lights nothing for resting or unpowered machines', () => {
    const field = new BuildingField(new Scene(engine));
    for (const state of [{ asleep: true }, { unpowered: true }]) {
      field.set(ids.map((id, i) => machine(id, i, state)));
      field.setNight(false);
      const day = field.stats.meshes;
      field.setNight(true);
      expect(field.stats.meshes, JSON.stringify(state)).toBe(day);
    }
  });

  it('lights a powered Beacon by day in the same shared mesh (no mesh of its own)', () => {
    const field = new BuildingField(new Scene(engine));
    field.set([machine('clockwork-beacon', 0, { lit: true })]);
    const day = field.stats.meshes;
    field.setNight(true);
    expect(field.stats.meshes).toBe(day);
    field.set([
      machine('clockwork-beacon', 0, { lit: true }),
      ...ids.map((id, i) => machine(id, i + 1)),
    ]);
    expect(field.stats.meshes).toBe(day + ids.length);
  });
});
