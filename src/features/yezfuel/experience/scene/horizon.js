import * as THREE from 'three';
import {createTerrainBuilder} from './terrain-builder.js';

// Only ground outside the original 264 × 352 m terrain is added. The existing
// highway, dunes, material and shadow casters are untouched. These low-density
// tiles prevent exposed canvas edges during the new aerial pull-back.
export async function extendHorizon(scene,material,signal){
 const builder=createTerrainBuilder(signal);
 try {
  for(let x=-6;x<=11;x++)for(let z=-6;z<=11;z++){
    if(x>=0&&x<6&&z>=-1&&z<7)continue;
    const ox=(x-2.5)*44,oz=(z-2.5)*44;
    const geometry=new THREE.PlaneGeometry(44,44,22,22);geometry.rotateX(-Math.PI/2);
    const {positions,normals}=await builder.shape(geometry.attributes.position.array,ox,oz);
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(ox,0,oz);mesh.receiveShadow=true;scene.add(mesh);
  }
 } finally {builder.dispose()}
}
