import {gsap} from 'gsap';

// Move the complete navbar as one unit, both on arrival and on scroll.
export function mountNavigationMotion(root) {
  const abort = new AbortController(), options = {signal:abort.signal};
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const hero = document.querySelector('ocean-hero');
  const bar = root.querySelector('.nav-fuel_bar');
  let ready = false, travel = bar.offsetHeight + 12, move;
  root.inert = true;
  const context = gsap.context(() => {
    gsap.set(root, {y:-travel});
    move = gsap.quickTo(root, 'y', {duration:.65, ease:'power3.out'});
  }, root);
  const sync = (immediate = false) => {
    if (!ready) return;
    const progress = Math.min(1, Math.max(0, scrollY / (travel * 1.6)));
    root.inert = progress === 1;
    const y = -travel * progress;
    if (immediate || reduced.matches) {
      move.tween.pause();
      gsap.set(root, {y});
    } else move(y);
  };
  const reveal = () => {
    if (ready) return;
    ready = true;
    root.dataset.ready = '';
    sync(scrollY > 0);
  };
  document.addEventListener('ocean:arrived', reveal, options);
  window.addEventListener('scroll', () => sync(), {...options, passive:true});
  reduced.addEventListener('change', () => sync(true), options);
  const resize = new ResizeObserver(() => {travel = bar.offsetHeight + 12;sync(true);});
  resize.observe(bar);
  // Restored positions skip the intro and must not flash a delayed header.
  if (!hero || scrollY > 0 || hero.dataset.phase === 'ocean' || hero.classList.contains('fallback')) reveal();
  return () => {
    abort.abort();resize.disconnect();context.revert();
    root.inert = false;
    delete root.dataset.ready;
  };
}
