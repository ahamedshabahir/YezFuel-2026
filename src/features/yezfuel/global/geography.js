const radians = degrees => degrees * Math.PI / 180;
export const GULF_FOCUS = [25.3, 53.5];

// Match the equirectangular map's UVs on THREE.SphereGeometry (u=0 at -180°).
export function globePoint([latitude, longitude], radius=100) {
 const lat=radians(latitude),lng=radians(longitude);
 return [radius*Math.cos(lat)*Math.cos(lng),radius*Math.sin(lat),-radius*Math.cos(lat)*Math.sin(lng)];
}
export const GULF_ORIENTATION = [radians(GULF_FOCUS[0]),-Math.PI/2-radians(GULF_FOCUS[1]),0];
