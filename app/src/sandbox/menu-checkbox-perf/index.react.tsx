import * as ak from "@ariakit/react";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

const labels = Array.from({ length: 100 }, (_, index) => `Label ${index + 1}`);

// Resolve the styles once, so the perf tests don't measure them in each item.
const optionProps = option.jsx();

// A filter menu with many labels. All labels are in one array value, so a
// change of one item changes the value that every other item reads.
export default function Example() {
  return (
    <ak.MenuProvider defaultValues={{ labels: [] }}>
      <ak.MenuButton {...popoverDisclosure.jsx()}>Labels</ak.MenuButton>
      <ak.Menu
        gutter={4}
        {...popover.jsx({ className: "max-h-80 overflow-y-auto text-sm" })}
      >
        {labels.map((label) => (
          <ak.MenuItemCheckbox
            key={label}
            name="labels"
            value={label}
            {...optionProps}
          >
            <ak.MenuItemCheck />
            {label}
          </ak.MenuItemCheckbox>
        ))}
      </ak.Menu>
    </ak.MenuProvider>
  );
}
