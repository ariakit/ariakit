import * as Ariakit from "@ariakit/solid";
import { cx } from "clava";
import { omit } from "solid-js";

export interface SelectProps extends Omit<
  Ariakit.ComboboxSelectProps,
  "value"
> {
  value?: string;
  setValue?: (value: string) => void;
  defaultValue?: string;
  onWidgetBlur?: () => void;
}

export function Select(props: SelectProps) {
  const rest = omit(
    props,
    "value",
    "setValue",
    "defaultValue",
    "children",
    "onWidgetBlur",
  );

  const select = Ariakit.createComboboxStore({
    get selectedValue() {
      return props.value;
    },
    get setSelectedValue() {
      return props.setValue;
    },
    get defaultSelectedValue() {
      return props.defaultValue;
    },
  });

  let portal: HTMLElement | null = null;

  // Only mark the field touched when focus leaves the whole widget.
  const onBlur = (event: FocusEvent) => {
    const next = event.relatedTarget;
    const { selectElement, popoverElement } = select.getState();
    if (
      next instanceof Node &&
      (portal?.contains(next) ||
        selectElement?.contains(next) ||
        popoverElement?.contains(next))
    )
      return;
    props.onWidgetBlur?.();
  };

  return (
    <>
      <Ariakit.ComboboxSelect
        {...rest}
        store={select}
        onBlur={onBlur}
        class={cx("button", props.class)}
      >
        <Ariakit.ComboboxSelectedValue fallback="Select an item" />
        <Ariakit.ComboboxSelectArrow />
      </Ariakit.ComboboxSelect>
      <Ariakit.ComboboxPopover
        store={select}
        modal
        sameWidth
        gutter={4}
        onFocusOut={onBlur}
        portalRef={(node) => {
          portal = node;
        }}
        class="popover"
      >
        {props.children}
      </Ariakit.ComboboxPopover>
    </>
  );
}

export function SelectItem(props: Ariakit.ComboboxItemProps) {
  return (
    <Ariakit.ComboboxItem {...props} class={cx("select-item", props.class)} />
  );
}
