// One intentional signal on the approach to the final chapter. A blocked
// browser gets a short opportunity to unlock, never a late surprise blast.
export const HORN_PROGRESS = 3.2;
export const HORN_DURATION = 7200;

export class HornCue {
  constructor() {
    this.state = "armed";
    this.previous = 0;
    this.requestedAt = 0;
  }
  update(progress, now, enabled, playable) {
    const forward = progress >= this.previous;
    if (this.state === "armed" && this.previous < HORN_PROGRESS && progress >= HORN_PROGRESS) {
      this.state = enabled ? "pending" : "skipped";
      this.requestedAt = now;
    }
    this.previous = progress;
    if (this.state !== "pending") return false;
    if (!enabled || !forward || progress > 3.75 || now - this.requestedAt > 6000) {
      this.state = "skipped";
      return false;
    }
    if (!playable) return false;
    this.state = "playing";
    return true;
  }
  cancel() {
    if (this.state === "pending" || this.state === "playing") this.state = "skipped";
  }
  finish() {
    if (this.state === "playing") this.state = "done";
  }
}
