const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Both the vessel and typography consume the same damped chapter progress.
// Pure progress-based poses also make reversing or jumping chapters continuous.
export function shipStoryPose(progress, mobile = false, total = 4) {
  const t = clamp(progress / total, 0, 1);
  // Lower the arrival framing without moving the camera or the exit pose.
  const start = mobile ? .35 : -.2;
  const end = mobile ? 3 : 2.3;
  return { x: 0, z: start + (end - start) * t + .3, heading: -Math.PI };
}

export function chapterStoryPose(progress, index, height, part = 0) {
  const distance = index + 1 - progress;
  const alpha = (1 - smooth(.3, .8, distance)) * (1 - smooth(.2, .8, -distance));
  return {
    side: index % 2 === 0 ? "left" : "right",
    y: distance * height * 1.25 + part * 14 * Math.min(Math.abs(distance) * 2, 1),
    alpha,
    interactive: Math.abs(distance) < .3,
  };
}

// The original ocean's 15-unit UV field maps world +Z to fluid -Y.
export function vesselWakeUV(x, z) {
  return { x: .75 + x * 2 / 15, y: .5 - z * 2 / 15 };
}
