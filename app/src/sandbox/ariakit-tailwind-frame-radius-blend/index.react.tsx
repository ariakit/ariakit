import type { ReactNode } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

interface PanelProps {
  label: string;
  className: string;
  children: ReactNode;
}

// The text is 16px with a 24px line.
function Panel({ label, className, children }: PanelProps) {
  return (
    <section
      aria-label={label}
      className={`ak-layer ak-frame w-48 text-[16px]/[24px] ${className}`}
    >
      {children}
    </section>
  );
}

interface ButtonProps {
  className: string;
  children?: ReactNode;
}

// A line and an 8px padding make the button 40px tall. The frame estimates half
// its height as its padding and border plus half a line, which is exactly 20px
// here without a border.
function Button({ className, children = "Book now" }: ButtonProps) {
  return (
    <div
      data-button
      className={`ak-layer ak-layer-darken-10 ak-frame ak-frame-p-[8px] ${className}`}
    >
      {children}
    </div>
  );
}

// The padding is the em that a parent declares as --padding-step, through a
// custom property of the button, so it follows the 20px text of the button.
function EmPaddingButton() {
  return (
    <div
      data-button
      className="ak-layer ak-layer-darken-10 ak-frame ak-frame-rounded-[12px] ak-frame-p-(--button-padding) text-[20px]/[30px] [--button-padding:var(--padding-step)]"
    >
      Book now
    </div>
  );
}

// Full class names, so Tailwind finds them in the source.
const DISTANCES = [
  { distance: "4px", className: "ak-frame-p-[4px]" },
  { distance: "8px", className: "ak-frame-p-[8px]" },
  { distance: "12px", className: "ak-frame-p-[12px]" },
  { distance: "16px", className: "ak-frame-p-[16px]" },
  { distance: "20px", className: "ak-frame-p-[20px]" },
  { distance: "24px", className: "ak-frame-p-[24px]" },
];

const SWEEPS = [
  {
    name: "12px panel, 12px button",
    panel: "ak-frame-rounded-[12px]",
    button: "ak-frame-rounded-[12px]",
  },
  {
    name: "24px panel, 12px button",
    panel: "ak-frame-rounded-[24px]",
    button: "ak-frame-rounded-[12px]",
  },
  {
    name: "12px panel, full button",
    panel: "ak-frame-rounded-[12px]",
    button: "ak-frame-rounded-full",
  },
  {
    name: "12px panel, 20px button",
    panel: "ak-frame-rounded-[12px]",
    button: "ak-frame-rounded-[20px]",
  },
  {
    name: "28px panel, full button",
    panel: "ak-frame-rounded-[28px]",
    button: "ak-frame-rounded-full",
  },
  {
    name: "32px panel, 8px button",
    panel: "ak-frame-rounded-[32px]",
    button: "ak-frame-rounded-[8px]",
  },
  {
    name: "12px panel, button without a radius",
    panel: "ak-frame-rounded-[12px]",
    button: "",
  },
  {
    name: "Full panel, 8px button",
    panel: "ak-frame-rounded-full",
    button: "ak-frame-rounded-[8px]",
  },
  {
    name: "Square panel, 12px button",
    panel: "",
    button: "ak-frame-rounded-[12px]",
  },
];

// Buttons between a roundness of 0.75 and a pill, 12px from the panel edge.
const ROUNDNESS_BUTTONS = [
  { name: "15px button", className: "ak-frame-rounded-[15px]" },
  { name: "17.5px button", className: "ak-frame-rounded-[17.5px]" },
  { name: "20px button", className: "ak-frame-rounded-[20px]" },
];

// The example of the Styles page, with the default radius and spacing tokens.
const TOKEN_PANELS = [
  { name: "ak-frame-xl/1", className: "ak-frame-xl/1" },
  { name: "ak-frame-xl/3", className: "ak-frame-xl/3" },
  { name: "ak-frame-xl/6", className: "ak-frame-xl/6" },
];

export default function Example() {
  return (
    <div className="flex flex-col gap-6 p-4">
      {SWEEPS.map((sweep) => (
        <div key={sweep.name} className="flex flex-wrap gap-4">
          {DISTANCES.map(({ distance, className }) => (
            <Panel
              key={distance}
              label={`${sweep.name}, ${distance}`}
              className={`${sweep.panel} ${className}`}
            >
              <Button className={sweep.button} />
            </Panel>
          ))}
        </div>
      ))}
      <div className="flex flex-wrap gap-4">
        {ROUNDNESS_BUTTONS.map(({ name, className }) => (
          <Panel
            key={name}
            label={`12px panel, ${name}`}
            className="ak-frame-rounded-[12px] ak-frame-p-[12px]"
          >
            <Button className={className} />
          </Panel>
        ))}
        {/* The 4px border makes the button 48px tall. */}
        <Panel
          label="12px panel, full button with a border"
          className="ak-frame-rounded-[12px] ak-frame-p-[12px]"
        >
          <Button className="ak-frame-rounded-full ak-frame-border-4" />
        </Panel>
      </div>
      <div className="flex flex-wrap gap-4">
        {TOKEN_PANELS.map(({ name, className }) => (
          <Panel key={name} label={name} className={className}>
            <Button className="ak-frame-xl/2" />
          </Panel>
        ))}
      </div>
      <div className="flex flex-wrap gap-4">
        <Panel
          label="Forced radius"
          className="ak-frame-rounded-[12px] ak-frame-p-[12px]"
        >
          <Button className="ak-frame-rounded-[12px] ak-frame-force" />
        </Panel>
        <Panel
          label="Frame margin"
          className="ak-frame-rounded-[32px] ak-frame-p-[8px]"
        >
          <Button className="ak-frame-rounded-[12px] ak-frame-m-[4px]" />
        </Panel>
        <Panel
          label="Panel border"
          className="ak-frame-rounded-[32px] ak-frame-p-[11px] ak-frame-border"
        >
          <Button className="ak-frame-rounded-[12px]" />
        </Panel>
        <Panel
          label="Panel ring"
          className="ak-frame-rounded-[32px] ak-frame-p-[12px] ak-frame-ring"
        >
          <Button className="ak-frame-rounded-[12px]" />
        </Panel>
        <Panel
          label="Cover frame"
          className="ak-frame-rounded-[24px] ak-frame-p-[12px]"
        >
          <div
            data-button
            className="ak-layer ak-frame ak-frame-cover ak-frame-p-[10px]"
          >
            <Button className="ak-frame-rounded-[12px]" />
          </div>
        </Panel>
        <Panel
          label="Three levels"
          className="ak-frame-rounded-[24px] ak-frame-p-[8px]"
        >
          <Button className="ak-frame-rounded-[24px]">
            <Button className="ak-frame-rounded-[12px]" />
          </Button>
        </Panel>
        <Panel
          label="Frame without a radius"
          className="ak-frame-rounded-[32px] ak-frame-p-[8px]"
        >
          <Button className="ak-frame-rounded-[12px]">
            <Button className="ak-frame-m-[8px]" />
          </Button>
        </Panel>
        <Panel
          label="Inherited em padding in a frame panel"
          className="ak-frame-rounded-[12px] ak-frame-p-[12px] [--padding-step:0.5em]"
        >
          <EmPaddingButton />
        </Panel>
        <section
          aria-label="Inherited em padding without a frame parent"
          className="w-48 text-[16px]/[24px] [--padding-step:0.5em]"
        >
          <EmPaddingButton />
        </section>
      </div>
    </div>
  );
}
