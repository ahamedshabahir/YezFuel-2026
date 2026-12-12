import {createJourneyScroll} from '../journey/scroll.js';
import {createScroll} from '../experience/scene/scroll.js';
import {trustTransition} from './transition.js';
import {journeyPhases} from '../journey/continuation.js';

export function mountTrustReveal(root){
 const journey=root.closest('[data-journey-logistics]');
 if(!journey)return()=>{};
 const content=root.querySelector('[data-partners-trust-content]');
 const scroll=createJourneyScroll(root,'desert',()=>createScroll(root));
 let disposed=false,width=0,height=0,previous='',visible=true;
 root.setAttribute('data-ready','');
 const draw=()=>{
  if(disposed||document.hidden||!visible)return;
  if(!scroll.shared){root.removeAttribute('data-ready');content.inert=false;return}
  const state=trustTransition(scroll.state.current,width,height,{reduced:scroll.state.reduced});
  const key=[scroll.state.current,scroll.state.distance,width,height,scroll.state.reduced].join(':');
  if(previous===key)return;previous=key;
  root.style.setProperty('--trust-edge',String(state.edge));
  root.style.setProperty('--trust-wipe-direction',state.vertical?'180deg':'90deg');
  root.style.setProperty('--trust-paper-opacity',String(state.paperOpacity));
  root.style.setProperty('--trust-opacity',String(state.opacity));
  root.style.setProperty('--trust-blur',`${state.blur}px`);
  root.toggleAttribute('data-interactive',state.interactive);
  content.inert=!state.interactive;
  if(width<992&&!scroll.state.reduced){
   const travel=parseFloat(journey.style.getPropertyValue('--journey-carousel-tail'))||0;
   const distance=Math.max(0,(scroll.state.distance-journeyPhases(0,width).total)*height);
   root.style.setProperty('--trust-carousel-x',`${-Math.min(travel,distance)}px`);
  }else root.style.removeProperty('--trust-carousel-x');
 };
 const resize=()=>{
  width=journey.clientWidth;height=innerHeight;
  previous='';scroll.read();draw();
 };
 const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;previous='';draw()});intersection.observe(journey);
 const onVisibility=()=>{previous='';draw()};document.addEventListener('visibilitychange',onVisibility);
 window.addEventListener('resize',resize,{passive:true});
 scroll.subscribe(draw);resize();
 return()=>{
  disposed=true;scroll.dispose();intersection.disconnect();
  document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('resize',resize);
  content.inert=false;
  root.removeAttribute('data-ready');root.removeAttribute('data-interactive');
  root.style.removeProperty('--trust-carousel-x');
 };
}
