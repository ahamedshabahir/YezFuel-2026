import {smoothScrollPosition} from '../../scroll/main.js';
// Entry distance is opt-in: standalone scenes retain their original timing.
export function scrollProgress(top,sectionHeight,viewportHeight,entryViewports=0){
  const entry=Math.max(0,entryViewports)*viewportHeight;
  return (entry-top)/Math.max(1,sectionHeight-viewportHeight+entry);
}
export function createScroll(root,{entryViewport=()=>0}={}) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const state={target:0,current:0,velocity:0,raw:0,rawTarget:0,range:1,reduced:reduced.matches};
  let start=0,entryPixels=0;
  const sample=()=>{
    state.rawTarget=Math.max(0,(smoothScrollPosition()-start+entryPixels)/state.range);
    state.target=Math.min(1,state.rawTarget);
  };
  const read=()=>{
    entryPixels=Math.max(0,entryViewport())*innerHeight;
    state.range=Math.max(1,root.offsetHeight-innerHeight+entryPixels);
    start=scrollY+root.getBoundingClientRect().top;
    sample();
  };
  const onReduced=()=>state.reduced=reduced.matches;
  addEventListener('scroll',sample,{passive:true});addEventListener('resize',read,{passive:true});
  reduced.addEventListener('change',onReduced);
  const observer=new ResizeObserver(read);observer.observe(root);if(root.parentElement)observer.observe(root.parentElement);
  read();state.current=state.target;state.raw=state.rawTarget;
  return {state,read,update(dt){
    sample();
    const old=state.current;
    state.current=state.target;
    state.raw=state.rawTarget;
    state.velocity=(state.current-old)/Math.max(.001,dt);
    return state.current;
  },dispose(){removeEventListener('scroll',sample);removeEventListener('resize',read);reduced.removeEventListener('change',onReduced);observer.disconnect()}};
}
