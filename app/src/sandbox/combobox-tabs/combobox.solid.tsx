/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import { cx } from "clava";
import { omit } from "solid-js";
import { ArrowIcon, ReturnIcon } from "./icons.solid.tsx";

export interface ComboboxProviderProps extends Ariakit.ComboboxProviderProps {
  tabId?: Ariakit.TabProviderProps["selectedId"];
  setTabId?: (id: string) => void;
  defaultTabId?: Ariakit.TabProviderProps["defaultSelectedId"];
  onSearch?: Ariakit.ComboboxProviderProps["setInputValue"];
  onTabChange?: (id: string) => void;
}

export function ComboboxProvider(props: ComboboxProviderProps) {
  const rest = omit(
    props,
    "tabId",
    "setTabId",
    "defaultTabId",
    "onSearch",
    "onTabChange",
    "children",
  );

  return (
    <Ariakit.ComboboxProvider
      {...rest}
      setInputValue={(value) => {
        (props.setInputValue ?? props.setValue)?.(value);
        props.onSearch?.(value);
      }}
    >
      <Ariakit.TabProvider
        selectedId={props.tabId}
        defaultSelectedId={props.defaultTabId}
        setSelectedId={(id) => {
          if (!id) return;
          props.setTabId?.(id);
          props.onTabChange?.(id);
        }}
      >
        {props.children}
      </Ariakit.TabProvider>
    </Ariakit.ComboboxProvider>
  );
}

export interface ComboboxProps extends Ariakit.ComboboxProps {}

export function Combobox(props: ComboboxProps) {
  return (
    <div class="combobox-wrapper">
      <Ariakit.Combobox
        autoSelect
        {...props}
        class={cx("combobox", props.class)}
      />
      <div class="combobox-buttons">
        <Ariakit.ComboboxCancel
          hideWhenEmpty
          class="button secondary combobox-cancel"
        />
        <Ariakit.ComboboxDisclosure class="button flat combobox-disclosure" />
      </div>
    </div>
  );
}

export interface ComboboxPopoverProps extends Ariakit.ComboboxPopoverProps {}

export function ComboboxPopover(props: ComboboxPopoverProps) {
  const combobox = Ariakit.useComboboxContext();
  const isInputActive = Ariakit.useStoreState(
    combobox,
    (state) => state?.activeId === null,
  );
  const mounted = Ariakit.useStoreState(combobox, "mounted");

  return (
    <Ariakit.ComboboxPopover
      // By rendering the combobox as a modal, we prevent users from
      // unintentionally closing the popover when they hit Tab before
      // understanding that they should use arrow keys.
      modal
      gutter={4}
      shift={-4}
      unmountOnHide
      hidden={!mounted()}
      {...props}
      class={cx("popover", props.class)}
    >
      {mounted() && props.children}
      <div class="popover-footer">
        <div class="shortcut">
          <kbd class="kbd">
            <Ariakit.VisuallyHidden>Up Arrow</Ariakit.VisuallyHidden>
            <ArrowIcon direction="up" />
          </kbd>
          <kbd class="kbd">
            <Ariakit.VisuallyHidden>Down Arrow</Ariakit.VisuallyHidden>
            <ArrowIcon direction="down" />
          </kbd>
          to navigate
        </div>
        {!isInputActive() && (
          <div class="shortcut">
            <kbd class="kbd">
              <Ariakit.VisuallyHidden>Left Arrow</Ariakit.VisuallyHidden>
              <ArrowIcon direction="left" />
            </kbd>
            <kbd class="kbd">
              <Ariakit.VisuallyHidden>Right Arrow</Ariakit.VisuallyHidden>
              <ArrowIcon direction="right" />
            </kbd>
            to switch tabs
          </div>
        )}
        {!isInputActive() && (
          <div class="shortcut">
            <kbd class="kbd">
              <Ariakit.VisuallyHidden>Enter</Ariakit.VisuallyHidden>
              <ReturnIcon />
            </kbd>
            to select
          </div>
        )}
      </div>
    </Ariakit.ComboboxPopover>
  );
}

export interface ComboboxTabListProps extends Ariakit.TabListProps {}

export function ComboboxTabList(props: ComboboxTabListProps) {
  return <Ariakit.TabList {...props} class={cx("tab-list", props.class)} />;
}

export interface ComboboxTabProps extends Ariakit.TabProps {}

export function ComboboxTab(props: ComboboxTabProps) {
  return (
    <Ariakit.Tab
      accessibleWhenDisabled={false}
      {...props}
      class={cx("tab", props.class)}
    />
  );
}

export interface ComboboxPanelProps extends Ariakit.TabPanelProps {}

export function ComboboxPanel(props: ComboboxPanelProps) {
  const tab = Ariakit.useTabContext();
  // We assume a single tab panel is being displayed with the `tabId` and
  // `children` props varying based on the active tab. If a `tabId` prop isn't
  // supplied, we can deduce it from the selected tab.
  const tabId = Ariakit.useStoreState(
    tab,
    (state) => props.tabId ?? state?.selectedId,
  );

  return (
    <Ariakit.TabPanel
      tabId={tabId()}
      {...props}
      class={cx("tab-panel", props.class)}
    >
      <Ariakit.ComboboxList class="listbox">
        {props.children}
      </Ariakit.ComboboxList>
    </Ariakit.TabPanel>
  );
}

export interface ComboboxItemProps extends Ariakit.ComboboxItemProps<"a"> {}

export function ComboboxItem(props: ComboboxItemProps) {
  return (
    <Ariakit.ComboboxItem<"a">
      focusOnHover
      blurOnHoverEnd={false}
      {...props}
      class={cx("combobox-item", props.class)}
    />
  );
}
