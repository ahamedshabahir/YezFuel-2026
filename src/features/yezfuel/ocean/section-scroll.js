import {COMPOSITION_END} from './composition.js';

export function heroMetrics(height, chapters = 4, contentHeight = height) {
  // About Us is the second section. A four-viewport track brings its sheet
  // into view around the third page-length scroll without counting gestures.
  // Keep a comfortable travel distance on short landscape screens.
  const unit = Math.max(height, 650);
  // Release into native flow as soon as the white sheet has expanded.
  // Keep the same unit so the ship and sheet arrive at their existing speed.
  const range = chapters * unit * COMPOSITION_END;
  // The whole About layout (paragraph and video) releases together. Its
  // natural height adds departure content, never extra pinned scroll time.
  const stageHeight = Math.max(height, contentHeight);
  return { unit, range, stageHeight, height: range + stageHeight };
}

export function heroProgress(top, unit, chapters = 4) {
  return Math.max(0, Math.min(chapters, -top / unit));
}

// Once the final chapter is reached, let native scrolling reach the UAE section.
export function heroArrowTarget(progress, direction, chapters = 4) {
  const next = progress + direction * .25;
  return next < 0 || next > chapters ? null : next;
}
