import * as THREE from "three";
import shaders from "./shaders/fluid.js";

// Port of the source's GPU fluid passes. Each pass owns its render targets;
// no application, tracking, or Nuxt runtime is imported from the reference.
class Pass {
  constructor(renderer, size, fragment, shared, pingPong = false) {
    this.renderer = renderer;
    this.pingPong = pingPong;
    // Only advection/pressure read their previous output. The other six
    // passes need one target, matching the reference's memory layout.
    this.targets = Array.from({ length: pingPong ? 2 : 1 },
      () =>
        new THREE.WebGLRenderTarget(size, size, {
          type: THREE.FloatType,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          wrapS: THREE.ClampToEdgeWrapping,
          wrapT: THREE.ClampToEdgeWrapping,
          depthBuffer: false,
          stencilBuffer: false,
        }),
    );
    this.read = this.targets[0];
    this.write = this.targets[1] ?? this.targets[0];
    this.uniforms = {
      ...shared,
      tTexture: { value: null },
      uResolution: { value: new THREE.Vector2(size, size) },
      uTexelSize: { value: new THREE.Vector2(1 / size, 1 / size) },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader: shaders.vertex,
      fragmentShader: fragment,
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.scene = new THREE.Scene();
    this.scene.add(
      new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material),
    );
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const old = renderer.getRenderTarget();
    const clearColor = renderer.getClearColor(new THREE.Color());
    const clearAlpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    this.targets.forEach((t) => {
      renderer.setRenderTarget(t);
      renderer.clear();
    });
    renderer.setRenderTarget(old);
    renderer.setClearColor(clearColor, clearAlpha);
  }
  get texture() {
    return this.read.texture;
  }
  run(input = {}) {
    for (const [key, value] of Object.entries(input)) {
      if (!this.uniforms[key]) this.uniforms[key] = { value };
      else this.uniforms[key].value = value;
    }
    this.uniforms.tTexture.value = this.read.texture;
    this.renderer.setRenderTarget(this.write);
    this.renderer.render(this.scene, this.camera);
    [this.read, this.write] = [this.write, this.read];
  }
  dispose() {
    this.targets.forEach((t) => t.dispose());
    this.material.dispose();
  }
}
export class OceanFluid {
  constructor(renderer, size = 512) {
    this.renderer = renderer;
    this.movement = new THREE.Vector2(0.00005, 0);
    this.shared = {
      uTime: { value: 0 },
      uDelta: { value: 1 / 60 },
      uNormalizedDelta: { value: 1 },
      uGlobalMovementDelta: { value: this.movement },
      uDissipation: { value: 0.02 },
      uPressure: { value: 0.999 },
      uCurlStrength: { value: 0.7 },
      uViscosity: { value: 1 },
      uClearValue: { value: 0 },
      uMouseRadius: { value: 0.03 },
      uWakeOrigin: { value: new THREE.Vector2(.75, .5) },
      uScreenAspect: { value: 1 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uPrevMouse: { value: new THREE.Vector2(-1, -1) },
      uMouseVelocity: { value: new THREE.Vector2() },
      uForce: { value: new THREE.Vector3() },
      tBase: { value: null },
      tVelocity: { value: null },
      tCurl: { value: null },
      tPressure: { value: null },
      tDivergence: { value: null },
    };
    this.passes = {};
    for (const name of [
      "advection",
      "curl",
      "vorticity",
      "force",
      "divergence",
      "clear",
      "pressure",
      "gradient",
    ]) {
      const passUniforms = {};
      for (const [k, v] of Object.entries(this.shared))
        passUniforms[k] = k.startsWith("t") ? { value: null } : v;
      this.passes[name] = new Pass(
        renderer,
        size,
        name === "force"
          ? shaders.force
              .replace("uniform float uMouseRadius;", "uniform float uMouseRadius;uniform vec2 uWakeOrigin;")
              .replace("distance(vUv,vec2(0.75,0.5))", "distance(vUv,uWakeOrigin)")
          : shaders[name],
        passUniforms,
        name === "advection" || name === "pressure",
      );
    }
  }
  get texture() {
    return this.passes.advection.texture;
  }
  update(dt, time, movement) {
    // A camera-only first render has zero elapsed time. The source advection
    // shader divides by normalized delta, so never submit that initialization
    // frame to the fluid solver and contaminate its render targets with NaNs.
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.movement.copy(movement);
    // The reference's vortex passes amplify normalized delta several times.
    // Keep their calibrated 60 Hz step bounded on slower cinematic frames.
    this.shared.uDelta.value = Math.min(dt, 1 / 60);
    this.shared.uTime.value = time;
    this.shared.uNormalizedDelta.value = Math.min(dt * 60, 1);
    const p = this.passes,
      previous = this.renderer.getRenderTarget();
    p.curl.run({ tVelocity: p.advection.texture });
    p.vorticity.run({ tVelocity: p.advection.texture, tCurl: p.curl.texture });
    p.force.run({ tBase: p.vorticity.texture });
    p.divergence.run({ tVelocity: p.force.texture });
    p.clear.run({ tPressure: p.pressure.texture });
    p.pressure.run({
      tPressure: p.clear.texture,
      tDivergence: p.divergence.texture,
    });
    p.gradient.run({
      tPressure: p.pressure.texture,
      tVelocity: p.force.texture,
    });
    p.advection.run({ tVelocity: p.gradient.texture });
    this.renderer.setRenderTarget(previous);
  }
  dispose() {
    Object.values(this.passes).forEach((p) => p.dispose());
  }
}
