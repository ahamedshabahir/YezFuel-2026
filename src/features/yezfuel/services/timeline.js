import {storyAt} from '../experience/scene/story.js';
import {MOBILE_CENTER_END,mobileContinuationProgress,DESKTOP_EXIT_SCREENS,DESKTOP_FULL_SERVICE_SCREENS,DESKTOP_CONTENT_END_PROGRESS} from '../journey/continuation.js';
export const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
export const smooth=(start,end,value)=>{const t=clamp((value-start)/(end-start));return t*t*t*(t*(t*6-15)+10)};
export const SERVICES_TIMING=Object.freeze({
 layoutStart:.25,layoutEnd:.60,scaleStart:.17,scaleEnd:.45,
 railStart:.44,railEnd:DESKTOP_CONTENT_END_PROGRESS,wordStart:.36,
 mobileContentStart:.04,mobileContentEnd:.84,centerStart:.84,centerEnd:MOBILE_CENTER_END,handoffStart:.84
});

// Same orthographic framing, lane X and initial screen Y as the preserved desert.
// Values are in screen pixels; the sprite's origin is the GLB world origin.
export function desertEntry(width,height,progress=0){
 const initial=storyAt(progress),viewHeight=Math.max(82,52/(width/height))/initial.zoom;
 const units=height/viewHeight;
 return {x:width/2+1.9*units,y:height*initial.truckScreenY,units};
}
export function serviceLayout(width,height,measurements={}){
 const mobile=width<768,short=height<520;
 const settledTop=height*(short?.35:.42),inset=width/12;
 return {width,height,mobile,desertHeight:measurements.desertHeight??height,initialTop:height*.88,settledTop,inset,endInset:clamp(width/24,24,80),
  initialTruckWidth:Math.min(width*.76,settledTop*(14.4/4.685)*.94),
  wordWidth:measurements.wordWidth??width*1.8,
  metricsOffset:measurements.metricsOffset??width,
  lastItemOffset:measurements.lastItemOffset??width*3,
  lastItemWidth:measurements.lastItemWidth??Math.min(width*.48,height*.66),
  ribbonHeight:measurements.ribbonHeight??height*1.9,
  entry:desertEntry(width,measurements.desertHeight??height)};
}
export function servicesAt(progress,layout,truckExit=0){
 const T=SERVICES_TIMING,p=clamp(progress),{width,height,initialTruckWidth,inset}=layout;
 const scale=1-.4*smooth(T.scaleStart,T.scaleEnd,p),truckWidth=initialTruckWidth*scale;
 const frontStart=.08*width,frontEnd=width+initialTruckWidth*.6*.5;
 // The same truck journey stays visible throughout the image-led services.
 let front=frontStart+(frontEnd-frontStart)*p*.8;
 if(!layout.mobile&&p>=T.railEnd){
  // Continue at the incoming speed, then ease into the remaining exit travel.
  // The entire rear edge clears the viewport before the joined departure.
  const exit=clamp(truckExit),target=width+truckWidth+width*.04;
  const cruise=(frontEnd-frontStart)*.8/DESKTOP_FULL_SERVICE_SCREENS*DESKTOP_EXIT_SCREENS;
  front+=cruise*exit+(target-front-cruise)*smooth(0,1,exit);
 }
 const topHeight=layout.initialTop+(layout.settledTop-layout.initialTop)*smooth(T.layoutStart,T.layoutEnd,p);
 // One uninterrupted parent pass carries the introduction and each service.
 // The final card alone gets a short, eased completion before native release.
 const railProgress=clamp((p-T.railStart)/(T.railEnd-T.railStart));
 const finalX=width-layout.endInset-layout.lastItemWidth-layout.lastItemOffset;
 const ribbonX=width+(finalX-width)*settleRail(railProgress);
 // Keep the backdrop travelling until the same completion frame.
 const wordTravel=clamp((p-T.wordStart)/.8);
 const ghostX=width-(width+layout.wordWidth+inset)*wordTravel;
 const state={progress:p,mobile:layout.mobile,truckFront:front,truckLeft:front-truckWidth,
  truckWidth,truckScale:scale,baseline:topHeight,wheelAngle:(front-frontStart)/width*30/.565,
  topHeight,truckLayerY:0,
  ribbonX,ribbonY:-layout.ribbonHeight/2,descriptionX:0,ghostX,handoff:0};
 if(layout.mobile){
  const content=clamp((p-T.mobileContentStart)/(T.mobileContentEnd-T.mobileContentStart));
  const center=smooth(T.centerStart,T.centerEnd,p),entry=desertEntry(width,layout.desertHeight,mobileContinuationProgress(p));
  const startUnits=Math.min(width*.19/3.8,height*.39/14.4);
  const cruiseY=height*(.21+.06*p),cruiseX=width*.145;
  Object.assign(state,{
   truckX:cruiseX+(entry.x-cruiseX)*center,
   truckY:cruiseY+(entry.y-cruiseY)*center,
   truckUnits:startUnits+(entry.units-startUnits)*center,
   truckLayerY:0,topHeight:0,ribbonX:width*.29,
   ribbonY:height*.14-(layout.ribbonHeight+height*.18)*content,
   descriptionX:0,handoff:.62*smooth(T.handoffStart,T.centerEnd,p)+.38*smooth(T.centerEnd,1,p)
  });
 }
 return state;
}

// Constant movement through the introduction and services, with a gentle
// deceleration only as the final service reaches its reading position.
export function settleRail(t){
 const tail=.84;
 if(t<=tail)return t/((1+tail)/2);
 const u=(t-tail)/(1-tail);
 return (tail+(1-tail)*(u-u*u*u+.5*u*u*u*u))/((1+tail)/2);
}
