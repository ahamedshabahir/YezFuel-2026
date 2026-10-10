import {random,noise,smooth} from './math.js';
const rng=random(907);
const dunes=[];
// A bounded, seeded field of separate crescent dunes: no periodic height wave or repeated rows.
for(let z=-180;z<=180;z+=28)for(const side of [-1,1])for(let j=0;j<4;j++){
  const x=side*(15+j*28+rng()*21),zz=z+(rng()-.5)*34;
  dunes.push({x,z:zz,angle:-.22+(rng()-.5)*.85,length:10+rng()*20,windward:9+rng()*17,lee:2.6+rng()*4.3,height:2.1+rng()*5.3,curve:.15+rng()*.7,phase:rng()*6.28});
}
const buckets=new Map(),cell=24;
for(const d of dunes){
  d.cos=Math.cos(d.angle);d.sin=Math.sin(d.angle);
  const radius=d.length*2+d.windward;
  for(let x=Math.floor((d.x-radius)/cell);x<=Math.floor((d.x+radius)/cell);x++)for(let z=Math.floor((d.z-radius)/cell);z<=Math.floor((d.z+radius)/cell);z++){
    const key=x+','+z;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(d);
  }
}
export function terrainHeight(x,z) {
  const roadDistance=Math.abs(x);
  if(roadDistance<5.8)return -.12;
  const local=buckets.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[];
  let sum=0;
  for(const d of local){
    const dx=x-d.x,dz=z-d.z;
    const along=dx*d.sin+dz*d.cos;
    const v=along/d.length;
    if(Math.abs(v)>1.7)continue;
    const cross=dx*d.cos-dz*d.sin;
    const crest=d.curve*d.length*(v*v-.22)+Math.sin(v*2.4+d.phase)*1.6+Math.sin(v*5.+d.phase)*.7;
    const u=cross-crest;
    const width=u<0?d.windward:d.lee;
    const shape=Math.exp(-Math.pow(u/width,2)-Math.pow(v,4)*1.1);
    const h=d.height*shape;
    sum+=h*h;
  }
  // Wind-carved ripples in relief and small hummocks blend the large forms into the shoulder.
  const broad=1.1*noise(x*.035+9,z*.039)+.45*noise(x*.085,z*.072)+.10*noise(x*.27,z*.22);
  const edge=smooth(5.9,12.5,roadDistance);
  return -.12+edge*(Math.sqrt(sum)+broad)+smooth(5.9,7,roadDistance)*noise(x*1.6,z*1.5)*.025;
}
