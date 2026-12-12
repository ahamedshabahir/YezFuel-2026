import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BirdFlight, birdPose, CloudDrift, AmbientClock, introVeilOpacity } from "../../../src/features/yezfuel/ocean/environment-motion.js";
import { verticalWaterShader } from "../../../src/features/yezfuel/ocean/water-flow.js";
import * as T from "three";
import { updateHeroCamera } from "../../../src/features/yezfuel/ocean/hero-camera.js";

function seeded(seed = 107) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

test("birds wait after arrival, make occasional varied passes, and pause for reduced motion", () => {
  const flight = new BirdFlight(1280 / 720, false, { random: seeded() });
  for (let i = 0; i < 300; i++) assert.equal(flight.advance(1 / 60, false).visible, false);
  assert.equal(flight.elapsed, null, "loading cannot consume the delay");
  assert.ok(flight.initialDelay >= 3 && flight.initialDelay <= 7);
  assert.equal(flight.advance(1, true).visible, false);
  flight.advance(flight.initialDelay, true);
  assert.equal(flight.advance(0, true).phase, "flying");
  const frozen = flight.elapsed;
  assert.equal(flight.advance(2, true, true).visible, false);
  assert.equal(flight.elapsed, frozen);
  const firstRoute = flight.route;
  flight.advance(flight.duration - flight.elapsed, true);
  assert.equal(flight.advance(0, true).visible, false, "offscreen exit before next pass");
  assert.ok(flight.elapsed >= -12 && flight.elapsed <= -6);
  assert.notDeepEqual(flight.route, firstRoute);
  flight.advance(-flight.elapsed + .1, true);
  assert.equal(flight.advance(0, true).pass, 2, "another pass occurs from time alone");
});

test("fixed world routes never reanchor during camera travel and remain above the water", () => {
  const bytes = readFileSync(new URL("../../../public/ocean-hero/webgl/models/seagull.glb", import.meta.url));
  const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
  const bird = gltf.nodes.find(n => n.name === "Plano");
  const positions = gltf.accessors[gltf.meshes[bird.mesh].primitives[0].attributes.POSITION];
  assert.ok(positions.max[0] - positions.min[0] > 2);
  assert.ok(positions.max[1] - positions.min[1] < .2);
  for (const mobile of [false, true]) {
    const aspect = mobile ? 390 / 844 : 1280 / 720;
    for (const zOffset of [0, 4.5, 9]) {
      const camera = new T.PerspectiveCamera(10, aspect, .5, 700);
      updateHeroCamera(camera, 1, new T.Vector2(), new T.Vector2(), mobile, false);
      camera.position.z += zOffset;
      camera.updateMatrixWorld();
      const flight = new BirdFlight(aspect, mobile, { zOffset, random: seeded(89) });
      for (let pass = 0; pass < 8; pass++) {
        const route = flight.route;
        const project = p => new T.Vector3(p.x, p.y, p.z).project(camera);
        assert.ok(Math.abs(project(birdPose(0, route)).x) > 1.15);
        assert.ok(Math.abs(project(birdPose(flight.duration, route)).x) > 1.15);
        for (let time = 0; time < flight.duration - .05; time += .05) {
          const a = birdPose(time, route), b = birdPose(time + .05, route);
          assert.ok((b.x - a.x) * route.direction > 0, "crosses instead of orbiting");
          assert.ok(Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z) < .04);
          assert.ok(a.y > 6.8 && Math.abs(a.bank) <= .035);
        }
        const worldPose = birdPose(flight.duration / 2, route);
        const before = project(worldPose);
        assert.ok(before.y > .35 && before.y < .95, "the pass crosses the visible upper sky");
        camera.position.z += 2; camera.updateMatrixWorld();
        assert.notEqual(project(worldPose).y, before.y, "camera passes the independent bird");
        assert.deepEqual(birdPose(flight.duration / 2, route), worldPose);
        camera.position.z -= 2; camera.updateMatrixWorld();
        flight.chooseRoute();
      }
    }
  }
});

test("cloud wind and fades continue at rest with seamless transparent recycling", () => {
  const clouds = new CloudDrift(1280 / 720, seeded());
  assert.ok(clouds.advance(100, false).every(p => p.opacity === 0));
  const a = clouds.advance(8, true), b = clouds.advance(5, true);
  assert.notDeepEqual(a, b, "no scroll is needed to move or fade clouds");
  assert.deepEqual(clouds.advance(10, true, true), b, "reduced motion freezes wind and fades");
  for (const p of b) assert.ok(p.opacity >= 0 && p.opacity <= .18 && p.y > 4);
  const bank = clouds.banks[0];
  bank.age = bank.duration - .001;
  const exit = clouds.advance(0, true)[0];
  const enter = clouds.advance(.002, true)[0];
  assert.ok(exit.opacity < 1e-7 && enter.opacity < 1e-7, "new life begins only while invisible");
  let previous = clouds.advance(0, true);
  for (let i = 0; i < 10000; i++) {
    const poses = clouds.advance(.05, true);
    poses.forEach((p, j) => {
      assert.ok(Math.abs(p.opacity - previous[j].opacity) < .002, "no fade jumps");
      if (p.opacity > .001 && previous[j].opacity > .001)
        assert.ok(Math.hypot(p.x-previous[j].x, p.z-previous[j].z) < .01, "slow, continuous wind");
    });
    previous = poses;
  }
});

test("ambient simulation is frame-rate independent and spans the complete world corridor", () => {
  const slow = new CloudDrift(390 / 844, seeded()), fast = new CloudDrift(390 / 844, seeded());
  const birdSlow = new BirdFlight(.8, true, { random: seeded() });
  const birdFast = new BirdFlight(.8, true, { random: seeded() });
  for (let i = 0; i < 1200; i++) { slow.advance(1/20, true); birdSlow.advance(1/20, true); }
  for (let i = 0; i < 7200; i++) { fast.advance(1/120, true); birdFast.advance(1/120, true); }
  const a = slow.advance(0, true), b = fast.advance(0, true);
  a.forEach((p, i) => {
    assert.ok(Math.abs(p.x-b[i].x) < 1e-8 && Math.abs(p.opacity-b[i].opacity) < 1e-8);
  });
  assert.ok(Math.abs(birdSlow.elapsed - birdFast.elapsed) < 1e-8);
  assert.deepEqual(birdSlow.route, birdFast.route);
  for (const distance of [0, 2.25, 4.5, 6.75, 9]) {
    assert.ok(a.filter(p => Math.abs(p.z - distance) < 3).length >= 2, "wisps exist throughout the route");
  }
});

test("intro veil fades monotonically without changing the cloud scene", () => {
  assert.equal(introVeilOpacity(0), 1);
  assert.equal(introVeilOpacity(.45), 0);
  let previous = 1;
  for (let p = 0; p <= 1; p += .005) {
    const opacity = introVeilOpacity(p);
    assert.ok(opacity >= 0 && opacity <= previous);
    previous = opacity;
  }
});

test("vertical wave adaptation rotates both scales while preserving lighting and the world-space wake", () => {
  const source = readFileSync(new URL("../../../src/features/yezfuel/ocean/shaders/waterFragment.glsl", import.meta.url), "utf8");
  const shader = verticalWaterShader(source);
  assert.ok(shader.includes("verticalUv(vNormalMapUv+uGlobalMovementDelta)"));
  assert.ok(shader.includes("verticalUv(vNormalMapUv*0.5+uGlobalMovementDelta*0.5)"));
  assert.ok(shader.includes("mapN1.xy*=normalScale"));
  assert.ok(shader.includes("mapN2.xy*=normalScale"));
  assert.ok(shader.includes("vec2 fluidUv=vUv*2.-vec2(0.25,0.5)"));
  assert.ok(shader.includes("return verticalUv(vUv*0.4-texCoordOffset)"));
});


test("atmospheric wall clock keeps ten seconds of motion at slow frame rates and pauses cleanly", () => {
  for (const fps of [5, 10, 30, 60, 120]) {
    const clock = new AmbientClock();
    const clouds = new CloudDrift(16/9, seeded());
    clock.advance(0, true);
    for (let i = 1; i <= fps * 10; i++) clouds.advance(clock.advance(i * 1000/fps, true), true);
    assert.ok(Math.abs(clouds.elapsed - 10) < 1e-8, "unaffected by the 50ms physics cap");
    clock.advance(11000, false); clock.advance(25000, false);
    assert.equal(clock.advance(26000, true), 0, "no hidden-tab catch-up");
    assert.equal(clock.advance(27000, true), 1);
    clock.reset();
    assert.equal(clock.advance(90000, true), 0);
  }
});

test("scrolling and idle views have identical bird/cloud world paths at equal real time", () => {
  const fixed = new BirdFlight(16/9, false, { random: seeded() });
  const traveling = new BirdFlight(16/9, false, { random: seeded() });
  const fixedClouds = new CloudDrift(16/9, seeded());
  const travelingClouds = new CloudDrift(16/9, seeded());
  const clock = new AmbientClock();
  const camera = new T.PerspectiveCamera(10,16/9,.5,700);
  clock.advance(0);
  for (let i = 1; i <= 1200; i++) {
    const delta = clock.advance(i * 50);
    updateHeroCamera(camera, 1, new T.Vector2(), new T.Vector2(), false, false);
    camera.position.z += (Math.sin(i / 100) + 1) * 4.5;
    camera.updateMatrixWorld();
    assert.deepEqual(traveling.advance(delta, true), fixed.advance(delta, true));
    assert.deepEqual(travelingClouds.advance(delta, true), fixedClouds.advance(delta, true));
  }
  const a = fixedClouds.advance(0, true), b = fixedClouds.advance(10, true);
  assert.ok(a.some((p, i) => p.opacity > .1 && b[i].opacity > .1 && Math.abs(p.x - b[i].x) >= 1.3), "visible gentle wind across a ten-second idle period");
});
