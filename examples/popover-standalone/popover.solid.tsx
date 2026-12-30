import * as Ariakit from "@ariakit/solid";
import { omit } from "solid-js";

export {
  PopoverArrow,
  PopoverDescription,
  PopoverDismiss,
  PopoverHeading,
} from "@ariakit/solid";

export interface PopoverProps extends Ariakit.PopoverProps {
  placement?: Ariakit.PopoverStoreProps["placement"];
  anchorRef?: () => HTMLElement | null | undefined;
}

export function Popover(props: PopoverProps) {
  let fallbackRef: HTMLSpanElement | undefined;
  return (
    <Ariakit.PopoverProvider placement={props.placement}>
      <span
        ref={(node) => {
          fallbackRef = node;
        }}
        style={{ position: "fixed" }}
      />
      <Ariakit.Popover
        open
        portal
        unmountOnHide
        getAnchorRect={() => {
          const anchor = props.anchorRef
            ? props.anchorRef()
            : fallbackRef?.parentElement;
          return anchor?.getBoundingClientRect() ?? null;
        }}
        {...omit(props, "placement", "anchorRef")}
      />
    </Ariakit.PopoverProvider>
  );
}
