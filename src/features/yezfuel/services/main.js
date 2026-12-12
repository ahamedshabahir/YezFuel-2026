import {createAssets} from '../experience/assets.js';
import {createScroll} from '../experience/scene/scroll.js';
import {createServicesScene} from './scene.js';
import {serviceLayout,servicesAt} from './timeline.js';
import {createJourneyScroll} from '../journey/scroll.js';
import {desktopContinuation,DESKTOP_DEPARTURE_START,DESKTOP_SCROLL_SCREENS} from '../journey/continuation.js';

export function mountServices(root) {
 let disposed=false,frame=0,last=0,scene,visible=true,layout,width,height,previous=-1,shownProgress=0,handoffHeld=false;
 const canvas=root.querySelector('[data-services-canvas]');
 const mobile=root.dataset.quality==='mobile'||(root.dataset.quality!=='desktop'&&(innerWidth<700||navigator.hardwareConcurrency<5));
 const assets=createAssets(root.dataset.assetBase,mobile),scroll=createJourneyScroll(root,'services',()=>createScroll(root.querySelector('[data-services-logistics-scroll-track]')));
 const viewport=root.querySelector('[data-services-logistics-viewport]'),ribbon=root.querySelector('[data-services-logistics-ribbon]');
 const ghost=root.querySelector('[data-services-logistics-word]');
 const metrics=root.querySelector('[data-services-logistics-metrics]');
 const journey=root.closest('[data-journey-logistics]'),desert=journey?.querySelector('[data-journey-desert]');
 const onDesertReady=()=>{previous=-1};desert?.addEventListener('dubai:ready',onDesertReady);
 const items=[...root.querySelectorAll('[data-services-logistics-item]')];
 root.dataset.state='loading';root.setAttribute('aria-busy','true');
 const resize=()=>{
  width=root.clientWidth;height=viewport.clientHeight;
  layout=serviceLayout(width,height);
  // Measure after applying the destination panel height, including when a
  // portrait mobile viewport changes into the desktop composition.
  const resizeProgress=scroll.shared&&!layout.mobile?desktopContinuation(scroll.state.rawTarget,height).progress:scroll.state.target;
  viewport.style.setProperty('--stage-height',`${servicesAt(resizeProgress,layout).topHeight}px`);
  layout=serviceLayout(width,height,{wordWidth:ghost.offsetWidth,metricsOffset:metrics.offsetLeft,lastItemOffset:items.at(-1).getBoundingClientRect().left-ribbon.getBoundingClientRect().left,lastItemWidth:items.at(-1).offsetWidth,ribbonHeight:ribbon.offsetHeight,desertHeight:innerHeight});
  scene?.resize(width,layout);scroll.read();
  // Reframe to the actual section position when orientation/layout changes.
  if(!scroll.shared){scroll.state.current=scroll.state.target;scroll.state.raw=scroll.state.rawTarget}previous=-1;
 };
 const observer=new ResizeObserver(resize);observer.observe(root);observer.observe(viewport);
 const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;scroll.read();last=0;previous=-1},{rootMargin:'100px'});intersection.observe(root);
 const draw=now=>{
  if(disposed)return;
  if(!scroll.subscribe)frame=requestAnimationFrame(draw);
  const elapsed=last?Math.max(0,(now-last)/1000):1/60;
  const dt=Math.min(elapsed,.05);last=now;
  scroll.update(dt);
  const master=scroll.state.raw;
  const readyToReveal=desert?.dataset.state==='ready';
  const handoffEdge=layout.mobile?.84:DESKTOP_DEPARTURE_START/DESKTOP_SCROLL_SCREENS;
  const target=Math.min(1,master);
  if(scroll.shared&&!readyToReveal&&target>handoffEdge)handoffHeld=true;
  if(handoffHeld){
   shownProgress=readyToReveal?Math.min(target,shownProgress+Math.min(elapsed,.5)*.45):Math.min(target,handoffEdge);
   if(readyToReveal&&shownProgress>=target)handoffHeld=false;
  }else shownProgress=target;
  const completion=scroll.shared&&!layout.mobile?desktopContinuation(shownProgress,height):null;
  const p=completion?.progress??shownProgress;
  if(!visible||document.hidden)return;
  if(master===previous&&!(handoffHeld&&readyToReveal)&&!(layout.mobile&&p>.78))return;
  previous=master;
  viewport.style.transform=completion?`translate3d(0,${completion.viewportY}px,0)`:"none";
  journey?.style.setProperty("--desert-entry-y",`${completion?.desertY??0}px`);
  const state=servicesAt(p,layout,completion?.truckExit??0);
  scene.update(state);
  ribbon.style.transform=`translate3d(${state.ribbonX}px,${state.ribbonY}px,0)`;
  viewport.style.setProperty('--stage-height',`${state.topHeight}px`);
  ghost.style.transform=`translate3d(${state.ghostX}px,0,0)`;
  // Mobile handoff reuses the actual next canvas beneath this panel. The shared projection follows the live
  // camera as motion starts during the final, aligned handoff. The bottom-to-top edge
  // first uncovers the lower road while the truck centers at a steady pace.
  // The edge reaches the vehicle only after the two projections match.
  viewport.style.clipPath=layout.mobile&&scroll.shared&&readyToReveal?`inset(0 0 ${state.handoff*100}% 0)`:'none';
  if(root.dataset.state!=='ready'){root.dataset.state='ready';root.removeAttribute('aria-busy');root.dispatchEvent(new CustomEvent('services:ready',{bubbles:true}))}
  if(import.meta.env.DEV){root.dataset.progress=p.toFixed(6);root.dataset.truckX=state.truckLeft.toFixed(2);root.dataset.truckScale=state.truckScale.toFixed(4);root.dataset.truckBaseline=state.baseline.toFixed(2);root.dataset.railX=state.ribbonX.toFixed(2);root.dataset.railY=state.ribbonY.toFixed(2);root.dataset.mobileTruckX=state.truckX?.toFixed(2)??"";root.dataset.mobileTruckY=state.truckY?.toFixed(2)??""}
 };
 resize();
 const images=[...root.querySelectorAll('[data-services-logistics-card] img')];
 for(const image of images)image.loading='eager';
 const imagesReady=Promise.all(images.map(image=>image.decode().catch(()=>{})));
 const ready=Promise.all([createServicesScene(canvas,assets,mobile),document.fonts.load('400 48px "Switzer"'),imagesReady]).then(([created])=>{
  if(disposed){created.destroy();return}scene=created;resize();if(scroll.subscribe)scroll.subscribe(draw);else frame=requestAnimationFrame(draw);
 }).catch(error=>{
  if(disposed)return;
  scroll.disable?.();root.dataset.state='error';root.removeAttribute('aria-busy');
  const fallback=document.createElement('div');fallback.setAttribute('data-services-logistics-fallback','');
  const heading=document.createElement('h2');heading.textContent='Fuel for your next move across the uae';fallback.append(heading);
  const list=document.createElement('ol');for(const item of items){const li=document.createElement('li');li.textContent=item.querySelector('h3').textContent+' — '+item.querySelector('p').textContent;list.append(li)}fallback.append(list);root.append(fallback);
  root.dispatchEvent(new CustomEvent('services:error',{detail:error,bubbles:true}));
  console.error('Services scene could not initialize',error);
 });
 return {ready,destroy(){
  if(disposed)return;disposed=true;cancelAnimationFrame(frame);assets.dispose();scroll.dispose();observer.disconnect();intersection.disconnect();
  scene?.destroy();root.querySelector('[data-services-logistics-fallback]')?.remove();desert?.removeEventListener('dubai:ready',onDesertReady);journey?.style.removeProperty('--desert-entry-y');
 }};
}
