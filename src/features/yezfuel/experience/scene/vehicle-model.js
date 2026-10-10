import * as THREE from 'three';
import {buildCab} from './vehicle-cab.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Replacement contract: metres, Y up, front toward +Z, tyres on Y=0, root at vehicle centre.
export function buildTanker(){
 const root=new THREE.Group();root.name='UAE_Tanker';
 const body=new THREE.Group();body.name='Body';root.add(body);
 const m={
  white:new THREE.MeshPhysicalMaterial({color:0xe9ece7,metalness:.22,roughness:.25,clearcoat:.7}),
  silver:new THREE.MeshPhysicalMaterial({color:0xc8cecb,metalness:.92,roughness:.26,clearcoat:.25}),
  chrome:new THREE.MeshStandardMaterial({color:0xbfc8c7,metalness:.98,roughness:.16}),
  black:new THREE.MeshStandardMaterial({color:0x131b1c,roughness:.6,metalness:.25}),
  rubber:new THREE.MeshStandardMaterial({color:0x161919,roughness:.94}),
  glass:new THREE.MeshPhysicalMaterial({color:0x17343e,metalness:.5,roughness:.11,clearcoat:1}),
  navy:new THREE.MeshStandardMaterial({color:0x273d3b,metalness:.35,roughness:.38}),
  red:new THREE.MeshStandardMaterial({color:0xb73824,metalness:.1,roughness:.35}),
  amber:new THREE.MeshStandardMaterial({color:0xd69b38,emissive:0x96631b,emissiveIntensity:.2,roughness:.28}),
  lamp:new THREE.MeshStandardMaterial({color:0xf2f0d6,emissive:0xe8dca5,emissiveIntensity:.38,roughness:.18}),
 };
 function add(geo,mat,x,y,z,parent=body){let mesh=new THREE.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
 function box(w,h,d,x,y,z,mat=m.silver,r=0){return add(r?new RoundedBoxGeometry(w,h,d,2,r):new THREE.BoxGeometry(w,h,d),mat,x,y,z)}
 function cylinder(radius,length,x,y,z,mat=m.silver,axis='y',segments=24,parent=body){let mesh=add(new THREE.CylinderGeometry(radius,radius,length,segments,1),mat,x,y,z,parent);if(axis==='z')mesh.rotation.x=Math.PI/2;if(axis==='x')mesh.rotation.z=Math.PI/2;return mesh}
 function rod(a,b,r=.023,mat=m.chrome){const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),dir=vb.clone().sub(va),mesh=add(new THREE.CylinderGeometry(r,r,dir.length(),8),mat,...va.clone().add(vb).multiplyScalar(.5).toArray());mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return mesh}
 // Ladder frame, fifth wheel, axles, suspension, fuel tanks and side underrun guards.
 for(const x of [-.76,.76])box(.19,.32,13,x,1.02,.0,m.black);
 for(let z=-6;z<6;z+=1.4)box(1.65,.15,.16,0,1.02,z,m.black);
 cylinder(.68,.12,0,1.32,2.7,m.black);
 for(const side of [-1,1]){
  box(.48,.63,2.18,side*1.0,1.22,3.0,m.silver,.12);
  for(const z of [2.3,3.7])box(.49,.65,.045,side*1,1.22,z,m.black);
  box(.08,.18,7.4,side*1.32,.88,-1.6,m.chrome);
  box(.07,.09,7.4,side*1.32,1.27,-1.6,m.white);
  for(const z of [-4.9,-2.2,.2,1.8])box(.07,.66,.075,side*1.30,1.2,z,m.silver);
 }
 // Cylindrical brushed aluminium tank with elliptical end caps.
 const tank=cylinder(1.21,8.65,0,2.76,-1.62,m.silver,'z',64);tank.scale.x=1.04;
 for(const z of [-5.945,2.705]){const cap=add(new THREE.SphereGeometry(1.21,48,24),m.silver,0,2.76,z);cap.scale.set(1.04,1,.62)}
 for(const z of [-5.7,-3.5,-1.3,.9,2.45]){
  const band=add(new THREE.TorusGeometry(1.219,.021,8,64),m.chrome,0,2.76,z);band.scale.x=1.04;
  box(1.6,.23,.25,0,1.46,z,m.black);
 }
 // Top service catwalk, safety rails and four individually modelled manway hatches.
 box(.62,.07,8.2,0,3.96,-1.55,m.silver);
 for(const x of [-.37,.37]){
  rod([x,4.22,-5.7],[x,4.22,2.55],.028);
  for(let z=-5.65;z<2.7;z+=1.16)rod([x,3.93,z],[x,4.22,z],.018);
 }
 for(const z of [-4.8,-2.7,-.6,1.5]){
  cylinder(.29,.13,0,4.035,z,m.silver);
  cylinder(.31,.04,0,4.11,z,m.chrome);
  rod([-.09,4.14,z],[.09,4.14,z],.02);
  for(let i=0;i<8;i++){let a=i*Math.PI/4;cylinder(.018,.025,Math.cos(a)*.26,4.145,z+Math.sin(a)*.26,m.black,'y',6)}
 }
 // Discreet carrier livery inset along both flanks.
 for(const side of [-1,1]){
  box(.013,.28,7.6,side*1.25,2.78,-1.6,m.navy);
  box(.018,.055,7.6,side*1.26,2.56,-1.6,m.amber);
  for(let z=-5.2;z<2.6;z+=1.3)box(.035,.085,.16,side*1.33,1.31,z,m.amber,.02);
 }
 // Rear plumbing and lighting; no external ladder/pole behind the tank.
 cylinder(.09,7.7,-.9,1.6,-1.5,m.silver,'z',12);
 cylinder(.14,.24,-.9,1.6,-5.5,m.red,'z');
 box(2.62,.27,.23,0,.92,-6.72,m.silver);
 for(const x of [-1,1]){box(.38,.11,.06,x,.97,-6.86,m.red);box(.33,.12,.06,x,1.22,-6.64,m.amber)}
 box(.72,.18,.035,0,.7,-6.86,m.black);
 const cab=buildCab(m);body.add(cab);
 // Wheel assemblies with dual rear tyres, hubs, bolts, tread and mudguards.
 const axles=[5.38,2.5,1.23,-3.66,-4.83,-5.99];
 for(let ai=0;ai<axles.length;ai++){
  let z=axles[ai];cylinder(.105,2.55,0,.6,z,m.black,'x',12);
  for(const side of [-1,1]){
   let wheel=new THREE.Group();wheel.name=`Wheel_${ai}_${side<0?'L':'R'}`;wheel.position.set(side*1.14,.61,z);root.add(wheel);
   let tire=new THREE.Mesh(new THREE.CylinderGeometry(.565,.565,.35,40),m.rubber);tire.rotation.z=Math.PI/2;wheel.add(tire);
   if(ai>0){let inner=tire.clone();inner.position.x=-side*.35;wheel.add(inner)}
   let hub=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.367,32),m.chrome);hub.rotation.z=Math.PI/2;wheel.add(hub);
   let recess=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.379,24),m.black);recess.rotation.z=Math.PI/2;wheel.add(recess);
   for(const radius of [.32,.255]){const lip=new THREE.Mesh(new THREE.TorusGeometry(radius,.013,8,48),m.chrome);lip.rotation.y=Math.PI/2;lip.position.x=side*.197;wheel.add(lip)}
   let cap=new THREE.Mesh(new THREE.CylinderGeometry(.135,.135,.405,24),m.silver);cap.rotation.z=Math.PI/2;wheel.add(cap);
   for(let k=0;k<10;k++){
    let a=k*Math.PI/5,bolt=new THREE.Mesh(new THREE.CylinderGeometry(.023,.023,.025,6),m.chrome);bolt.rotation.z=Math.PI/2;bolt.position.set(side*.205,Math.sin(a)*.185,Math.cos(a)*.185);wheel.add(bolt);
   }
   for(let k=0;k<32;k++){
    let a=k*Math.PI/16,tread=new THREE.Mesh(new THREE.BoxGeometry(.355,.027,.022),m.black);tread.position.set(0,Math.sin(a)*.563,Math.cos(a)*.563);tread.rotation.x=-a;wheel.add(tread);
   }
   if(ai>0){let fender=add(new THREE.CylinderGeometry(.65,.65,.48,24,1,true,0,Math.PI),m.black,side*1.13,.62,z);fender.rotation.set(0,0,Math.PI/2);box(.42,.47,.04,side*1.12,.35,z-.59,m.black)}
  }
 }
 // Merge all static details per material. Preserve wheels as named replaceable animated nodes.
 function batch(group){
  group.updateMatrixWorld(true);let buckets=new Map();
  for(const child of [...group.children]){
   if(!child.isMesh)continue;let key=child.material.uuid;if(!buckets.has(key))buckets.set(key,{mat:child.material,geos:[]});let g=child.geometry.clone();g.applyMatrix4(child.matrix);let clean=g.index?g.toNonIndexed():g;if(child.material.name!=='Smoked reflective cab glazing')delete clean.attributes.uv;buckets.get(key).geos.push(clean);group.remove(child);
  }
  for(const {mat,geos} of buckets.values()){let merged=mergeGeometries(geos,false);let mesh=new THREE.Mesh(merged,mat);mesh.name=mat===m.glass?'Glass':'Details';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);geos.forEach(g=>g.dispose())}
 }
 batch(cab);batch(body);root.children.filter(c=>c.name.startsWith('Wheel_')).forEach(batch);
 root.userData={asset:'Silver tanker with profiled forward-control cab',units:'metres',front:'+Z',ground:0};
 return root;
}
