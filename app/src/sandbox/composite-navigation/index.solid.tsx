import * as Ariakit from "@ariakit/solid";
import { CompositeContainer } from "@ariakit/solid-components/composite/composite-container";
import { button } from "@ariakit/ui/styles/button";
import { createSignal, flush, For, omit } from "solid-js";
import { styles } from "../styles.solid.ts";

type GridProps = Ariakit.CompositeProps & { focusShift?: boolean };

function Grid(props: GridProps) {
  const rest = omit(props, "focusShift");

  return (
    <Ariakit.CompositeProvider focusShift={props.focusShift}>
      <Ariakit.Composite role="grid" {...rest} />
    </Ariakit.CompositeProvider>
  );
}

function Row(props: Ariakit.CompositeRowProps) {
  return <Ariakit.CompositeRow role="row" {...props} />;
}

function GridCell(props: Ariakit.CompositeItemProps) {
  return <Ariakit.CompositeItem role="gridcell" {...props} />;
}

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
    createSignal(false);

  return (
    <section>
      <label>
        <input
          type="checkbox"
          checked={includesCompositeElement()}
          onChange={(event) => {
            setIncludesCompositeElement(event.currentTarget.checked);
          }}
          tabindex={0}
        />
        Include composite element in focus order
      </label>
      <Ariakit.CompositeProvider
        focusLoop
        includesBaseElement={includesCompositeElement()}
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
  const grid = Ariakit.createCompositeStore();
  const cells = Ariakit.createCompositeStore({ store: grid });

  // The second row gets another object with the same core store as the cells.
  const extendedCells = { ...cells };
  const [extraSeats, setExtraSeats] = createSignal(false);
  const seatsPerRow = () => (extraSeats() ? 3 : 2);

  return (
    <section>
      <Ariakit.Button onClick={() => setExtraSeats(true)}>
        Add seats
      </Ariakit.Button>
      <Ariakit.Composite store={cells} role="grid" aria-label="Seats">
        <Row store={grid} aria-setsize={seatsPerRow() * 2} aria-posinset={1}>
          {extraSeats() && <GridCell>Extra seat</GridCell>}
          <GridCell>Seat 1</GridCell>
          <GridCell>Seat 2</GridCell>
        </Row>
        <Row
          store={extendedCells}
          aria-setsize={seatsPerRow() * 2}
          aria-posinset={seatsPerRow() + 1}
        >
          {extraSeats() && <GridCell>Another seat</GridCell>}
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
  const [skipped, setSkipped] = createSignal(0);
  const store = Ariakit.createCompositeStore({
    defaultActiveId: "step-Address",
    setActiveId(id) {
      if (id !== "step-Coupon") return;
      setSkipped((count) => count + 1);
      flush();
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
          <Ariakit.CompositeItem id={`step-${step}`} data-skipped={skipped()}>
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
  const [names, setNames] = createSignal(tasks);
  const [updated, setUpdated] = createSignal(false);

  const refresh = () => {
    setNames(tasks.slice(0, -1));
    flush();
    setNames(tasks);
    setUpdated(true);
    flush();
  };

  return (
    <section>
      <Ariakit.Button onClick={refresh}>Refresh tasks</Ariakit.Button>
      <Ariakit.CompositeProvider>
        <Ariakit.Composite role="toolbar" aria-label="Tasks">
          <For each={names()}>
            {(name) => (
              <Ariakit.CompositeItem id={`task-${name}`}>
                {updated() ? `${name} (updated)` : name}
              </Ariakit.CompositeItem>
            )}
          </For>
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
        <div style={{ height: "900px" }} />
        <Ariakit.CompositeItem>Distant fruit</Ariakit.CompositeItem>
      </Ariakit.Composite>
    </Ariakit.CompositeProvider>
  );
}

function ColorTools() {
  const [vertical, setVertical] = createSignal(false);
  const [enabled, setEnabled] = createSignal(false);
  const [accessible, setAccessible] = createSignal(false);

  return (
    <section>
      <Ariakit.Button {...styles(button)} onClick={() => setVertical(true)}>
        Stack colors
      </Ariakit.Button>
      <Ariakit.Button {...styles(button)} onClick={() => setEnabled(true)}>
        Enable lime
      </Ariakit.Button>
      <Ariakit.Button
        {...styles(button)}
        onClick={() => setAccessible(!accessible())}
      >
        Toggle focus on disabled colors
      </Ariakit.Button>
      <Ariakit.CompositeProvider
        orientation={vertical() ? "vertical" : "horizontal"}
      >
        <Ariakit.Composite role="toolbar" aria-label="Palette">
          <Ariakit.CompositeGroup>
            <Ariakit.CompositeGroupLabel>Colors</Ariakit.CompositeGroupLabel>
            <Ariakit.CompositeRow
              id={vertical() ? "stack" : "strip"}
              aria-setsize={7}
              aria-posinset={3}
              class={vertical() ? "grid" : "flex"}
            >
              <Ariakit.CompositeItem {...styles(button)}>
                Red
              </Ariakit.CompositeItem>
              <Ariakit.CompositeItem<"div">
                {...styles(button)}
                role="button"
                disabled={!enabled()}
                render={(props) => (
                  <Ariakit.Focusable
                    {...props}
                    accessibleWhenDisabled={accessible()}
                  />
                )}
              >
                Lime
              </Ariakit.CompositeItem>
              <Ariakit.CompositeItem {...styles(button)}>
                Blue
              </Ariakit.CompositeItem>
            </Ariakit.CompositeRow>
            <Ariakit.CompositeSeparator />
          </Ariakit.CompositeGroup>
        </Ariakit.Composite>
      </Ariakit.CompositeProvider>
    </section>
  );
}

function EditableTitle() {
  const store = Ariakit.createCompositeStore();

  return (
    <CompositeContainer
      store={store}
      role="group"
      aria-label="Title"
      tabindex={0}
    >
      Title
      <input aria-label="Document title" value="Untitled" />
    </CompositeContainer>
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
      <ColorTools />
      <EditableTitle />
      {/* Kept last so the first tab stop on the page stays in the basic
      composite, which the existing navigation tests rely on. */}
      <DistantComposite />
    </main>
  );
}
