import type { CSSProperties } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

interface Scenario {
  label: string;
  base?: string;
  variable: string;
  literal: string;
}

// Each scenario combines an offset utility with the utilities that share its
// color stages.
const SCENARIOS: Scenario[] = [
  {
    label: "State",
    variable: "ak-state-(--offset)",
    literal: "ak-state-10",
  },
  {
    label: "State offset",
    variable: "ak-state-offset-(--offset)",
    literal: "ak-state-offset-10",
  },
  {
    label: "State with a push",
    base: "ak-state-push-10",
    variable: "ak-state-(--offset)",
    literal: "ak-state-10",
  },
  {
    label: "Layer",
    variable: "ak-layer-offset-(--offset)",
    literal: "ak-layer-offset-10",
  },
  {
    label: "Layer with a push",
    base: "ak-layer-push-10",
    // Tailwind matches the shorthand through another value pattern than the
    // longhand of the other scenarios.
    variable: "ak-layer-(number:--offset)",
    literal: "ak-layer-offset-10",
  },
  {
    label: "Layer with a maximum",
    base: "ak-layer-max-80",
    variable: "ak-layer-offset-(--offset)",
    literal: "ak-layer-offset-10",
  },
  {
    label: "Layer with a minimum",
    base: "ak-layer-min-l-40",
    variable: "ak-layer-offset-(--offset)",
    literal: "ak-layer-offset-10",
  },
  {
    label: "Layer with a push and a fade",
    base: "ak-layer-push-30 ak-layer-fade-50",
    variable: "ak-layer-offset-(--offset)",
    literal: "ak-layer-offset-10",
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
      {SCENARIOS.map(({ label, base = "", variable, literal }) => (
        <div
          key={label}
          role="group"
          aria-label={label}
          className="grid grid-cols-5 gap-2"
        >
          <span>{label}</span>
          <div className={`ak-layer ${base} p-2`}>No offset</div>
          <div className={`ak-layer ${base} ${variable} p-2`}>
            Unset variable
          </div>
          <div
            className={`ak-layer ${base} ${variable} p-2`}
            style={{ "--offset": 0.1 } as CSSProperties}
          >
            Set variable
          </div>
          <div className={`ak-layer ${base} ${literal} p-2`}>Literal value</div>
        </div>
      ))}
    </section>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Surface label="Light surface" className="ak-layer-[oklch(0.95_0_0)]" />
      <Surface
        label="Dark surface"
        className="ak-layer-[oklch(0.25_0.05_250)]"
      />
    </div>
  );
}
