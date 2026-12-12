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
  let disposed = false, started = false;
  root.dataset.entrance = 'pending';
  const animations = words.map((word, index) => {
    const animation = word.animate([
      { transform: 'translateY(115%)' },
      { transform: 'translateY(0)' },
    ], {
      duration: duration * 1000,
      delay: (0.08 + index * stagger) * 1000,
      easing: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
      fill: 'both',
    });
    animation.pause();
    return animation;
  });
  if (animations.length) animations.at(-1).onfinish = () => {
    if (!disposed) root.dataset.entrance = 'complete';
  };
  const finish = () => {
    if (disposed) return;
    started = true;
    for (const animation of animations) {
      animation.finish();
      animation.cancel();
    }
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
      for (const animation of animations) animation.play();
    },
    finish,
    destroy() {
      disposed = true;
      reduced.removeEventListener('change', preferenceChanged);
      for (const animation of animations) animation.cancel();
      split.revert();
      delete root.dataset.entrance;
    },
  };
}
