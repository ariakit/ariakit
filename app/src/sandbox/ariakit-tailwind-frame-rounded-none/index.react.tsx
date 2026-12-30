import type { ReactNode } from "react";
import "./style.css";

interface PanelProps {
  label: string;
  children: ReactNode;
}

// The panel radius equals its padding, so a frame in it has a concentric radius
// of 0.
function Panel({ label, children }: PanelProps) {
  return (
    <section
      aria-label={label}
      className="ak-layer ak-frame ak-frame-rounded-[16px] ak-frame-p-[16px] w-48 text-[16px]/[24px]"
    >
      {children}
    </section>
  );
}

interface ButtonProps {
  className: string;
}

function Button({ className }: ButtonProps) {
  return (
    <div
      data-button
      className={`ak-layer ak-layer-darken-10 ak-frame ak-frame-p-[8px] ${className}`}
    >
      Book now
    </div>
  );
}

export default function Example() {
  return (
    <div className="flex flex-wrap gap-4 p-4">
      <Panel label="Rounded">
        <Button className="ak-frame-rounded-[12px]" />
      </Panel>
      <Panel label="Square from sm over a radius utility">
        <Button className="ak-frame-rounded-[12px] sm:ak-frame-rounded-none" />
      </Panel>
      <Panel label="Square from sm over a radius and padding utility">
        <Button className="ak-frame-[12px]/[8px] sm:ak-frame-rounded-none" />
      </Panel>
      {/* A wrapper without a radius would pass the panel through to the button,
          but square corners are a declared shape that the button follows. */}
      <Panel label="Button in a square wrapper">
        <div className="ak-frame ak-frame-rounded-none">
          <Button className="ak-frame-rounded-[12px]" />
        </div>
      </Panel>
    </div>
  );
}
