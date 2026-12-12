// Build-time source for the exact reflection environment. Never imported by the runtime.
import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
export function bakeEnvironment(renderer){
 const sun={position:new THREE.Vector3(-60,70,-30)};
 const sky=new Sky();sky.scale.setScalar(1500);
 Object.assign(sky.material.uniforms.turbidity,{value:3});
 sky.material.uniforms.rayleigh.value=1.3;sky.material.uniforms.mieCoefficient.value=.003;sky.material.uniforms.mieDirectionalG.value=.78;sky.material.uniforms.sunPosition.value.copy(sun.position).normalize();
 const envScene=new THREE.Scene();envScene.add(sky);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshBasicMaterial({color:0xb79b80}));ground.rotation.x=-Math.PI/2;ground.position.y=-10;envScene.add(ground);
 const reflector=new THREE.Mesh(new THREE.PlaneGeometry(14,80),new THREE.MeshBasicMaterial({color:0xffffff}));reflector.position.set(-22,30,0);reflector.lookAt(0,0,0);envScene.add(reflector);
 const pmrem=new THREE.PMREMGenerator(renderer);const env=pmrem.fromScene(envScene,.025,.1,2000);pmrem.dispose();
 sky.geometry.dispose();sky.material.dispose();ground.geometry.dispose();ground.material.dispose();reflector.geometry.dispose();reflector.material.dispose();
 return env;
}
