import type { CSSProperties } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

interface Scenario {
  label: string;
  base?: string;
  variable: string;
  literal: string;
  value: number;
}

// Each scenario has a utility that moves the layer color by the amount in a
// variable. The value is the raw value of the literal utility. The offset
// utilities also have scenarios with the utilities that share their stages.
const SCENARIOS: Scenario[] = [
  {
    label: "State",
    variable: "ak-state-(--amount)",
    literal: "ak-state-10",
    value: 0.1,
  },
  {
    label: "State offset",
    variable: "ak-state-offset-(--amount)",
    literal: "ak-state-offset-10",
    value: 0.1,
  },
  {
    label: "State with a push",
    base: "ak-state-push-10",
    variable: "ak-state-(--amount)",
    literal: "ak-state-10",
    value: 0.1,
  },
  {
    label: "Layer",
    variable: "ak-layer-offset-(--amount)",
    literal: "ak-layer-offset-10",
    value: 0.1,
  },
  {
    label: "Layer with a push",
    base: "ak-layer-push-10",
    // Tailwind matches the shorthand through another value pattern than the
    // longhand of the other scenarios.
    variable: "ak-layer-(number:--amount)",
    literal: "ak-layer-offset-10",
    value: 0.1,
  },
  {
    label: "Layer with a maximum",
    base: "ak-layer-max-80",
    variable: "ak-layer-offset-(--amount)",
    literal: "ak-layer-offset-10",
    value: 0.1,
  },
  {
    label: "Layer with a minimum",
    base: "ak-layer-min-l-40",
    variable: "ak-layer-offset-(--amount)",
    literal: "ak-layer-offset-10",
    value: 0.1,
  },
  {
    label: "Layer with a push and a fade",
    base: "ak-layer-push-30 ak-layer-fade-50",
    variable: "ak-layer-offset-(--amount)",
    literal: "ak-layer-offset-10",
    value: 0.1,
  },
  {
    label: "Layer lighten",
    variable: "ak-layer-lighten-(--amount)",
    literal: "ak-layer-lighten-5",
    value: 0.05,
  },
  {
    label: "Layer darken",
    variable: "ak-layer-darken-(--amount)",
    literal: "ak-layer-darken-5",
    value: 0.05,
  },
  {
    label: "Layer saturate",
    variable: "ak-layer-saturate-(--amount)",
    literal: "ak-layer-saturate-5",
    value: 0.05,
  },
  {
    label: "Layer desaturate",
    variable: "ak-layer-desaturate-(--amount)",
    literal: "ak-layer-desaturate-5",
    value: 0.05,
  },
  {
    label: "Layer rotate hue",
    variable: "ak-layer-h-rotate-(--amount)",
    literal: "ak-layer-h-rotate-60",
    value: 60,
  },
  {
    label: "Layer lighten with a chroma",
    base: "ak-layer-vivid",
    variable: "ak-layer-lighten-(--amount)",
    literal: "ak-layer-lighten-5",
    value: 0.05,
  },
  {
    label: "State lighten",
    variable: "ak-state-lighten-(--amount)",
    literal: "ak-state-lighten-5",
    value: 0.05,
  },
  {
    label: "State darken",
    variable: "ak-state-darken-(--amount)",
    literal: "ak-state-darken-5",
    value: 0.05,
  },
  {
    label: "State saturate",
    variable: "ak-state-saturate-(--amount)",
    literal: "ak-state-saturate-5",
    value: 0.05,
  },
  {
    label: "State desaturate",
    variable: "ak-state-desaturate-(--amount)",
    literal: "ak-state-desaturate-5",
    value: 0.05,
  },
  {
    label: "State rotate hue",
    variable: "ak-state-h-rotate-(--amount)",
    literal: "ak-state-h-rotate-60",
    value: 60,
  },
];

interface SurfaceProps {
  label: string;
  className: string;
}

function Surface({ label, className }: SurfaceProps) {
  return (
    <section
      aria-label={label}
      className={`ak-layer ${className} flex flex-col gap-2 p-4`}
    >
      {SCENARIOS.map(({ label, base = "", variable, literal, value }) => (
        <div
          key={label}
          role="group"
          aria-label={label}
          className="grid grid-cols-5 gap-2"
        >
          <span>{label}</span>
          <div className={`ak-layer ${base} p-2`}>No utility</div>
          <div className={`ak-layer ${base} ${variable} p-2`}>
            Unset variable
          </div>
          <div
            className={`ak-layer ${base} ${variable} p-2`}
            style={{ "--amount": value } as CSSProperties}
          >
            Set variable
          </div>
          <div className={`ak-layer ${base} ${literal} p-2`}>Literal value</div>
        </div>
      ))}
    </section>
  );
}

// Both surfaces have a chroma, so that the chroma and hue utilities change
// their color.
export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Surface
        label="Light surface"
        className="ak-layer-[oklch(0.95_0.05_100)]"
      />
      <Surface
        label="Dark surface"
        className="ak-layer-[oklch(0.25_0.05_250)]"
      />
    </div>
  );
}
