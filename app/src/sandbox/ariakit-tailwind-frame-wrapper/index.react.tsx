import "#app/styles/ariakit-tailwind-sandbox.css";
import type { ReactNode } from "react";

interface CardProps {
  label: string;
  children: ReactNode;
}

// The card padding is more than half the card radius, so a nested frame right
// in the card keeps half the card radius. A wrapper frame without a declared
// radius in between is square there, and the nested frame keeps the radius that
// it has without the wrapper.
function Card({ label, children }: CardProps) {
  return (
    <section
      aria-label={label}
      className="ak-layer ak-frame ak-frame-xl/4 w-60 text-[16px]"
    >
      {children}
    </section>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Card label="Nested frame">
        <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
      </Card>
      <Card label="Wrapper">
        <div className="ak-frame">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
        </div>
      </Card>
      {/* Without the margin, the large declared radius would put the nested
          frame on the line between half the card radius and its declared
          radius, so a wrapper that dropped the margin would change it. */}
      <Card label="Nested frame with a margin">
        <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-2xl/4 -ak-frame-m-2" />
      </Card>
      <Card label="Wrapper with a margin">
        <div className="ak-frame -ak-frame-m-2">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-2xl/4" />
        </div>
      </Card>
      <Card label="Cover in a wrapper">
        <div className="ak-frame ak-frame-p-2">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-cover h-[3em]" />
        </div>
      </Card>
      {/* A panel whose corners show declares a radius, so the frame flush
          inside it follows its corners instead of the card. */}
      <Card label="Panel with a declared radius">
        <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-sm -ak-frame-m-2">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
        </div>
      </Card>
      <Card label="Square wrapper">
        <div className="ak-frame ak-frame-rounded-none">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
        </div>
      </Card>
      {/* A forced radius without a radius utility is a forced 0. */}
      <Card label="Forced wrapper">
        <div className="ak-frame ak-frame-force">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
        </div>
      </Card>
      {/* An edge shows the corners of a panel without a radius utility, so the
          frame flush inside follows them instead of the card. */}
      <Card label="Panel with a border">
        <div className="ak-frame ak-frame-border -ak-frame-m-2">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
        </div>
      </Card>
      <Card label="Panel with a ring">
        <div className="ak-frame ak-frame-ring -ak-frame-m-2">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
        </div>
      </Card>
      <section
        aria-label="Panel with an inherited edge"
        className="ak-layer ak-frame ak-frame-xl/4 ak-frame-ring w-60 text-[16px]"
      >
        <div className="ak-frame ak-frame-bordering-inherit -ak-frame-m-2">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
        </div>
      </section>
      {/* The cover border covers the 4px ring of the card, so the cover corner
          is 16px. The frame inside is 16px from it, so it keeps half of 16px,
          not half of the card's 12px. */}
      <section
        aria-label="Cover over a ring"
        className="ak-layer ak-frame ak-frame-xl/3 ak-frame-ring-4 w-60 text-[16px]"
      >
        <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-cover ak-frame-border-4">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-xl/2 h-[3em]" />
        </div>
      </section>
      {/* No frame around it, so its margin is not a distance from any edge. */}
      <section
        aria-label="Top-level square wrapper with a margin"
        className="w-60"
      >
        <div className="ak-frame ak-frame-rounded-none ak-frame-m-4">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em] text-[16px]" />
        </div>
      </section>
      {/* No frame with corners around the nested frame, so it keeps its
          declared radius, as a frame without a parent frame does. */}
      <section aria-label="Top-level wrapper with a margin" className="w-60">
        <div className="ak-frame ak-frame-m-4">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em] text-[16px]" />
        </div>
      </section>
      <section aria-label="Top-level wrapper with padding" className="w-60">
        <div className="ak-frame ak-frame-p-1">
          <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em] text-[16px]" />
        </div>
      </section>
      <section aria-label="Wrapper in a top-level wrapper" className="w-60">
        <div className="ak-frame">
          <div className="ak-frame ak-frame-p-1">
            <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em] text-[16px]" />
          </div>
        </div>
      </section>
    </div>
  );
}
