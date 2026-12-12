import { createGradientWaveText } from "./gradient-wave.js";
import { COMPOSITION_END } from "../ocean/composition.js";

export function createAboutReading(root) {
  const wave = createGradientWaveText(
    root.querySelector("[data-gradient-wave-text]"),
    { externalProgress: true },
  );
  let last = -1;
  return {
    render(progress, reducedMotion) {
      const value = reducedMotion
        ? 1
        : Math.max(
            0,
            Math.min(1, (progress / 4 - 0.58) / (COMPOSITION_END - 0.58)),
          );
      if (value === last) return;
      wave.render(value, reducedMotion);
      last = value;
    },
    destroy() {
      wave.destroy();
    },
  };
}
