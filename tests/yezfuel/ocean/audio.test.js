import test from "node:test";
import assert from "node:assert/strict";
import { Soundscape } from "../../../src/features/yezfuel/ocean/audio.js";
import { HornCue, HORN_PROGRESS, HORN_DURATION } from "../../../src/features/yezfuel/ocean/horn-cue.js";

class Target {
  constructor() { this.events = new Map(); this.dataset = {}; this.attributes = {}; this.span = {}; }
  addEventListener(name, fn) { const list = this.events.get(name) ?? []; list.push(fn); this.events.set(name, list); }
  removeEventListener(name, fn) { this.events.set(name, (this.events.get(name) ?? []).filter(f => f !== fn)); }
  emit(name, event = { target: this }) { for (const fn of this.events.get(name) ?? []) fn({ ...event, type: name }); }
  contains(target) { return target === this || target === this.span; }
  querySelector() { return this.span; }
  setAttribute(key, value) { this.attributes[key] = value; }
}
function setup({ suspended = false, saved = null, loading = false, delayedPlay = false, buttonless = false, hidden = false, tap = false } = {}) {
  const doc = new Target(), button = new Target(), context = new Target();
  doc.hidden = hidden; context.state = suspended ? "suspended" : "running";
  const deferred = [], timers = new Map(), memory = new Map();
  if (saved !== null) memory.set("oceanx:sound-enabled", saved);
  const storage = { getItem: key => memory.get(key) ?? null, setItem: (k, v) => memory.set(k, v) };
  let time = 0, nextTimer = 0;
  const mixer = { usingWebAudio: true, ctx: context, mute(value) { this.muted = value; } };
  context.resume = () => new Promise(resolve => deferred.push(resolve));
  class FakeHowl {
    constructor(options) { this.options = options; this.events = {}; this.plays = []; this.resumes = []; this.pauses = []; this.fades = []; this.stops = []; this.loaded = !loading; this.volumes = []; }
    on(name, fn) { (this.events[name] ??= []).push(fn); return this; }
    emit(name, id) { for (const fn of this.events[name] ?? []) fn(id); }
    state() { return this.loaded ? "loaded" : "loading"; }
    load() { this.loaded = true; this.emit("load"); }
    play(name) { if (typeof name === "number") { this.resumes.push(name); if (!delayedPlay) this.emit("play", name); return name; } const id = this.plays.length + 1; this.plays.push({ name, id }); if (!delayedPlay) this.emit("play", id); return id; }
    volume(...args) { this.volumes.push(args); }
    fade(...args) { this.fades.push(args); }
    pause(id) { this.pauses.push(id); for (const voice of this.plays) if (id === undefined || voice.id === id) this.emit("pause", voice.id); }
    stop(id) { this.stops.push(id); }
    unload() {}
  }
  let activated;
  const sound = new Soundscape(buttonless ? null : button, {
    rememberPreference: !buttonless, statusElement: button, tapTarget: tap ? doc : null,
    HowlClass: FakeHowl, mixer, doc, storage: () => storage, now: () => time, activation: () => activated,
    delay: fn => { timers.set(++nextTimer, fn); return nextTimer; }, cancelDelay: id => timers.delete(id),
  });
  return { sound, doc, button, mixer, memory, timers, context, deferred,
    activate(value) { activated = value; },
    advance(ms) { time += ms; },
    async unlock() { context.state = "running"; context.emit("statechange"); for (const resolve of deferred.splice(0)) resolve(); await Promise.resolve(); sound.audio.emit("unlock"); },
  };
}

test("sound defaults on and waits gracefully for browser activation", async () => {
  const env = setup({ suspended: true });
  assert.equal(env.sound.enabled, true);
  assert.equal(env.button.attributes["aria-pressed"], "false", "blocked playback is not advertised as audible");
  assert.equal(env.button.dataset.enabled, "true");
  assert.equal(env.button.span.textContent, "Enable sound");
  assert.equal(env.button.dataset.playback, "waiting");
  assert.equal(env.sound.audio.plays.length, 0);
  env.doc.emit("pointerup");
  await env.unlock();
  assert.deepEqual(env.sound.audio.plays.map(p => p.name), ["waves", "engine"]);
  assert.equal(env.button.dataset.playback, "playing");
  assert.equal(env.mixer.muted, false);
  env.sound.dispose();
});

test("the first sound-button click enables blocked autoplay directly, then toggles OFF/ON normally", async () => {
  const env = setup({ suspended: true });
  assert.equal(env.mixer.autoUnlock, false, "only the application owns gesture initialization");
  env.doc.emit("pointerdown", { target: env.button });
  env.doc.emit("click", { target: env.button });
  assert.equal(env.deferred.length, 0, "button events bypass document activation");
  env.button.emit("click");
  assert.equal(env.deferred.length, 1, "one click starts the context");
  assert.equal(env.sound.enabled, true);
  await env.unlock();
  assert.equal(env.button.span.textContent, "Sound on");
  assert.equal(env.button.attributes["aria-pressed"], "true");
  env.button.emit("click");
  assert.equal(env.mixer.muted, true);
  assert.equal(env.button.span.textContent, "Sound off");
  env.doc.emit("pointerdown"); env.doc.emit("keydown"); env.doc.emit("wheel");
  assert.equal(env.sound.enabled, false);
  env.button.emit("click");
  assert.equal(env.mixer.muted, false);
  assert.equal(env.button.span.textContent, "Sound on");
  assert.equal(env.sound.audio.plays.length, 2, "unmute reuses the same ambient loops");
  env.sound.dispose();
});

test("permitted autoplay starts a quiet audible atmosphere during loading", () => {
  const env = setup();
  assert.equal(env.button.span.textContent, "Sound on");
  assert.ok(env.sound.audio.volumes.some(([gain, id]) => id === env.sound.ids.waves && gain > 0));
  assert.equal(env.sound.mix.engine, 0, "engine enters with the ocean");
  env.sound.dispose();
});

test("engine remains audible at rest, loops through the journey, and ducks under the horn", () => {
  const env = setup();
  for (let i = 0; i < 300; i++) env.sound.update(1, 0, 0, 1/60);
  assert.ok(env.sound.mix.engine >= .19, "idle engine is not buried beneath the wave bed");
  const engineId = env.sound.ids.engine;
  assert.equal(env.sound.audio.options.sprite.engine[2], true);
  env.sound.audio.emit("end", engineId); env.sound.audio.emit("play", engineId);
  for (let i = 0; i < 120; i++) env.sound.update(1, 2, 2, 1/60);
  assert.ok(env.sound.mix.engine > .2 && env.sound.mix.engine <= .32);
  assert.equal(env.sound.audio.plays.filter(p => p.name === "engine").length, 1, "one continuous engine voice");
  for (let i = 0; i < 120; i++) env.sound.update(1, 0, 3.25, 1/60);
  assert.ok(env.sound.mix.engine > .1 && env.sound.mix.engine < .12, "horn ducks the engine smoothly");
  env.sound.horn.emit("end");
  for (let i = 0; i < 120; i++) env.sound.update(1, 0, 4, 1/60);
  assert.ok(env.sound.mix.engine >= .19, "engine restores after the horn without scrolling");
  env.button.emit("click");
  assert.equal(env.mixer.muted, true);
  env.button.emit("click");
  assert.equal(env.mixer.muted, false);
  assert.equal(env.sound.ids.engine, engineId);
  env.sound.dispose();
});

test("muting before pending unlock/load prevents every delayed restart", async () => {
  const env = setup({ suspended: true, loading: true });
  env.sound.setEnabled(false);
  env.sound.audio.load(); env.sound.horn.load();
  await env.unlock();
  env.doc.emit("keydown"); env.doc.emit("pointerup");
  env.doc.hidden = true; env.doc.emit("visibilitychange");
  env.doc.hidden = false; env.doc.emit("visibilitychange");
  assert.equal(env.sound.enabled, false);
  assert.equal(env.mixer.muted, true);
  assert.equal(env.sound.audio.plays.length, 0);
  assert.equal(env.sound.horn.plays.length, 0);
  assert.equal(env.memory.get("oceanx:sound-enabled"), "false");
  assert.equal(env.button.dataset.playback, "muted");
  env.sound.dispose();
});

test("saved mute is respected and only an explicit toggle enables sound", () => {
  const env = setup({ saved: "false" });
  assert.equal(env.sound.audio.plays.length, 0);
  env.doc.emit("click"); env.doc.emit("keydown");
  assert.equal(env.sound.enabled, false);
  env.button.emit("click");
  assert.equal(env.sound.enabled, true);
  assert.deepEqual(env.sound.audio.plays.map(p => p.name), ["waves", "engine"]);
  env.button.emit("click"); env.button.emit("click");
  assert.equal(env.sound.audio.plays.length, 2, "no duplicate ambient loops");
  env.sound.dispose();
});

test("one recorded horn plays at the forward approach cue and never replays", () => {
  const env = setup();
  env.sound.update(1, .3, HORN_PROGRESS - .01);
  assert.equal(env.sound.horn.plays.length, 0);
  env.sound.update(1, .3, HORN_PROGRESS + .01);
  assert.deepEqual(env.sound.horn.plays.map(p => p.name), ["signal"]);
  assert.deepEqual(env.sound.horn.options.sprite.signal, [0, HORN_DURATION]);
  assert.equal(env.button.dataset.hornPlays, "1");
  assert.equal(env.sound.hornActive, true);
  env.sound.horn.emit("end");
  for (const progress of [4, 2, 0, 3, 3.3, 4]) env.sound.update(1, .2, progress);
  assert.equal(env.sound.horn.plays.length, 1);
  assert.equal(env.sound.cue.state, "done");
  assert.equal(env.timers.size, 0);
  env.sound.dispose();
});

test("a cue crossed while muted is skipped, never caught up on unmute", () => {
  const env = setup({ saved: "false" });
  env.sound.update(1, .3, 3.3);
  assert.equal(env.sound.cue.state, "skipped");
  env.button.emit("click"); env.sound.update(1, .3, 3.4);
  assert.equal(env.sound.horn.plays.length, 0);
  env.sound.dispose();
});

test("mute stops an active horn and cancels its fade and any late playback event", async () => {
  const env = setup();
  env.sound.update(1, .3, 3.25);
  assert.equal(env.timers.size, 1);
  env.button.emit("click");
  assert.equal(env.timers.size, 0);
  assert.equal(env.sound.hornActive, false);
  env.sound.horn.emit("play", 1);
  await env.unlock();
  assert.equal(env.sound.hornPlays, 1);
  assert.equal(env.mixer.muted, true);
  env.button.emit("click"); env.sound.update(1, .3, 3.4);
  assert.equal(env.sound.horn.plays.length, 1);
  env.sound.dispose();
});

test("hidden tabs mute the scene and do not resume a partial horn", () => {
  const env = setup();
  env.sound.update(1, .3, 3.25);
  env.doc.hidden = true; env.doc.emit("visibilitychange");
  assert.equal(env.mixer.muted, true);
  assert.equal(env.sound.hornActive, false);
  env.doc.hidden = false; env.doc.emit("visibilitychange");
  assert.equal(env.mixer.muted, false);
  assert.equal(env.sound.horn.plays.length, 1);
  env.sound.dispose();
});

test("blocked horn gets a bounded unlock window, with no late or reverse-scroll cue", () => {
  const timely = new HornCue();
  assert.equal(timely.update(3.21, 0, true, false), false);
  assert.equal(timely.update(3.4, 5000, true, true), true);
  for (const [progress, time] of [[3.4, 6001], [3.8, 100], [3.1, 100]]) {
    const cue = new HornCue();
    cue.update(3.21, 0, true, false);
    assert.equal(cue.update(progress, time, true, true), false);
    assert.equal(cue.state, "skipped");
  }
});

test("horn load/play failures leave ambient audio and the mute control usable", () => {
  const env = setup();
  env.sound.horn.emit("loaderror");
  env.sound.update(1, .3, 3.3);
  assert.equal(env.sound.horn.plays.length, 0);
  assert.equal(env.button.dataset.playback, "playing");
  env.button.emit("click");
  assert.equal(env.button.dataset.playback, "muted");
  env.sound.dispose();
});


test("press/drag activation starts audio once without an OFF/ON toggle", async () => {
  const env = setup({ suspended: true });
  assert.equal(env.deferred.length, 0);
  env.sound.audio.emit("load"); env.sound.audio.emit("unlock");
  assert.equal(env.deferred.length, 0, "load callbacks do not attempt blocked autoplay");
  env.activate(true);
  env.doc.emit("pointerdown", { target: env.doc, pointerType: "mouse" });
  env.doc.emit("mousedown"); env.doc.emit("click");
  assert.equal(env.deferred.length, 1, "a valid press starts audio without duplicate resumes for its click");
  await env.unlock();
  assert.equal(env.sound.enabled, true);
  assert.equal(env.button.dataset.playback, "playing");
  assert.equal(env.button.span.textContent, "Sound on");
  assert.equal(env.sound.audio.plays.length, 2);
  assert.equal(env.memory.size, 0, "activation does not write a different user preference");
  env.sound.dispose();
});

test("an inactive touch start cannot suppress the valid touch-end activation", async () => {
  const env = setup({ suspended: true });
  env.activate(false); env.doc.emit("touchstart");
  assert.equal(env.deferred.length, 0);
  env.activate(true); env.doc.emit("touchend");
  assert.equal(env.deferred.length, 1);
  await env.unlock();
  assert.equal(env.button.dataset.playback, "playing");
  env.sound.dispose();
});

test("blocked playback never accumulates a per-frame queue of stale gains", () => {
  const env = setup({ delayedPlay: true });
  const initialVolumes = env.sound.audio.volumes.length;
  for (let i = 0; i < 300; i++) env.sound.update(1, 0, 0, 1/60);
  assert.equal(env.sound.audio.volumes.length, initialVolumes);
  env.sound.audio.emit("play", env.sound.ids.waves);
  const gain = env.sound.audio.volumes.at(-1);
  assert.equal(gain[1], env.sound.ids.waves);
  assert.ok(gain[0] > .21, "the first audible wave uses the current gain");
  env.button.emit("click");
  env.doc.emit("pointerdown"); env.doc.emit("wheel");
  assert.equal(env.mixer.muted, true);
  env.button.emit("click");
  assert.equal(env.mixer.muted, false);
  assert.equal(env.sound.audio.plays.length, 2, "restore existing loops without duplicates");
  env.sound.dispose();
});

test("context replacement reconnects the initialization listener and ignores stale resumes", async () => {
  const env = setup({ suspended: true });
  const replacement = new Target();
  replacement.state = "suspended";
  let resolve;
  replacement.resume = () => new Promise(r => { resolve = r; });
  env.mixer.ctx = replacement;
  env.activate(true); env.doc.emit("pointerdown");
  assert.equal(env.context.events.get("statechange").length, 0);
  env.sound.setEnabled(false);
  replacement.state = "running"; replacement.emit("statechange"); resolve();
  await Promise.resolve();
  assert.equal(env.sound.audio.plays.length, 0);
  assert.equal(env.button.dataset.playback, "muted");
  env.sound.dispose();
});


test("hiding the browser tab pauses its voices and returning resumes the same loops", () => {
  const env = setup();
  const originalIds = {...env.sound.ids};
  env.doc.hidden = true;
  env.sound.onVisibility();
  assert.equal(env.sound.audio.pauses.length, 1);
  assert.equal(env.sound.playing.size, 0);
  assert.equal(env.mixer.muted, true);
  assert.equal(env.button.attributes['aria-pressed'], 'false');
  env.doc.hidden = false;
  env.sound.onVisibility();
  assert.deepEqual(env.sound.audio.resumes, Object.values(originalIds));
  assert.deepEqual(env.sound.ids, originalIds);
  assert.equal(env.sound.audio.plays.length, 2, 'no duplicate loops');
  assert.equal(env.mixer.muted, false);
  assert.equal(env.button.dataset.playback, 'playing');
  env.sound.setEnabled(false);
  env.doc.hidden = true; env.sound.onVisibility();
  env.doc.hidden = false; env.sound.onVisibility();
  assert.equal(env.sound.audio.resumes.length, 2, 'returning never overrides an explicit mute');
  env.sound.dispose();
});

test("late playback cannot keep a voice running in a hidden browser tab", () => {
  const env = setup({delayedPlay:true});
  env.doc.hidden = true;
  env.sound.onVisibility();
  env.sound.audio.emit('play', env.sound.ids.engine);
  assert.equal(env.sound.audio.pauses.at(-1), env.sound.ids.engine);
  assert.equal(env.sound.playing.size, 0);
  assert.equal(env.mixer.muted, true);
  env.sound.dispose();
});


test("buttonless hero defaults on despite the retired mute preference and resumes when its browser tab is visible", async () => {
  const env = setup({buttonless:true, saved:"false", suspended:true});
  assert.equal(env.sound.enabled, true);
  assert.equal(env.button.events.has('click'), false, 'no invisible toggle remains');
  assert.equal(env.sound.audio.plays.length, 0, 'browser activation remains respected');
  env.activate(true);env.doc.emit('pointerdown', {target:env.doc, pointerType:'mouse'});
  await env.unlock();
  const ids = {...env.sound.ids};
  assert.equal(env.sound.isPlaying(), true);
  env.doc.hidden = true;env.sound.onVisibility();
  env.doc.emit('click');env.doc.emit('wheel');
  assert.equal(env.sound.isPlaying(), false);
  assert.equal(env.mixer.muted, true);
  assert.equal(env.button.dataset.playback, 'paused');
  env.doc.hidden = false;env.sound.onVisibility();
  assert.deepEqual(env.sound.ids, ids);
  assert.equal(env.sound.audio.plays.length, 2);
  assert.equal(env.sound.isPlaying(), true);
  assert.equal(env.memory.get('oceanx:sound-enabled'), 'false', 'retired preference is not overwritten');
  env.sound.dispose();
  assert.equal(env.doc.events.get('pointerdown').length, 0);
});

test("a restored page in a hidden browser tab never starts buttonless audio", () => {
  const env = setup({buttonless:true, hidden:true});
  env.doc.emit('pointerdown');env.sound.audio.emit('load');env.sound.update(1,0,4);
  assert.equal(env.sound.audio.plays.length, 0);
  assert.equal(env.sound.horn.plays.length, 0);
  assert.equal(env.mixer.muted, true);
  env.doc.hidden = false;env.sound.onVisibility();
  assert.equal(env.sound.isPlaying(), true);
  env.sound.dispose();
});


test("leaving the audible hero pauses and returning resumes without changing the enabled preference", () => {
  const env = setup();
  const ids = {...env.sound.ids};
  env.sound.update(1, 0, 0);
  env.doc.hidden = true; env.sound.onVisibility();
  env.doc.emit("wheel"); env.doc.emit("pointerdown");
  assert.equal(env.mixer.muted, true);
  assert.equal(env.sound.isPlaying(), false);
  assert.equal(env.sound.enabled, true);
  env.doc.hidden = false; env.sound.onVisibility();
  assert.equal(env.mixer.muted, false);
  assert.equal(env.sound.isPlaying(), true);
  assert.deepEqual(env.sound.ids, ids);
  assert.deepEqual(env.sound.audio.resumes, Object.values(ids));
  env.sound.dispose();
});

test("loading, scrolling and visibility changes never resume a locked context", () => {
  const env = setup({ suspended: true });
  env.activate(false);
  env.sound.audio.emit("load");
  env.doc.emit("wheel");
  env.doc.emit("visibilitychange");
  env.sound.setEnabled(true);
  assert.equal(env.deferred.length, 0);
  assert.equal(env.button.dataset.playback, "waiting");
  env.sound.dispose();
});

test("hero taps toggle once and preserve mute across scrolling", async () => {
  const env = setup({suspended:true, buttonless:true, tap:true});
  env.activate(true);
  env.doc.emit('pointerdown', {target:env.doc,clientX:10,clientY:10});
  env.doc.emit('pointerup');
  assert.equal(env.deferred.length,0);
  env.doc.emit('click');
  assert.equal(env.deferred.length,1);
  await env.unlock();
  assert.equal(env.sound.isPlaying(),true);
  env.doc.emit('click');
  assert.equal(env.sound.enabled,false);
  env.doc.hidden=true;env.sound.onVisibility();
  env.doc.hidden=false;env.sound.onVisibility();
  assert.equal(env.sound.isPlaying(),false);
  env.doc.emit('click');
  assert.equal(env.sound.isPlaying(),true);
  env.doc.emit('pointerdown',{target:env.doc,clientX:0,clientY:0});
  env.doc.emit('pointermove',{target:env.doc,clientX:40,clientY:0});
  env.doc.emit('click');
  assert.equal(env.sound.isPlaying(),true,'dragging does not toggle');
  env.doc.emit('click',{target:env.button});
  assert.equal(env.sound.isPlaying(),true,'outside links do not toggle');
  env.sound.dispose();
});
test("second tap cancels audio while the first start is still pending", async () => {
  const env = setup({suspended:true,buttonless:true,tap:true});
  env.activate(true);env.doc.emit('click');env.doc.emit('click');
  await env.unlock();
  assert.equal(env.sound.enabled,false);
  assert.equal(env.sound.isPlaying(),false);
  env.sound.dispose();
});
