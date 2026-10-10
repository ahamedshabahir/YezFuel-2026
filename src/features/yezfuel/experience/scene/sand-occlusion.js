import * as THREE from 'three';
import {terrainHeight} from './terrain.js';

// Bake sky visibility from the existing heightfield; no vertices or dune shapes change.
// This affects indirect light only, leaving sun-facing slopes lit by the actual sun.
export function createSandOcclusion() {
  const size=128,extent=264,data=new Uint8Array(size*size);
  const directions=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const wx=(x+.5)/size*extent-extent/2,wz=(z+.5)/size*extent-extent/2;
    const h=terrainHeight(wx,wz);let visibility=0;
    for(const [dx,dz] of directions){
      let horizon=0;
      for(const distance of [3,8,18])horizon=Math.max(horizon,(terrainHeight(wx+dx*distance,wz+dz*distance)-h)/distance);
      visibility+=1-horizon/Math.sqrt(1+horizon*horizon);
    }
    data[z*size+x]=Math.round(255*Math.max(.58,visibility/directions.length));
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RedFormat);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  return texture;
}
