import {gsap} from 'gsap';

// Seek from the ocean's filtered scroll clock, never play a one-way exit.
// Separate outer spans let an early scroll overlap the on-load reveal safely.
export function createWordExit(root) {
  let timeline, lastProgress, lastOpacity, lastHidden;
  const context = gsap.context(() => {
    timeline = gsap.timeline({paused:true}).fromTo(root.querySelectorAll('[data-exit-word]'),
      {yPercent:0, opacity:1},
      {yPercent:115, opacity:0, duration:1, stagger:.12, ease:'power2.inOut'},
    );
  }, root);
  return {
    render(progress, reduced, opacity) {
      const nextProgress = reduced ? 0 : progress;
      if(nextProgress !== lastProgress){timeline.progress(nextProgress);lastProgress=nextProgress}
      const nextOpacity = reduced ? opacity : 1;
      if(nextOpacity !== lastOpacity){root.style.opacity=nextOpacity;lastOpacity=nextOpacity}
      const hidden = progress >= 1;
      if(hidden !== lastHidden){root.setAttribute('aria-hidden',String(hidden));lastHidden=hidden}
    },
    destroy() {context.revert();},
  };
}
