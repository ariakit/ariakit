import { useId } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

const item = "ak-layer ak-frame ak-frame-lg/2 size-12";
const joinItem =
  "ak-frame-join-item ak-layer ak-frame ak-frame-lg/2 ak-frame-border-2 h-12 w-20";

interface RowProps {
  label: string;
  className: string;
}

function Row({ label, className }: RowProps) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <p id={id}>{label}</p>
      <div
        role="group"
        aria-labelledby={id}
        className={`flex w-fit ${className}`}
      >
        <div className={item} />
        <div className={item} />
        <div className={item} />
      </div>
    </div>
  );
}

interface JoinGroupProps {
  label: string;
  className: string;
}

function JoinGroup({ label, className }: JoinGroupProps) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <p id={id}>{label}</p>
      <div
        role="group"
        aria-labelledby={id}
        className={`ak-frame ak-frame-xl ak-frame-row ak-frame-join ak-frame-join-auto ak-frame-border flex w-fit ${className}`}
      >
        {["Day", "Week", "Month"].map((name) => (
          <button key={name} type="button" className={joinItem}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Example() {
  return (
    <main className="ak-layer ak-layer-white dark:ak-layer-gray-950 grid gap-8 p-8">
      <section aria-label="Gap" className="grid gap-4">
        <Row label="Spacing step" className="ak-frame ak-frame-gap-4" />
        <Row
          label="Arbitrary length"
          className="ak-frame ak-frame-gap-[10px]"
        />
        <Row
          label="Frame padding"
          className="ak-layer ak-frame ak-frame-p-3 ak-frame-gap-(--ak-frame-padding)"
        />
        {/* Like the frame padding, the gap of a frame is a base style. */}
        <Row label="Gap utility" className="ak-frame ak-frame-gap-4 gap-8" />
        <Row label="No frame gap" className="ak-frame gap-2" />
      </section>
      <section aria-label="Published gap" className="grid gap-4">
        <div className="ak-layer ak-frame ak-frame-xl/4 ak-frame-gap-6 flex w-fit flex-col">
          {/* Not a frame: it reads the gap of the frame around it. */}
          <Row label="Wrapper" className="gap-(--ak-frame-gap)" />
          {/* A frame without a gap utility publishes 0px. */}
          <Row
            label="Nested frame"
            className="ak-frame ak-frame-p-2 gap-(--ak-frame-gap)"
          />
          {/* Not a frame, but it publishes its own gap. */}
          <Row
            label="Gap without a frame"
            className="ak-frame-gap-2 gap-(--ak-frame-gap)"
          />
          {/* A gap that isn't a length publishes 0px too. */}
          <Row
            label="Unitless zero"
            className="ak-frame ak-frame-gap-[0] gap-(--ak-frame-gap)"
          />
          <Row
            label="Percentage"
            className="ak-frame ak-frame-gap-[5%] gap-(--ak-frame-gap)"
          />
        </div>
      </section>
      <section aria-label="Joining" className="grid gap-4">
        <JoinGroup label="No padding" className="ak-frame-p-0" />
        <JoinGroup label="Padding" className="ak-frame-p-2" />
        <JoinGroup
          label="Padding with a zero gap"
          className="ak-frame-p-2 ak-frame-gap-0"
        />
        <JoinGroup
          label="No padding with a gap"
          className="ak-frame-p-0 ak-frame-gap-2"
        />
        <JoinGroup
          label="Gap of the padding"
          className="ak-frame-p-2 ak-frame-gap-(--ak-frame-padding)"
        />
      </section>
    </main>
  );
}
