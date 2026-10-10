import {WIND} from './journey.js';
import {createParticleCloud} from './particle-cloud.js';

export function exhaustSample(progress,seed,flow){
  const phase=progress*6.7+seed,age=phase-Math.floor(phase);
  const curl=Math.sin(seed*53.+age*7.4),eddy=Math.cos(seed*79.+age*5.1);
  const travel=flow>=0?-flow*3.4:-flow*.65;
  return {
    x:WIND.x*age*1.7+curl*age*age*.50,
    y:age*1.15,
    z:travel*age+WIND.z*age*1.7+eddy*age*age*.32,
    size:.12+age*(1.30+seed*.45),
    alpha:Math.sin(age*Math.PI)**1.25*.026,
    age
  };
}
export function createExhaust(scene,mobile,emitter){
  const cloud=createParticleCloud(scene,{count:mobile?64:112,seed:813,color:0x777c7e,order:3});
  let intensity=0,direction=1,flow=1;
  return {
    resize:cloud.resize,
    update(dt,progress,velocity){
      if(Math.abs(velocity)>.006)direction=Math.sign(velocity);
      flow+=(direction-flow)*(1-Math.exp(-dt*10));
      const target=Math.min(1,Math.abs(velocity)*.24);
      intensity+=(target-intensity)*(1-Math.exp(-dt*(target>intensity?10:2.6)));
      for(let i=0;i<cloud.count;i++)cloud.setParticle(i,exhaustSample(progress,cloud.seeds[i],flow),emitter,intensity);
      cloud.commit(progress,intensity);
      return {intensity};
    }
  };
}
