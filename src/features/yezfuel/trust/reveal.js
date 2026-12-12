import {createJourneyScroll} from '../journey/scroll.js';
import {createScroll} from '../experience/scene/scroll.js';
import {acquireTanker} from '../services/tanker-cache.js';
import {trustTransition} from './transition.js';

export function mountTrustReveal(root){
 const journey=root.closest('[data-journey-logistics]');
 if(!journey)return()=>{};
 const content=root.querySelector('[data-partners-trust-content]');
 const canvas=root.querySelector('[data-partners-trust-handoff]');
 const context=canvas.getContext('2d');
 const services=journey.querySelector('[data-journey-services]');
 const mobile=services.dataset.quality==='mobile'||(services.dataset.quality!=='desktop'&&(innerWidth<700||navigator.hardwareConcurrency<5));
 const scroll=createJourneyScroll(root,'desert',()=>createScroll(root));
 let sprite,disposed=false,width=0,height=0,ratio=1,previous='',visible=true;
 root.setAttribute('data-ready','');
 const draw=()=>{
  if(disposed||document.hidden||!visible)return;
  if(!scroll.shared){root.removeAttribute('data-ready');content.inert=false;return}
  const state=trustTransition(scroll.state.current,width,height,{reduced:scroll.state.reduced,ready:!!sprite&&!!context});
  const key=[scroll.state.current,width,height,!!sprite,scroll.state.reduced].join(':');
  if(previous===key)return;previous=key;
  root.style.setProperty('--trust-edge',String(state.edge));
  root.style.setProperty('--trust-wipe-direction',state.vertical?'180deg':'90deg');
  root.style.setProperty('--trust-paper-opacity',String(state.paperOpacity));
  root.style.setProperty('--trust-opacity',String(state.opacity));
  root.style.setProperty('--trust-blur',`${state.blur}px`);
  root.toggleAttribute('data-interactive',state.interactive);
  content.inert=!state.interactive;
  if(!context)return;
  context.setTransform(ratio,0,0,ratio,0,0);context.clearRect(0,0,width,height);
  if(!state.truckVisible)return;
  context.save();
  context.translate(state.x,state.y);if(!state.vertical)context.rotate(-Math.PI/2);
  context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
  context.shadowColor='rgba(0,15,34,.15)';context.shadowBlur=20;context.shadowOffsetY=8;
  context.drawImage(sprite.top,-state.thickness/2,-state.length/2,state.thickness,state.length);
  context.restore();
 };
 const resize=()=>{
  width=journey.clientWidth;height=innerHeight;ratio=Math.min(devicePixelRatio,mobile?1:1.5);
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
  previous='';scroll.read();draw();
 };
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;previous='';draw()});intersection.observe(journey);
 const onVisibility=()=>{previous='';draw()};document.addEventListener('visibilitychange',onVisibility);
 window.addEventListener('resize',resize,{passive:true});
 scroll.subscribe(draw);resize();
 acquireTanker(services.dataset.assetBase,mobile).then(loaded=>{
  if(disposed){loaded.dispose();return}sprite=loaded;previous='';draw();
 }).catch(()=>{/* Keep the original cloud-to-white fade if the cutout cannot load. */});
 return()=>{
  disposed=true;scroll.dispose();observer.disconnect();intersection.disconnect();sprite?.dispose();
  document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('resize',resize);
  canvas.width=canvas.height=1;content.inert=false;
  root.removeAttribute('data-ready');root.removeAttribute('data-interactive');
 };
}
