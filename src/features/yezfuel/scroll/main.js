import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';

let controller;
let tick;
let events;
const frameSubscribers=new Set();

// Consumers render immediately after Lenis advances, using its fractional
// position rather than a rounded browser scroll offset from another frame.
export function smoothScrollPosition(){
  return controller?.isScrolling==='smooth'?controller.animatedScroll:window.scrollY;
}
export function subscribeScrollFrame(callback){
  mountSmoothScroll();
  frameSubscribers.add(callback);
  return ()=>frameSubscribers.delete(callback);
}

export function mountSmoothScroll() {
  if (controller) return controller;
  gsap.registerPlugin(ScrollTrigger);
  controller = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: true,
    syncTouchLerp: 0.1,
    respectReducedMotion: true,
    allowNestedScroll: true,
    anchors: false,
    virtualScroll: ({event}) => !event.defaultPrevented,
  });
  events = new AbortController();
  window.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || link.target === '_blank') return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || !url.hash) return;
    let target;
    try { target = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch { return; }
    if (!target) return;
    event.preventDefault();
    controller.scrollTo(target, {onComplete: () => target.focus({preventScroll:true})});
    history.pushState(null, '', url.hash);
  }, {signal:events.signal});
  controller.on('scroll', ScrollTrigger.update);
  tick = time => {
    const now=time*1000;
    controller?.raf(now);
    const frameTime=performance.now();
    for(const callback of frameSubscribers)callback(frameTime);
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return controller;
}

export function scrollPageTo(top, {immediate = false} = {}) {
  if (controller) controller.scrollTo(top, {immediate});
  else window.scrollTo({top, behavior: 'instant'});
}

export function destroySmoothScroll() {
  if (!controller) return;
  events.abort();
  gsap.ticker.remove(tick);
  controller.destroy();
  controller = undefined;
}

if (import.meta.hot) import.meta.hot.dispose(destroySmoothScroll);
