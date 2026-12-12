import "#app/styles/ariakit-tailwind-sandbox.css";
import type { ReactNode } from "react";

interface CaseProps {
  label: string;
  children: ReactNode;
}

// Each list adds its padding and border to its declared radius with
// ak-frame-inner, so the items at its padding edge keep the declared radius.
function Case({ label, children }: CaseProps) {
  return (
    <section aria-label={label} className="w-60 text-[16px]">
      {children}
    </section>
  );
}

interface ItemProps {
  name?: string;
  className?: string;
}

function Item({ name = "lg", className = "ak-frame-lg/1.5" }: ItemProps) {
  return (
    <div
      data-item={name}
      className={`ak-layer ak-layer-darken-10 ak-frame ${className} h-[2em]`}
    />
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Case label="Inner radius">
        <div
          data-list
          className="ak-layer ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-border"
        >
          <Item />
        </div>
      </Case>
      <Case label="Large padding">
        <div
          data-list
          className="ak-layer ak-frame ak-frame-lg/8 ak-frame-inner flex flex-col gap-2"
        >
          <Item />
          <Item name="xl" className="ak-frame-xl/1.5" />
        </div>
      </Case>
      <Case label="Variable radius">
        <div
          data-list
          className="ak-layer ak-frame ak-frame-(--item-radius) ak-frame-p-1 ak-frame-inner [--item-radius:6px]"
        >
          <Item className="ak-frame-(--item-radius) ak-frame-p-1.5" />
        </div>
      </Case>
      <Case label="Ring">
        <div
          data-list
          className="ak-layer ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-ring"
        >
          <Item />
        </div>
      </Case>
      {/* Without ak-frame-force, the list would stay concentric with the card
          and take a smaller radius than the sum. */}
      <Case label="Forced in a card">
        <div className="ak-layer ak-frame ak-frame-xl/4">
          <div
            data-list
            className="ak-layer ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-force ak-frame-border"
          >
            <Item />
          </div>
        </div>
      </Case>
      {/* A frame without a parent frame keeps its radius at any frame margin,
          so the sum doesn't move either. */}
      <Case label="Margin">
        <div
          data-list
          className="ak-layer ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-border ak-frame-m-2"
        >
          <Item />
        </div>
      </Case>
      <Case label="Negative margin">
        <div
          data-list
          className="ak-layer ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-border -ak-frame-m-2"
        >
          <Item />
        </div>
      </Case>
      {/* A square theme sets the theme radius to 0. */}
      <Case label="Square theme">
        <div
          data-list
          className="ak-layer ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-border [--radius:0px]"
        >
          <Item />
        </div>
      </Case>
    </div>
  );
}
