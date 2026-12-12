export const scrollProgress = (scrollY, scrollHeight, viewportHeight) => {
 const range = scrollHeight - viewportHeight;
 return range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
};

export function mountProgressCursor(root) {
 const ring = root.querySelector('[data-cursor-ring]');
 const surface = document.documentElement;
 const pointer = matchMedia('(hover: hover) and (pointer: fine)');
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const colors = matchMedia('(forced-colors: active)');
 const interactive = 'a[href],button:not(:disabled),[data-cursor-interactive],summary';
 const hero = document.querySelector('[data-ocean-hero]');
 const updateHint = () => {
  const hit = visible ? document.elementFromPoint(targetX,targetY) : null;
  const waiting = hero && !['paused','unavailable'].includes(hero.dataset.playback);
  root.toggleAttribute('data-tap-hint', !!(waiting && hit?.closest('[data-ocean-visuals]') && !hit.closest(interactive)));
 };
 let x=0,y=0,targetX=0,targetY=0,progress=0,targetProgress=0,frame=0,last=0,visible=false,disposed=false;
 const enabled = () => pointer.matches && !colors.matches && !document.hidden;
 const hide = () => {
  visible=false;
  root.removeAttribute('data-visible');
  root.removeAttribute('data-tap-hint');
  surface.removeAttribute('data-progress-cursor');
  cancelAnimationFrame(frame);frame=0;last=0;
 };
 const render = (now) => {
  frame=0;
  if(disposed || !visible || !enabled())return;
  const dt=last ? Math.min((now-last)/1000,.05) : 1/60;
  last=now;
  const follow=reduced.matches ? 1 : 1-Math.exp(-24*dt);
  x+=(targetX-x)*follow;y+=(targetY-y)*follow;
  progress+=(targetProgress-progress)*(reduced.matches ? 1 : 1-Math.exp(-16*dt));
  root.style.transform=`translate3d(${x}px,${y}px,0)`;
  ring.style.strokeDashoffset=String(100*(1-progress));
  if(Math.abs(x-targetX)+Math.abs(y-targetY)>.05 || Math.abs(progress-targetProgress)>.0001)schedule();
  else last=0;
 };
 const schedule = () => {if(!frame && visible && !disposed)frame=requestAnimationFrame(render)};
 const measure = () => {
  targetProgress=scrollProgress(window.scrollY,surface.scrollHeight,window.innerHeight);
  if(visible)root.toggleAttribute('data-interactive',!!document.elementFromPoint(targetX,targetY)?.closest(interactive));
  updateHint();
  schedule();
 };
 const move = event => {
  if(event.pointerType==='touch' || !enabled()){hide();return}
  targetX=event.clientX;targetY=event.clientY;
  if(!visible){x=targetX;y=targetY;visible=true;measure();progress=targetProgress;root.setAttribute('data-visible','');surface.setAttribute('data-progress-cursor','')}
  root.toggleAttribute('data-interactive',!!event.target.closest?.(interactive));
  updateHint();
  schedule();
 };
 const leave = event => {if(!event.relatedTarget)hide()};
 const down = event => {if(event.pointerType==='touch')hide()};
 const keyboard = event => {if(event.key==='Tab')hide()};
 const preferences = () => {if(!enabled())hide();else measure()};
 document.addEventListener('pointermove',move,{passive:true});
 document.addEventListener('pointerout',leave,{passive:true});
 document.addEventListener('pointerdown',down,{passive:true});
 document.addEventListener('keydown',keyboard);
 document.addEventListener('visibilitychange',hide);
 window.addEventListener('blur',hide);
 window.addEventListener('scroll',measure,{passive:true});
 window.addEventListener('resize',measure,{passive:true});
 pointer.addEventListener('change',preferences);
 reduced.addEventListener('change',preferences);
 colors.addEventListener('change',preferences);
 const observer=new ResizeObserver(measure);
 let playback = hero?.dataset.playback;
 const audioObserver = new MutationObserver(() => {
  if (playback === hero?.dataset.playback) return;
  playback = hero?.dataset.playback;
  updateHint();
 });
 if (hero) audioObserver.observe(hero,{attributes:true,attributeFilter:['data-playback']});
 observer.observe(document.body);
 measure();
 return () => {
  disposed=true;hide();observer.disconnect();audioObserver.disconnect();
  document.removeEventListener('pointermove',move);
  document.removeEventListener('pointerout',leave);
  document.removeEventListener('pointerdown',down);
  document.removeEventListener('keydown',keyboard);
  document.removeEventListener('visibilitychange',hide);
  window.removeEventListener('blur',hide);
  window.removeEventListener('scroll',measure);
  window.removeEventListener('resize',measure);
  pointer.removeEventListener('change',preferences);
  reduced.removeEventListener('change',preferences);
  colors.removeEventListener('change',preferences);
 };
}
