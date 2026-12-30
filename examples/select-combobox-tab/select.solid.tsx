/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import type { JSX, ComponentProps } from "@solidjs/web";
import { clsx } from "clsx";
import { Show, omit } from "solid-js";

export interface SelectProps extends Ariakit.ComboboxSelectProps {
  icon?: JSX.Element;
  text?: JSX.Element;
  value?: Ariakit.ComboboxProviderProps<string>["selectedValue"];
  setValue?: Ariakit.ComboboxProviderProps<string>["setSelectedValue"];
  defaultValue?: Ariakit.ComboboxProviderProps<string>["defaultSelectedValue"];
  tab?: Ariakit.TabProviderProps["selectedId"];
  setTab?: Ariakit.TabProviderProps["setSelectedId"];
  defaultTab?: Ariakit.TabProviderProps["defaultSelectedId"];
  selectTabOnMove?: boolean;
  label?: string | Ariakit.ComboboxSelectLabelProps["render"];
  heading?: string | Ariakit.PopoverHeadingProps["render"];
  combobox?: Ariakit.ComboboxInputProps["render"];
  onSearch?: (value: string) => void;
}

export function Select(props: SelectProps) {
  const rest = omit(
    props,
    "children",
    "icon",
    "text",
    "value",
    "setValue",
    "defaultValue",
    "tab",
    "setTab",
    "defaultTab",
    "selectTabOnMove",
    "label",
    "heading",
    "combobox",
    "onSearch",
  );
  const searchable = () => !!props.combobox || !!props.onSearch;

  return (
    <Ariakit.ComboboxProvider
      virtualFocus={searchable()}
      selectedValue={props.value}
      setSelectedValue={props.setValue}
      defaultSelectedValue={props.defaultValue}
      resetValueOnHide={searchable()}
      setValue={props.onSearch}
    >
      {props.label && (
        <Ariakit.ComboboxSelectLabel
          render={typeof props.label === "string" ? undefined : props.label}
        >
          {typeof props.label === "string" ? props.label : undefined}
        </Ariakit.ComboboxSelectLabel>
      )}
      <Ariakit.ComboboxSelect
        {...rest}
        class={clsx("ak-button ak-button-default", props.class)}
      >
        {props.icon}
        <div class="truncate">
          {props.text || <Ariakit.ComboboxSelectedValue />}
        </div>
        <Ariakit.ComboboxSelectArrow />
      </Ariakit.ComboboxSelect>
      <Ariakit.ComboboxPopover
        gutter={5}
        shift={-4}
        autoFocusOnShow
        unmountOnHide
        class="ak-popup ak-popup-enter ak-elevation-1 ak-popover flex flex-col overflow-clip gap-px"
      >
        {(props.heading || searchable()) && (
          <div class="flex flex-col gap-2">
            {props.heading && (
              <div class="grid grid-cols-[auto_max-content] items-center gap-2 ps-[13px]">
                <Ariakit.ComboboxHeading
                  class="cursor-default font-medium opacity-80"
                  render={
                    typeof props.heading === "string"
                      ? undefined
                      : props.heading
                  }
                >
                  {typeof props.heading === "string"
                    ? props.heading
                    : undefined}
                </Ariakit.ComboboxHeading>
                <Ariakit.ComboboxDismiss class="ak-rounded-item ak-button ak-button-secondary ak-button-flat ak-button-icon ak-button-small opacity-70" />
              </div>
            )}
            {searchable() && (
              <Ariakit.ComboboxInput
                autoSelect
                render={props.combobox}
                class="ak-combobox h-10 w-full px-[13px]"
              />
            )}
          </div>
        )}
        <Ariakit.TabProvider
          selectedId={props.tab}
          setSelectedId={props.setTab}
          defaultSelectedId={props.defaultTab}
          selectOnMove={props.selectTabOnMove}
        >
          <div class="ak-popup-cover flex flex-col">{props.children}</div>
        </Ariakit.TabProvider>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export interface SelectTabListProps extends Ariakit.TabListProps {}

export function SelectTabList(props: SelectTabListProps) {
  return (
    <Ariakit.TabList
      {...props}
      class={clsx("ak-tab-list ak-tab-border ak-popup-cover", props.class)}
    />
  );
}

export interface SelectTabProps extends Ariakit.TabProps<"div"> {}

export function SelectTab(props: SelectTabProps) {
  return (
    <Ariakit.Tab<"div">
      {...props}
      render={props.render ?? ((html) => <div {...html} />)}
      class={clsx("ak-tab ak-tab-folder", props.class)}
    />
  );
}

export interface SelectTabPanelProps extends Ariakit.TabPanelProps {}

export function SelectTabPanel(props: SelectTabPanelProps) {
  const tab = Ariakit.useTabContext();
  const tabId = Ariakit.useStoreState(
    tab,
    (state) => props.tabId || state?.selectedId,
  );
  return (
    <Show keyed when={tabId()}>
      {(id) => (
        <Ariakit.TabPanel
          tabId={id}
          unmountOnHide
          {...props}
          class={clsx(
            "ak-tab-panel ak-popup-layer ak-popup-cover flex flex-col",
            props.class,
          )}
        />
      )}
    </Show>
  );
}

export interface SelectListProps extends Omit<
  Ariakit.ComboboxListProps,
  "store"
> {}

export function SelectList(props: SelectListProps) {
  return (
    <Ariakit.ComboboxList
      {...props}
      class={clsx("ak-popup-cover ak-popup-scroll outline-none", props.class)}
    />
  );
}

export interface SelectItemProps extends Ariakit.ComboboxItemProps {
  icon?: JSX.Element;
}

export function SelectItem(props: SelectItemProps) {
  const combobox = Ariakit.useComboboxContext();
  const selected = Ariakit.useStoreState(combobox, (state) => {
    const value = state?.selectedValue;
    return Array.isArray(value)
      ? value.includes(props.value)
      : value === props.value;
  });
  return (
    <Ariakit.ComboboxItem
      {...omit(props, "icon")}
      autoFocus={props.autoFocus ?? selected()}
      blurOnHoverEnd={false}
      class={clsx(
        "ak-option [--padding-block:0.5rem] sm:[--padding-block:0.25rem]",
        props.class,
      )}
    >
      {props.icon ?? <Ariakit.ComboboxItemCheck />}
      <div class="truncate">{props.children || props.value}</div>
    </Ariakit.ComboboxItem>
  );
}

export interface SelectSeparatorProps extends ComponentProps<"div"> {}

export function SelectSeparator(props: SelectSeparatorProps) {
  return (
    <div
      {...props}
      class={clsx(
        "ak-popup-cover my-[--padding] h-px bg-[--border] p-0",
        props.class,
      )}
    />
  );
}
