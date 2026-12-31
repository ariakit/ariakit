import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { createDialogComponent } from "../dialog/dialog.tsx";
import type { PopoverOptions } from "../popover/popover.tsx";
import { usePopover } from "../popover/popover.tsx";
import { useSelectProviderContext } from "./select-context.tsx";
import type { SelectListOptions } from "./select-list.tsx";
import { useSelectList } from "./select-list.tsx";

const TagName = "div";
type TagName = typeof TagName;

export function useSelectPopover<T extends ValidComponent = TagName>(
  props?: SelectPopoverProps<T>,
): Props<T>;
export function useSelectPopover(props: SelectPopoverProps = {}) {
  const context = useSelectProviderContext();
  const options = {
    get store() {
      return props.store ?? context;
    },
    get onClose() {
      return props.onClose;
    },
    get alwaysVisible() {
      return props.alwaysVisible;
    },
  };
  const list = useSelectList<TagName>(merge(props, options));

  return usePopover<TagName>(merge(omit(list, "onClose"), options));
}

const SelectPopoverImpl = createDialogComponent(
  (props: SelectPopoverProps) =>
    createInstance(TagName, useSelectPopover(props)),
  useSelectProviderContext,
);

/** Positions a select list relative to the trigger or custom anchor. */
export function SelectPopover<T extends ValidComponent = TagName>(
  props: SelectPopoverProps<T>,
) {
  return <SelectPopoverImpl {...(props as SelectPopoverProps)} />;
}

export interface SelectPopoverOptions<T extends ValidComponent = TagName>
  extends SelectListOptions<T>, Omit<PopoverOptions<T>, "store"> {}

export type SelectPopoverProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectPopoverOptions<T>
>;
