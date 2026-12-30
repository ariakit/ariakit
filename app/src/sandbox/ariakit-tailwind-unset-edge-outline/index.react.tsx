import type { CSSProperties } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

interface Scenario {
  label: string;
  base: string;
  variable: string;
  literal: string;
  value: number;
}

const EDGE = "ak-layer border-2 ring-2 ak-edge-[oklch(0.6_0.1_250)]";
// The default push takes the edge to black or white, where a limit or a channel
// utility can't move it on both surfaces, so these edges paint their own color.
const RAW_EDGE = `${EDGE} ak-edge-raw`;
const OUTLINE = "ak-outline outline-2";

// Each scenario has a utility that moves or limits one channel of an edge or of
// an outline. The value is the raw value of the literal utility.
const SCENARIOS: Scenario[] = [
  {
    label: "Edge push",
    base: EDGE,
    variable: "ak-edge-push-(--amount)",
    literal: "ak-edge-push-20",
    value: 0.2,
  },
  {
    label: "Edge alpha",
    base: EDGE,
    variable: "ak-edge-alpha-(--amount)",
    literal: "ak-edge-alpha-50",
    value: 0.5,
  },
  {
    label: "Edge lighten",
    base: RAW_EDGE,
    variable: "ak-edge-lighten-(--amount)",
    literal: "ak-edge-lighten-10",
    value: 0.1,
  },
  {
    label: "Edge darken",
    base: RAW_EDGE,
    variable: "ak-edge-darken-(--amount)",
    literal: "ak-edge-darken-10",
    value: 0.1,
  },
  {
    label: "Edge saturate",
    base: RAW_EDGE,
    variable: "ak-edge-saturate-(--amount)",
    literal: "ak-edge-saturate-5",
    value: 0.05,
  },
  {
    label: "Edge desaturate",
    base: RAW_EDGE,
    variable: "ak-edge-desaturate-(--amount)",
    literal: "ak-edge-desaturate-5",
    value: 0.05,
  },
  {
    label: "Edge rotate hue",
    base: RAW_EDGE,
    variable: "ak-edge-h-rotate-(--amount)",
    literal: "ak-edge-h-rotate-60",
    value: 60,
  },
  {
    label: "Edge minimum",
    base: RAW_EDGE,
    variable: "ak-edge-min-(--amount)",
    literal: "ak-edge-min-80",
    value: 0.8,
  },
  {
    label: "Edge maximum",
    base: RAW_EDGE,
    variable: "ak-edge-max-(--amount)",
    literal: "ak-edge-max-40",
    value: 0.4,
  },
  {
    label: "Edge minimum lightness",
    base: RAW_EDGE,
    variable: "ak-edge-min-l-(--amount)",
    literal: "ak-edge-min-l-80",
    value: 0.8,
  },
  {
    label: "Edge maximum lightness",
    base: RAW_EDGE,
    variable: "ak-edge-max-l-(--amount)",
    literal: "ak-edge-max-l-40",
    value: 0.4,
  },
  {
    label: "Edge minimum chroma",
    base: RAW_EDGE,
    variable: "ak-edge-min-c-(--amount)",
    literal: "ak-edge-min-c-15",
    value: 0.15,
  },
  {
    label: "Outline push",
    base: OUTLINE,
    variable: "ak-outline-push-(--amount)",
    literal: "ak-outline-push-70",
    value: 0.7,
  },
  {
    label: "Outline minimum",
    base: OUTLINE,
    variable: "ak-outline-min-(--amount)",
    literal: "ak-outline-min-90",
    value: 0.9,
  },
  {
    label: "Outline maximum",
    base: OUTLINE,
    variable: "ak-outline-max-(--amount)",
    literal: "ak-outline-max-20",
    value: 0.2,
  },
  {
    label: "Outline minimum lightness",
    base: OUTLINE,
    variable: "ak-outline-min-l-(--amount)",
    literal: "ak-outline-min-l-90",
    value: 0.9,
  },
  {
    label: "Outline maximum lightness",
    base: OUTLINE,
    variable: "ak-outline-max-l-(--amount)",
    literal: "ak-outline-max-l-20",
    value: 0.2,
  },
  {
    label: "Outline minimum chroma",
    base: OUTLINE,
    variable: "ak-outline-min-c-(--amount)",
    literal: "ak-outline-min-c-15",
    value: 0.15,
  },
  // A chroma or a hue computes the outline color with the relative channels too,
  // so each of these outlines has one that its utility doesn't replace.
  {
    label: "Outline lighten with a chroma",
    base: `${OUTLINE} ak-outline-c-15`,
    variable: "ak-outline-lighten-(--amount)",
    literal: "ak-outline-lighten-5",
    value: 0.05,
  },
  {
    label: "Outline darken with a chroma",
    base: `${OUTLINE} ak-outline-c-15`,
    variable: "ak-outline-darken-(--amount)",
    literal: "ak-outline-darken-5",
    value: 0.05,
  },
  {
    label: "Outline saturate with a hue",
    base: `${OUTLINE} ak-outline-h-150`,
    variable: "ak-outline-saturate-(--amount)",
    literal: "ak-outline-saturate-5",
    value: 0.05,
  },
  {
    label: "Outline desaturate with a hue",
    base: `${OUTLINE} ak-outline-h-150`,
    variable: "ak-outline-desaturate-(--amount)",
    literal: "ak-outline-desaturate-5",
    value: 0.05,
  },
  {
    label: "Outline rotate hue with a chroma",
    base: `${OUTLINE} ak-outline-c-15`,
    variable: "ak-outline-h-rotate-(--amount)",
    literal: "ak-outline-h-rotate-60",
    value: 60,
  },
];

interface SurfaceProps {
  label: string;
  className: string;
  outlineColor: string;
}

function Surface({ label, className, outlineColor }: SurfaceProps) {
  return (
    <section
      aria-label={label}
      className={`ak-layer ${className} flex flex-col gap-4 p-4`}
    >
      {SCENARIOS.map(({ label, base, variable, literal, value }) => {
        // The outline color applies only to ak-outline.
        const className = `${base} ${outlineColor} p-2`;
        return (
          <div
            key={label}
            role="group"
            aria-label={label}
            className="grid grid-cols-5 gap-4"
          >
            <span>{label}</span>
            <p className={className}>No amount</p>
            <p className={`${className} ${variable}`}>Unset variable</p>
            <p
              className={`${className} ${variable}`}
              style={{ "--amount": value } as CSSProperties}
            >
              Set variable
            </p>
            <p className={`${className} ${literal}`}>Literal value</p>
          </div>
        );
      })}
    </section>
  );
}

// An outline keeps a minimum distance in lightness from its surface. Each
// outline color has more than that, so that each utility can move it.
export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Surface
        label="Light surface"
        className="ak-layer-[oklch(0.93_0.04_100)]"
        outlineColor="ak-outline-[oklch(0.3_0.1_250)]"
      />
      <Surface
        label="Dark surface"
        className="ak-layer-[oklch(0.25_0.05_250)]"
        outlineColor="ak-outline-[oklch(0.85_0.1_250)]"
      />
    </div>
  );
}
