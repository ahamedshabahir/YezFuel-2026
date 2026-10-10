import * as T from "three";

export const INTRO_DURATION = 3.8;

// One clock starts with the loading frames. Stay above the cloud deck while
// assets prepare, then continue from the same position AND velocity.
export class IntroTimeline {
  constructor() {
    this.progress = 0;
    this.elapsed = 0;
    this.rate = 1 / INTRO_DURATION;
    this.handoff = null;
  }
  advance(dt, ready, reduced = false) {
    if (reduced) return (this.progress = ready ? 1 : 0);
    if (!Number.isFinite(dt) || dt < 0) return this.progress;
    if (!ready) {
      this.elapsed += dt;
      const cap = .12;
      const decay = Math.exp(-this.elapsed / (INTRO_DURATION * cap));
      this.rate = decay / INTRO_DURATION;
      return (this.progress = cap * (1 - decay));
    }
    if (!this.handoff) this.handoff = {
      start: this.progress, slope: this.rate * INTRO_DURATION,
      duration: INTRO_DURATION * (1 - this.progress), elapsed: 0,
    };
    const h = this.handoff;
    h.elapsed += dt;
    const t = Math.min(h.elapsed / h.duration, 1);
    const blend = (h.slope - 1) * t ** 3 + (2 - 2 * h.slope) * t ** 2 + h.slope * t;
    return (this.progress = h.start + (1 - h.start) * blend);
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
