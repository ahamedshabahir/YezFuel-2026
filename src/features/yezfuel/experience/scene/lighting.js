import * as THREE from 'three';
import environment from '../environment.json';
export async function createLighting(scene,renderer,mobile,assets){
 scene.background=new THREE.Color(0xded2b8);scene.fog=new THREE.Fog(0xded2b8,115,300);
 const hemi=new THREE.HemisphereLight(0xdce2e3,0xa28b77,.38);scene.add(hemi);
 const sun=new THREE.DirectionalLight(0xfff6e9,3.0);sun.position.set(-60,70,-30);sun.castShadow=true;
 sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);
 Object.assign(sun.shadow.camera,{left:-80,right:80,top:78,bottom:-78,near:1,far:220});
 sun.shadow.bias=-.00012;sun.shadow.normalBias=.06;sun.shadow.radius=2.5;scene.add(sun);
 // Preserve the original HDR reflection map without building PMREM shaders and
 // rendering dozens of sky/filter passes while the previous card is scrolling.
 const bytes=await assets.binary('environment');
 if(bytes.byteLength!==environment.width*environment.height*8)throw new Error('Invalid baked environment');
 const texture=new THREE.DataTexture(new Uint16Array(bytes),environment.width,environment.height,THREE.RGBAFormat,THREE.HalfFloatType);
 texture.mapping=THREE.CubeUVReflectionMapping;texture.colorSpace=THREE.LinearSRGBColorSpace;
 texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
 texture.needsUpdate=true;scene.environment=texture;scene.environmentIntensity=.48;
 return{sun,dispose(){texture.dispose()}};
}
