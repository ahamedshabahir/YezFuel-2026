import {spring,particleTarget} from './particles.js';

export function mountWordmark(root){
 const text=root.getAttribute('aria-label');
 const canvas=root.querySelector('canvas'),context=canvas.getContext('2d');
 if(!context)return ()=>{};
 const reduced=matchMedia('(prefers-reduced-motion:reduce)'),forced=matchMedia('(forced-colors:active)');
 const abort=new AbortController(),events={signal:abort.signal};
 const pointer={x:0,y:0,active:false};
 let particles=[],width=0,height=0,cell=5,frame=0,last=0,visible=false,disposed=false,release=0,resizeFrame=0;
 const canAnimate=()=>!reduced.matches&&!forced.matches&&visible&&!document.hidden;
 const draw=()=>{
  context.clearRect(0,0,width,height);context.fillStyle=getComputedStyle(root).color;
  for(const p of particles){
   const size=cell*.8*p.scale;
   if(Math.abs(p.angle)>.005){context.save();context.translate(p.x,p.y);context.rotate(p.angle);context.fillRect(-size/2,-size/2,size,size);context.restore()}
   else context.fillRect(p.x-size/2,p.y-size/2,size,size);
  }
 };
 const tick=now=>{
  frame=0;if(!canAnimate())return;
  const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;
  const radius=Math.min(190,Math.max(55,width*.165));
  let moving=false;
  for(const p of particles){
   const target=particleTarget(p.homeX,p.homeY,pointer,radius,p.seed);
   [p.x,p.vx]=spring(p.x,p.vx,target.x,dt);[p.y,p.vy]=spring(p.y,p.vy,target.y,dt);
   [p.angle,p.spin]=spring(p.angle,p.spin,target.angle,dt);
   p.scale+=(target.scale-p.scale)*(1-Math.exp(-14*dt));
   const unsettled=Math.abs(p.x-target.x)+Math.abs(p.y-target.y)+Math.abs(p.vx)+Math.abs(p.vy)+Math.abs(p.spin)+Math.abs(p.scale-target.scale)>.025;
   if(unsettled)moving=true;
   else{p.x=target.x;p.y=target.y;p.angle=target.angle;p.scale=target.scale;p.vx=p.vy=p.spin=0}
  }
  draw();if(moving)frame=requestAnimationFrame(tick);else last=0;
 };
 const wake=()=>{if(!frame&&canAnimate()){last=0;frame=requestAnimationFrame(tick)}};
 const settle=()=>{
  cancelAnimationFrame(frame);frame=0;last=0;pointer.active=false;
  for(const p of particles){p.x=p.homeX;p.y=p.homeY;p.vx=p.vy=p.spin=p.angle=0;p.scale=1}
  draw();
 };
 const build=()=>{
  if(disposed)return;
  const bounds=root.getBoundingClientRect();width=Math.round(bounds.width);height=Math.round(bounds.height);
  if(!width||!height)return;
  const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);context.setTransform(dpr,0,0,dpr,0,0);
  cell=Math.max(1.6,Math.min(6,width/222));
  const mask=document.createElement('canvas');mask.width=width;mask.height=height;
  const ink=mask.getContext('2d',{willReadFrequently:true});if(!ink)return;
  const fontSize=height*1.2;ink.font=`750 ${fontSize}px Switzer, Arial, sans-serif`;ink.textBaseline='alphabetic';
  const metrics=ink.measureText(text),ascent=metrics.actualBoundingBoxAscent,descent=metrics.actualBoundingBoxDescent;
  const inset=cell*2,scaleX=(width-inset*2)/(metrics.actualBoundingBoxLeft+metrics.actualBoundingBoxRight),scaleY=(height-inset*2)/(ascent+descent);
  ink.setTransform(scaleX,0,0,scaleY,inset+metrics.actualBoundingBoxLeft*scaleX,inset+ascent*scaleY);ink.fillStyle='#fff';ink.fillText(text,0,0);
  const pixels=ink.getImageData(0,0,width,height).data;particles=[];
  for(let y=cell/2,row=0;y<height;y+=cell,row++)for(let x=cell/2,col=0;x<width;x+=cell,col++){
   if(pixels[(Math.floor(y)*width+Math.floor(x))*4+3]<100)continue;
   const seed=((Math.sin(col*127.1+row*311.7)*43758.5453)%1+1)%1;
   particles.push({homeX:x,homeY:y,x,y,vx:0,vy:0,angle:0,spin:0,scale:1,seed});
  }
  settle();root.setAttribute('data-ready','');
 };
 const leave=()=>{clearTimeout(release);pointer.active=false;wake()};
 const move=event=>{
  if(!canAnimate())return;
  const bounds=root.getBoundingClientRect();pointer.x=event.clientX-bounds.left;pointer.y=event.clientY-bounds.top;pointer.active=true;wake();
  if(event.pointerType!=='mouse'){clearTimeout(release);release=setTimeout(leave,420)}
 };
 root.addEventListener('pointermove',move,events);root.addEventListener('pointerdown',move,events);
 root.addEventListener('pointerleave',leave,events);root.addEventListener('pointercancel',leave,events);
 root.addEventListener('pointerup',event=>{if(event.pointerType!=='mouse')leave()},events);
 const resize=new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(build)});resize.observe(root);
 const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(!visible)settle();else wake()},{threshold:0});intersection.observe(root);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)settle();else wake()},events);
 window.addEventListener('blur',settle,events);reduced.addEventListener('change',settle,events);forced.addEventListener('change',settle,events);
 document.fonts.ready.then(()=>{if(!disposed)build()});
 return()=>{disposed=true;abort.abort();resize.disconnect();intersection.disconnect();clearTimeout(release);cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);root.removeAttribute('data-ready')};
}
