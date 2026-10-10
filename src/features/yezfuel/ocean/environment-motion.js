const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const step = dt => Number.isFinite(dt) && dt > 0 ? dt : 0;

// Atmospheric time is wall time, not the capped physics/scroll timestep.
// Visibility and reduced motion pause it without catching up on return.
export class AmbientClock {
  constructor() { this.reset(); this.elapsed = 0; }
  reset() { this.last = null; this.active = false; }
  advance(now, active = true) {
    if (!Number.isFinite(now)) return 0;
    const delta = this.last !== null && this.active && active ? step((now - this.last) / 1000) : 0;
    this.last = now;
    this.active = active;
    this.elapsed += delta;
    return delta;
  }
}

// Each flight belongs to a fixed region of the ocean. Routes are chosen only
// between passes, beyond the view, with no live camera/ship/scroll input.
export class BirdFlight {
  constructor(aspect, mobile = false, { zOffset = 0, delayOffset = 0, random = Math.random } = {}) {
    this.random = random;
    this.span = 2.4 * aspect + .9;
    this.z = (mobile ? 2.98 : 2.42) + zOffset;
    this.elapsed = null;
    this.pass = 0;
    this.initialDelay = 3 + random() * 4 + delayOffset;
    this.chooseRoute();
  }
  chooseRoute() {
    const r = this.random;
    this.route = Object.freeze({
      span: this.span, z: this.z + (r() - .5) * 1.1,
      height: 6.9 + r() * .7, speed: .4 + r() * .12,
      direction: r() < .5 ? -1 : 1, curve: .3 + r() * .35,
      phase: r() * Math.PI * 2,
    });
    this.duration = 2 * this.span / this.route.speed;
  }
  advance(dt, settled, reduced = false) {
    if (this.elapsed === null && settled && !reduced) this.elapsed = -this.initialDelay;
    if (this.elapsed !== null && !reduced) {
      const previous = this.elapsed;
      this.elapsed += step(dt);
      if (previous < 0 && this.elapsed >= 0) this.pass++;
      while (this.elapsed >= this.duration) {
        this.elapsed -= this.duration + 6 + this.random() * 6;
        this.chooseRoute();
        if (this.elapsed >= 0) this.pass++;
      }
    }
    const phase = this.elapsed === null || this.elapsed < 0 ? "waiting" : "flying";
    return {
      ...birdPose(Math.max(0, this.elapsed ?? 0), this.route),
      phase, pass: this.pass, visible: phase === "flying" && !reduced,
    };
  }
}

export function birdPose(time, { span, z, height = 7, speed = .45, direction = 1, curve = .65, phase = 0 }) {
  const x = direction * clamp(-span + time * speed, -span, span);
  const y = height + Math.sin(time * .4 + phase) * .06;
  return {
    x, y,
    z: z + .5 * (y - 7) + curve * (x / span) ** 2,
    heading: Math.atan2(direction, direction * 2 * curve * x / (span * span)),
    bank: direction * Math.sin(time * .4 + phase) * .035,
  };
}

// Sparse cloud lives across the complete fixed world corridor. Wind advances
// each bank slowly; recycling happens only at zero opacity, never on scroll.
export class CloudDrift {
  constructor(aspect, random = Math.random) {
    this.random = random;
    this.elapsed = 0;
    const narrow = aspect < .85;
    this.banks = Array.from({ length: 12 }, (_, i) => {
      const bank = {
        z: -1 + i * 1.25, y: 4.4 + random() * 1.4,
        size: (2.5 + random() * 1.2) * (narrow ? .65 : 1),
        rotation: random() * Math.PI * 2,
      };
      // Full crossings at a reference-like wind speed. Span is set once in
      // world space, with enough margin to renew beyond the frame.
      bank.span = 2.3 * aspect + bank.size * .8 + .7;
      this.renew(bank);
      bank.age = bank.duration * ((.2 + i * .381966 + random() * .1) % 1);
      return bank;
    });
  }
  renew(bank) {
    bank.speed = .13 + this.random() * .05;
    bank.drift = bank.span * 2;
    bank.duration = bank.drift / bank.speed;
    bank.strength = .12 + this.random() * .06;
    bank.zVariation = (this.random() - .5) * .7;
    bank.age = 0;
  }
  advance(dt, settled, reduced = false) {
    const delta = settled && !reduced ? step(dt) : 0;
    this.elapsed += delta;
    const arrival = smooth(this.elapsed / 5);
    return this.banks.map(bank => {
      bank.age += delta;
      while (bank.age >= bank.duration) {
        const overflow = bank.age - bank.duration;
        this.renew(bank);
        bank.age = overflow;
      }
      const p = bank.age / bank.duration;
      return {
        x: bank.span - p * bank.drift,
        y: bank.y,
        z: bank.z + bank.zVariation + (p - .5) * .45,
        size: bank.size, rotation: bank.rotation,
        opacity: arrival * bank.strength * smooth(p / .14) * smooth((1 - p) / .14),
      };
    });
  }
}

export function introVeilOpacity(progress) {
  return 1 - smooth(progress / .45);
}
