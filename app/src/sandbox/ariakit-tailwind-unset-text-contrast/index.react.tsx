import type { CSSProperties } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

interface Scenario {
  label: string;
  base: string;
  variable: string;
  literal: string;
  value: number;
}

// Each text scenario has a utility that moves or limits one channel of the text
// color. The layer scenarios have the amount of ak-layer-contrast, which has a
// default, and the limits of the layer color. The value is the raw value of the
// literal utility.
const SCENARIOS: Scenario[] = [
  {
    label: "Text lighten",
    base: "ak-text",
    variable: "ak-text-lighten-(--amount)",
    literal: "ak-text-lighten-5",
    value: 0.05,
  },
  {
    label: "Text darken",
    base: "ak-text",
    variable: "ak-text-darken-(--amount)",
    literal: "ak-text-darken-5",
    value: 0.05,
  },
  {
    label: "Text saturate",
    base: "ak-text",
    variable: "ak-text-saturate-(--amount)",
    literal: "ak-text-saturate-5",
    value: 0.05,
  },
  {
    label: "Text desaturate",
    base: "ak-text",
    variable: "ak-text-desaturate-(--amount)",
    literal: "ak-text-desaturate-5",
    value: 0.05,
  },
  {
    label: "Text rotate hue",
    base: "ak-text",
    variable: "ak-text-h-rotate-(--amount)",
    literal: "ak-text-h-rotate-60",
    value: 60,
  },
  {
    label: "Text push",
    base: "ak-text",
    variable: "ak-text-push-(--amount)",
    literal: "ak-text-push-10",
    value: 0.1,
  },
  {
    label: "Text minimum",
    base: "ak-text",
    variable: "ak-text-min-(--amount)",
    literal: "ak-text-min-95",
    value: 0.95,
  },
  {
    label: "Text maximum",
    base: "ak-text",
    variable: "ak-text-max-(--amount)",
    literal: "ak-text-max-20",
    value: 0.2,
  },
  {
    label: "Text minimum lightness",
    base: "ak-text",
    variable: "ak-text-min-l-(--amount)",
    literal: "ak-text-min-l-95",
    value: 0.95,
  },
  {
    label: "Text maximum lightness",
    base: "ak-text",
    variable: "ak-text-max-l-(--amount)",
    literal: "ak-text-max-l-20",
    value: 0.2,
  },
  {
    label: "Text minimum chroma",
    base: "ak-text",
    variable: "ak-text-min-c-(--amount)",
    literal: "ak-text-min-c-15",
    value: 0.15,
  },
  {
    label: "Layer contrast",
    base: "ak-layer ak-layer-contrast",
    variable: "ak-layer-contrast-(--amount)",
    literal: "ak-layer-contrast-60",
    value: 0.6,
  },
  {
    label: "Layer minimum chroma",
    // Without a color of its own, the layer has the color of its parent, which
    // is also the wrong color.
    base: "ak-layer ak-layer-[oklch(0.8_0.06_150)]",
    variable: "ak-layer-min-c-(--amount)",
    literal: "ak-layer-min-c-15",
    value: 0.15,
  },
  // The color that a push, an offset, or the opposite limit paints also reads
  // the lightness limit, so these layers have one of them.
  {
    label: "Layer minimum with a push",
    base: "ak-layer ak-layer-push-10",
    variable: "ak-layer-min-(--amount)",
    literal: "ak-layer-min-95",
    value: 0.95,
  },
  {
    label: "Layer minimum with a maximum",
    base: "ak-layer ak-layer-max-40",
    variable: "ak-layer-min-(--amount)",
    literal: "ak-layer-min-95",
    value: 0.95,
  },
  {
    label: "Layer maximum with an offset",
    base: "ak-layer ak-layer-10",
    variable: "ak-layer-max-(--amount)",
    literal: "ak-layer-max-20",
    value: 0.2,
  },
  {
    label: "Layer minimum lightness with an offset",
    base: "ak-layer ak-layer-10",
    variable: "ak-layer-min-l-(--amount)",
    literal: "ak-layer-min-l-95",
    value: 0.95,
  },
  {
    label: "Layer maximum lightness with a push",
    base: "ak-layer ak-layer-push-10",
    variable: "ak-layer-max-l-(--amount)",
    literal: "ak-layer-max-l-20",
    value: 0.2,
  },
];

interface SurfaceProps {
  label: string;
  className: string;
  textColor: string;
}

function Surface({ label, className, textColor }: SurfaceProps) {
  return (
    <section
      aria-label={label}
      className={`ak-layer ${className} flex flex-col gap-2 p-4`}
    >
      {SCENARIOS.map(({ label, base, variable, literal, value }) => {
        // The text color applies only to ak-text.
        const className = `${base} ${textColor} p-2`;
        return (
          <div
            key={label}
            role="group"
            aria-label={label}
            className="grid grid-cols-5 gap-2"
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

// Each text color has a chroma and passes the text contrast of its surface with
// some room, so that each utility changes the color that the text paints.
export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Surface
        label="Light surface"
        className="ak-layer-[oklch(0.93_0.04_100)]"
        textColor="ak-text-[oklch(0.35_0.08_250)]"
      />
      <Surface
        label="Dark surface"
        className="ak-layer-[oklch(0.25_0.05_250)]"
        textColor="ak-text-[oklch(0.85_0.08_100)]"
      />
    </div>
  );
}
