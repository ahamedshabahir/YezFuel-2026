import * as THREE from 'three';
import {createLighting} from '../experience/scene/lighting.js';
import {disposeObject} from '../experience/resources.js';

// Two fixed orthographic cutouts of the original GLB. Both preserve the silver
// materials and environment; no floor, cast shadow or live 3D perspective.
export async function bakeTanker(assets,mobile) {
 const {scene:model}=await assets.model();
 assets.checkObject(model);
 let renderer,lighting;
 const scene=new THREE.Scene(),wheelScene=new THREE.Scene(),outputs=[];
 scene.add(model);
 try {
  renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setClearColor(0x000000,0);renderer.shadowMap.enabled=false;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  const materials=new Set(),wheels=[];
  model.traverse(node=>{
   if(node.name.startsWith('Wheel_'))wheels.push(node);
   if(node.isMesh){node.castShadow=false;node.receiveShadow=false;for(const mat of Array.isArray(node.material)?node.material:[node.material])materials.add(mat)}
  });
  // Shared original PBR finish for desktop, mobile and the following desert.
  // Only camera orientation differs; neither view flattens the metal to white.
  for(const mat of materials)mat.envMapIntensity=1.35;
  lighting=await createLighting(scene,renderer,mobile,assets);scene.background=null;scene.fog=null;
  renderer.toneMappingExposure=1.04;
  wheelScene.environment=scene.environment;wheelScene.environmentIntensity=scene.environmentIntensity;
  for(const child of scene.children)if(child.isLight)wheelScene.add(child.clone());
  model.rotation.set(0,Math.PI/2,0);model.updateWorldMatrix(true,true);
  const nearWheels=wheels.filter(wheel=>wheel.name.endsWith('_L'));
  const wheelPoints=nearWheels.map(wheel=>{const point=wheel.getWorldPosition(new THREE.Vector3());return {x:point.x,y:point.y}});
  const wheel=nearWheels[0].clone(true);wheel.position.set(0,0,0);wheel.rotation.set(0,0,0);wheelScene.add(wheel);
  wheels.forEach(wheel=>wheel.visible=false);
  const minX=-7.2,maxX=7.2,minY=.035,maxY=4.72;
  const camera=new THREE.OrthographicCamera(minX,maxX,maxY,minY,.1,60);
  camera.position.set(0,0,25);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const bodyWidth=mobile?1536:3072,bodyHeight=Math.round(bodyWidth*(maxY-minY)/(maxX-minX));
  const copyFrame=()=>{
   const output=document.createElement('canvas');output.width=renderer.domElement.width;output.height=renderer.domElement.height;
   output.getContext('2d').drawImage(renderer.domElement,0,0);outputs.push(output);return output;
  };
  renderer.setSize(bodyWidth,bodyHeight,false);await renderer.compileAsync(scene,camera);renderer.render(scene,camera);
  const body=copyFrame();
  const wheelSize=1.3;
  const wheelCamera=new THREE.OrthographicCamera(-wheelSize/2,wheelSize/2,wheelSize/2,-wheelSize/2,.1,30);
  wheelCamera.position.set(-10,0,0);wheelCamera.up.set(0,1,0);wheelCamera.lookAt(0,0,0);
  renderer.setSize(mobile?192:384,mobile?192:384,false);renderer.render(wheelScene,wheelCamera);
  const wheelImage=copyFrame();
  // Also bake a true top-down view for the responsive left-hand lane. This is
  // the same model, never a side-view image rotated into a vertical position.
  model.rotation.set(0,0,0);wheels.forEach(wheel=>wheel.visible=true);model.updateWorldMatrix(true,true);
  const topWidth=3.8,topLength=14.4;
  const topCamera=new THREE.OrthographicCamera(-topWidth/2,topWidth/2,topLength/2,-topLength/2,.1,60);
  topCamera.position.set(0,25,0);topCamera.up.set(0,0,-1);topCamera.lookAt(0,0,0);topCamera.updateMatrixWorld();
  renderer.setSize(mobile?512:768,Math.round((mobile?512:768)*topLength/topWidth),false);
  await renderer.compileAsync(scene,topCamera);renderer.render(scene,topCamera);
  const top=copyFrame();
  return {top,topWidth,topLength,body,wheel:wheelImage,wheels:wheelPoints,wheelSize,minX,minY,width:maxX-minX,height:maxY-minY,
   dispose(){for(const canvas of outputs){canvas.width=1;canvas.height=1}}
  };
 }catch(error){for(const canvas of outputs){canvas.width=1;canvas.height=1}throw error}
 finally {
  // The wheel clone shares GPU resources; dispose them only once.
  wheelScene.clear();lighting?.dispose();disposeObject(scene);renderer?.dispose();renderer?.forceContextLoss();
 }
}
