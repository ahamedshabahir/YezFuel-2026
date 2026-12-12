import {scrollPageTo, smoothScrollPosition, subscribeScrollFrame} from '../scroll/main.js';


import { Soundscape } from "./audio.js";
import { IntroTimeline } from "./hero-camera.js";
import { introVeilOpacity, AmbientClock } from "./environment-motion.js";
import {heroMetrics, heroProgress, heroArrowTarget} from "./section-scroll.js";
import {heroComposition} from './composition.js';
import {createEntrance} from '../animation/entrance.js';
import {createWordExit} from '../animation/word-exit.js';
import {createAboutReading} from '../animation/about-reading.js';
export function mountOceanHero(root) {
  const headingElement = root.querySelector('[data-ocean-heading]');
  const fallbackHeading = root.querySelector('[data-ocean-fallback-heading]');
  if (fallbackHeading) fallbackHeading.textContent = headingElement.textContent.trim();
  const headingEntrance = createEntrance(headingElement);
  const headingExit = createWordExit(headingElement);
  const sequence = root.closest('[data-ocean-sequence]');
  const paper = sequence.querySelector('[data-ocean-about]');
  const aboutReading = createAboutReading(paper);
  const abort = new AbortController();
  const on = (target, type, callback, options = {}) =>
    target.addEventListener(type, callback, {...options, signal: abort.signal});
  let disposed = false, visible = root.getBoundingClientRect().bottom > 0;
  const $ = (selector) => root.querySelector(selector);
  const canvas = $("#ocean"), skip = $("#skip"), scrollHint = $("#scroll-hint");
  skip.hidden = false;
  let viewportHeight = innerHeight, viewportWidth = innerWidth;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const state = {
    ready: false,
    failed: false,
    autoplay: true,
    introProgress: 0,
    progress: 0,
    target: 0,
    last: performance.now(),
    frameMs: 16.7,
    velocity: 0,
  };
  const introTimeline = new IntroTimeline();
  const ambientClock = new AmbientClock();
  let unit = heroMetrics(innerHeight).unit,
    total = 4, // Retain the supplied normalized vessel path without chapter UI.
    scene;
  root.classList.add("loading");
  const aboutLayout = paper.querySelector('.about-fuel_layout');
  let documentTop = scrollY + root.getBoundingClientRect().top;
  let sectionHeight = root.offsetHeight;
  const measureAboutLayout = () => {
    if(disposed)return;
    const metrics = heroMetrics(viewportHeight, total, aboutLayout.offsetHeight);
    sequence.style.setProperty('--about-layout-height', `${metrics.stageHeight}px`);
    root.style.setProperty('--scroll-height', `${metrics.height}px`);
    documentTop = scrollY + root.getBoundingClientRect().top;
    sectionHeight = metrics.height;
  };
  const layoutObserver = new ResizeObserver(measureAboutLayout);
  layoutObserver.observe(aboutLayout);
  measureAboutLayout();
  headingEntrance.play();
  const isOceanVisible = () => {
    const top = documentTop - smoothScrollPosition();
    return !state.failed && top + sectionHeight > 0 && top < viewportHeight
      && !heroComposition(heroProgress(top, unit, total), viewportWidth < 1024).complete;
  };
  let oceanAudible = isOceanVisible();
  const audioDocument = {
    get hidden() { return document.hidden || !oceanAudible; },
    addEventListener(...args) { document.addEventListener(...args); },
    removeEventListener(...args) { document.removeEventListener(...args); },
  };
  const sound = new Soundscape(null, {
    rememberPreference: false,
    statusElement: root,
    tapTarget: root.querySelector('[data-ocean-visuals]'),
    doc: audioDocument,
    diagnostics: new URLSearchParams(location.search).has("audio-debug"),
  });
  function syncAudioVisibility() {
    const next = isOceanVisible();
    if (next === oceanAudible) return;
    oceanAudible = next;
    sound.onVisibility();
  }
  function setScroll(value) {
    state.target = Math.max(0, Math.min(total, value));
    scrollPageTo(scrollY + root.getBoundingClientRect().top + state.target * unit);
  }
  function finishIntro() {
    if (!state.ready) return;
    state.autoplay = false;
    state.introProgress = 1;
    state.progress = state.target = 0;
    state.velocity = 0;
    root.classList.remove("intro-playing");
    readScroll();
    skip.hidden = true;
    root.dispatchEvent(new CustomEvent('ocean:arrived', {bubbles:true}));
  }
  on(skip, "click", finishIntro);
  on($("#retry"), "click", () => location.reload());
  function readScroll() {
    const top = documentTop - smoothScrollPosition();
    if (!state.ready && state.autoplay && top < -1) {
      state.autoplay = false;
      state.introProgress = 1;
      headingEntrance.finish();
    }
    if (!state.autoplay) state.target = heroProgress(top, unit, total);
    syncAudioVisibility();
  }
  on(window, 'scroll', readScroll, {passive:true});
  const lockScroll = (e) => {
    if (visible && state.ready && state.autoplay && !state.failed) finishIntro();
  };
  on(root, "wheel", lockScroll, { passive: false });
  on(root, "touchmove", lockScroll, { passive: false });
  on(root,
    "pointermove",
    (e) => {
      scene?.pointer.set(
        (e.clientX / innerWidth) * 2 - 1,
        1 - (e.clientY / innerHeight) * 2,
      );
    },
    { passive: true },
  );
  let drag = null;
  on(root, "pointerdown", (e) => {
    if (state.autoplay || e.target.closest("button,a"))
      return;
    drag = {
      x: e.clientX,
      y: e.clientY,
      scroll: scrollY,
      type: e.pointerType,
    };
  });
  on(window, "pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    // Touch keeps native vertical scrolling; mouse/pen dragging follows it.
    if (drag.type === "touch") return;
    if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
      scrollPageTo(drag.scroll - (dy * unit) / innerHeight, {immediate:true});
    }
  });
  const endDrag = () => {
    drag = null;
  };
  on(window, "pointerup", endDrag);
  on(window, "pointercancel", endDrag);
  on(window, "keydown", (e) => {
    if (!state.ready || state.failed || !visible || root.getBoundingClientRect().bottom < innerHeight || e.target.closest("button,a,input")) return;
    if (state.autoplay) {
      if (e.key === "Escape") {
        finishIntro();
        e.preventDefault();
      }
      if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key)) finishIntro();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const next = heroArrowTarget(state.target, e.key === 'ArrowDown' ? 1 : -1, total);
      if(next !== null){ setScroll(next); e.preventDefault(); }
    }
  });
  on(root, "pointerleave", () => scene?.pointer.set(0, 0));
  on(window, "resize", () => {
    viewportHeight = innerHeight; viewportWidth = innerWidth;
    unit = heroMetrics(innerHeight).unit;
    measureAboutLayout();
    scene?.resize();
    readScroll();
  });
  on(document, "visibilitychange", () => {
    state.last = performance.now();
    ambientClock.reset();
  });
  let paperTransform, paperInert, veilOpacity, hintOpacity;
  function renderUI() {
    const p = state.progress;
    const composition = heroComposition(p, viewportWidth < 1024, scene?.shipVisualOffset);
    headingExit.render(composition.headingExit, reduced.matches, composition.headingOpacity);
    aboutReading.render(p, reduced.matches);
    const transform = `translate3d(0,${composition.panelY * viewportHeight}px,0) scale(${composition.scaleX},${composition.scaleY})`;
    if (transform !== paperTransform) { paper.style.transform = transform; paperTransform = transform; }
    const inert = composition.expansion === 0;
    if (inert !== paperInert) { paper.inert = inert; paperInert = inert; }
    if (import.meta.env.DEV) {
      root.dataset.composition = composition.expansion.toFixed(4);
      root.dataset.headingOpacity = composition.headingOpacity.toFixed(4);
      root.dataset.headingExit = composition.headingExit.toFixed(4);
      root.dataset.shipCenter = composition.center.toFixed(4);
    }
    const veil = introVeilOpacity(state.introProgress);
    const nextVeilOpacity = state.ready ? veil : 1;
    if (nextVeilOpacity !== veilOpacity) { root.style.setProperty("--hero-ocean-veil-opacity", nextVeilOpacity); veilOpacity = nextVeilOpacity; }
    const nextHintOpacity = state.ready && !state.autoplay ? Math.max(0, 1 - p * 3) : 0;
    if (nextHintOpacity !== hintOpacity) { scrollHint.style.opacity = nextHintOpacity; hintOpacity = nextHintOpacity; }
    if (import.meta.env.DEV) {
      root.dataset.phase = state.autoplay ? "atmosphere" : "ocean";
      canvas.dataset.progress = p.toFixed(3);
      canvas.dataset.introProgress = state.introProgress.toFixed(3);
    }
  }
  let unsubscribeFrame;
  let lastSceneRender = 0;
  let sceneRenderCost = 0;
  let pendingAmbientDt = 0;
  let slowFrames = 0;
  function tick(now) {
    if(disposed)return;

    const elapsed = Math.max(0, (now - state.last) / 1000);
    const dt = Math.min(elapsed, 0.05);
    state.last = now;
    const ambientDt = ambientClock.advance(now,
      !document.hidden && visible && state.ready && !state.autoplay && !reduced.matches);
    if (document.hidden || !visible) {
      if(!state.autoplay)state.progress=state.target;
      return;
    }
    if (import.meta.env.DEV) {
      state.frameMs += (elapsed * 1000 - state.frameMs) * .08;
      canvas.dataset.frameMs = state.frameMs.toFixed(1);
    }
    const previous = state.progress;
    if (state.autoplay) {
      state.introProgress = introTimeline.advance(elapsed, state.ready, reduced.matches);
      if (state.introProgress === 1) finishIntro();
    } else {
      readScroll();
      state.progress = state.target;
    }
    state.velocity = (state.progress - previous) / Math.max(elapsed, 0.001);
    const covered = heroComposition(state.progress, viewportWidth < 1024, scene?.shipVisualOffset).complete;
    if (!covered && (state.autoplay || state.ready)) {
      pendingAmbientDt += ambientDt;
      const idle = state.ready && !state.autoplay && Math.abs(state.velocity) < .01 && !drag;
      const interval = !state.ready ? 1000 / 24 : idle || sceneRenderCost > 24 ? 1000 / 30 : 0;
      if (scene && (!lastSceneRender || now - lastSceneRender >= interval)) {
        const renderStart = performance.now();
        scene.update(lastSceneRender ? Math.min((now - lastSceneRender) / 1000, 0.05) : dt,
          state.introProgress, state.velocity, reduced.matches, state.progress, pendingAmbientDt);
        const cost = performance.now() - renderStart;
        sceneRenderCost = sceneRenderCost ? sceneRenderCost * 0.8 + cost * 0.2 : cost;
        if (state.ready && state.introProgress > 0.75) {
          slowFrames = cost > 60 || elapsed * 1000 > 50 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
          if (slowFrames >= 3 && scene.renderScale > 0.5) {
            scene.setRenderScale(scene.renderScale === 1 ? 0.75 : 0.5);
            slowFrames = 0;
          }
        }
        lastSceneRender = now;
        pendingAmbientDt = 0;
      }
    }
    renderUI();
    sound.update(state.introProgress, state.velocity, state.progress, dt);
  }
  function failure(error) {
    if(disposed || state.failed)return;
    unsubscribeFrame?.();
    scene?.dispose();
    console.error("The ocean scene could not initialize.", error);
    $("#fallback").hidden = false;
    root.classList.remove("loading", "intro-playing");
    root.classList.add("fallback");
    paper.inert = false;
    aboutReading.render(4, true);
    state.failed = true;
    syncAudioVisibility();
    root.dispatchEvent(new CustomEvent('ocean:arrived', {bubbles:true}));
    state.autoplay = false;
  }
  let startupFrame = requestAnimationFrame(() => {
    startupFrame = requestAnimationFrame(startScene);
  });
  async function startScene() {
    try {
      const { OceanScene } = await import("./scene.js");
      if (disposed) return;
      scene = new OceanScene(canvas);
      await scene.init();
      if (disposed || state.failed) return;
      readScroll();
      state.ready = true;
      if (!state.autoplay) {
        state.progress = state.target;
        skip.hidden = true;
        root.dispatchEvent(new CustomEvent('ocean:arrived', {bubbles:true}));
      }
      root.classList.remove("loading");
      root.classList.toggle("intro-playing", state.autoplay);
    } catch (error) {
      failure(error);
    }
  }
  on(canvas, "webglcontextlost", (event) => {
      event.preventDefault();
      failure(new Error("Graphics context was lost."));
    });
  unsubscribeFrame = subscribeScrollFrame(tick);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    state.last = performance.now();ambientClock.reset();
    syncAudioVisibility();
    if(visible)readScroll();
  });
  visibility.observe(root);
  return {destroy(){
    if(disposed)return;
    disposed=true;abort.abort();visibility.disconnect();layoutObserver.disconnect();unsubscribeFrame?.();
    cancelAnimationFrame(startupFrame);
    sound.dispose();
    headingExit.destroy();
    headingEntrance.destroy();
    aboutReading.destroy();
    scene?.dispose();
    root.style.removeProperty("--hero-ocean-veil-opacity");
    sequence.style.removeProperty("--about-layout-height");
    root.classList.remove("loading", "intro-playing", "fallback");
    skip.hidden = true;
    $("#fallback").hidden = true;
    delete canvas.dataset.atmosphereReady;
  }};

}
