import "#app/styles/ariakit-tailwind-sandbox.css";

// Each longhand set does nothing on its own: the mix values need `ak-layer-mix`
// on the same element, and the contrast amount needs `ak-layer-contrast`. Reuse
// the same values with and without that partner utility.
const MIX_INPUTS =
  "ak-layer-mix-color-red-500 ak-layer-mix-amount-30 ak-layer-mix-method-lab";
const CONTRAST_INPUT = "ak-layer-contrast-50";

export default function Example() {
  return (
    <>
      <InheritedContrast />
      <ContrastChange />
      <LayerOffsets />
      <LimitOffsets />
      <ChromaBounds />
    </>
  );
}

function InheritedContrast() {
  return (
    <section aria-label="Parent layer" className="ak-layer [--contrast:5] p-4">
      <section aria-label="Child layer" className="ak-layer p-4">
        <section aria-label="Grandchild layer" className="ak-layer p-4">
          Bare nested layers
        </section>
        <section
          aria-label="Nested layer offset"
          className="ak-layer ak-layer-offset-10 p-4"
        >
          Nested layer offset
        </section>
        <section
          aria-label="Nested state darken"
          className="ak-layer ak-state-darken-10 p-4"
        >
          Nested state darken
        </section>
        <section
          aria-label="Nested mix inputs"
          className={`ak-layer ${MIX_INPUTS} p-4`}
        >
          Nested mix inputs
        </section>
        <section
          aria-label="Nested mix"
          className={`ak-layer ak-layer-mix ${MIX_INPUTS} p-4`}
        >
          Nested mix
        </section>
        <section
          aria-label="Nested contrast input"
          className={`ak-layer ${CONTRAST_INPUT} p-4`}
        >
          Nested contrast input
        </section>
        <section
          aria-label="Nested contrast"
          className={`ak-layer ak-layer-contrast ${CONTRAST_INPUT} p-4`}
        >
          Nested contrast
        </section>
      </section>
      <section
        aria-label="Direct layer offset"
        className="ak-layer ak-layer-offset-10 p-4"
      >
        Direct layer offset
      </section>
      <section
        aria-label="Direct state darken"
        className="ak-layer ak-state-darken-10 p-4"
      >
        Direct state darken
      </section>
      <section
        aria-label="Direct mix"
        className={`ak-layer ak-layer-mix ${MIX_INPUTS} p-4`}
      >
        Direct mix
      </section>
      <section
        aria-label="Direct mix default"
        className="ak-layer ak-layer-mix p-4"
      >
        Direct mix default
      </section>
      <section
        aria-label="Direct contrast"
        className={`ak-layer ak-layer-contrast ${CONTRAST_INPUT} p-4`}
      >
        Direct contrast
      </section>
      <section
        aria-label="Direct contrast default"
        className="ak-layer ak-layer-contrast p-4"
      >
        Direct contrast default
      </section>
    </section>
  );
}

// The parent lightness is outside the forbidden range without a contrast
// preference and inside it at a contrast of 100, so a bare layer below a
// contrast change gets another color than its parent layer.
function ContrastChange() {
  return (
    <section
      aria-label="Mid gray layer"
      className="ak-layer ak-layer-[oklch(0.45_0_0)] p-4"
    >
      <section
        aria-label="Bare layer at the same contrast"
        className="ak-layer p-4"
      >
        Bare layer at the same contrast
      </section>
      <div className="[--contrast:100]">
        <section
          aria-label="Bare layer below a contrast change"
          className="ak-layer p-4"
        >
          Bare layer below a contrast change
        </section>
      </div>
      <section
        aria-label="Bare layer with its own contrast"
        className="ak-layer [--contrast:100] p-4"
      >
        Bare layer with its own contrast
      </section>
    </section>
  );
}

// The chroma bounds of a layer apply after it leaves the forbidden range. The
// minimum chroma gives this gray a chroma whose wider range contains its
// lightness, and the maximum chroma keeps more chroma than the default bound of
// a bare layer, so a bare layer below either one gets another color.
function ChromaBounds() {
  return (
    <>
      <section
        aria-label="Layer with a minimum chroma"
        className="ak-layer ak-layer-[oklch(0.5_0_0)] ak-layer-min-c-30 p-4"
      >
        <section
          aria-label="Bare layer below a minimum chroma"
          className="ak-layer p-4"
        >
          Bare layer below a minimum chroma
        </section>
      </section>
      <section
        aria-label="Layer with a maximum chroma"
        className="ak-layer ak-layer-[oklch(0.6_0.39_30)] ak-layer-max-c-40 p-4"
      >
        <section
          aria-label="Bare layer below a maximum chroma"
          className="ak-layer p-4"
        >
          Bare layer below a maximum chroma
        </section>
      </section>
    </>
  );
}

function LayerOffsets() {
  return (
    <section
      aria-label="Layer offsets"
      className="ak-layer ak-layer-[oklch(0.95_0_0)] p-4"
    >
      <div className="ak-layer ak-layer-push-10 ak-layer-max-l-80 p-4">
        Bounded push
      </div>
      <div className="ak-layer ak-layer-push-30 p-4">Larger push</div>
      <div className="ak-layer ak-layer-push-10 ak-layer-max-80 ak-layer-offset-(--offset) [--offset:0] p-4">
        Bounded push with offset
      </div>
      <div className="ak-layer ak-state-darken-20 p-4">Darker state</div>
      <div className="ak-layer ak-state-darken-20 ak-state-(--offset) p-4">
        Darker state with optional offset
      </div>
    </section>
  );
}

// Blue 600 moves down to the lower limit of the forbidden range. The layers on
// white end at a limit too. They keep the chroma of white, which isn't exactly
// 0 in Chrome and moves the limits by a few millionths.
function LimitOffsets() {
  return (
    <>
      <section
        aria-label="Blue layer"
        className="ak-layer ak-layer-blue-600 p-4"
      >
        <div className="ak-layer ak-layer-30 p-4">
          <div className="ak-layer ak-layer-30 p-4">Layer offsets back</div>
          <div className="ak-layer ak-state-30 p-4">State offset back</div>
        </div>
      </section>
      <section className="ak-layer ak-layer-white p-4">
        <div className="ak-layer ak-layer-45 p-4">Offset to the limit</div>
        <div className="ak-layer ak-layer-l-82.5 ak-state-push-10 p-4">
          Push to the limit
        </div>
        <div className="ak-layer ak-layer-l-50 p-4">
          <div className="ak-layer ak-layer-5 p-4">Offset from below</div>
        </div>
      </section>
    </>
  );
}
