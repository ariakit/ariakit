import * as Ariakit from "@ariakit/solid";
import { lazy, Loading } from "solid-js";

const LazyPopover = lazy(() => import("./lazy-popover.solid.tsx"));

export default function Example() {
  const store = Ariakit.createPopoverStore();
  const open = Ariakit.useStoreState(store, "open");
  return (
    <Ariakit.PopoverProvider store={store}>
      <Ariakit.PopoverDisclosure>Accept invite</Ariakit.PopoverDisclosure>
      <Loading fallback="Loading invitation">
        {open() && <LazyPopover />}
      </Loading>
    </Ariakit.PopoverProvider>
  );
}
