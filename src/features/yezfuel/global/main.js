import {globalAt,destinationAt} from './timeline.js';
import {destinations} from './content.js';
import {createScroll} from '../experience/scene/scroll.js';

export function mountGlobalNetwork(root) {
 const sticky=root.querySelector('[data-network-stage]'),earth=root.querySelector('[data-network-earth]'),word=root.querySelector('[data-network-word]');
 const cityMask=root.querySelector('[data-network-city-mask]'),list=root.querySelector('[data-network-city-list]'),items=[...list.children];
 const globeView=root.querySelector('[data-network-globe-view]'),canvas=globeView;
 const scrollController=createScroll(root);
 const abort=new AbortController(),motion=matchMedia('(prefers-reduced-motion: reduce)');
 let disposed=false,scene=null,loading=false,frame=0,last=0,seconds=0,visible=false;
 let lastGlobeFrame=0,lastMask=null;
 let width=root.clientWidth,height=sticky.clientHeight,active=-1;
 let rotation=0,dragStart=null,maskX=50,maskTarget=50,sceneSize=0,previousMobile=width<992;
 const loadScene=async()=>{
  if(!canvas.getContext||loading||scene||disposed)return;
  loading=true;
  try{
   const {createGlobe}=await import('./scene.js');
   if(disposed)return;
   const created=await createGlobe(canvas,root.dataset.assetBase,abort.signal);
   if(disposed){created.dispose();return}
   scene=created;scene.resize(sceneSize);scene.render(seconds,rotation,motion.matches);root.setAttribute('data-globe-ready','');
  }catch(error){if(!disposed&&error.name!=='AbortError'){root.dataset.globe='fallback';console.warn('Global globe fallback enabled:',error.message)}}
  finally{loading=false}
 };
 const resize=()=>{
  width=root.clientWidth;height=sticky.clientHeight;
  sceneSize=width*(width<992?.87096774:.36666667)*1.58;scene?.resize(sceneSize);
  const mobile=width<992;if(mobile!==previousMobile){seconds=0;active=-1;previousMobile=mobile}
  scrollController.read();if(visible)loadScene();
 };
 const schedule=()=>{if(!frame&&visible&&!document.hidden&&!disposed)frame=requestAnimationFrame(draw)};
 const draw=now=>{
  frame=0;if(disposed||!visible||document.hidden)return;
  schedule();
  const dt=last?Math.min((now-last)/1000,.05):0;last=now;
  // All sections follow the document position already smoothed by Lenis.
  scrollController.update(dt);
  const distance=scrollController.state.raw*scrollController.state.range;
  if(!motion.matches)seconds+=dt;
  // Cards, lettering and globe read the same smoothed distance on this frame.
  // The native sticky viewport remains responsible for the outer boundary.
  const state=globalAt(distance,width,height);
  word.style.transform=`translate3d(0,${state.titleY}px,0)`;
  earth.style.transform=state.mobile?`translate(-50%,${state.globeYPercent}%)`:`translateX(-50%) translateY(${state.globeYPercent}%) scale(${state.globeScale})`;
  cityMask.style.setProperty('--city-mask',`${state.cityMask}%`);
  cityMask.style.opacity=state.mobile?`${state.cityMask/100}`:'';
  word.style.opacity=state.mobile?`${Math.min(1,state.progress*4)}`:'';
  const city=destinationAt(seconds,destinations.length,state.mobile,motion.matches);
  // The middle copy has a full cycle on either side, keeping the shorter UAE
  // list seamless through the mask when its translation wraps back to zero.
  const offset=destinations.length+city.offset%destinations.length;
  const step=state.mobile?width*.64516129:width*.025;
  list.style.transform=state.mobile?`translate3d(${-offset*step}px,0,0)`:`translate3d(0,${-offset*step}px,0)`;
  if(active!==city.index){items.forEach((item,i)=>item.toggleAttribute('data-current',i%destinations.length===city.index));active=city.index}
  if(scene){
   maskX+=(maskTarget-maskX)*(1-Math.exp(-dt*2));
   const mask=maskX.toFixed(2);if(mask!==lastMask){globeView.style.setProperty('--globe-mask-x',`${mask}%`);lastMask=mask}
   // Keep card/DOM scrolling at display refresh rate. Route animation needs
   // only 30 fps; dragging still renders every frame.
   if(dragStart||now-lastGlobeFrame>=1000/30){scene.render(seconds,rotation,motion.matches);lastGlobeFrame=now-((now-lastGlobeFrame)%(1000/30))}
  }
  if(import.meta.env.DEV)root.dataset.progress=state.progress.toFixed(4);
 };
 const pointerDown=e=>{if(e.button!==0)return;dragStart={x:e.clientX,rotation};globeView.setPointerCapture(e.pointerId)};
 const pointerMove=e=>{maskTarget=50+75*(.5-e.clientX/width);if(dragStart)rotation=dragStart.rotation+(e.clientX-dragStart.x)*.008};
 const pointerUp=()=>{dragStart=null};
 const key=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();rotation+=e.key==='ArrowRight'?.2:-.2}};
 const options={signal:abort.signal};
 addEventListener('resize',resize,{...options,passive:true});
 globeView.addEventListener('pointerdown',pointerDown,options);globeView.addEventListener('pointermove',pointerMove,options);
 globeView.addEventListener('pointerup',pointerUp,options);globeView.addEventListener('pointercancel',pointerUp,options);globeView.addEventListener('keydown',key,options);
 const observer=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;last=0;
  if(visible){scrollController.read();loadScene();schedule()}
  else{cancelAnimationFrame(frame);frame=0}
 },{rootMargin:`${innerHeight*2}px 0px`});observer.observe(root);
 document.addEventListener('visibilitychange',schedule,options);
 const sizeObserver=new ResizeObserver(resize);sizeObserver.observe(sticky);
 document.fonts.ready.then(()=>{if(!disposed)resize()});
 resize();
 return {destroy(){
  disposed=true;abort.abort();cancelAnimationFrame(frame);observer.disconnect();sizeObserver.disconnect();scrollController.dispose();scene?.dispose();
  root.removeAttribute('data-globe-ready');root.removeAttribute('data-progress');
 }};
}
