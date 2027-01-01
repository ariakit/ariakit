import * as ak from "@ariakit/react";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

const fruits = ["Banana", "Cherry", "Grape"];

interface FruitPopoverProps {
  unmountOnHide?: boolean;
}

function FruitPopover({ unmountOnHide }: FruitPopoverProps) {
  return (
    // TODO: Remove the composite prop when this issue is fixed:
    // https://github.com/ariakit/ariakit/issues/9072
    <ak.SelectPopover
      unmountOnHide={unmountOnHide}
      composite={false}
      {...popover.jsx()}
    >
      <ak.SelectHeading>In season</ak.SelectHeading>
      <ak.SelectList>
        {fruits.map((fruit) => (
          <ak.SelectItem key={fruit} value={fruit} {...option.jsx()} />
        ))}
      </ak.SelectList>
    </ak.SelectPopover>
  );
}

function UnmountOnHideSelect() {
  return (
    <ak.SelectProvider defaultValue="Cherry">
      <ak.Select aria-label="Fruit" {...popoverDisclosure.jsx()} />
      <FruitPopover unmountOnHide />
    </ak.SelectProvider>
  );
}

/** The app renders the popover only while the select is open. */
function ConditionalSelect() {
  const select = ak.useSelectStore({ defaultValue: "Cherry" });
  const mounted = ak.useStoreState(select, "mounted");
  return (
    <ak.SelectProvider store={select}>
      <ak.Select aria-label="Dessert" {...popoverDisclosure.jsx()} />
      {mounted && <FruitPopover />}
    </ak.SelectProvider>
  );
}

export default function Example() {
  return (
    <div className="flex gap-4">
      <UnmountOnHideSelect />
      <ConditionalSelect />
    </div>
  );
}
