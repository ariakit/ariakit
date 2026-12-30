import "#app/styles/ariakit-tailwind-sandbox.css";

const CARD = "ak-layer ak-layer-max-c-auto rounded-lg p-4";

// The red and brand cards have a source chroma above the P3 maximum (0.368).
// The vivid and saturated cards are at mid lightness, where the curve of
// ak-layer-max-c-auto rises above that maximum, and the pale card is near
// white, where the curve stays far below it. The saturated card uses the
// Ariakit UI brand color. The note in the tinted card is a bare layer that
// lowers the P3 maximum for itself. The P3 red and mid red cards start at a
// lightness that the layer raises, and each has a copy with a state utility at
// rest, which must not change its color.
export default function Example() {
  return (
    <div className="ak-layer flex flex-col items-start gap-4 p-4">
      <div className={`${CARD} ak-layer-[oklch(0.5_0.39_30)]`}>
        Vivid red card
      </div>
      <div className={`${CARD} ak-layer-[oklch(0.95_0.39_30)]`}>
        Pale red card
      </div>
      <div className={`${CARD} ak-layer-[oklch(0.95_0.05_30)] grid gap-2`}>
        Tinted card
        <div className="ak-layer rounded-md p-2 [--chroma-p3-max:0.01]">
          Note with a lower P3 maximum
        </div>
      </div>
      <div
        className={`${CARD} ak-layer-[oklch(0.567_0.1546_248.5)] ak-layer-saturate-30`}
      >
        Saturated brand card
      </div>
      <div className="[--chroma-p3-max:0.3]">
        <div className={`${CARD} ak-layer-[oklch(0.5_0.39_30)]`}>
          Vivid red card in a theme with a lower P3 maximum
        </div>
      </div>
      <div className={`${CARD} ak-layer-[color(display-p3_1_0_0)]`}>
        P3 red card
      </div>
      <div className={`${CARD} ak-layer-[color(display-p3_1_0_0)] ak-state-0`}>
        P3 red card with a state utility
      </div>
      <div className={`${CARD} ak-layer-[oklch(0.64_0.37_30)]`}>
        Mid red card
      </div>
      <div className={`${CARD} ak-layer-[oklch(0.64_0.37_30)] ak-state-0`}>
        Mid red card with a state utility
      </div>
    </div>
  );
}
