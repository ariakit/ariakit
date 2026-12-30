import { Popover, PopoverDisclosure, PopoverProvider } from "@ariakit/solid";
import { createSignal } from "solid-js";

const popoverClassName =
  "overflow-auto rounded-lg border border-black/20 bg-white p-4 shadow-lg";

export default function Example() {
  const [expanded, setExpanded] = createSignal(false);
  const [filled, setFilled] = createSignal(false);
  const [animated, setAnimated] = createSignal(false);
  return (
    <div
      class={`grid justify-items-start gap-4 ${filled() ? "min-h-dvh" : ""}`}
    >
      <button type="button" onClick={() => setExpanded(!expanded())}>
        Toggle details
      </button>
      {expanded() && <p class="h-96">Details</p>}
      <button type="button" onClick={() => setAnimated(!animated())}>
        Animate details
      </button>
      <p
        class="overflow-hidden transition-[height] duration-300"
        style={{ height: animated() ? "300px" : "0px" }}
      >
        Animated details
      </p>
      <button type="button" onClick={() => setFilled(!filled())}>
        Fill the viewport
      </button>
      <PopoverProvider>
        <PopoverDisclosure>Open popover</PopoverDisclosure>
        <Popover
          portal
          gutter={8}
          aria-label="Tall popover"
          class={`h-[30rem] w-64 ${popoverClassName}`}
        >
          Popover content
        </Popover>
      </PopoverProvider>
      <PopoverProvider>
        <PopoverDisclosure>Open list</PopoverDisclosure>
        {/* Limits its height to the room below the trigger, as Ariakit UI
            comboboxes do, so it fits a short frame and scrolls its items. */}
        <Popover
          portal
          gutter={8}
          aria-label="List popover"
          class={`max-h-(--popover-available-height) w-64 ${popoverClassName}`}
        >
          <ul class="grid gap-2">
            {Array.from({ length: 30 }, (_, index) => (
              <li>Item {index + 1}</li>
            ))}
          </ul>
        </Popover>
      </PopoverProvider>
    </div>
  );
}
