import {asset} from "./assets.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { acquireKTX2 } from "../rendering/ktx2.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { OceanFluid } from "./fluid.js";
import { AtmosphereClouds } from "./atmosphere.js";
import { updateHeroCamera } from "./hero-camera.js";
import { OceanPost } from "./ocean-post.js";
import { shipStoryPose } from "./story-motion.js";
import { worldJourney, applyJourneyCamera, journeyWakeShader } from "./world-journey.js";
import { BirdFlight, CloudDrift } from "./environment-motion.js";
import { verticalWaterShader } from "./water-flow.js";
import waterVertex from "./shaders/waterVertex.glsl?raw";
import waterFragment from "./shaders/waterFragment.glsl?raw";
const clamp = T.MathUtils.clamp,
  lerp = T.MathUtils.lerp;
let seed = 1047;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const rand = (a, b) => lerp(a, b, random());

export class OceanScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.pointer = new T.Vector2();
    this.mouse = new T.Vector2();
    this.slowMouse = new T.Vector2();
    this.time = 0;
    this.cloudTime = 0;
    this.renderScale = 1;
    this.fluidElapsed = 0;
    this.motion = new T.Vector2(0, 0.000001);
    this.wakeMotion = new T.Vector2();
    this.hasSailed = false;
    this.movement = new T.Vector2();
    this.ready = false;
    this.disposed = false;
    this.resources = new Set();
    this.introProgress = 0;
    this.canvas.dataset.birdState = "waiting";
    this.canvas.dataset.birdVisible = "false";
    this.reduced = false;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor("#c6d6df");
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.VSMShadowMap;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#07192d");
    this.camera = new T.PerspectiveCamera(10, 1, 0.5, 700);
    this.camera.position.set(0, 150, .001);
    this.camera.lookAt(0, 0, 0);
    this.clockUniform = { value: 0 };
    this.birdClockUniform = { value: 0 };
    this.resize();
  }
  async init() {
    const manager = new T.LoadingManager();
    const texture = new T.TextureLoader(manager);
    this.ktxLease = acquireKTX2(this.renderer);
    const ktx = this.ktxLease.loader;
    this.draco = new DRACOLoader(manager).setDecoderPath(asset("draco/")).setWorkerLimit(2);
    const gltf = new GLTFLoader(manager).setDRACOLoader(this.draco).setKTX2Loader(ktx);
    const track = resource => {
      if (this.disposed) resource.dispose();
      else this.resources.add(resource);
    };
    const loadModel = async name => {
      const model = await gltf.loadAsync(asset("webgl/optimized/" + name));
      model.scene.traverse(object => {
        if (object.geometry) track(object.geometry);
        for (const material of [object.material].flat().filter(Boolean)) {
          track(material);
          for (const value of Object.values(material)) {
            if (value?.isTexture) track(value);
          }
        }
      });
      return model;
    };
    const loadTexture = async (
      name,
      { color = false, repeat = false } = {},
    ) => {
      const path = asset("webgl/" + name);
      const t = await (name.endsWith(".ktx2")
        ? ktx.loadAsync(path)
        : texture.loadAsync(path));
      t.flipY = !name.endsWith(".ktx2");
      if (color) t.colorSpace = T.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
      track(t);
      return t;
    };
    // Paint the actual atmospheric scene while the larger models decode.
    // The same bank objects remain in place when the camera starts descending.
    const cloudsReady = loadTexture("optimized/clouds/atmosphere-cloud-v2.ktx2", { color: true }).then(t => {
      if (this.disposed) return;
      this.atmosphere = new AtmosphereClouds(t, this.renderer);
      this.renderLoading();
    });
    const desktopShip = "cargo-ship.glb";
    const shipModel = matchMedia("(width < 48rem)").matches
      ? loadModel("cargo-ship-mobile.glb").catch(error => {
          if (this.disposed) throw error;
          return loadModel(desktopShip);
        })
      : loadModel(desktopShip);
    const [ship, buoy, normal, depth, env, buoyTexture] = await Promise.all([
      shipModel,
      loadModel("buoy.glb"),
      loadTexture("optimized/water-normal.ktx2", { repeat: true }),
      loadTexture("textures/water-depth-2.ktx2", { repeat: true }),
      loadTexture("optimized/ocean-envmap.ktx2"),
      loadTexture("textures/bouy_diffuse.ktx2", { color: true }),
      cloudsReady,
    ]);
    if (this.disposed) return;
    env.mapping = T.EquirectangularReflectionMapping;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.5;
    const light = new T.DirectionalLight(0xffffff, 5);
    light.position.set(1.8, 7.7, -6.1);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    Object.assign(light.shadow.camera, {
      near: 4,
      far: 14,
      left: -6.5,
      right: 6.5,
      top: 5,
      bottom: -5,
    });
    light.shadow.bias = -0.0001;
    light.shadow.radius = 3;
    light.shadow.blurSamples = 6;
    this.scene.add(light, light.target);
    this.sun = light;
    this.fluid = new OceanFluid(this.renderer, innerWidth < 768 ? 512 : 768);
    this.fluid.shared.uScreenAspect.value = this.camera.aspect;
    normal.repeat.set(5, 5);
    // Extend the source plane without changing its world-space UV scale.
    // The ocean no longer shrinks or changes its wave texture during descent.
    const extent = 140 / 15;
    const waterGeometry = new T.PlaneGeometry(extent, extent);
    const uv = waterGeometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (uv.getX(i) - .5) * extent + .5, (uv.getY(i) - .5) * extent + .5);
    }
    waterGeometry.computeTangents();
    this.waterUniforms = {
      tFluid: { value: this.fluid.texture },
      uWakeFieldOrigin: { value: new T.Vector2() },
      tDepth: { value: depth },
      uTime: this.clockUniform,
      uGlobalMovementDelta: { value: this.movement },
      uParallaxScale: { value: 20 },
      uTopColor: { value: new T.Color("#193653") },
      uBottomColor: { value: new T.Color("#021436") },
    };
    this.waterMaterial = new T.MeshStandardMaterial({
      color: "#204462",
      roughness: 0,
      metalness: 0.82,
      normalMap: normal,
      normalScale: new T.Vector2(0.8, 0.8),
      transparent: true,
    });
    this.waterMaterial.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.waterUniforms);
      shader.defines.USE_UV = true;
      shader.vertexShader = waterVertex;
      shader.fragmentShader = journeyWakeShader(verticalWaterShader(waterFragment));
    };
    this.water = new T.Mesh(waterGeometry, this.waterMaterial);
    this.water.rotation.x = -Math.PI / 2;
    this.water.scale.setScalar(15);
    this.water.receiveShadow = true;
    this.water.renderOrder = -1;
    this.scene.add(this.water);
    this.ship = new T.Group();
    const boat = ship.scene;
    // The supplied GLB has its own axis transform and a distant origin.
    // Normalize only its placement, retaining every embedded PBR material.
    const bounds = new T.Box3().setFromObject(boat);
    const center = bounds.getCenter(new T.Vector3());
    const scale = 1.73 / bounds.getSize(new T.Vector3()).x;
    boat.scale.setScalar(scale);
    boat.position.set(-center.x * scale, -bounds.min.y * scale + .06, -center.z * scale);
    boat.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      for (const material of [o.material].flat()) {
        for (const map of [material.map, material.normalMap, material.roughnessMap, material.metalnessMap, material.aoMap]) {
          if (map) map.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        }
      }
    });
    const boatFrame = new T.Group();
    boatFrame.rotation.y = Math.PI / 2;
    boatFrame.position.z = .3;
    boatFrame.add(boat);
    this.ship.add(boatFrame);
    const initialPose = shipStoryPose(0, innerWidth < 1024);
    this.ship.position.set(initialPose.x, -0.15, initialPose.z);
    this.ship.rotation.y = initialPose.heading;
    this.scene.add(this.ship);
    // The GLB's visible bounds have a different center from its group origin.
    // Measure once; use this fixed offset to cue the DOM composition without
    // changing the original vessel pose, camera or renderer.
    this.shipVisualOffset = new T.Box3().setFromObject(this.ship)
      .getCenter(new T.Vector3()).sub(this.ship.position);
    this.canvas.dataset.vesselCenterOffset = this.shipVisualOffset.toArray().join(',');
    this.canvas.dataset.vessel = "cargo_ship.glb";
    this.buildBuoys(
      buoy.scene.children[0].geometry,
      buoyTexture,
    );
    // Compile before revealing the scene so loading never flashes an untextured model.
    this.post = new OceanPost(this.renderer, this.scene, this.camera);
    this.post.resize(this.width, this.height);
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.disposed) return;
    // Warm the postprocessing programs beneath the unchanged cloud layer.
    this.post.render(this.introProgress);
    this.atmosphere.render(this.camera);
    this.ready = true;
    // Start the ambient downloads after the core scene can render the descent.
    this.detailFrame = requestAnimationFrame(() => {
      const birds = Promise.all([
        loadModel("seagull.glb"),
        loadTexture("textures/seagull_diffuse.ktx2", { color: true }),
      ]).then(([gulls, texture]) => {
        if (this.disposed) return;
        // Plano is the winged mesh. The file also contains a buoy.
        this.buildBirds(gulls.scene.getObjectByName("Plano").geometry, texture);
        this.flock.visible = false;
      });
      const clouds = Promise.all(Array.from({ length: 4 }, (_, i) =>
        loadTexture(`optimized/clouds/cloud${i + 3}.ktx2`),
      )).then(textures => {
        if (!this.disposed) this.buildClouds(textures);
      });
      void Promise.allSettled([birds, clouds]).then(results => {
        if (this.disposed) return;
        for (const result of results) {
          if (result.status === "rejected") console.warn("Ocean detail could not load.", result.reason);
        }
      });
    });
  }
  buildClouds(textures) {
    this.clouds = [];
    this.cloudDrift = new CloudDrift(this.camera.aspect);
    const geometry = new T.PlaneGeometry();
    // The original soft alpha maps drift through fixed regions along the route.
    for (const [i, p] of this.cloudDrift.advance(0, false).entries()) {
      // Respect the source texture's alpha. Deriving alpha from RGB exposed
      // compressed color blocks that should have been fully transparent.
      const material = new T.MeshBasicMaterial({
        map: textures[i % textures.length], color: "#d4e5ef", opacity: 0,
        transparent: true, depthWrite: false, side: T.DoubleSide,
        blending: T.AdditiveBlending,
      });
      const mesh = new T.Mesh(geometry, material);
      mesh.position.set(p.x, p.y, p.z);
      mesh.scale.setScalar(p.size);
      mesh.rotation.set(-Math.PI / 2, 0, p.rotation);
      mesh.renderOrder = 1000 + p.y;
      this.clouds.push(mesh);
      this.scene.add(mesh);
    }
  }
  buildBirds(geometry, map) {
    this.flock = new T.Group();
    this.birdFlights = [0, 4.5, 9].flatMap(zOffset => [0, 1].map(i =>
      new BirdFlight(this.camera.aspect, innerWidth < 1024, { zOffset: zOffset + i * .65, delayOffset: i * 8 })));
    this.birds = [];
    for (let i = 0; i < this.birdFlights.length; i++) {
      const material = new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: .15 });
      const uniforms = {
        uTime: this.birdClockUniform,
        uSpeed: { value: rand(7, 10) },
        uTimeOffset: { value: rand(0, Math.PI * 2) },
      };
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform float uTime;uniform float uSpeed;uniform float uTimeOffset;",
          )
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
        float flap=sin(uTime*uSpeed+uTimeOffset+abs(position.x));
        transformed.y+=flap*.6*smoothstep(.06,1.,abs(position.x));
        transformed.z+=cos(uTime*uSpeed+uTimeOffset+abs(position.x))*.1*smoothstep(.1,1.,abs(position.x));
        float wingFold=smoothstep(.05,1.,abs(position.x))*smoothstep(0.,.6,abs(transformed.y));transformed.x*=1.-.3*wingFold;`,
          );
      };
      const bird = new T.Mesh(geometry, material);
      bird.scale.setScalar(rand(0.07, 0.085));
      bird.name = `flying-gull-${i}`;
      const p = this.birdFlights[i].advance(0, false);
      bird.position.set(p.x, p.y, p.z);
      bird.rotation.set(0, p.heading, p.bank);
      this.flock.add(bird);
      this.birds.push(bird);
    }
    this.scene.add(this.flock);
  }
  buildBuoys(buoyGeometry, buoyMap) {
    this.buoys = [];
    for (let i = 0; i < 2; i++) {
      // Preserve the buoys' established world placement, scale and heading.
      const narrow = this.camera.aspect < .85;
      const scale = (i ? 1.1 : 1.25) * (narrow ? .55 : 1);
      const anchor = new T.Group();
      anchor.position.set(
        (i ? 1 : -1) * Math.max(.95 + scale * .8, 2.94 * this.camera.aspect + scale * .12),
        (i ? -.035 : -.025) * (narrow ? .65 : 1),
        i ? -1.1 : -2.1,
      );
      anchor.scale.set(scale, scale, scale * (i ? .82 : 1));
      anchor.rotation.y = i ? 2.6 : .35;
      this.scene.add(anchor);
      const b = new T.Mesh(
        buoyGeometry,
        new T.MeshStandardMaterial({ map: buoyMap }),
      );
      b.scale.setScalar(0.05);
      b.position.set(i ? -.6 : .7, 0, .5);
      b.castShadow = b.receiveShadow = true;
      anchor.add(b);
      this.buoys.push(b);
    }
  }
  resize() {
    this.width = innerWidth;
    this.height = innerHeight;
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.max(.5, Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2_500_000 / (innerWidth * innerHeight))) * this.renderScale));
    this.renderer.setSize(innerWidth, innerHeight, false);
    if (this.fluid) this.fluid.shared.uScreenAspect.value = this.camera.aspect;
    this.post?.resize(this.width, this.height);
    if (!this.ready && this.atmosphere) this.renderLoading();
  }
  setRenderScale(scale) {
    if (scale === this.renderScale || this.disposed) return;
    this.renderScale = scale;
    this.resize();
  }
  renderLoading() {
    if (this.introProgress >= 1) {
      delete this.canvas.dataset.atmosphereReady;
      return;
    }
    this.renderer.setRenderTarget(null);
    this.renderer.clear();
    this.atmosphere?.update(this.camera, this.reduced ? 0 : this.cloudTime, this.reduced);
    this.atmosphere?.render(this.camera);
    if (this.atmosphere) this.canvas.dataset.atmosphereReady = "";
  }
  update(dt, progress, velocity, reduced = false, storyProgress = 0, ambientDt = dt) {
    const time = (this.time += dt);
    this.cloudTime += reduced ? 0 : dt * (this.ready ? 1 : 4);
    this.introProgress = progress;
    this.reduced = reduced;
    if (import.meta.env.DEV) this.canvas.dataset.sceneReady = String(this.ready);
    if (!this.ready) {
      updateHeroCamera(this.camera, progress, this.mouse, this.slowMouse, innerWidth < 1024, reduced);
      this.renderLoading();
      if (import.meta.env.DEV) this.canvas.dataset.cameraAltitude = this.camera.position.y.toFixed(3);
      return;
    }
    this.clockUniform.value = reduced ? 0 : time;
    const intro = clamp(progress, 0, 1);
    this.mouse.lerp(this.pointer, 1 - Math.exp(-1.95 * dt));
    this.slowMouse.lerp(this.pointer, 1 - Math.exp(-1.5 * dt));
    if (Math.abs(velocity) > .01) this.hasSailed = true;
    const targetMotion = new T.Vector2(
      0,
      (this.hasSailed ? 0.00005 : 0.000001) + clamp(velocity * 0.001, -0.0009, 0.0009),
    );
    this.motion.lerp(targetMotion, 1 - Math.exp(-3 * dt));
    const journey = worldJourney(intro === 1 ? storyProgress : 0, innerWidth < 1024);
    const pose = journey.ship;
    this.ship.position.set(pose.x, -.15, pose.z);
    this.ship.rotation.y = pose.heading;
    const wake = journey.wake;
    this.waterUniforms.uWakeFieldOrigin.value.set(0, journey.distance);
    this.fluid.shared.uWakeOrigin.value.set(wake.x, wake.y);
    this.wakeMotion.set(0, -this.motion.y);
    // UV +Y advection carries the visible wave pattern toward world +Z.
    // Progress supplies reversible travel; time retains the layered swell.
    this.movement.set(0, storyProgress * .16 + (reduced ? 0 : time * .004));
    this.fluidElapsed += dt;
    const idle = intro === 1 && Math.abs(velocity) < .01;
    if (!reduced && (!idle || this.fluidElapsed >= 1 / 15)) {
      this.fluid.update(this.fluidElapsed, time, this.wakeMotion);
      this.fluidElapsed = 0;
    }
    this.waterUniforms.tFluid.value = this.fluid.texture;
    // Preserve the exact intro and pointer view, then advance the camera
    // through the world. Water, clouds and birds retain their world positions.
    updateHeroCamera(this.camera, intro, this.mouse, this.slowMouse, innerWidth < 1024, reduced);
    applyJourneyCamera(this.camera, journey.distance);
    // Track the shadow coverage without changing the directional sunlight.
    this.sun.position.z = -6.1 + journey.distance;
    this.sun.target.position.z = journey.distance;
    this.atmosphere.update(this.camera, reduced ? 0 : this.cloudTime, reduced);
    for (const [i, b] of this.buoys.entries()) {
      b.position.y = reduced ? 0 : Math.sin(time * (1 + i * 0.1) + i) * 0.01;
      b.rotation.z = reduced ? 0 : Math.sin(time + i) * 0.1;
    }
    // Independent wall time keeps atmosphere alive even on slower frames;
    // journey progress and camera transforms never enter these controllers.
    if (!reduced && intro === 1) this.birdClockUniform.value += ambientDt;
    const cloudPoses = this.cloudDrift?.advance(ambientDt, intro === 1, reduced);
    this.clouds?.forEach((cloud, i) => {
      const p = cloudPoses[i];
      cloud.position.set(p.x, p.y, p.z);
      cloud.material.opacity = p.opacity;
    });
    const flights = this.birdFlights?.map(f => f.advance(ambientDt, intro === 1, reduced));
    if (this.flock) this.flock.visible = flights.some(f => f.visible);
    this.birds?.forEach((bird, i) => {
      const p = flights[i];
      bird.visible = p.visible;
      bird.position.set(p.x, p.y, p.z);
      bird.rotation.set(0, p.heading, p.bank);
    });
    this.post.render(intro);
    this.atmosphere.render(this.camera);
    this.canvas.dataset.atmosphereReady = "";
    if (import.meta.env.DEV) {
      this.canvas.dataset.cameraAltitude = this.camera.position.y.toFixed(3);
      this.canvas.dataset.cameraPose = this.camera.position.toArray().map(v => v.toFixed(3)).join(",");
      this.canvas.dataset.journeyDistance = journey.distance.toFixed(3);
      this.canvas.dataset.boatPose = `${this.ship.position.x},${this.ship.position.z},${this.ship.rotation.y.toFixed(4)}`;
      this.canvas.dataset.waterFlow = this.movement.toArray().map(v => v.toFixed(3)).join(",");
      if (flights) {
        this.canvas.dataset.birdPose = this.birds[0].position.toArray().map(v => v.toFixed(3)).join(",");
        this.canvas.dataset.birdState = flights[0].phase;
        this.canvas.dataset.birdVisible = String(this.flock.visible);
        this.canvas.dataset.birdPasses = flights.map(f => f.pass).join(",");
        this.canvas.dataset.birdPoses = this.birds.map(b => b.position.toArray().map(v => v.toFixed(3)).join(",")).join(";");
      }
      if (cloudPoses) {
        this.canvas.dataset.ambientTime = this.cloudDrift.elapsed.toFixed(3);
        this.canvas.dataset.cloudPoses = cloudPoses.map(p => `${p.x.toFixed(3)},${p.z.toFixed(3)},${p.opacity.toFixed(3)}`).join(";");
      }
    }

  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.detailFrame);
    this.fluid?.dispose();
    this.post?.dispose();
    this.atmosphere?.dispose();
    this.ktxLease?.release();
    this.draco?.dispose();
    this.scene.traverse((o) => {
      if (o.geometry) this.resources.add(o.geometry);
      if (o.material) for (const material of [o.material].flat()) this.resources.add(material);
    });
    for (const resource of this.resources) resource.dispose();
    this.resources.clear();
    this.renderer.dispose();
  }
}
