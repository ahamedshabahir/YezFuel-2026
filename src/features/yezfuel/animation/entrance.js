import {gsap} from 'gsap';
import {SplitText} from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// Inner spans own the on-load reveal; their outer spans own the scroll exit.
export function createEntrance(root, {duration = 1.25, stagger = .055} = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const split = SplitText.create(root, {type:'words', tag:'span', mask:'words'});
  split.masks.forEach(mask => { mask.dataset.wordMask = ''; });
  const words = split.words.map(word => {
    const reveal = root.ownerDocument.createElement('span');
    word.dataset.exitWord = '';
    reveal.dataset.revealWord = '';
    reveal.append(...word.childNodes);
    word.append(reveal);
    return reveal;
  });
  let timeline, disposed = false, started = false;
  root.dataset.entrance = 'pending';
  const context = gsap.context(() => {
    timeline = gsap.timeline({paused:true, onComplete:() => {root.dataset.entrance = 'complete';}});
    timeline.fromTo(words, {yPercent:115}, {
      yPercent:0, duration, stagger, ease:'power3.out', clearProps:'transform',
    }, .08);
  }, root);
  const finish = () => {
    if (disposed) return;
    started = true;
    timeline.progress(1).pause();
    root.dataset.entrance = 'complete';
  };
  const preferenceChanged = () => {if (reduced.matches) finish();};
  reduced.addEventListener('change', preferenceChanged);
  if (reduced.matches) finish();
  return {
    play() {
      if (disposed || started) return;
      if (reduced.matches) return finish();
      started = true;
      root.dataset.entrance = 'running';
      timeline.play();
    },
    finish,
    destroy() {
      disposed = true;
      reduced.removeEventListener('change', preferenceChanged);
      context.revert();
      split.revert();
      delete root.dataset.entrance;
    },
  };
}
