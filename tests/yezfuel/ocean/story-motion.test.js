import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { shipStoryPose, chapterStoryPose, vesselWakeUV } from "../../../src/features/yezfuel/ocean/story-motion.js";
import { updateHeroCamera } from "../../../src/features/yezfuel/ocean/hero-camera.js";

test("ship progresses down the settled camera view without horizontal travel", () => {
  for (const mobile of [false, true]) {
    const camera = new T.PerspectiveCamera(10, mobile ? 390 / 844 : 1280 / 720, .5, 700);
    updateHeroCamera(camera, 1, new T.Vector2(), new T.Vector2(), mobile, false);
    let previousY = -Infinity;
    for (let p = 0; p <= 4; p += .025) {
      const pose = shipStoryPose(p, mobile);
      const projected = new T.Vector3(pose.x, 0, pose.z - .3).project(camera);
      const screenY = (1 - projected.y) / 2;
      assert.ok(screenY > previousY);
      assert.ok(screenY > .15 && screenY < .85);
      assert.ok(Math.abs(projected.x) < 1e-8);
      assert.equal(pose.heading, -Math.PI);
      previousY = screenY;
      const wake = vesselWakeUV(pose.x, pose.z);
      assert.ok(wake.x > 0 && wake.x < 1 && wake.y > 0 && wake.y < 1);
    }
    assert.deepEqual(shipStoryPose(-1, mobile), shipStoryPose(0, mobile));
    assert.deepEqual(shipStoryPose(5, mobile), shipStoryPose(4, mobile));
  }
});

test("chapters alternate sides, rise from below, and reverse without stored offsets", () => {
  for (let index = 0; index < 4; index++) {
    const at = index + 1;
    for (let part = 0; part < 5; part++) {
      const entry = chapterStoryPose(at - .5, index, 720, part);
      const settled = chapterStoryPose(at, index, 720, part);
      const exit = chapterStoryPose(at + .5, index, 720, part);
      assert.ok(entry.y > settled.y && settled.y > exit.y);
      assert.equal(settled.y, 0);
      assert.equal(settled.alpha, 1);
      assert.equal(settled.side, index % 2 ? "right" : "left");
      assert.equal(settled.interactive, true);
      assert.equal(entry.interactive, false);
      assert.deepEqual(chapterStoryPose(at - .5, index, 720, part), entry);
    }
    assert.equal(chapterStoryPose(0, index, 720).alpha, 0);
    if (index < 3) assert.equal(chapterStoryPose(4, index, 720).alpha, 0);
  }
});
