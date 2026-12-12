import * as T from "three";

export const INTRO_DURATION = 3.8;

// The descent follows wall time so slow assets cannot hold the camera still.
export class IntroTimeline {
  constructor() {
    this.progress = 0;
    this.elapsed = 0;
    this.rate = 1 / INTRO_DURATION;
  }
  advance(dt, ready, reduced = false) {
    if (reduced) return (this.progress = 1);
    if (!Number.isFinite(dt) || dt < 0) return this.progress;
    this.elapsed += dt;
    this.progress = Math.min(this.elapsed / INTRO_DURATION, 1);
    this.rate = this.progress === 1 ? 0 : 1 / INTRO_DURATION;
    return this.progress;
  }
}
const rotation = new T.Quaternion();
const euler = new T.Euler();

export function updateHeroCamera(camera, progress, mouse, slowMouse, mobile, reduced) {
  const t = T.MathUtils.clamp(progress, 0, 1);
  // Begin in motion; ease only into the settled ocean view.
  const ease = 1 - (1 - t) ** 3;
  // End at the reference's (0, 30, 15), 10-degree overhead camera.
  camera.position.set(0, T.MathUtils.lerp(150, 30, ease), T.MathUtils.lerp(.001, 15, ease));
  camera.lookAt(0, 0, 0);
  camera.translateY((mobile ? -1 : -.5) * ease);
  const influence = reduced ? 0 : T.MathUtils.smoothstep(t, .65, 1);
  camera.translateZ(-35);
  rotation.setFromEuler(euler.set(mouse.y * .025 * influence, -mouse.x * .025 * influence, 0));
  camera.quaternion.multiply(rotation);
  rotation.setFromEuler(euler.set(0, 0, (mouse.x - slowMouse.x) * -.1 * influence));
  camera.quaternion.multiply(rotation);
  camera.translateZ(35);
  camera.updateMatrixWorld();
}
