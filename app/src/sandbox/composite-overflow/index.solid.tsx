import * as ak from "@ariakit/solid";
import { CompositeOverflow } from "@ariakit/solid-components/composite/composite-overflow";
import { CompositeOverflowDisclosure } from "@ariakit/solid-components/composite/composite-overflow-disclosure";
import { createCompositeOverflowStore } from "@ariakit/solid-components/composite/composite-overflow-store";
import { button } from "@ariakit/ui/styles/button";
import { styles } from "../styles.solid.ts";

export default function Example() {
  const overflow = createCompositeOverflowStore();
  return (
    <ak.CompositeProvider>
      <ak.Composite role="toolbar" aria-label="File" class="flex gap-2">
        <ak.CompositeItem {...styles(button)}>Save</ak.CompositeItem>
        <CompositeOverflowDisclosure {...styles(button)} store={overflow}>
          More
        </CompositeOverflowDisclosure>
        <CompositeOverflow
          store={overflow}
          autoFocusOnShow={false}
          wrapperProps={{ role: "group", "aria-label": "More actions" }}
        >
          <ak.CompositeItem {...styles(button)}>Print</ak.CompositeItem>
        </CompositeOverflow>
      </ak.Composite>
    </ak.CompositeProvider>
  );
}
