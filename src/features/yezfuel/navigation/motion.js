import {gsap} from 'gsap';

// Move the complete navbar as one unit, both on arrival and on scroll.
export function mountNavigationMotion(root) {
  const abort = new AbortController(), options = {signal:abort.signal};
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const bar = root.querySelector('.nav_inner');
  let travel = bar.offsetHeight + 12, move, lastY, lastInert;
  const context = gsap.context(() => {
    if (scrollY === 0 && !reduced.matches) gsap.set(root, {y:-travel});
    move = gsap.quickTo(root, 'y', {duration:.65, ease:'power3.out'});
  }, root);
  const sync = (immediate = false) => {
    const progress = Math.min(1, Math.max(0, scrollY / (travel * 1.6)));
    const inert = progress === 1;
    if(inert !== lastInert){root.inert = inert;lastInert = inert}
    const y = -travel * progress;
    if(y === lastY && !immediate)return;
    lastY = y;
    if (immediate || reduced.matches) {
      move.tween.pause();
      gsap.set(root, {y});
    } else move(y);
  };
  sync(scrollY > 0);
  window.addEventListener('scroll', () => sync(), {...options, passive:true});
  reduced.addEventListener('change', () => sync(true), options);
  const resize = new ResizeObserver(() => {
    const nextTravel = bar.offsetHeight + 12;
    if (nextTravel === travel) return;
    travel = nextTravel;
    sync(true);
  });
  resize.observe(bar);
  return () => {
    abort.abort();resize.disconnect();context.revert();
    root.inert = false;
  };
}
