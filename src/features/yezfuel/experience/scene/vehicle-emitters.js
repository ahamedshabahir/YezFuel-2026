import {Object3D} from 'three';

// Vehicle-local coordinates in metres; +Z is the nose. Invisible markers do not
// alter the GLB geometry. The exhaust outlet is just beyond the rear bumper.
export const REAR_EMITTERS={
  ExhaustEmitter:[.78,.78,-6.98],
  RearDustLeft:[-1.24,.08,-5.99],
  RearDustRight:[1.24,.08,-5.99]
};
export function attachRearEmitters(model){
  const markers={};
  for(const [name,position] of Object.entries(REAR_EMITTERS)){
    let marker=model.getObjectByName(name);
    if(!marker){marker=new Object3D();marker.name=name;marker.position.fromArray(position);model.add(marker)}
    markers[name]=marker;
  }
  return {exhaust:markers.ExhaustEmitter,tires:[markers.RearDustLeft,markers.RearDustRight]};
}
