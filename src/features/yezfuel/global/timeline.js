const clamp = value => Math.max(0,Math.min(1,value));

// Preserve the reference's first two screens of globe/title transformation.
// All values are functions of distance, so returning upward retraces the layout.
export function globalAt(distance,width,height) {
 const progress=clamp(distance/(2*height)),mobile=width<992;
 const globeWidth=width*.87096774;
 const clearCityY=height*.72;
 const tabletGlobeY=Math.max(35,(clearCityY-height+globeWidth)/globeWidth*100);
 return {
  progress,mobile,
  titleY:mobile?0:width/3*(1-progress),
  globeScale:mobile?1:2-progress,
  globeYPercent:mobile?35+(tabletGlobeY-35)*(1-progress):135*(1-progress),
  cityMask:100*(1-clamp(distance/height)),
 };
}

export function destinationAt(seconds,count,mobile=false,reduced=false) {
 if(reduced)return {index:0,offset:0};
 const interval=mobile?1.6:.8,duration=mobile?.35:.6;
 const step=Math.floor(seconds/interval),fraction=clamp((seconds-step*interval)/duration);
 const eased=1-Math.pow(1-fraction,4);
 return {index:Math.round(step+eased)%count,offset:step+eased};
}
