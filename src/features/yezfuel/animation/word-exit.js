import {gsap} from 'gsap';

// Seek from the ocean's filtered scroll clock, never play a one-way exit.
// Separate outer spans let an early scroll overlap the on-load reveal safely.
export function createWordExit(root) {
  let timeline;
  const context = gsap.context(() => {
    timeline = gsap.timeline({paused:true}).fromTo(root.querySelectorAll('[data-exit-word]'),
      {yPercent:0, opacity:1},
      {yPercent:115, opacity:0, duration:1, stagger:.12, ease:'power2.inOut'},
    );
  }, root);
  return {
    render(progress, reduced, opacity) {
      timeline.progress(reduced ? 0 : progress);
      root.style.opacity = reduced ? opacity : 1;
      root.setAttribute('aria-hidden', String(progress >= 1));
    },
    destroy() {context.revert();},
  };
}
