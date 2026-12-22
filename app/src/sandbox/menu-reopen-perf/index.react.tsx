import * as ak from "@ariakit/react";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

const items = Array.from({ length: 100 }, (_, index) => `Item ${index + 1}`);

// Resolve the styles once, so the perf tests don't measure them in each item.
const optionProps = option.jsx();

// The menu stays in the page while it is closed, because it doesn't set
// `unmountOnHide`. It has no transitions, so the perf tests don't wait for
// them.
export default function Example() {
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...popoverDisclosure.jsx()}>Actions</ak.MenuButton>
      <ak.Menu
        gutter={4}
        {...popover.jsx({
          className: "max-h-80 overflow-y-auto text-sm transition-none",
        })}
      >
        {items.map((item) => (
          <ak.MenuItem key={item} {...optionProps}>
            {item}
          </ak.MenuItem>
        ))}
      </ak.Menu>
    </ak.MenuProvider>
  );
}
