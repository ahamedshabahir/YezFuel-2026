import { createGradientWaveText } from "./gradient-wave.js";
import { COMPOSITION_END } from "../ocean/composition.js";

export function createAboutReading(root) {
  const statement = root.querySelector("[data-gradient-wave-text]");
  const content = [...statement.childNodes];
  const accessible = statement.ownerDocument.createElement("span");
  const visual = statement.ownerDocument.createElement("span");
  accessible.className = "sr-only";
  accessible.textContent = statement.textContent.trim();
  visual.setAttribute("aria-hidden", "true");
  visual.append(...content);
  statement.append(accessible, visual);
  const wave = createGradientWaveText(visual, { externalProgress: true });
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
      statement.replaceChildren(...content);
    },
  };
}
