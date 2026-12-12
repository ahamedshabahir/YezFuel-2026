// Exact critically damped spring: stable after slow frames, with no idle drift.
export function spring(position,velocity,target,dt,frequency=13){
 const displacement=position-target,c=velocity+frequency*displacement,decay=Math.exp(-frequency*dt);
 return [target+(displacement+c*dt)*decay,(velocity-frequency*c*dt)*decay];
}

export function particleTarget(x,y,pointer,radius,seed=0){
 if(!pointer.active)return {x,y,angle:0,scale:1};
 const dx=x-pointer.x,dy=y-pointer.y,distance=Math.hypot(dx,dy);
 if(distance>=radius)return {x,y,angle:0,scale:1};
 const direction=distance>.01?Math.atan2(dy,dx):seed*Math.PI*2;
 const influence=Math.pow(1-distance/radius,1.3),push=radius*.98*influence;
 const turn=(seed-.5)*.42*influence;
 return {x:x+Math.cos(direction+turn)*push,y:y+Math.sin(direction+turn)*push,angle:(seed-.5)*3.2*influence,scale:1-.5*influence};
}
