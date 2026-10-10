import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createTerrainBuilder} from './terrain-builder.js';
import {random} from './math.js';
import {terrainHeight} from './terrain.js';
import {createSandMaterial} from './sand-material.js';
export {terrainHeight} from './terrain.js';

export async function createDesert(scene,renderer,mobile,assets) {
  const material=await createSandMaterial(renderer,assets);
  const builder=createTerrainBuilder(assets.signal);
  try {
  // Small world chunks allow camera and shadow culling; consistent analytical normals prevent seams.
  // One extra terrain row at each end extends coverage; existing tiles are unchanged.
  for(let cx=0;cx<6;cx++)for(let cz=-1;cz<7;cz++){
    const ox=(cx-2.5)*44,oz=(cz-2.5)*44;
    const geo=new THREE.PlaneGeometry(44,44,mobile?32:48,mobile?32:48);geo.rotateX(-Math.PI/2);
    assets.signal.throwIfAborted();
    const {positions,normals}=await builder.shape(geo.attributes.position.array,ox,oz);
    geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geo.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,material);mesh.position.set(ox,0,oz);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  }
  } finally {builder.dispose()}
  const rng=random(672),dummy=new THREE.Object3D();
  const count=mobile?550:1100;
  const stones=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.09,1),new THREE.MeshStandardMaterial({color:0xa9906a,roughness:1}),count);
  for(let i=0;i<count;i++){
    const x=(rng()>.5?1:-1)*(6.4+rng()**2*92),z=(rng()-.5)*235;
    dummy.position.set(x,terrainHeight(x,z)+.02,z);dummy.rotation.set(rng(),rng()*6,rng());const s=.2+rng()*.8;dummy.scale.set(s,s*.45,s*1.5);dummy.updateMatrix();stones.setMatrixAt(i,dummy.matrix);
  }
  stones.receiveShadow=true;scene.add(stones);
  // Sparse woody shrubs, composed from branching geometry rather than cone-shaped scatter.
  const branches=[];
  for(let i=0;i<27;i++){
    const angle=rng()*Math.PI*2,length=.15+rng()*.6;
    const a=new THREE.Vector3((rng()-.5)*.16,0,(rng()-.5)*.16);
    const b=new THREE.Vector3(Math.cos(angle)*length,.12+rng()*.35,Math.sin(angle)*length);
    const g=new THREE.CylinderGeometry(.005,.015,a.distanceTo(b),4,1);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());g.applyQuaternion(q);g.translate(...a.add(b).multiplyScalar(.5).toArray());branches.push(g);
  }
  const shrubGeometry=mergeGeometries(branches);branches.forEach(g=>g.dispose());
  const shrubCount=mobile?50:90,shrubs=new THREE.InstancedMesh(shrubGeometry,new THREE.MeshStandardMaterial({color:0x635137,roughness:1}),shrubCount);
  for(let i=0;i<shrubCount;i++){
    const x=(rng()>.5?1:-1)*(7.4+rng()**1.7*98),z=(rng()-.5)*235;
    dummy.position.set(x,terrainHeight(x,z),z);dummy.rotation.set(0,rng()*6,0);dummy.scale.setScalar(.5+rng()*.9);dummy.updateMatrix();shrubs.setMatrixAt(i,dummy.matrix);
  }
  shrubs.castShadow=true;shrubs.receiveShadow=true;scene.add(shrubs);
  return {material};
}
