import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector2 } from 'three';
import { OceanFluid } from '../../../src/features/yezfuel/ocean/fluid.js';

test('camera-only and invalid frames cannot contaminate fluid textures', () => {
  for (const dt of [0, -1, NaN, Infinity]) {
    // An uninitialized solver has no GPU resources: accessing any would fail.
    assert.doesNotThrow(() => OceanFluid.prototype.update.call({}, dt, 0, null));
  }
});

test('slow render frames retain a bounded, finite fluid step and restore the target', () => {
  let runs = 0;
  const target = { name: 'previous target' };
  let restored;
  const pass = () => ({ texture: {}, run() { runs++; } });
  const solver = {
    movement: new Vector2(),
    shared: { uDelta: {}, uTime: {}, uNormalizedDelta: {} },
    renderer: { getRenderTarget: () => target, setRenderTarget: value => { restored = value; } },
    passes: Object.fromEntries(['curl','vorticity','force','divergence','clear','pressure','gradient','advection'].map(name => [name, pass()])),
  };
  OceanFluid.prototype.update.call(solver, .1, 10, new Vector2(.00005, 0));
  assert.equal(solver.shared.uNormalizedDelta.value, 1);
  assert.equal(solver.shared.uDelta.value, 1 / 60);
  assert.equal(runs, 8);
  assert.equal(restored, target);
});
