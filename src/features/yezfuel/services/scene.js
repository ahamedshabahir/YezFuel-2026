import {acquireTanker} from './tanker-cache.js';

// The visible scene is Canvas 2D. Cutouts are baked from the GLB at build time,
// so entering services never creates a temporary WebGL context.
export async function createServicesScene(canvas,assets,mobile) {
 const sprite=await acquireTanker(assets.base,mobile);
 const context=canvas.getContext('2d',{alpha:true});
 if(!context){sprite.dispose();throw new Error('Canvas 2D unavailable')}
 let width,height,pixelRatio;
 // Cache the expensive high-quality body resample while its display size is
 // unchanged. Moving it then copies pixels; the independent wheels still turn.
 const bodyCache=document.createElement('canvas'),bodyContext=bodyCache.getContext('2d');
 let cachedWidth=0,cachedHeight=0;
 const bodyAtSize=(w,h)=>{
  const pixelsW=Math.max(1,Math.ceil(w*pixelRatio)),pixelsH=Math.max(1,Math.ceil(h*pixelRatio));
  if(pixelsW!==cachedWidth||pixelsH!==cachedHeight){
   bodyCache.width=cachedWidth=pixelsW;bodyCache.height=cachedHeight=pixelsH;
   bodyContext.imageSmoothingEnabled=true;bodyContext.imageSmoothingQuality='high';
   bodyContext.drawImage(sprite.body,0,0,pixelsW,pixelsH);
  }
  return bodyCache;
 };
 return {
  resize(viewportWidth,layout){
   width=viewportWidth;height=layout.height;
   pixelRatio=Math.min(devicePixelRatio,mobile?1.5:1.75);
   const w=Math.round(width*pixelRatio),h=Math.round(height*pixelRatio);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  },
  update(state){
   context.setTransform(pixelRatio,0,0,pixelRatio,0,0);context.clearRect(0,0,width,height);
   if(state.mobile){
    context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
    const w=sprite.topWidth*state.truckUnits,h=sprite.topLength*state.truckUnits;
    context.drawImage(sprite.top,state.truckX-w/2,state.truckY-h/2,w,h);
    return;
   }
   if(state.truckLeft>width||state.truckFront<0)return;
   const units=state.truckWidth/sprite.width;
   const baseline=state.baseline; // Anchored to the upper visual layer’s moving bottom edge.
   context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
   for(const wheel of sprite.wheels){
    const x=state.truckLeft+(wheel.x-sprite.minX)*units;
    const y=baseline-(wheel.y-sprite.minY)*units;
    const size=sprite.wheelSize*units;
    context.save();context.translate(x,y);context.rotate(state.wheelAngle);
    context.drawImage(sprite.wheel,-size/2,-size/2,size,size);context.restore();
   }
   context.drawImage(bodyAtSize(state.truckWidth,sprite.height*units),state.truckLeft,baseline-sprite.height*units,state.truckWidth,sprite.height*units);
  },
  destroy(){sprite.dispose();canvas.width=1;canvas.height=1;bodyCache.width=1;bodyCache.height=1}
 };
}
