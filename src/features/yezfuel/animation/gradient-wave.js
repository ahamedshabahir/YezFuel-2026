import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

export function createGradientWaveText(
  element,
  { externalProgress = false } = {},
) {
  if (!element) return { render() {}, destroy() {} };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const number = (name, fallback) => {
    const raw = element.getAttribute(name);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  };
  const duration = number("data-gradient-wave-duration", 0.4);
  const scrub = number("data-gradient-wave-scrub", 0.1);
  const animations = new Map();
  let split,
    driver,
    chars = [],
    activeCount = 0,
    progress = 0,
    disposed = false;
  let startColor, waveColor, endColor;
  let palette = [], painted = [];

  function clearAnimations() {
    for (const animation of animations.values()) animation.kill();
    animations.clear();
  }

  function render(value, immediate = false) {
    progress = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
    const next = Math.round(progress * chars.length);
    if (externalProgress && !immediate) {
      const edge = progress * (chars.length + 8);
      chars.forEach((char, index) => {
        const shade = Math.round(Math.max(0, Math.min(1, (edge - index) / 8)) * 64);
        if (painted[index] === shade) return;
        char.style.color = palette[shade];
        painted[index] = shade;
      });
      activeCount = next;
      return;
    }
    if (immediate) {
      painted = [];
      clearAnimations();
      chars.forEach((char, index) =>
        gsap.set(char, { color: index < next ? endColor : startColor }),
      );
    } else {
      for (
        let index = Math.min(activeCount, next);
        index < Math.max(activeCount, next);
        index++
      ) {
        const char = chars[index];
        animations.get(char)?.kill();
        const animation = gsap.timeline({
          onComplete: () => animations.delete(char),
        });
        animations.set(char, animation);
        if (index < next) {
          animation
            .to(char, {
              color: waveColor,
              duration: duration * 0.3,
              ease: "power2.out",
            })
            .to(char, {
              color: endColor,
              duration: duration * 0.7,
              ease: "power2.in",
            });
        } else {
          animation.to(char, {
            color: startColor,
            duration: duration * 0.5,
            ease: "none",
          });
        }
      }
    }
    activeCount = next;
  }

  function clearSplit() {
    clearAnimations();
    driver?.scrollTrigger?.kill();
    driver?.kill();
    driver = undefined;
    chars = [];
    activeCount = 0;
  }

  function setup() {
    split?.revert();
    split = undefined;
    clearSplit();
    if (disposed || motion.matches) return;
    const style = getComputedStyle(element);
    endColor = style.color;
    waveColor =
      element.getAttribute("data-gradient-wave-color-wave") ||
      style.getPropertyValue("--brand-500").trim() ||
      endColor;
    startColor =
      element.getAttribute("data-gradient-wave-color-start") ||
      gsap.utils.interpolate(
        waveColor,
        style.getPropertyValue("--light-100").trim() || "#ffffff",
        0.75,
      );
    palette = Array.from({length: 65}, (_, index) => {
      const value = index / 64;
      return value < .3
        ? gsap.utils.interpolate(startColor, waveColor, value / .3)
        : gsap.utils.interpolate(waveColor, endColor, (value - .3) / .7);
    });
    split = SplitText.create(element, {
      type: "words, chars",
      tag: "span",
      wordsClass: "gradient-wave_word",
      charsClass: "gradient-wave_char",
      aria: element.getAttribute("aria-hidden") === "true" ? "none" : "auto",
      autoSplit: true,
      onRevert: clearSplit,
      onSplit(self) {
        chars = self.chars;
        render(progress, true);
        if (!externalProgress) {
          const state = { value: 0 };
          driver = gsap.to(state, {
            value: 1,
            ease: "none",
            scrollTrigger: {
              trigger: element,
              start:
                element.getAttribute("data-gradient-wave-scroll-start") ||
                "top 90%",
              end:
                element.getAttribute("data-gradient-wave-scroll-end") ||
                "center 40%",
              scrub,
              onRefresh: (trigger) => {
                state.value = trigger.progress;
                render(trigger.progress, true);
              },
            },
            onUpdate: () => render(state.value),
          });
          return driver;
        }
      },
    });
  }

  motion.addEventListener("change", setup);
  setup();
  return {
    render,
    destroy() {
      disposed = true;
      motion.removeEventListener("change", setup);
      split?.revert();
      clearSplit();
    },
  };
}
