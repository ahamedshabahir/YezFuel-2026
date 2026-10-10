import {WIND} from './journey.js';
import {createParticleCloud} from './particle-cloud.js';

export function dustSample(progress,seed,flow,side){
  // Analytic scroll phase rewinds; there is no independent forward travel clock.
  const phase=progress*5.3+seed,age=phase-Math.floor(phase);
  const eddy=Math.sin(age*8.1+seed*67.0),curl=Math.cos(age*5.8+seed*41.0);
  const travel=flow>=0?-flow*5.2:-flow*1.45;
  const spread=age*(.18+age*.82);
  return {
    x:WIND.x*age*2.6+side*spread*.38+eddy*spread*.85,
    y:age*.75+Math.sin(age*Math.PI)*.10,
    z:travel*age+WIND.z*age*2.6+curl*spread*.50,
    size:.18+age*(2.7+seed*.75),
    alpha:Math.sin(age*Math.PI)**1.4*.026*(.72+seed*.28),
    age
  };
}
export function createDust(scene,mobile,emitters){
  const cloud=createParticleCloud(scene,{count:mobile?120:240,seed:124,color:0xb49a7d});
  let direction=1,intensity=0,flow=1;
  return {
    resize:cloud.resize,
    update(dt,progress,velocity){
      if(Math.abs(velocity)>.006)direction=Math.sign(velocity);
      flow+=(direction-flow)*(1-Math.exp(-dt*10));
      // Asphalt produces a light, intermittent rear-tire wake, not an off-road rooster tail.
      const target=Math.min(1,Math.abs(velocity)*.21);
      intensity+=(target-intensity)*(1-Math.exp(-dt*(target>intensity?12:3.0)));
      for(let i=0;i<cloud.count;i++){
        const side=i%2?1:-1;
        cloud.setParticle(i,dustSample(progress,cloud.seeds[i],flow,side),emitters[i%2],intensity);
      }
      cloud.commit(progress,intensity);
      return {direction,intensity};
    }
  };
}
