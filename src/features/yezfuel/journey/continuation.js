import {SCROLL_SCREENS} from '../experience/scene/story.js';
export const MOBILE_CENTER_END=.97;
export const MOBILE_SCROLL_SCREENS=3;
export const MOBILE_DESERT_SCROLL_SCREENS=5;
// Start the live truck as the aligned mobile cutout begins its final handoff.
// Desktop starts on the leading edge's first entrance from below.
export const entryViewports=width=>width<768?(1-MOBILE_CENTER_END)*MOBILE_SCROLL_SCREENS:1;
export const mobileContinuationProgress=progress=>Math.max(0,(progress-MOBILE_CENTER_END)*MOBILE_SCROLL_SCREENS)/(MOBILE_DESERT_SCROLL_SCREENS+entryViewports(0));

// Open on the client's selected frame: complete truck, ~56% white panel,
// backdrop and editorial rail entering from the right. Trim the earlier travel
// distance rather than speeding up or replaying that offscreen lead-in.
export const DESKTOP_START_PROGRESS=.464;
export const DESKTOP_FULL_SERVICE_SCREENS=17;
export const DESKTOP_CONTENT_END_PROGRESS=.96;
export const DESKTOP_SERVICE_SCREENS=(DESKTOP_CONTENT_END_PROGRESS-DESKTOP_START_PROGRESS)*DESKTOP_FULL_SERVICE_SCREENS;
export const DESKTOP_EXIT_SCREENS=1;
export const DESKTOP_DEPARTURE_START=DESKTOP_SERVICE_SCREENS+DESKTOP_EXIT_SCREENS;
export const DESKTOP_HANDOFF_SCREENS=1.25;
export const DESKTOP_SCROLL_SCREENS=DESKTOP_DEPARTURE_START+DESKTOP_HANDOFF_SCREENS;
// Phase mapping uses physical scroll distance in stage heights. Both consumers
// receive the same filtered distance before either frame is rendered.
export function journeyPhases(distance,width){
 const servicesRange=width<768?MOBILE_SCROLL_SCREENS:DESKTOP_SCROLL_SCREENS;
 const desertScreens=width<768?MOBILE_DESERT_SCROLL_SCREENS:SCROLL_SCREENS;
 const entry=entryViewports(width),desertRange=desertScreens+entry;
 return {total:servicesRange+desertScreens,servicesRange,desertRange,
  services:Math.max(0,distance/servicesRange),
  desert:Math.max(0,(distance-servicesRange+entry)/desertRange)};
}
export function desktopContinuation(raw,height){
 const distance=raw*DESKTOP_SCROLL_SCREENS;
 const t=Math.max(0,Math.min(1,(distance-DESKTOP_DEPARTURE_START)/DESKTOP_HANDOFF_SCREENS));
 const departure=t*t*t*(t*(t*6-15)+10);
 return {
  progress:Math.max(DESKTOP_START_PROGRESS,Math.min(DESKTOP_CONTENT_END_PROGRESS,DESKTOP_START_PROGRESS+distance/DESKTOP_FULL_SERVICE_SCREENS)),
  truckExit:Math.max(0,Math.min(1,(distance-DESKTOP_SERVICE_SCREENS)/DESKTOP_EXIT_SCREENS)),
  viewportY:-height*departure,
  desertY:height*(1-departure)
 };
}
