import type { CSSProperties } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

// The text utilities have a step for each of these lightness levels.
const LIGHTNESS_STEPS = 32;

const surfaces = Array.from(
  { length: LIGHTNESS_STEPS + 1 },
  (_, i) => `lch(${(i / LIGHTNESS_STEPS) * 100} 10 250)`,
);

export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid grid-cols-3 gap-4">
        {surfaces.map((surface) => (
          <section
            key={surface}
            aria-label={surface}
            className="ak-layer ak-layer-color-(--surface) p-4"
            style={{ "--surface": surface } as CSSProperties}
          >
            <p className="ak-text">Back to top</p>
            <p className="ak-text ak-text-green-600">Active</p>
            <p className="ak-ink-60">Updated today</p>
          </section>
        ))}
      </div>
      <div className="ak-layer ak-layer-color-(--canvas) p-4 [--canvas:oklch(0.1934_0.0091_264.28)]">
        <section
          aria-label="badge on a dark canvas"
          className="ak-layer ak-layer-green-700 ak-layer-mix ak-layer-mix-amount-15 w-max px-2"
        >
          <p className="ak-text ak-text-vivid">Paid</p>
        </section>
      </div>
    </div>
  );
}
