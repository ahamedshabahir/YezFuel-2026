// Observed reference: https://unitedcarriers.com/ .home-why
// Content flows upward. The title sharpens from 90% scale / 70% opacity
// between top=100vh and top=50vh. Benefit children converge from separate
// 100/150/200px offsets between their row's top=100vh and top=30vh.
export const CONTENT_SPEED=4.5;
export const TITLE_START=.025;
export const POINT_STARTS=[.21,.21,.32,.32,.43];
const clamp=x=>Math.max(0,Math.min(1,x));

// CSS cubic-bezier(.25,.1,.25,1), the reference's cinematicSmooth curve.
// Solve X before evaluating Y; treating t as X produces the wrong pacing.
export function cinematicSmooth(x){
  if(x<=0)return 0;if(x>=1)return 1;
  let lo=0,hi=1,t=.5;
  for(let i=0;i<20;i++){
    t=(lo+hi)/2;
    const b=3*(1-t)*(1-t)*t*.25+3*(1-t)*t*t*.25+t*t*t;
    if(b<x)lo=t;else hi=t;
  }
  return 3*(1-t)*(1-t)*t*.1+3*(1-t)*t*t+t*t*t;
}

export function contentAt(progress){
  const p=clamp(progress),y=1+(TITLE_START-p)*CONTENT_SPEED;
  const enter=clamp((1-y)/.5);
  const heading={y,opacity:.7+.3*enter,scale:.9+.1*enter,blur:2*(1-enter)};
  const items=POINT_STARTS.map((start,i)=>{
    const y=1+(start-p)*CONTENT_SPEED;
    const remaining=1-cinematicSmooth(clamp((1-y)/.7));
    const direction=i===4?0:i%2===0?-1:1;
    return {y,opacity:1,parts:[100,150,200].map(distance=>({
      x:direction*distance*remaining,y:distance*remaining
    }))};
  });
  return {heading,items};
}
