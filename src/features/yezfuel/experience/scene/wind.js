import * as THREE from 'three';
import {random} from './math.js';
export function createWind(scene,mobile) {
  const rng=random(912);
  // Retain the original grain seeds after removing the elongated sheet meshes.
  // Those meshes produced the unwanted light-like lines across the road.
  for(let i=0;i<(mobile?55:100)*5;i++)rng();
  const uniforms={uTime:{value:0},uProgress:{value:0}};
  const fineCount=mobile?240:650,pos=new Float32Array(fineCount*3),phase=new Float32Array(fineCount);
  for(let i=0;i<fineCount;i++){pos[i*3]=(rng()-.5)*230;pos[i*3+1]=12+rng()*9;pos[i*3+2]=(rng()-.5)*240;phase[i]=rng()}
  const grainsGeo=new THREE.BufferGeometry();grainsGeo.setAttribute('position',new THREE.BufferAttribute(pos,3));grainsGeo.setAttribute('aPhase',new THREE.BufferAttribute(phase,1));
  const grainsMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:uniforms.uTime,uProgress:uniforms.uProgress},vertexShader:`uniform float uTime,uProgress;attribute float aPhase;varying float vAlpha;void main(){vec3 p=position;p.x=mod(p.x+(uTime*1.15+uProgress*12.)*.94+115.,230.)-115.;p.z=mod(p.z+(uTime*1.15+uProgress*12.)*.34+120.,240.)-120.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=1.+aPhase;vAlpha=.12+aPhase*.14;}`,fragmentShader:`varying float vAlpha;void main(){float a=(1.-smoothstep(.1,.5,length(gl_PointCoord-.5)))*vAlpha;gl_FragColor=vec4(.81,.71,.55,a);}`});
  const grains=new THREE.Points(grainsGeo,grainsMat);grains.frustumCulled=false;grains.renderOrder=4;scene.add(grains);
  return {update(time,progress){uniforms.uTime.value=time;uniforms.uProgress.value=progress}};
}
