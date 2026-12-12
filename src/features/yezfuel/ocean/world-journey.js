import { shipStoryPose, vesselWakeUV } from "./story-motion.js";

// Advance the traveler through the fixed ocean world, while preserving the
// established top-to-bottom vessel framing within the camera's view.
export function worldJourney(progress, mobile = false) {
  const distance = Math.max(0, Math.min(4, progress)) * 2.25;
  const pose = shipStoryPose(progress, mobile);
  const ship = { ...pose, z: pose.z + distance };
  // The finite GPU wake field follows the traveled region, independently
  // of the stationary water mesh and its world-space wave/depth sampling.
  const wake = vesselWakeUV(ship.x, ship.z - distance);
  return { distance, ship, wake };
}

// Called after the existing intro/pointer pose, so translation never changes
// its angle, altitude, zoom or easing and cannot accumulate frame to frame.
export function applyJourneyCamera(camera, distance) {
  camera.position.z += distance;
  camera.updateMatrixWorld();
}

export function journeyWakeShader(source) {
  return source
    .replace("uniform sampler2D tFluid;", "uniform sampler2D tFluid;uniform vec2 uWakeFieldOrigin;")
    .replace("vec2 fluidUv=vUv*2.-vec2(0.25,0.5);",
      "vec2 fluidUv=vUv*2.-vec2(0.25,0.5)+vec2(-uWakeFieldOrigin.x,uWakeFieldOrigin.y)*2./15.;");
}
