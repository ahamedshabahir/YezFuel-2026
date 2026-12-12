import * as THREE from 'three';
import {journeyAt} from './journey.js';
import {attachRearEmitters} from './vehicle-emitters.js';
export async function createVehicle(scene,assets){
 const asset=await assets.model();
 assets.checkObject(asset.scene);
 const model=asset.scene;model.position.set(1.90,.15,-4);model.name='Tanker';
 model.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;if(m.material)m.material.envMapIntensity=1.35}});
 scene.add(model);
 const emitters=attachRearEmitters(model);
 const wheels=[];model.traverse(n=>{if(n.name.startsWith('Wheel_'))wheels.push(n)});
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=256;
 const c=shadowCanvas.getContext('2d');const grad=c.createRadialGradient(64,128,12,64,128,125);grad.addColorStop(0,'rgba(25,21,13,.40)');grad.addColorStop(.55,'rgba(25,21,13,.28)');grad.addColorStop(1,'rgba(25,21,13,0)');c.fillStyle=grad;c.fillRect(0,0,128,256);
 const contact=new THREE.Mesh(new THREE.PlaneGeometry(4.7,17.4),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,opacity:.4}));contact.rotation.x=-Math.PI/2;contact.position.set(model.position.x,.165,model.position.z);scene.add(contact);
 return{model,emitters,update(progress,distance){
  const state=journeyAt(progress,distance);
  model.position.z=state.vehicleZ;
  model.position.y=.15+Math.sin(state.vehicleZ*3.5)*.006;
  model.rotation.z=Math.sin(state.vehicleZ*1.4)*.0008;
  for(const wheel of wheels)wheel.rotation.x=state.wheelAngle;
  contact.position.z=model.position.z;
  model.updateWorldMatrix(true,true);
 }};
}
