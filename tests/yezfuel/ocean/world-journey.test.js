import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { updateHeroCamera } from "../../../src/features/yezfuel/ocean/hero-camera.js";
import { shipStoryPose } from "../../../src/features/yezfuel/ocean/story-motion.js";
import { worldJourney, applyJourneyCamera, journeyWakeShader } from "../../../src/features/yezfuel/ocean/world-journey.js";

test("world travel retains the established vessel framing", () => {
  for (const [aspect, mobile] of [[1280/720, false], [949/908, true], [390/844, true]]) {
    const oldCamera = new T.PerspectiveCamera(10, aspect, .5, 700);
    const camera = oldCamera.clone();
    for (const pointer of [new T.Vector2(), new T.Vector2(.8, -.8), new T.Vector2(-.8, .8)]) {
      let lastShipZ = -Infinity;
      for (let progress = 0; progress <= 4; progress += .025) {
        const journey = worldJourney(progress, mobile);
        updateHeroCamera(oldCamera, 1, pointer, pointer, mobile, false);
        updateHeroCamera(camera, 1, pointer, pointer, mobile, false);
        applyJourneyCamera(camera, journey.distance);
        const oldShip = shipStoryPose(progress, mobile);
        const before = new T.Vector3(oldShip.x, -.15, oldShip.z).project(oldCamera);
        const after = new T.Vector3(journey.ship.x, -.15, journey.ship.z).project(camera);
        assert.ok(before.distanceTo(after) < 1e-12, "preserve the existing screen path and scale");
        assert.ok(journey.ship.z > lastShipZ, "vessel really advances in world space");
        lastShipZ = journey.ship.z;
      }
    }
  }
});

test("wake remains aligned with the world vessel across the complete journey", () => {
  for (const mobile of [false, true]) for (let p = 0; p <= 4; p += .01) {
    const { ship, distance, wake } = worldJourney(p, mobile);
    // Stationary 15-unit ocean UVs plus the translated simulation window.
    const sample = { x: .75 + ship.x * 2 / 15, y: .5 - ship.z * 2 / 15 + distance * 2 / 15 };
    assert.ok(Math.abs(sample.x - wake.x) < 1e-12 && Math.abs(sample.y - wake.y) < 1e-12);
    assert.ok(wake.x > 0 && wake.x < 1 && wake.y > 0 && wake.y < 1);
  }
  const source = readFileSync(new URL("../../../src/features/yezfuel/ocean/shaders/waterFragment.glsl", import.meta.url), "utf8");
  const shader = journeyWakeShader(source);
  assert.ok(shader.includes("uniform vec2 uWakeFieldOrigin;"));
  assert.ok(shader.includes("vec2(-uWakeFieldOrigin.x,uWakeFieldOrigin.y)*2./15."));
});

test("world travel reverses without accumulating offsets or changing the intro pose", () => {
  const camera = new T.PerspectiveCamera(10, 1280/720, .5, 700);
  const neutral = new T.Vector2();
  updateHeroCamera(camera, 1, neutral, neutral, false, false);
  const start = camera.matrixWorld.clone();
  for (const p of [1, 3, 4, 2, 0, 4, 0]) {
    updateHeroCamera(camera, 1, neutral, neutral, false, false);
    applyJourneyCamera(camera, worldJourney(p).distance);
    if (p === 0) assert.deepEqual(camera.matrixWorld, start);
  }
  assert.deepEqual(worldJourney(-1), worldJourney(0));
  assert.deepEqual(worldJourney(8), worldJourney(4));
});
