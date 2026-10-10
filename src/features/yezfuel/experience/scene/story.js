import {TRAVEL} from './journey.js';
import {contentAt} from './content-motion.js';
export {POINT_STARTS} from './content-motion.js';

export const SCROLL_SCREENS=14;
export const STORY_DISTANCE=TRAVEL*SCROLL_SCREENS/4.5;
export const CLOUD_START=.65;
export const CLOUD_FULL=.915;
const clamp=x=>Math.max(0,Math.min(1,x));
// C2 easing for scene and atmosphere. Reference-derived content easing lives in
// content-motion.js; temporal smoothing stays in the shared scroll controller.
export function ease(a,b,p){const t=clamp((p-a)/(b-a));return t*t*t*(t*(t*6-15)+10)}
export function cloudDensityAt(coverage){return clamp(coverage)**4}
export function storyAt(progress){
  const p=clamp(progress);
  const {heading,items}=contentAt(p);
  const cloudCoverage=clamp((p-CLOUD_START)/(CLOUD_FULL-CLOUD_START));
  return {
    progress:p,
    // Travel never saturates at a content boundary. This is normalized over the
    // entire shot; the distance preserves the original metres per viewport.
    travel:p,distance:STORY_DISTANCE,wakeTravel:p*STORY_DISTANCE/TRAVEL,
    zoom:1/(1+.65*p+1.15*p*p),
    truckScreenY:.16+.26*ease(0,.30,p)+.07*ease(.30,.92,p),
    readability:ease(.02,.18,p)*(1-ease(.745,.825,p)),
    heading,items,
    // Approximate visible-content telemetry; precise aria visibility is measured
    // from the responsive DOM in why-us.js. Opacity itself never steps on/off.
    title:heading.y<1&&heading.y>-.6?heading.opacity:0,
    points:items.map(item=>item.y<1&&item.y>-.45?item.opacity:0),
    atmosphere:ease(.575,.76,p),
    cloudCoverage,cloudDensity:cloudDensityAt(cloudCoverage),
    cloudSoftness:ease(.925,.982,p),
    white:ease(.952,.997,p),
    phase:p<.025?'drive':p<.21?'headline':p<.745?'why-us':p<CLOUD_FULL?'clouds':p<.952?'cloud-softening':p<.997?'white-transition':'white'
  };
}
