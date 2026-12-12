import * as THREE from 'three';
import {createDesert} from './scene/desert.js';
import {extendHorizon} from './scene/horizon.js';
import {loadCloudVolume} from './scene/clouds.js';
import {createHighway} from './scene/highway.js';
import {createLighting} from './scene/lighting.js';
import {createVehicle} from './scene/vehicle.js';
import {createDust} from './scene/dust.js';
import {createExhaust} from './scene/exhaust.js';
import {createWind} from './scene/wind.js';
import {createStoryCamera} from './scene/story-camera.js';
import {storyAt,SCROLL_SCREENS} from './scene/story.js';
import {createWhyUs} from './scene/why-us.js';
import {createScroll} from './scene/scroll.js';
import {createJourneyScroll} from '../journey/scroll.js';
import {entryViewports} from '../journey/continuation.js';
import {createPostprocessing} from './scene/postprocessing.js';
import {START_Z,journeyAt} from './scene/journey.js';

import {createAssets} from './assets.js';
import {disposeObject} from './resources.js';

/**
 * Mount once per section and return an immediate teardown handle.
 * @param {HTMLElement} root
 * @param {{assetBase?: string, quality?: 'auto' | 'desktop' | 'mobile', debug?: boolean, mobileTextures?: boolean, onContextRestored?: () => void}} [options]
 */
export function mountDubaiLogistics(root,{assetBase,quality='auto',debug=false,mobileTextures=true,onContextRestored}={}){
 const canvas=root.querySelector('[data-scene]');
 root.style.height=`${(SCROLL_SCREENS+1)*100}svh`;
 canvas.dataset.ready='false';root.dataset.state='loading';root.setAttribute('aria-busy','true');
 let disposed=false,visible=true,raf=0,renderer,scene,scroll,why,lighting,post,volume,assets,resize,resizeObserver;
 let startupObserver,releaseStartup;
 // Prepare a real frame before the next canvas crosses the services boundary.
 const visibilityObserver=new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting)},{rootMargin:root.dataset.scrollEntry==='true'?`${innerHeight}px 0px`:'0px'});
 visibilityObserver.observe(root);
 const onLost=event=>{event.preventDefault();cancelAnimationFrame(raf);scroll?.unsubscribe?.();canvas.dataset.ready='false';root.dataset.state='loading'};
 const onRestored=()=>onContextRestored?.();
 canvas.addEventListener('webglcontextlost',onLost);canvas.addEventListener('webglcontextrestored',onRestored);
 function destroy(){
   if(disposed)return;disposed=true;cancelAnimationFrame(raf);
   visibilityObserver.disconnect();resizeObserver?.disconnect();
   startupObserver?.disconnect();releaseStartup?.();
   if(resize)removeEventListener('resize',resize);
   canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',onRestored);
   scroll?.dispose();why?.dispose();assets?.dispose();
   if(post)post.dispose();else volume?.dispose();
   lighting?.dispose();disposeObject(scene);renderer?.dispose();
 }
 async function initialize(){
  const approach = root.closest('[data-journey-logistics]') || root;
  if(document.querySelector('[data-ocean-hero]') && approach.getBoundingClientRect().top > innerHeight * .01) {
   await new Promise(resolve => {
    releaseStartup = resolve;
    startupObserver = new IntersectionObserver(entries => {
     if(entries.some(entry => entry.isIntersecting)) {
      startupObserver.disconnect();resolve();
     }
    // Services provides more than ten viewports of lead-in. Start the
    // desert only after the global stage has left the screen, avoiding
    // shader/texture uploads underneath its final Fleet card.
    }, {rootMargin:'0px 0px -99% 0px'});
    startupObserver.observe(approach);
   });
  }
  if(disposed)return;
  const mobile=quality==='mobile'||(quality==='auto'&&(innerWidth<700||(navigator.hardwareConcurrency||8)<5));
  assets=createAssets(assetBase,mobile,mobileTextures);
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  assets.configureRenderer(renderer);
  const pixelRatio=()=>Math.max(1,Math.min(devicePixelRatio,2,Math.sqrt((mobile?2_000_000:4_000_000)/(root.clientWidth*innerHeight))));
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(root.clientWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.info.autoReset=false;
  scene=new THREE.Scene();const rig=createStoryCamera();scroll=createJourneyScroll(root,'desert',()=>createScroll(root,{entryViewport:()=>root.dataset.scrollEntry==='true'?entryViewports(root.clientWidth):0}));why=createWhyUs(root);
  rig.resize(root.clientWidth,innerHeight);rig.update(storyAt(scroll.state.current));
  lighting=await createLighting(scene,mobile,assets);
  if(disposed){lighting.dispose();return}
  lighting.sun.shadow.updateMatrices(lighting.sun);
  const shadowRight=new THREE.Vector3().setFromMatrixColumn(lighting.sun.shadow.camera.matrixWorld,0);
  const shadowUp=new THREE.Vector3().setFromMatrixColumn(lighting.sun.shadow.camera.matrixWorld,1);
  const shadowShift=new THREE.Vector3();
  const shadowStepX=(lighting.sun.shadow.camera.right-lighting.sun.shadow.camera.left)/lighting.sun.shadow.mapSize.x;
  const shadowStepY=(lighting.sun.shadow.camera.top-lighting.sun.shadow.camera.bottom)/lighting.sun.shadow.mapSize.y;
  scene.background=new THREE.Color(0xffffff);
  const loaded=await Promise.allSettled([createDesert(scene,renderer,mobile,assets),createVehicle(scene,assets),loadCloudVolume(assets)]);
  if(loaded[2].status==='fulfilled')volume=loaded[2].value;
  if(disposed){volume?.dispose();disposeObject(scene);return}
  const failed=loaded.find(result=>result.status==='rejected');if(failed)throw failed.reason;
  const desert=loaded[0].value,vehicle=loaded[1].value;
  await extendHorizon(scene,desert.material,assets.signal);
  if(disposed)return;
  createHighway(scene,desert.material);
  const dust=createDust(scene,mobile,vehicle.emitters.tires),exhaust=createExhaust(scene,mobile,vehicle.emitters.exhaust),wind=createWind(scene,mobile);
  post=createPostprocessing(renderer,scene,rig.camera,mobile,volume);
  resize=()=>{
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(root.clientWidth,innerHeight);rig.resize(root.clientWidth,innerHeight);
    const dpr=renderer.getPixelRatio();post.resize(root.clientWidth,innerHeight,dpr);dust.resize(innerHeight,dpr,rig.viewHeight);exhaust.resize(innerHeight,dpr,rig.viewHeight);
  };
  addEventListener('resize',resize);resizeObserver=new ResizeObserver(resize);resizeObserver.observe(root);resize();
  const initialStory=storyAt(scroll.state.current);
  vehicle.update(initialStory.travel,initialStory.distance);
  await renderer.compileAsync(scene,rig.camera);
  if(disposed)return;
  await post.prepare();
  if(disposed)return;
  let renderedProgress=null,previous=performance.now(),airTime=0,metricsTime=0,previousTravel=storyAt(scroll.state.current).travel,shadowTravel=-1;
  function frame(now) {
    if(disposed)return;
    if(!scroll.subscribe)raf=requestAnimationFrame(frame);
    const elapsed=(now-previous)/1000;previous=now;
    if(document.hidden||!visible)return;
    // Keep the first compiled frame ready, then skip hidden desert draws until
    // just before entry. Progress still comes from the common journey clock.
    if(scroll.shared&&canvas.dataset.ready==='true'&&((scroll.state.raw===0&&renderedProgress===0)||(scroll.state.current===renderedProgress&&storyAt(renderedProgress).white===1)))return;
    const dt=Math.min(elapsed,.05),p=scroll.update(dt),story=storyAt(p),state=journeyAt(story.travel,story.distance);
    // Ambient wind continues at rest; all truck movement and its particle phase come from scroll.
    if(!scroll.state.reduced)airTime+=dt;
    rig.update(story);vehicle.update(story.travel,story.distance);why.update(story);
    // Track the moving shot with the shadow frustum, preserving the sun angle.
    // At rest there is no need to redraw static shadow casters.
    // Anchor the shadow projection to its texel grid so stationary road
    // edges do not crawl as the camera follows the truck.
    const travelOffset=state.vehicleZ-START_Z;
    const lightX=travelOffset*shadowRight.z,lightY=travelOffset*shadowUp.z;
    shadowShift.set(0,0,travelOffset)
      .addScaledVector(shadowRight,Math.round(lightX/shadowStepX)*shadowStepX-lightX)
      .addScaledVector(shadowUp,Math.round(lightY/shadowStepY)*shadowStepY-lightY);
    lighting.sun.position.set(-60,70,-30).add(shadowShift);
    lighting.sun.target.position.copy(shadowShift);
    lighting.sun.target.updateMatrixWorld();
    renderer.shadowMap.autoUpdate=false;
    if(shadowTravel!==story.travel){renderer.shadowMap.needsUpdate=true;shadowTravel=story.travel}
    const velocity=(story.travel-previousTravel)/Math.max(.001,dt)*story.distance;previousTravel=story.travel;
    dust.resize(innerHeight,renderer.getPixelRatio(),rig.viewHeight);exhaust.resize(innerHeight,renderer.getPixelRatio(),rig.viewHeight);
    const dustState=dust.update(dt,story.wakeTravel,velocity),exhaustState=exhaust.update(dt,story.wakeTravel,velocity);
    wind.update(airTime,story.wakeTravel);
    renderer.info.reset();post.render(story);renderedProgress=p;
    if(canvas.dataset.ready!=='true'){canvas.dataset.ready='true';root.dataset.state='ready';root.setAttribute('aria-busy','false');root.dispatchEvent(new CustomEvent('dubai:ready',{bubbles:true}))}
    if(import.meta.env.DEV&&debug)metricsTime+=dt;
    if(import.meta.env.DEV&&debug&&metricsTime>.2){
      metricsTime=0;
      Object.assign(canvas.dataset,{ready:'true',quality:mobile?'mobile':'desktop',projection:'orthographic',cameraTilt:'0',progress:p.toFixed(5),travel:story.travel.toFixed(5),phase:story.phase,zoom:rig.camera.zoom.toFixed(4),cloudCoverage:story.cloudCoverage.toFixed(4),cloudDensity:story.cloudDensity.toFixed(4),cloudSoftness:story.cloudSoftness.toFixed(4),titleOpacity:story.title.toFixed(4),white:story.white.toFixed(4),points:story.points.map(x=>x.toFixed(3)).join(','),target:scroll.state.target.toFixed(5),vehicleZ:state.vehicleZ.toFixed(4),wheelAngle:state.wheelAngle.toFixed(4),dustDirection:String(dustState.direction),dustIntensity:dustState.intensity.toFixed(3),exhaustIntensity:exhaustState.intensity.toFixed(3),exhaustZ:vehicle.emitters.exhaust.matrixWorld.elements[14].toFixed(4),rearDustZ:vehicle.emitters.tires[0].matrixWorld.elements[14].toFixed(4),triangles:String(renderer.info.render.triangles),drawCalls:String(renderer.info.render.calls),fps:String(Math.round(1/elapsed))});
    }
  }
  if(!disposed){if(scroll.subscribe)scroll.subscribe(frame);else raf=requestAnimationFrame(frame)}
 }
 const ready=initialize().catch(error=>{
   if(disposed)return;
   destroy();canvas.dataset.ready='false';root.dataset.state='error';root.setAttribute('aria-busy','false');
   root.dispatchEvent(new CustomEvent('dubai:error',{bubbles:true,detail:{error}}));
   console.error('Desert experience could not initialize:',error);
 });
 return {ready,destroy};
}
