import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { INTRO_DURATION, IntroTimeline, updateHeroCamera } from "../../../src/features/yezfuel/ocean/hero-camera.js";
import { cloudOpacity } from "../../../src/features/yezfuel/ocean/atmosphere.js";

test("camera starts during loading and hands off without resetting position or speed", () => {
  for (const loadingTime of [0, .25, 1, 3, 8]) {
    const clock = new IntroTimeline();
    const camera = new T.PerspectiveCamera(10, 16 / 9, .5, 700);
    if (loadingTime) {
      clock.advance(1 / 60, false);
      updateHeroCamera(camera, clock.progress, new T.Vector2(), new T.Vector2(), false, false);
      assert.ok(camera.position.y < 149, "visible descent from the first loading frame");
      clock.advance(Math.max(0, loadingTime - 1 / 60), false);
      assert.ok(clock.progress > 0 && clock.progress <= .12);
    }
    const position = clock.progress, velocity = clock.rate;
    assert.equal(clock.advance(0, true), position, "readiness cannot reset the camera");
    const next = clock.advance(1e-5, true);
    assert.ok(Math.abs((next - position) / 1e-5 - velocity) < .00001, "velocity is continuous at readiness");
    let previous = next;
    for (let frame = 0; frame < 240; frame++) {
      const p = clock.advance(1 / 60, true);
      assert.ok(p >= previous && p <= 1);
      previous = p;
    }
    assert.equal(previous, 1);
  }
});

test("descent settles continuously into the reference camera, including pointer offset", () => {
  for (const mobile of [false, true]) {
    const camera = new T.PerspectiveCamera(10, 16 / 9, .5, 700);
    const mouse = new T.Vector2(.7, -.3), slowMouse = new T.Vector2(.65, -.25);
    updateHeroCamera(camera, 1 - 1e-5, mouse, slowMouse, mobile, false);
    const before = camera.position.clone(), orientation = camera.quaternion.clone();
    updateHeroCamera(camera, 1, mouse, slowMouse, mobile, false);
    assert.ok(before.distanceTo(camera.position) < 1e-6, "no final-frame position jump");
    assert.ok(orientation.angleTo(camera.quaternion) < 1e-6, "no final-frame rotation jump");
    const settled = camera.position.clone();
    for (let i = 0; i < 300; i++) updateHeroCamera(camera, 1, mouse, slowMouse, mobile, false);
    assert.ok(settled.distanceTo(camera.position) < 1e-9, "pointer pivot does not accumulate drift");
    updateHeroCamera(camera, 1, new T.Vector2(), new T.Vector2(), mobile, false);
    const reference = new T.PerspectiveCamera(10, 16 / 9, .5, 700);
    reference.position.set(0, 30, 15);
    reference.lookAt(0, 0, 0);
    reference.translateY(mobile ? -1 : -.5);
    assert.ok(reference.position.distanceTo(camera.position) < 1e-9);
    assert.ok(reference.quaternion.angleTo(camera.quaternion) < 1e-7);
  }
});

test("clouds are already transparent before near-plane crossing and fade continuously", () => {
  const camera = new T.PerspectiveCamera(10, 16 / 9, .5, 700);
  for (const height of [89, 73, 55]) {
    let previous = 1;
    for (let frame = 0; frame <= Math.ceil(INTRO_DURATION * 60); frame++) {
      updateHeroCamera(camera, frame / (INTRO_DURATION * 60), new T.Vector2(), new T.Vector2(), false, false);
      const opacity = cloudOpacity(camera.position.y, height);
      assert.ok(opacity <= previous + 1e-9, "no cloud reset while descending");
      assert.ok(previous - opacity < .085, "no opacity pop at 60fps");
      if (camera.position.y - height <= 8) assert.equal(opacity, 0);
      previous = opacity;
    }
    assert.equal(previous, 0, "no residual cloud at the ocean handoff");
  }
});

test("loading cloud objects survive the handoff without replacing their textures", async () => {
  const { AtmosphereClouds } = await import('../../../src/features/yezfuel/ocean/atmosphere.js');
  const texture = new T.Texture();
  const clouds = new AtmosphereClouds(texture, { capabilities: { getMaxAnisotropy: () => 8 } });
  const camera = new T.PerspectiveCamera(10, 16 / 9, .5, 700);
  updateHeroCamera(camera, 0, new T.Vector2(), new T.Vector2(), false, false);
  clouds.update(camera, 0, false);
  const start = clouds.banks.map(bank => ({ id: bank.uuid, position: bank.position.clone(), opacity: bank.material.uniforms.uOpacity.value }));
  // Scene-ready redraw must match the cloud-only loading frame exactly.
  clouds.update(camera, 0, false);
  clouds.banks.forEach((bank, i) => {
    assert.equal(bank.uuid, start[i].id);
    assert.equal(bank.material.uniforms.uMap.value, texture);
    assert.equal(bank.material.uniforms.uOpacity.value, start[i].opacity);
    assert.ok(bank.position.equals(start[i].position));
  });
  clouds.dispose();
});
