import * as THREE from 'three';
import {acquireKTX2} from '../rendering/ktx2.js';
import {routes} from './content.js';
import {globePoint,GULF_ORIENTATION} from './geography.js';

const point=(coordinates,radius=100)=>new THREE.Vector3(...globePoint(coordinates,radius));

export async function createGlobe(canvas,assetBase,signal) {
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 const mobile=matchMedia('(max-width:991px)').matches;
 renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.5));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 const palette=getComputedStyle(canvas);
 const ocean=palette.getPropertyValue('--network-ocean').trim()||'#0b2a50';
 const land=palette.getPropertyValue('--network-blue-light').trim()||'#627490';
 const scene=new THREE.Scene(),world=new THREE.Group();scene.add(world);
 const camera=new THREE.OrthographicCamera(-158,158,158,-158,.1,1000);camera.position.z=500;
 const geometries=[],materials=[];
 let texture,disposed=false;
 const ktxLease=acquireKTX2(renderer),ktx=ktxLease.loader;
 const dispose=()=>{
  if(disposed)return;disposed=true;
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());texture?.dispose();
  ktxLease.release();renderer.dispose();renderer.forceContextLoss();
 };
 try {
  texture=await ktx.loadAsync(`${assetBase}/optimized/globe-map-${mobile?1024:innerWidth>=1920?4096:2048}.ktx2`);
  if(signal.aborted)throw new DOMException('Aborted','AbortError');
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const globeGeometry=new THREE.SphereGeometry(100,mobile?64:96,mobile?48:64);
  const globeMaterial=new THREE.MeshPhongMaterial({map:texture,shininess:0,specular:0x000000,emissive:ocean,emissiveIntensity:.35});
  geometries.push(globeGeometry);materials.push(globeMaterial);
  world.add(new THREE.Mesh(globeGeometry,globeMaterial));
  scene.add(new THREE.AmbientLight(0xffffff,Math.PI*.45));
  const light=new THREE.DirectionalLight(0xffffff,Math.PI*.6);light.position.set(-1,1,1);scene.add(light);
  const phase={value:0};
  routes.forEach(([from,to],index)=>{
   const a=point(from).normalize(),b=point(to).normalize(),angle=Math.acos(THREE.MathUtils.clamp(a.dot(b),-1,1));
   const vertices=[],uv=[];
   for(let i=0;i<=96;i++){
    const t=i/96;
    const v=a.clone().multiplyScalar(Math.sin((1-t)*angle)).addScaledVector(b,Math.sin(t*angle)).divideScalar(Math.sin(angle));
    v.multiplyScalar(100+Math.sin(Math.PI*t)*angle*24);
    vertices.push(v.x,v.y,v.z);uv.push(t);
   }
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('routePosition',new THREE.Float32BufferAttribute(uv,1));
   const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{phase,offset:{value:index*.137},color:{value:new THREE.Color(land)}},
    vertexShader:'attribute float routePosition; varying float vRoute; void main(){vRoute=routePosition; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float phase; uniform float offset; uniform vec3 color; varying float vRoute; void main(){float travel=mod(vRoute-phase+offset+10.,.8); float alpha=1.-smoothstep(.57,.6,travel); if(alpha<.01) discard; gl_FragColor=vec4(color,alpha); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n}',
   });
   // The directives must start a line for GLSL preprocessing.
   material.fragmentShader=material.fragmentShader.replace('; #include',';\n#include');
   geometries.push(geometry);materials.push(material);world.add(new THREE.Line(geometry,material));
  });
  const dotsGeometry=new THREE.SphereGeometry(.48,8,6),dotsMaterial=new THREE.MeshBasicMaterial({color:land});
  geometries.push(dotsGeometry);materials.push(dotsMaterial);
  for(const ends of routes)for(const end of ends){const dot=new THREE.Mesh(dotsGeometry,dotsMaterial);dot.position.copy(point(end,100.4));world.add(dot)}
  // A restrained UAE marker anchors the Gulf; it remains geographically
  // attached when the visitor drags the globe. The sphere occludes its back.
  const marker=new THREE.Group(),normal=point([25.2,55.3]).normalize();
  marker.position.copy(normal).multiplyScalar(100.6);
  marker.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
  for(const [geometry,opacity] of [[new THREE.CircleGeometry(6,48),.15],[new THREE.RingGeometry(3.6,4,48),.9],[new THREE.CircleGeometry(1.1,24),1]]){
   const material=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity,depthWrite:false});
   geometries.push(geometry);materials.push(material);marker.add(new THREE.Mesh(geometry,material));
  }
  world.add(marker);
  world.rotation.set(...GULF_ORIENTATION);
  await renderer.compileAsync(scene,camera);
  return {
   resize(size){
    renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.5,Math.sqrt(900_000/(size*size))));
    renderer.setSize(size,size,false);
   },
   render(seconds,rotation=0,reduced=false){
    world.rotation.y=GULF_ORIENTATION[1]+rotation;
    phase.value=reduced?0:seconds/8;
    renderer.render(scene,camera);
   },
   dispose,
  };
 } catch(error){dispose();throw error}
}
