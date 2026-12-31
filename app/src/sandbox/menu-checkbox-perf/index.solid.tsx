import * as ak from "@ariakit/solid";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { styles } from "../styles.solid.ts";

const labels = Array.from({ length: 100 }, (_, index) => `Label ${index + 1}`);

// Resolve the styles once, so the perf tests don't measure them in each item.
const optionProps = styles(option);

// A filter menu with many labels. All labels are in one array value, so a
// change of one item changes the value that every other item reads.
export default function Example() {
  return (
    <ak.MenuProvider defaultValues={{ labels: [] }}>
      <ak.MenuButton {...styles(popoverDisclosure)}>Labels</ak.MenuButton>
      <ak.Menu
        gutter={4}
        {...styles(popover, { class: "max-h-80 overflow-y-auto text-sm" })}
      >
        {labels.map((label) => (
          <ak.MenuItemCheckbox name="labels" value={label} {...optionProps}>
            <ak.MenuItemCheck />
            {label}
          </ak.MenuItemCheckbox>
        ))}
      </ak.Menu>
    </ak.MenuProvider>
  );
}
