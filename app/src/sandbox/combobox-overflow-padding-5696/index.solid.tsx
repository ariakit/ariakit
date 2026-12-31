import * as Ariakit from "@ariakit/solid";
import { createMemo, createSignal } from "solid-js";
import "./style.css";

export default function Example() {
  const [revision, setRevision] = createSignal(0);
  const [rightPadding, setRightPadding] = createSignal(32);
  const [positionUpdates, setPositionUpdates] = createSignal(0);

  const updatePosition: NonNullable<
    Ariakit.PopoverOptions["updatePosition"]
  > = async ({ updatePosition }) => {
    setPositionUpdates((count) => count + 1);
    await updatePosition();
  };

  // Recreate the padding object on unrelated updates, keeping all values equal.
  const padding = createMemo(() => {
    revision();

    return {
      top: 48,
      right: rightPadding(),
      left: 8,
    } satisfies Ariakit.ComboboxPopoverOptions["overflowPadding"];
  });

  return (
    <Ariakit.ComboboxProvider defaultOpen>
      <Ariakit.ComboboxLabel>Favorite fruit</Ariakit.ComboboxLabel>
      <Ariakit.Combobox />
      <button onClick={() => setRevision((revision) => revision + 1)}>
        Rerender
      </button>
      <button onClick={() => setRightPadding(40)}>Change padding</button>
      <Ariakit.ComboboxPopover
        class="popover"
        hideOnInteractOutside={false}
        overflowPadding={padding()}
        updatePosition={updatePosition}
      >
        <Ariakit.ComboboxItem value="Apple" />
        <Ariakit.ComboboxItem value="Orange" />
      </Ariakit.ComboboxPopover>
      <output aria-label="Position updates">{positionUpdates()}</output>
    </Ariakit.ComboboxProvider>
  );
}
