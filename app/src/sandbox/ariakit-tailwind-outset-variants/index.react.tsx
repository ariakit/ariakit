import "#app/styles/ariakit-tailwind-sandbox.css";
import "./applied.css";

// The bottom border shows which ak-outset-* appearance variant matched: 3px for
// light and 2px for dark, like a bar that is thicker on a light surface. The
// inline start padding shows the ak-outset-* band variant: 16px for light high,
// 12px for light low, 8px for dark low, 4px for dark high, and none for a mid
// band. An underline shows not-ak-outset-dark.
const OUTSET_VARIANTS =
  "ak-outset-light:border-b-[3px] ak-outset-dark:border-b-[2px] ak-outset-light-high:ps-4 ak-outset-light-low:ps-3 ak-outset-dark-low:ps-2 ak-outset-dark-high:ps-1 not-ak-outset-dark:underline";

// The top border shows the regular appearance variants, which read the parent
// layer on every element: 3px for light and 2px for dark. The inline end
// padding shows the regular dark low band variant.
const VARIANTS =
  "ak-light:border-t-[3px] ak-dark:border-t-[2px] ak-dark-low:pe-2";

const BAR = "ak-layer absolute start-0 top-full mt-1 text-xs";

interface TabProps {
  surface: string;
  tab: string;
  bar: string;
  label: string;
}

function Tab({ surface, tab, bar, label }: TabProps) {
  return (
    <section
      aria-label={label}
      className={`ak-layer ${surface} flex flex-col gap-2 p-2 pb-10`}
    >
      <p className={`${VARIANTS} ${OUTSET_VARIANTS}`}>Surface text</p>
      <div className={`ak-layer ${tab} relative self-start p-2`}>
        <span className={VARIANTS}>Tab label</span>
        {/* A parent that isn't a layer doesn't provide the outer layer. */}
        <span>
          <span className={OUTSET_VARIANTS}>Nested text</span>
        </span>
        <span className={`${BAR} ${bar} ${VARIANTS} ${OUTSET_VARIANTS}`}>
          Bar
        </span>
      </div>
    </section>
  );
}

const CONTRAST_BAR = "ak-layer ak-layer-contrast block text-xs";

interface OutsetFrameProps {
  label: string;
  layer: string;
}

/**
 * A frame that reads the surface around its root, like the scrolling frame of a
 * segmented group. The outset elements inside it read that surface too, so they
 * have the same colors as the ones painted straight on the surface.
 */
function OutsetFrame({ label, layer }: OutsetFrameProps) {
  return (
    <section
      aria-label={label}
      className="ak-layer ak-layer-l-97 flex gap-8 p-2"
    >
      <div>
        <span className={CONTRAST_BAR}>Surface bar</span>
        <span className="ak-text ak-text-red-600">Surface note</span>
      </div>
      <div className="ak-layer ak-layer-l-20 p-2">
        <div className={`${layer} ak-outset p-2`}>
          <span className={`${CONTRAST_BAR} ak-outset`}>Outset bar</span>
          <span className="ak-text ak-text-red-600 ak-outset">Outset note</span>
        </div>
      </div>
    </section>
  );
}

/**
 * `ak-outset` elements in a dark tab that aren't both a layer and a direct
 * child of the tab: a bar in a wrapper, and text that has no layer of its own.
 */
function WrappedElements() {
  return (
    <section
      aria-label="Outset elements in a wrapper"
      className="ak-layer ak-layer-[oklch(0.8_0.1_20)] p-2"
    >
      <div className="ak-layer ak-layer-l-20 flex flex-col gap-2 p-2">
        <span className={CONTRAST_BAR}>Tab bar</span>
        <span>
          <span className={`${CONTRAST_BAR} ak-outset`}>Wrapped bar</span>
        </span>
        <span className="ak-text ak-outset">
          Status{" "}
          <span className="border-2 border-(--ak-layer-parent)">Badge</span>
        </span>
      </div>
    </section>
  );
}

// The same outset contrast bar, with ak-layer or ak-outset in another place of
// the cascade each time.
const CASCADE_BARS = [
  ["Applied layer bar", "outset-variants-bar ak-outset"],
  ["Applied outset bar", "ak-layer ak-layer-contrast outset-variants-outset"],
  ["Important layer bar", "ak-layer! ak-layer-contrast ak-outset"],
  // Tailwind sorts a class with a variant after the ones without.
  ["Responsive layer bar", "sm:ak-layer! ak-layer-contrast ak-outset"],
  [
    "Important layer bar with an applied outset",
    "ak-layer! ak-layer-contrast outset-variants-outset",
  ],
  [
    "Important applied layer bar",
    "outset-variants-important-layer ak-layer-contrast ak-outset",
  ],
] as const;

function CascadeBars() {
  return (
    <section
      aria-label="Outset bars in the cascade"
      className="ak-layer ak-layer-l-97 flex gap-8 p-2"
    >
      <span className={CONTRAST_BAR}>Surface bar</span>
      {CASCADE_BARS.map(([label, className]) => (
        <div key={label} className="ak-layer ak-layer-l-20 p-2">
          <span className={className}>{label}</span>
        </div>
      ))}
    </section>
  );
}

// The tab draws its note and its bar with pseudo-elements, whose parent is the
// tab itself.
function PseudoElements() {
  return (
    <section
      aria-label="Outset pseudo-elements"
      className="ak-layer ak-layer-l-97 flex gap-8 p-2"
    >
      <div>
        <span className={CONTRAST_BAR}>Surface bar</span>
        <span className="ak-text ak-text-red-600">Surface note</span>
      </div>
      <div className="ak-layer ak-layer-l-20 p-2 before:ak-text before:ak-text-red-600 before:ak-outset before:content-['Note'] after:ak-layer after:ak-layer-contrast after:ak-outset after:content-['Bar']">
        Pseudo tab
      </div>
    </section>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Tab
        label="Outset bar under a dark tab"
        surface="ak-layer-l-97"
        tab="ak-layer-l-20"
        bar="ak-outset"
      />
      <Tab
        label="Outset bar under a light tab"
        surface="ak-layer-l-20"
        tab="ak-layer-l-97"
        bar="[.ak-layer>&]:ak-outset"
      />
      {/*
       * Vivid cyan takes black text, so the appearance variants read this
       * surface as light. The quantized lightness that ak-outset reads for its
       * own direction rounds to the dark 0.5 step instead.
       */}
      <Tab
        label="Outset bar on a vivid cyan surface"
        surface="ak-layer-[oklch(0.5_0.3_200)]"
        tab="ak-layer-l-20"
        bar="ak-outset"
      />
      <Tab
        label="Outset bar on a dark low surface"
        surface="ak-layer-l-30"
        tab="ak-layer-l-97"
        bar="ak-outset"
      />
      <Tab
        label="Outset bar on a light low surface"
        surface="ak-layer-l-75"
        tab="ak-layer-l-20"
        bar="ak-outset"
      />
      {/*
       * The same conditional ak-outset as the bars of @ariakit/ui, which
       * doesn't apply here because the bar paints over the tab. The tab still
       * provides the outer layer to its children, so the bar overrides the
       * bottom border with the regular variants to read the tab instead.
       */}
      <Tab
        label="Bar over a dark tab"
        surface="ak-layer-l-97"
        tab="ak-layer-l-20"
        bar="[.ak-layer>&:not(.bar-over)]:ak-outset bar-over [&.bar-over]:ak-light:border-b-[3px] [&.bar-over]:ak-dark:border-b-[2px]"
      />
      <OutsetFrame label="Outset bar in an outset frame" layer="ak-layer" />
      <OutsetFrame
        label="Outset bar in an important outset frame"
        layer="outset-variants-important-layer"
      />
      <WrappedElements />
      <CascadeBars />
      <PseudoElements />
    </div>
  );
}
