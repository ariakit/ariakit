import * as Ariakit from "@ariakit/react";
import type { ElementRef } from "react";
import { forwardRef, useMemo, useState } from "react";
import { flushSync } from "react-dom";

interface GridProps extends Ariakit.CompositeProps {
  focusShift?: boolean;
}

const Grid = forwardRef<ElementRef<typeof Ariakit.Composite>, GridProps>(
  function Grid({ focusShift, ...props }, ref) {
    return (
      <Ariakit.CompositeProvider focusShift={focusShift}>
        <Ariakit.Composite role="grid" {...props} ref={ref} />
      </Ariakit.CompositeProvider>
    );
  },
);

const Row = forwardRef<
  ElementRef<typeof Ariakit.CompositeRow>,
  Ariakit.CompositeRowProps
>(function Row(props, ref) {
  return <Ariakit.CompositeRow role="row" {...props} ref={ref} />;
});

const GridCell = forwardRef<
  ElementRef<typeof Ariakit.CompositeItem>,
  Ariakit.CompositeItemProps
>(function GridCell(props, ref) {
  return <Ariakit.CompositeItem role="gridcell" {...props} ref={ref} />;
});

function BasicComposite() {
  return (
    <Ariakit.CompositeProvider>
      <Ariakit.Composite aria-label="Fruits">
        <Ariakit.CompositeItem>Apple</Ariakit.CompositeItem>
        <Ariakit.CompositeItem>Grape</Ariakit.CompositeItem>
        <Ariakit.CompositeItem>Orange</Ariakit.CompositeItem>
      </Ariakit.Composite>
    </Ariakit.CompositeProvider>
  );
}

function FocusShiftGrid({
  prefix,
  focusShift,
}: {
  prefix: string;
  focusShift?: boolean;
}) {
  return (
    <Grid aria-label={`${prefix} grid`} focusShift={focusShift}>
      <Row>
        <GridCell>{prefix}A1</GridCell>
        <GridCell>{prefix}A2</GridCell>
        <GridCell>{prefix}A3</GridCell>
      </Row>
      <Row>
        <GridCell>{prefix}B1</GridCell>
        <GridCell>{prefix}B2</GridCell>
      </Row>
      <Row>
        <GridCell>{prefix}C1</GridCell>
        <GridCell>{prefix}C2</GridCell>
        <GridCell>{prefix}C3</GridCell>
      </Row>
    </Grid>
  );
}

function LegacyFocusOrderComposite() {
  const [includesCompositeElement, setIncludesCompositeElement] =
    useState(false);
  return (
    <section>
      <label>
        <input
          type="checkbox"
          checked={includesCompositeElement}
          onChange={(event) => {
            setIncludesCompositeElement(event.currentTarget.checked);
          }}
          tabIndex={0}
        />
        Include composite element in focus order
      </label>
      <Ariakit.CompositeProvider
        focusLoop
        includesBaseElement={includesCompositeElement}
      >
        <Ariakit.Composite role="toolbar" aria-label="Legacy focus order">
          <Ariakit.CompositeItem>Legacy one</Ariakit.CompositeItem>
          <Ariakit.CompositeItem>Legacy two</Ariakit.CompositeItem>
        </Ariakit.Composite>
      </Ariakit.CompositeProvider>
    </section>
  );
}

/** A row that wraps another composite, which has its own store. */
function GridWithToolbar() {
  return (
    <Grid aria-label="Files">
      <Row aria-setsize={2} aria-posinset={1}>
        <GridCell>Report</GridCell>
        <GridCell>Yesterday</GridCell>
        <Ariakit.CompositeProvider>
          <Ariakit.Composite role="toolbar" aria-label="Report actions">
            <Ariakit.CompositeItem>Share</Ariakit.CompositeItem>
            <Ariakit.CompositeItem>Export</Ariakit.CompositeItem>
          </Ariakit.Composite>
        </Ariakit.CompositeProvider>
      </Row>
    </Grid>
  );
}

/** Rows and cells of the same grid that use different connected stores. */
function ConnectedStoresGrid() {
  const grid = Ariakit.useCompositeStore();
  const cells = Ariakit.useCompositeStore({ store: grid });
  // The second row gets another object with the same core store as the cells.
  const extendedCells = useMemo(() => ({ ...cells }), [cells]);
  const [extraSeats, setExtraSeats] = useState(false);
  const seatsPerRow = extraSeats ? 3 : 2;
  return (
    <section>
      <Ariakit.Button onClick={() => setExtraSeats(true)}>
        Add seats
      </Ariakit.Button>
      <Ariakit.Composite store={cells} role="grid" aria-label="Seats">
        <Row store={grid} aria-setsize={seatsPerRow * 2} aria-posinset={1}>
          {extraSeats && <GridCell>Extra seat</GridCell>}
          <GridCell>Seat 1</GridCell>
          <GridCell>Seat 2</GridCell>
        </Row>
        <Row
          store={extendedCells}
          aria-setsize={seatsPerRow * 2}
          aria-posinset={seatsPerRow + 1}
        >
          {extraSeats && <GridCell>Another seat</GridCell>}
          <GridCell>Seat 3</GridCell>
          <GridCell>Seat 4</GridCell>
        </Row>
      </Ariakit.Composite>
    </section>
  );
}

const steps = ["Address", "Coupon", "Payment"];

/** Skips a step right after it becomes active and the page shows it. */
function SkippableComposite() {
  const [skipped, setSkipped] = useState(0);
  const store = Ariakit.useCompositeStore({
    defaultActiveId: "step-Address",
    setActiveId(id) {
      if (id !== "step-Coupon") return;
      flushSync(() => setSkipped((count) => count + 1));
      store.setActiveId("step-Payment");
    },
  });
  return (
    <section>
      <Ariakit.Button onClick={() => store.setActiveId("step-Coupon")}>
        Next step
      </Ariakit.Button>
      <Ariakit.Composite store={store} role="toolbar" aria-label="Steps">
        {steps.map((step) => (
          <Ariakit.CompositeItem
            key={step}
            id={`step-${step}`}
            data-skipped={skipped}
          >
            {step}
          </Ariakit.CompositeItem>
        ))}
      </Ariakit.Composite>
    </section>
  );
}

const tasks = ["Draft", "Review", "Publish"];

/** Replaces the last item and updates the others before the next microtask. */
function RefreshableComposite() {
  const [names, setNames] = useState(tasks);
  const [updated, setUpdated] = useState(false);
  const refresh = () => {
    flushSync(() => setNames(tasks.slice(0, -1)));
    flushSync(() => {
      setNames(tasks);
      setUpdated(true);
    });
  };
  return (
    <section>
      <Ariakit.Button onClick={refresh}>Refresh tasks</Ariakit.Button>
      <Ariakit.CompositeProvider>
        <Ariakit.Composite role="toolbar" aria-label="Tasks">
          {names.map((name) => (
            <Ariakit.CompositeItem key={name} id={`task-${name}`}>
              {updated ? `${name} (updated)` : name}
            </Ariakit.CompositeItem>
          ))}
        </Ariakit.Composite>
      </Ariakit.CompositeProvider>
    </section>
  );
}

/**
 * Items far enough apart that reaching one with the keyboard can only be seen
 * by the page scrolling to reveal it.
 */
function DistantComposite() {
  return (
    <Ariakit.CompositeProvider>
      <Ariakit.Composite aria-label="Distant fruits">
        <Ariakit.CompositeItem>Near fruit</Ariakit.CompositeItem>
        <div style={{ height: 900 }} />
        <Ariakit.CompositeItem>Distant fruit</Ariakit.CompositeItem>
      </Ariakit.Composite>
    </Ariakit.CompositeProvider>
  );
}

export default function Example() {
  return (
    <main>
      <h1>Composite navigation</h1>
      <BasicComposite />
      <FocusShiftGrid prefix="0" />
      <FocusShiftGrid prefix="1" focusShift />
      <LegacyFocusOrderComposite />
      <GridWithToolbar />
      <ConnectedStoresGrid />
      <SkippableComposite />
      <RefreshableComposite />
      {/* Kept last so the first tab stop on the page stays in the basic
      composite, which the existing navigation tests rely on. */}
      <DistantComposite />
    </main>
  );
}
