import * as THREE from 'three';
import {journeyAt} from './journey.js';
export function createCamera() {
  const camera = new THREE.OrthographicCamera(-60,60,41,-41,.1,240);
  // Choosing -Z as screen-up guarantees +Z is down-screen. There is no tilt, roll or orbit.
  camera.up.set(0,0,-1);
  let viewHeight=82;
  return {
    camera,
    get viewHeight(){return viewHeight},
    update(progress){
      const {cameraZ}=journeyAt(progress);
      camera.position.set(0,100,cameraZ);
      camera.lookAt(0,0,cameraZ);
      camera.updateMatrixWorld();
    },
    resize(width,height){
      const aspect=width/height;
      viewHeight=Math.max(82,52/aspect);
      camera.left=-viewHeight*aspect/2;camera.right=-camera.left;
      camera.top=viewHeight/2;camera.bottom=-camera.top;
      camera.updateProjectionMatrix();
    }
  };
}
