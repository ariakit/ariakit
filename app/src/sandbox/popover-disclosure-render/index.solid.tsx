import * as Ariakit from "@ariakit/solid";
import { usePopover } from "@ariakit/solid-components/popover/popover";
import { createSignal, createMemo } from "solid-js";

interface InstrumentedPopoverProps {
  anchor?: boolean;
  label: string;
  modal?: boolean;
  portal?: boolean;
  preserveTabOrder?: boolean;
}

// Solid runs the component once. Count how often its positioning effect reads
// its options. Measuring each DOMRect instead would count browser resize and
// scroll events too.
function InstrumentedPopover({
  anchor = true,
  label,
  modal,
  portal,
  preserveTabOrder,
}: InstrumentedPopoverProps) {
  const store = Ariakit.createPopoverStore();
  const [renderCount, setRenderCount] = createSignal(0);
  let firstDisclosureRef: HTMLSpanElement | undefined;
  let secondDisclosureRef: HTMLSpanElement | undefined;

  const props = usePopover({
    store,
    modal,
    portal,
    preserveTabOrder,
    hideOnInteractOutside: false,
    get gutter() {
      queueMicrotask(() => setRenderCount((count) => count + 1));
      return 0;
    },
  });

  return (
    <div>
      <span
        ref={(node) => {
          firstDisclosureRef = node;
        }}
      >
        {label} first fallback
      </span>
      <span
        ref={(node) => {
          secondDisclosureRef = node;
        }}
      >
        {label} second fallback
      </span>
      {anchor && (
        <Ariakit.PopoverAnchor store={store}>Anchor</Ariakit.PopoverAnchor>
      )}
      <Ariakit.PopoverDisclosure store={store}>
        Toggle {label} popover
      </Ariakit.PopoverDisclosure>
      <Ariakit.Role {...props}>
        <output aria-label={`${label} popover renders`}>{renderCount()}</output>
        <DisclosureElementRenders label={label} store={store} />
        <Ariakit.Button
          onClick={() => {
            // Alternate between two stable outside elements so the positioning
            // fallback changes without anchoring the popover to its own child.
            store.setDisclosureElement(
              store.getState().disclosureElement === firstDisclosureRef
                ? (secondDisclosureRef ?? null)
                : (firstDisclosureRef ?? null),
            );
          }}
        >
          Set {label} disclosure element
        </Ariakit.Button>
      </Ariakit.Role>
    </div>
  );
}

interface DisclosureElementRendersProps {
  label: string;
  store: Ariakit.PopoverStore;
}

// Subscribes to the disclosure element so its render count proves the store
// update went through even when the popover itself doesn't re-render.
function DisclosureElementRenders({
  label,
  store,
}: DisclosureElementRendersProps) {
  const disclosure = Ariakit.useStoreState(store, "disclosureElement");
  const renderCount = createMemo<number>((count = 0) => {
    disclosure();
    return count + 1;
  });

  return (
    <output aria-label={`${label} disclosure element renders`}>
      {renderCount()}
    </output>
  );
}

export default function Example() {
  return (
    <div>
      <InstrumentedPopover label="Modal" modal />
      <InstrumentedPopover label="Plain" />
      <InstrumentedPopover
        label="No tab order"
        portal
        preserveTabOrder={false}
      />
      <InstrumentedPopover anchor={false} label="Fallback" />
    </div>
  );
}
