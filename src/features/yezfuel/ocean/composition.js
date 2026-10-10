import {shipStoryPose} from './story-motion.js';

const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (a, b, t) => a + (b - a) * t;
// Zero first and second derivatives at both ends; no snap on reversal.
const ease = (a, b, value) => {
  const t = clamp((value - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export const COMPOSITION_END = .88;

// Neutral settled camera: (0,30,15), looking at the origin, translated
// along camera-up by -.5 desktop / -1 mobile. Solve screen Y=0 for the
// existing vessel path. This triggers from the ship's center, not a timer.
// A projection regression checks these assumptions against the real camera.
export function shipCenterProgress(mobile = false, visualOffset = {y:0,z:0}) {
  const upY = 1 / Math.sqrt(5), upZ = -2 / Math.sqrt(5);
  const cameraShift = mobile ? -1 : -.5;
  const centerZ = (cameraShift - ((-.15 + visualOffset.y) * upY)) / upZ - visualOffset.z;
  const start = shipStoryPose(0, mobile).z;
  const end = shipStoryPose(4, mobile).z;
  return (centerZ - start) / (end - start);
}

// All composition values consume the SAME filtered 0..4 story progress as
// the ship, wake and camera. No CSS transitions, delayed callbacks or latches.
export function heroComposition(progress, mobile = false, visualOffset) {
  const p = clamp(progress / 4);
  const center = shipCenterProgress(mobile, visualOffset);
  const expansion = ease(center, COMPOSITION_END, p);
  const horizontal = ease(center, .78, p);
  const panelY = lerp(1.02, 0, expansion);
  const scaleY = lerp(.86, 1, expansion);
  return {
    center,
    expansion,
    headingExit: clamp((p - (center - .10)) / .32),
    headingOpacity: 1 - ease(center - .10, center + .22, p),
    panelY,
    scaleX: lerp(mobile ? .88 : .76, 1, horizontal),
    scaleY,
    complete: p >= COMPOSITION_END,
  };
}
