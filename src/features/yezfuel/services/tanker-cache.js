
// Services and the final handoff share offline cutouts of the exact same GLB.
// Own the loading lifetime here so disconnecting one consumer cannot abort another.
const entries=new Map();
export async function acquireTanker(base,mobile){
 base=new URL(base.endsWith('/')?base:base+'/',document.baseURI).href;
 const key=`${base}:${mobile}`;
 let entry=entries.get(key);
 if(!entry){
  entry={users:0,promise:loadSprites(base,mobile)};
  entries.set(key,entry);
  entry.promise.catch(()=>{if(entries.get(key)===entry)entries.delete(key)});
 }
 entry.users++;
 try{
  const sprite=await entry.promise;
  let released=false;
  return {...sprite,dispose(){
   if(released)return;released=true;
   if(--entry.users===0){sprite.dispose();if(entries.get(key)===entry)entries.delete(key)}
  }};
 }catch(error){entry.users--;throw error}
}

async function loadSprites(base,mobile){
 const directory=new URL(`optimized/sprites/${mobile?'mobile':'desktop'}/`,base);
 const response=await fetch(new URL('layout.json',directory));
 if(!response.ok)throw new Error(`Truck layout HTTP ${response.status}`);
 const layout=await response.json(),images=[];
 try {
  await Promise.all(['body','top','wheel'].map(async key=>{
   const image=new Image();images.push(image);image.decoding='async';
   image.src=new URL(`${key}.avif`,directory).href;await image.decode();layout[key]=image;
  }));
  return {...layout,dispose(){for(const image of images)image.removeAttribute('src')}};
 }catch(error){for(const image of images)image.removeAttribute('src');throw error}
}
