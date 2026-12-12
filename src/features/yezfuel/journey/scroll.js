import {subscribeScrollFrame} from '../scroll/main.js';
import {createScroll} from '../experience/scene/scroll.js';
import {journeyPhases} from './continuation.js';

// One clock, one filtered scroll distance, and one paint for both projections.
// Neither layer changes its positioning mode at the internal section boundary.
const journeys=new WeakMap();
export function createJourneyScroll(root,phase,fallback){
 const journey=root.closest('[data-journey-logistics]');
 if(!journey)return fallback();
 let controller=journeys.get(journey);
 if(!controller){
  let disposed=false,last=0,disabled=false;
  const adapters=new Set(),subscribers=new Set();
  const trustStage=journey.querySelector('[data-partners-trust-stage]');
  const trustCarousel=journey.querySelector('[data-partners-trust-carousel]');
  const trustList=journey.querySelector('[data-partners-trust-carousel-list]');
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let journeyWidth=journey.clientWidth;
  const size=()=>{
   journeyWidth=journey.clientWidth;
   const phases=journeyPhases(0,journeyWidth);
   journey.style.setProperty('--journey-screens',String(phases.total+1));
   if(trustStage)journey.style.setProperty('--journey-tail-height',`${Math.max(0,(trustStage.offsetHeight||0)-innerHeight)}px`);
   const carouselStyle=trustCarousel&&getComputedStyle(trustCarousel);
   const carouselSpace=trustCarousel&&carouselStyle
    ?trustCarousel.clientWidth-parseFloat(carouselStyle.paddingLeft)-parseFloat(carouselStyle.paddingRight):0;
   const carouselTravel=journeyWidth<992&&!reducedMotion.matches&&trustList
    ?Math.max(0,trustList.scrollWidth-carouselSpace):0;
   journey.style.setProperty('--journey-carousel-tail',`${carouselTravel}px`);
  };
  size();journey.setAttribute('data-journey-ready','');
  const master=createScroll(journey);
  const sync=()=>{
   // Tall partner layouts add natural content below the viewport, never more
   // distance to the services/desert choreography.
   const height=innerHeight;
   const distance=master.state.raw*master.state.range/height;
   const target=master.state.rawTarget*master.state.range/height;
   const phases=journeyPhases(distance,journeyWidth),targets=journeyPhases(target,journeyWidth);
   for(const adapter of adapters){
    const raw=phases[adapter.phase],rawTarget=targets[adapter.phase];
    Object.assign(adapter.local,{raw,rawTarget,current:Math.min(1,raw),target:Math.min(1,rawTarget),range:phases[`${adapter.phase}Range`]*height,reduced:master.state.reduced,distance});
   }
  };
  const resize=()=>{size();master.read();sync()};
  addEventListener('resize',resize,{passive:true});
  reducedMotion.addEventListener('change',resize);
  // Earlier sections can finish sizing without a window scroll/resize event.
  // Refresh the document-relative start so their distance never advances us.
  const pageObserver=new ResizeObserver(()=>{master.read();sync()});
  if(journey.parentElement)pageObserver.observe(journey.parentElement);
  const contentObserver=trustStage?new ResizeObserver(resize):null;
  contentObserver?.observe(trustStage);
  const tick=now=>{
   if(disposed)return;
   const dt=last?Math.min((now-last)/1000,.05):1/60;last=now;
   if(!disabled){master.update(dt);sync()}
   for(const render of subscribers)render(now);
  };
  const unsubscribeFrame=subscribeScrollFrame(tick);
  controller={adapters,subscribers,sync,get disabled(){return disabled},disable(){
   disabled=true;journey.removeAttribute('data-journey-ready');journey.style.removeProperty('--journey-screens');
   journey.style.removeProperty('--journey-tail-height');
   journey.style.removeProperty('--journey-carousel-tail');
   for(const viewport of journey.querySelectorAll('[data-services-logistics-viewport],[data-journey-desert-viewport]')){viewport.style.transform='';viewport.style.clipPath=''}
   journey.style.removeProperty('--desert-entry-y');
  },dispose(){
   disposed=true;unsubscribeFrame();master.dispose();pageObserver.disconnect();contentObserver?.disconnect();removeEventListener('resize',resize);reducedMotion.removeEventListener('change',resize);
   journey.style.removeProperty('--journey-tail-height');
   journey.style.removeProperty('--journey-carousel-tail');
   journey.removeAttribute('data-journey-ready');journey.style.removeProperty('--journey-screens');journeys.delete(journey);
  },read(){master.read();sync()}};
  journeys.set(journey,controller);
 }
 let standalone,render;
 const adapter={phase,local:{},get shared(){return !controller.disabled},get state(){return controller.disabled?(standalone??=fallback()).state:adapter.local},
  read(){if(controller.disabled)(standalone??=fallback()).read();else controller.read()},
  update(dt){return controller.disabled?(standalone??=fallback()).update(dt):adapter.local.current},
  subscribe(callback){if(render)controller.subscribers.delete(render);render=callback;controller.subscribers.add(callback)},
  unsubscribe(){controller.subscribers.delete(render)},
  disable(){controller.disable()},
  dispose(){controller.subscribers.delete(render);controller.adapters.delete(adapter);standalone?.dispose();if(!controller.adapters.size)controller.dispose()}
 };
 controller.adapters.add(adapter);controller.sync();
 return adapter;
}
