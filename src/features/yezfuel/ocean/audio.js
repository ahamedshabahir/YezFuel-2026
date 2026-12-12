import {asset} from "./assets.js";
// Only the core mixer is used; the optional spatial plugin assumes globals.
import { Howl, Howler } from "howler/dist/howler.core.min.js";
import { HornCue, HORN_DURATION } from "./horn-cue.js";

const PREFERENCE = "oceanx:sound-enabled";
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const INTERACTIONS = ["pointerdown", "pointermove", "pointercancel", "mousedown", "touchstart", "pointerup", "touchend", "click", "keydown", "wheel"];

export class Soundscape {
  constructor(button = null, {
    HowlClass = Howl, mixer = Howler, doc = document,
    storage = () => sessionStorage, now = () => performance.now(),
    delay = (callback, ms) => setTimeout(callback, ms),
    cancelDelay = (id) => clearTimeout(id),
    diagnostics = false,
    activation = () => globalThis.navigator?.userActivation?.isActive,
    rememberPreference = true, statusElement = button,
    tapTarget = null,
  } = {}) {
    Object.assign(this, { button, mixer, doc, storage, now, delay, cancelDelay, diagnostics, activation, rememberPreference, statusElement });
    this.enabled = true;
    if (rememberPreference) try { this.enabled = storage().getItem(PREFERENCE) !== "false"; } catch {}
    this.ids = {};
    this.playing = new Set();
    this.pausedLoops = new Set();
    this.mix = { waves: .06, engine: 0 };
    this.cue = new HornCue();
    this.hornPlays = 0;
    this.hornRequested = false;
    this.ocean = this.story = this.velocity = 0;
    this.lastGull = -Infinity;
    // One owner for activation: Howler's extra document-level unlock handler
    // can race the sound button by starting audio before its click toggles it.
    this.previousMixerOptions = { autoUnlock: mixer.autoUnlock, autoSuspend: mixer.autoSuspend };
    mixer.autoUnlock = false;
    mixer.autoSuspend = false;
    this.applyMute();
    this.audio = new HowlClass({
      src: [asset("audio/sfx.mp3")], preload: true, volume: 0,
      // Environmental sound only: no music/drone bed.
      sprite: {
        btn: [0, 200], gulls: [26400, 9950],
        engine: [36600, 5300, true], waves: [48000, 25000, true],
      },
    });
    this.horn = new HowlClass({
      src: [asset("audio/ship-horn.mp3")], preload: false, volume: 0,
      sprite: { signal: [0, HORN_DURATION] },
    });
    this.onToggle = () => this.toggle();
    this.onInteraction = (event) => {
      if (tapTarget) {
        if (event.isTrusted === false) return;
        if (event.type === "pointerdown") {
          this.tapPress = { x: event.clientX, y: event.clientY, dragged: false };
          return;
        }
        if (event.type === "pointermove" && this.tapPress) {
          this.tapPress.dragged ||= Math.hypot(event.clientX - this.tapPress.x, event.clientY - this.tapPress.y) > 10;
          return;
        }
        if (event.type === "pointercancel") { if (this.tapPress) this.tapPress.dragged = true; return; }
        if (event.type !== "click" || this.doc.hidden || !tapTarget.contains(event.target)
          || event.target.closest?.('a, button, input, select, textarea, [role="button"]')) return;
        const dragged = this.tapPress?.dragged;
        this.tapPress = null;
        if (dragged) return;
        const turnOff = this.enabled && (this.isPlaying() || this.tapRequested);
        this.tapRequested = !turnOff;
        this.setEnabled(!turnOff);
        return;
      }
      // Let the sound button choose the preference before any unlock work.
      if (this.button?.contains(event.target) || !this.enabled || event.isTrusted === false) return;
      // Begin on the press, including a drag or touch gesture. Wheel retries
      // where permitted, but cannot manufacture browser user activation.
      const gesture = this.activation() ?? (event.type === "click" || event.type === "keydown"
        || event.type === "touchend" || event.type === "pointerup"
        || event.type === "mousedown" || event.type === "pointerdown" && event.pointerType === "mouse");
      this.requestStart(gesture);
    };
    this.onVisibility = () => {
      this.applyMute();
      if (this.doc.hidden) { this.pauseAmbient(); this.stopHorn(); }
      else this.requestStart();
      this.renderState();
    };
    this.onContextState = () => {
      this.startIfAllowed();
      this.renderState();
    };
    button?.addEventListener("click", this.onToggle);
    for (const event of INTERACTIONS)
      doc.addEventListener(event, this.onInteraction, { capture: true, passive: true });
    doc.addEventListener("visibilitychange", this.onVisibility);
    this.bindContext();
    this.audio.on("load", () => this.requestStart());
    this.audio.on("resume", () => this.startIfAllowed());
    this.audio.on("play", (id) => {
      // A queued play callback may arrive after the browser tab becomes hidden.
      if (!this.enabled || this.doc.hidden) {
        this.audio.pause(id);
        this.playing.delete(id);
        for (const [key, value] of Object.entries(this.ids))
          if (value === id) this.pausedLoops.add(key);
        this.applyMute();
        this.renderState();
        return;
      }
      this.playing.add(id);
      // Apply the latest gain after playback actually starts, not a queue of
      // zero-volume frame updates accumulated while the context was locked.
      for (const [key, value] of Object.entries(this.ids))
        if (value === id) this.audio.volume(this.mix[key], id);
      this.applyMute();
      this.renderState();
    });
    this.audio.on("end", (id) => { this.playing.delete(id); });
    this.audio.on("stop", (id) => { this.playing.delete(id); });
    this.audio.on("pause", (id) => { this.playing.delete(id); });
    this.audio.on("playerror", (id) => {
      // Never schedule an unconditional replay on a later unlock event.
      this.audio.stop(id);
      this.playing.delete(id);
      for (const [key, value] of Object.entries(this.ids))
        if (value === id) { delete this.ids[key]; this.pausedLoops.delete(key); }
      this.renderState();
    });
    this.audio.on("loaderror", () => {
      this.ambientFailed = true;
      this.renderState();
    });
    this.horn.on("load", () => this.tryHorn());
    this.horn.on("play", (id) => {
      if (!this.enabled || this.doc.hidden || this.cue.state !== "playing") {
        this.horn.stop(id);
        return;
      }
      this.hornActive = true;
      this.hornPlays++;
      this.horn.fade(0, .34, 180, id);
      this.hornFade = this.delay(() => {
        if (this.enabled && this.hornActive) this.horn.fade(.34, 0, 800, id);
      }, HORN_DURATION - 800);
      this.renderState();
    });
    this.horn.on("end", () => {
      this.hornActive = false;
      this.cue.finish();
      this.cancelDelay(this.hornFade);
      this.renderState();
    });
    this.horn.on("playerror", () => this.stopHorn());
    this.horn.on("loaderror", () => {
      this.hornFailed = true;
      this.stopHorn();
    });
    this.renderState();
    this.requestStart();
  }
  contextReady() {
    return !this.mixer.usingWebAudio || this.mixer.ctx?.state === "running";
  }
  applyMute() {
    this.mixer.mute(this.doc.hidden || !this.enabled);
  }
  bindContext() {
    if (this.context === this.mixer.ctx) return;
    this.context?.removeEventListener("statechange", this.onContextState);
    this.context = this.mixer.ctx;
    this.contextUnlocked = this.context?.state === "running";
    this.resumePending = null;
    this.context?.addEventListener("statechange", this.onContextState);
    // Optional QA meter samples the real output after master mute/gain.
    if (this.diagnostics && this.context?.createAnalyser && this.mixer.masterGain) {
      this.meter?.disconnect();
      this.meter = this.context.createAnalyser();
      this.meter.fftSize = 256;
      this.samples = new Float32Array(256);
      this.mixer.masterGain.connect(this.meter);
    }
  }
  requestStart(gesture = false) {
    if (this.disposed || !this.enabled || this.doc.hidden) return;
    this.bindContext();
    const context = this.context;
    if (context && context.state !== "running") {
      if (!this.contextUnlocked && !(this.activation() ?? gesture)) {
        this.renderState();
        return;
      }
      const pending = this.resumePending;
      // Coalesce load/unlock callbacks. A real gesture must be able to retry
      // a still-pending autoplay resume; otherwise that promise can deadlock
      // activation. Coalesce the pointer/mouse/click events of the same press.
      if (pending && this.now() - pending.at < (gesture ? 250 : 1000)
        && (!gesture || pending.gesture)) return;
      const attempt = { context, gesture, at: this.now() };
      this.resumePending = attempt;
      try {
        Promise.resolve(context.resume()).then(() => {
          if (this.resumePending !== attempt) return;
          this.resumePending = null;
          this.startIfAllowed();
        }, () => {
          if (this.resumePending !== attempt) return;
          this.resumePending = null;
          this.renderState();
        });
      } catch { this.resumePending = null; this.renderState(); }
    }
    this.startIfAllowed();
  }
  startIfAllowed() {
    if (this.starting || this.disposed || !this.enabled || this.doc.hidden || !this.contextReady()) return;
    this.contextUnlocked = true;
    this.applyMute();
    if (this.audio.state() === "loaded") {
      this.starting = true;
      try {
        for (const key of ["waves", "engine"]) {
          if (this.ids[key] !== undefined) {
            if (this.pausedLoops.delete(key)) {
              this.audio.play(this.ids[key]);
              this.audio.volume(this.mix[key], this.ids[key]);
            }
            continue;
          }
          const id = this.audio.play(key);
          if (id !== null) {
            this.ids[key] = id;
            this.audio.volume(this.mix[key], id);
          }
        }
      } finally { this.starting = false; }
    }
    this.tryHorn();
    this.renderState();
  }
  toggle() {
    // A blocked default-on preference is an invitation to start playback,
    // not an audible ON state that the first click should turn OFF.
    if (this.enabled && !this.isPlaying()) {
      this.requestStart(true);
      this.renderState();
      return;
    }
    this.setEnabled(!this.enabled);
  }
  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.rememberPreference) try { this.storage().setItem(PREFERENCE, String(this.enabled)); } catch {}
    this.applyMute();
    if (this.enabled) this.requestStart(true);
    else { this.pauseAmbient(); this.stopHorn(); }
    this.renderState();
  }
  pauseAmbient() {
    // Pause at the current position; returning resumes the same loop IDs.
    // This also pauses any gull one-shot rather than leaving it running offscreen.
    this.audio?.pause();
    for (const key of Object.keys(this.ids)) this.pausedLoops.add(key);
    this.playing.clear();
  }
  stopHorn() {
    this.cancelDelay(this.hornFade);
    this.hornActive = false;
    this.cue.cancel();
    this.horn?.stop();
    this.renderState();
  }
  tryHorn() {
    const playable = !this.disposed && !this.doc.hidden && this.contextReady()
      && (this.mixer.usingWebAudio || this.playing.size > 0)
      && this.horn.state() === "loaded" && !this.hornFailed;
    if (this.cue.update(this.story, this.now(), this.enabled, playable)) {
      this.horn.volume(0);
      this.horn.play("signal");
    }
  }
  update(progress, velocity, storyProgress = 0, dt = 1 / 60) {
    this.ocean = clamp(progress, 0, 1);
    this.velocity = velocity;
    this.story = storyProgress;
    if (storyProgress >= 1 && !this.hornRequested) {
      this.hornRequested = true;
      this.horn.load?.();
    }
    this.tryHorn();
    const duck = this.hornActive ? .55 : 1;
    const targets = {
      waves: (.06 + .16 * this.ocean) * duck,
      // Keep the source engine audible beneath the waves even at rest. The
      // reference uses a .2 idle floor; scroll adds only a gentle lift here.
      engine: (.2 + Math.min(Math.abs(velocity) * .04, .12)) * this.ocean ** 2 * duck,
    };
    const smooth = 1 - Math.exp(-4 * clamp(dt, 0, .1));
    for (const key of ["waves", "engine"]) {
      this.mix[key] += (targets[key] - this.mix[key]) * smooth;
      if (this.playing.has(this.ids[key])) this.audio.volume(this.mix[key], this.ids[key]);
    }
    if (this.enabled && !this.doc.hidden && this.playing.size > 0 && this.contextReady()
      && this.ocean > .9 && !this.hornActive && this.now() - this.lastGull > 22000) {
      const id = this.audio.play("gulls");
      this.audio.volume(.16, id);
      this.lastGull = this.now();
    }
    this.renderState();
  }
  isPlaying() {
    return this.enabled && !this.doc.hidden && this.contextReady() && this.playing.size > 0;
  }
  renderState() {
    const active = this.isPlaying();
    const unavailable = this.ambientFailed && this.hornFailed;
    if (this.button) {
      this.button.setAttribute("aria-pressed", String(active));
      this.button.setAttribute("aria-label", active ? "Mute sound" : "Enable sound");
      const label = unavailable ? "Audio unavailable" : !this.enabled ? "Sound off"
        : active ? "Sound on" : "Enable sound";
      if (this.button.querySelector("span").textContent !== label) this.button.querySelector("span").textContent = label;
      this.button.title = this.enabled && !active && !unavailable
        ? "Click once to start ocean and ship sounds. Your browser requires an interaction for audio."
        : this.enabled ? "Mute ocean and ship sounds" : "Enable ocean and ship sounds";
    }
    if (!this.statusElement) return;
    const {dataset} = this.statusElement;
    dataset.playback = !this.enabled ? "muted" : this.doc.hidden ? "paused" : active ? "playing" : unavailable ? "unavailable" : "waiting";
    dataset.enabled = String(this.enabled);
    dataset.hornState = this.cue.state;
    dataset.hornPlays = String(this.hornPlays);
    dataset.context = this.mixer.ctx?.state ?? "html5";
    dataset.ambientVoices = String(Object.keys(this.ids).length);
    if (this.diagnostics) {
      const engine = this.ids.engine;
      dataset.enginePlaying = String(engine !== undefined && this.audio.playing(engine));
      dataset.engineGain = this.mix.engine.toFixed(4);
      dataset.enginePosition = engine === undefined ? "0" : Number(this.audio.seek(engine)).toFixed(3);
    }
    if (this.meter && this.now() - (this.meterRead ?? -Infinity) >= 100) {
      this.meterRead = this.now();
      this.meter.getFloatTimeDomainData(this.samples);
      dataset.signal = Math.sqrt(this.samples.reduce((sum, v) => sum + v * v, 0) / this.samples.length).toFixed(6);
    }
  }
  click() {
    if (this.enabled && !this.doc.hidden && this.contextReady() && this.audio.state() === "loaded") {
      const id = this.audio.play("btn");
      this.audio.volume(.15, id);
    }
  }
  dispose() {
    this.disposed = true;
    this.stopHorn();
    this.button?.removeEventListener("click", this.onToggle);
    for (const event of INTERACTIONS)
      this.doc.removeEventListener(event, this.onInteraction, true);
    this.doc.removeEventListener("visibilitychange", this.onVisibility);
    this.context?.removeEventListener("statechange", this.onContextState);
    this.meter?.disconnect();
    this.audio.unload(); this.horn.unload();
    Object.assign(this.mixer, this.previousMixerOptions);
  }
}
