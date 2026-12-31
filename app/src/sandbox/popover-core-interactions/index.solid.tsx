import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

function ProviderPopover() {
  return (
    <Ariakit.PopoverProvider>
      <Ariakit.PopoverDisclosure>Accept invite</Ariakit.PopoverDisclosure>
      <Ariakit.Popover>
        <Ariakit.PopoverHeading>Team meeting</Ariakit.PopoverHeading>
        <Ariakit.Button>Accept</Ariakit.Button>
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}

function ControlledPopover() {
  const [open, setOpen] = createSignal(false);
  const store = Ariakit.createPopoverStore({
    get open() {
      return open();
    },
    setOpen,
  });

  return (
    <>
      <Ariakit.Button onClick={store.toggle}>Review invite</Ariakit.Button>
      <Ariakit.Popover store={store}>
        <Ariakit.PopoverHeading>Review meeting</Ariakit.PopoverHeading>
        <Ariakit.Button>Confirm</Ariakit.Button>
      </Ariakit.Popover>
    </>
  );
}

export default function Example() {
  return (
    <>
      <ProviderPopover />
      <ControlledPopover />
    </>
  );
}
