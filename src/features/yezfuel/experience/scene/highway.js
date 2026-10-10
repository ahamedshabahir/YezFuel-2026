import * as THREE from 'three';
import {glslNoise,noise} from './math.js';
// Keep the entire road assembly continuous well beyond both viewport edges.
const ROAD_LENGTH=1200,HALF_LENGTH=ROAD_LENGTH/2;
export function createHighway(scene,mobile,sandMaterial){
 const group=new THREE.Group();group.name='Highway — fixed world, +Z travel';scene.add(group);
 const asphalt=new THREE.MeshStandardMaterial({color:0x2d3435,roughness:.93});
 asphalt.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRoad;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvRoad=(modelMatrix*vec4(transformed,1.0)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRoad;\n'+glslNoise).replace('#include <color_fragment>',`#include <color_fragment>
   // Blend subpixel aggregate toward its mean instead of letting it alias
   // into moving stripes at the aerial camera's changing zoom.
   vec2 aggregateUV=vRoad.xz*80.0;
   float aggregateFootprint=max(length(dFdx(aggregateUV)),length(dFdy(aggregateUV)));
   float aggregate=mix(noise2(aggregateUV),.5,smoothstep(.35,1.,aggregateFootprint));
   float surfaceVariation=fbm(vRoad.xz*.25);
   float wear=exp(-pow((abs(vRoad.x)-1.8)*1.7,2.0));
   float seamPhase=sin(vRoad.z*.043+noise2(vec2(vRoad.x*.24,vRoad.z*.10))*.65);
   float seamWidth=max(.015,fwidth(seamPhase));
   float seam=(1.-smoothstep(.005,.02+seamWidth,abs(seamPhase)))*min(1.,.03/seamWidth);
   float wheelTracks=exp(-pow((abs(vRoad.x)-1.25)*4.,2.))+exp(-pow((abs(vRoad.x)-2.65)*4.,2.));
   diffuseColor.rgb*=.74+aggregate*.28+surfaceVariation*.23+wear*.04-wheelTracks*.05;
   diffuseColor.rgb*=1.-seam*.15;
   float blowingSand=smoothstep(3.9,5.5,abs(vRoad.x))*fbm(vRoad.xz*.37);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.205,.135),blowingSand*.26);
  `);
 };
 const shoulderMat=new THREE.MeshStandardMaterial({color:0x666358,roughness:1});
 function box(w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.receiveShadow=true;group.add(m);return m}
 box(12.3,.28,ROAD_LENGTH,0,-.11,0,shoulderMat);
 box(10.9,.15,ROAD_LENGTH,0,.07,0,asphalt);
 const lineMat=new THREE.MeshStandardMaterial({color:0xe4debc,roughness:.85});
 const yellow=new THREE.MeshStandardMaterial({color:0xb8a06c,roughness:.86});
 for(const side of [-1,1]){
  box(.16,.012,ROAD_LENGTH,side*4.15,.152,0,lineMat);
  box(.13,.012,ROAD_LENGTH,side*5.23,.152,0,yellow);
 }
 // Preserve the original nine-metre dash phase in the existing scene.
 const dashStart=Math.ceil((-HALF_LENGTH+400)/9)*9-400;
 const dashCount=Math.floor((HALF_LENGTH-1.75-dashStart)/9)+1;
 const dashes=new THREE.InstancedMesh(new THREE.BoxGeometry(.19,.013,3.5),lineMat,dashCount),dummy=new THREE.Object3D();
 for(let i=0;i<dashCount;i++){dummy.position.set(0,.154,dashStart+i*9);dummy.updateMatrix();dashes.setMatrixAt(i,dummy.matrix)}group.add(dashes);
 const reflectorMat=new THREE.MeshStandardMaterial({color:0xf2ead8,roughness:.8});
 const postCount=ROAD_LENGTH/20*2;
 const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.1,.64,.13),reflectorMat,postCount);
 const caps=new THREE.InstancedMesh(new THREE.BoxGeometry(.111,.18,.14),new THREE.MeshStandardMaterial({color:0x353732,roughness:.8}),postCount);
 const reflectors=new THREE.InstancedMesh(new THREE.BoxGeometry(.08,.065,.145),new THREE.MeshStandardMaterial({color:0xd1ab58,roughness:.5}),postCount);
 for(let i=0;i<postCount;i++){
  dummy.position.set(i%2?6.25:-6.25,.22,Math.floor(i/2)*20-HALF_LENGTH);dummy.updateMatrix();posts.setMatrixAt(i,dummy.matrix);
  dummy.position.y=.42;dummy.updateMatrix();caps.setMatrixAt(i,dummy.matrix);
  dummy.position.y=.45;dummy.updateMatrix();reflectors.setMatrixAt(i,dummy.matrix);
 }posts.castShadow=true;group.add(posts,caps,reflectors);
 // Fine parallel rumble grooves outside the travel lanes.
 const grooves=new THREE.InstancedMesh(new THREE.BoxGeometry(.26,.006,.1),new THREE.MeshStandardMaterial({color:0x42463f,roughness:1}),ROAD_LENGTH*2);
 for(let i=0;i<ROAD_LENGTH*2;i++){dummy.position.set(i%2?4.48:-4.48,.151,Math.floor(i/2)-HALF_LENGTH);dummy.updateMatrix();grooves.setMatrixAt(i,dummy.matrix)}group.add(grooves);
 // Thin, irregular accumulations of sand sit on the engineered shoulder, beyond the travel lanes.
 for(const side of [-1,1]){
  const positions=[],indices=[];
  for(let i=0;i<=ROAD_LENGTH;i++){
   const z=i-HALF_LENGTH,edge=5.12+noise(z*.12,side*4)*.69;
   positions.push(side*edge,.164,z,side*7.6,-.02,z);
   if(i<ROAD_LENGTH){const k=i*2;if(side>0)indices.push(k,k+2,k+1,k+1,k+2,k+3);else indices.push(k,k+1,k+2,k+1,k+3,k+2)}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(positions.length/3*2),2));geo.setIndex(indices);geo.computeVertexNormals();
  if(side>0){const n=geo.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0)}
  const mat=sandMaterial.clone();mat.onBeforeCompile=sandMaterial.onBeforeCompile;mat.side=THREE.DoubleSide;
  const fringe=new THREE.Mesh(geo,mat);fringe.receiveShadow=true;group.add(fringe);
 }
 return group;
}
