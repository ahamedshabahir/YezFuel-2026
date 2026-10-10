// Shared, pure scroll contract. No elapsed-time movement and no one-way state.
export const START_Z = -16;
export const END_Z = 16;
export const TRAVEL = END_Z - START_Z;
export const WIND = {x: 0.94, z: 0.34};
export function journeyAt(progress, distance = TRAVEL) {
  const p = Math.max(0, Math.min(1, progress));
  return {progress:p, vehicleZ:START_Z + p*distance, cameraZ:3.5-p*7, wheelAngle:p*distance/0.565};
}
