import type { ReactNode } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

interface PanelProps {
  label: string;
  className: string;
  children: ReactNode;
}

// The panel declares the font-relative --step in its own 16px/24px text.
function Panel({ label, className, children }: PanelProps) {
  return (
    <section
      aria-label={label}
      className={`flex w-80 flex-col text-[16px]/[24px] ${className}`}
    >
      {children}
    </section>
  );
}

interface FrameProps {
  label: string;
  className: string;
}

// The frame reads --step through its own --length, so the font-relative unit
// reaches the frame length only through two custom properties. It must resolve
// against the 20px/30px text of the frame, not the text of the panel.
function Frame({ label, className }: FrameProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`ak-layer ak-layer-darken-10 ak-frame text-[20px]/[30px] [--length:var(--step)] ${className}`}
    >
      {label}
    </div>
  );
}

function FramePanel({ label, className }: Omit<PanelProps, "children">) {
  return (
    <Panel
      label={label}
      className={`ak-layer ak-frame ak-frame-rounded-[4px] ak-frame-p-[4px] gap-3 ${className}`}
    >
      <Frame label="Padding" className="ak-frame-p-(--length)" />
      <Frame label="Frame padding" className="ak-frame-[0px]/(--length)" />
      <Frame label="Margin" className="ak-frame-m-(--length)" />
      <Frame label="Negative margin" className="-ak-frame-m-(--length)" />
      <Frame
        label="Forced radius"
        className="ak-frame-rounded-(--length) ak-frame-force"
      />
      <Frame
        label="Forced frame radius"
        className="ak-frame-(--length) ak-frame-force"
      />
      <Frame label="Border" className="ak-frame-border-(--length)" />
      <Frame label="Ring" className="ak-frame-ring-(--length)" />
      <Frame label="Bordering" className="ak-frame-bordering-(--length)" />
      {/* A frame between two siblings draws the divider on both sides. */}
      <div />
      <Frame label="Divide" className="ak-frame-divide-(--length)" />
      <div />
    </Panel>
  );
}

// Arbitrary math values reach the frame lengths through another declaration
// than the custom property forms above.
function MathPanel({ label, className }: Omit<PanelProps, "children">) {
  return (
    <Panel
      label={label}
      className={`ak-layer ak-frame ak-frame-rounded-[4px] ak-frame-p-[4px] gap-3 ${className}`}
    >
      <Frame label="Margin" className="ak-frame-m-[calc(var(--length)+0px)]" />
      <Frame
        label="Negative margin"
        className="-ak-frame-m-[calc(var(--length)+0px)]"
      />
      <Frame
        label="Border"
        className="ak-frame-border-[calc(var(--length)+0px)]"
      />
      <Frame label="Ring" className="ak-frame-ring-[calc(var(--length)+0px)]" />
      <Frame
        label="Bordering"
        className="ak-frame-bordering-[calc(var(--length)+0px)]"
      />
      <div />
      <Frame
        label="Divide"
        className="ak-frame-divide-[calc(var(--length)+0px)]"
      />
      <div />
    </Panel>
  );
}

export default function Example() {
  return (
    <div className="flex flex-wrap gap-4 p-4">
      <FramePanel label="Em in a frame panel" className="[--step:0.5em]" />
      <FramePanel label="Line in a frame panel" className="[--step:0.5lh]" />
      <MathPanel label="Em math in a frame panel" className="[--step:0.5em]" />
      {/* Without a frame parent, the radius that a frame declares is its own
          radius. */}
      <Panel label="Em without a frame parent" className="gap-2 [--step:0.5em]">
        <Frame label="Padding" className="ak-frame-p-(--length)" />
        <Frame label="Radius" className="ak-frame-rounded-(--length)" />
        <Frame label="Frame radius" className="ak-frame-(--length)" />
      </Panel>
    </div>
  );
}
