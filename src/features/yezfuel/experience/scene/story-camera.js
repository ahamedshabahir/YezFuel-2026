import {createCamera} from './camera.js';
import {journeyAt} from './journey.js';

export function createStoryCamera(){
  const base=createCamera();let aspect=1;
  base.camera.far=650;
  return {
    camera:base.camera,
    get viewHeight(){return base.viewHeight/base.camera.zoom},
    get viewWidth(){return this.viewHeight*aspect},
    resize(w,h){aspect=w/h;base.resize(w,h)},
    update(story){
      const camera=base.camera,{vehicleZ}=journeyAt(story.travel,story.distance);
      camera.zoom=story.zoom;
      // Screen coordinates are composed in the same world as the truck; the
      // rig follows its path without waiting for it to cross the viewport.
      const cameraZ=vehicleZ+(.5-story.truckScreenY)*this.viewHeight;
      camera.position.set(0,100+(1/camera.zoom-1)*70,cameraZ);
      camera.lookAt(0,0,cameraZ);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
  };
}
