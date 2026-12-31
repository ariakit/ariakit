import * as Ariakit from "@ariakit/solid";
import { callEvent } from "@ariakit/solid-utils";
import { cx } from "clava";
import { createSignal, createUniqueId, omit } from "solid-js";
import { ArrowIcon, ReturnIcon } from "../combobox-tabs/icons.solid.tsx";

export interface ComboboxProviderProps extends Ariakit.ComboboxProviderProps {
  tabId?: Ariakit.TabProviderProps["selectedId"];
  setTabId?: (id: string) => void;
  defaultTabId?: Ariakit.TabProviderProps["defaultSelectedId"];
  onSearch?: Ariakit.ComboboxProviderProps["setValue"];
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

  const [activeId, setActiveId] =
    createSignal<ComboboxProviderProps["activeId"]>(null);

  return (
    <Ariakit.ComboboxProvider
      {...rest}
      activeId={activeId()}
      setActiveId={setActiveId}
      setValue={(value) => {
        props.setValue?.(value);
        props.onSearch?.(value);
      }}
    >
      <Ariakit.TabProvider
        includesBaseElement={false}
        activeId={activeId()}
        setActiveId={setActiveId}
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
        getAutoSelectId={(items) => {
          // By default, `autoSelect` will focus on the first enabled item when
          // the user types in the combobox input, which is always the tab.
          // We're tweaking this behavior so that the auto-selected item is
          // actually the first enabled item that isn't a tab.
          const firstEnabledNonTabItem = items.find((item) => {
            if (item.disabled) return false;
            return item.element?.getAttribute("role") !== "tab";
          });

          return firstEnabledNonTabItem?.id;
        }}
      />
      <div class="combobox-buttons">
        <Ariakit.ComboboxValue>
          {(value) =>
            value !== "" && (
              <Ariakit.ComboboxCancel class="button secondary combobox-cancel" />
            )
          }
        </Ariakit.ComboboxValue>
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
      // By default, the combobox popover is assigned the role of "listbox".
      // However, as we're rendering tabs within it, we need to modify the role
      // to "dialog". The listbox will be rendered as part of the tab panel.
      role="dialog"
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
  return (
    <Ariakit.TabList
      focusable={false}
      {...props}
      class={cx("tab-list", props.class)}
    />
  );
}

export interface ComboboxTabProps extends Ariakit.ComboboxItemProps {}

export function ComboboxTab(props: ComboboxTabProps) {
  const tab = Ariakit.useTabContext();
  const defaultId = createUniqueId();
  const id = () => props.id ?? defaultId;
  const selected = Ariakit.useStoreState(
    tab,
    (state) => state?.selectedId === id(),
  );

  return (
    <Ariakit.ComboboxItem
      id={id()}
      role="tab"
      // Only the selected tab should be registered as a combobox item. The
      // remaining tabs will continue to be registered as tabs, but they won't
      // be part of the combobox widget's focus order when using the up and down
      // arrow keys.
      shouldRegisterItem={selected()}
      {...omit(props, "disabled", "render")}
      class={cx("tab", props.class)}
      render={(itemProps) => (
        <Ariakit.Tab<"div">
          {...itemProps}
          render={props.render}
          accessibleWhenDisabled={false}
          // When a tab is selected and there are no results, we can't allow it
          // to be disabled. Users must still be able to focus on it and
          // navigate to other enabled tabs. However, we can safely disable tabs
          // that aren't selected.
          disabled={selected() ? false : props.disabled}
        />
      )}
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
      focusable={false}
      {...props}
      class={cx("tab-panel", props.class)}
    >
      <div role="listbox" class="listbox">
        {props.children}
      </div>
    </Ariakit.TabPanel>
  );
}

export interface ComboboxItemProps extends Ariakit.ComboboxItemProps<"a"> {}

export function ComboboxItem(props: ComboboxItemProps) {
  const tab = Ariakit.useTabContext();

  return (
    <Ariakit.ComboboxItem<"a">
      role="option"
      focusOnHover
      blurOnHoverEnd={false}
      {...props}
      class={cx("combobox-item", props.class)}
      // Custom onKeyDown handler enables users to switch between tabs using
      // arrow keys when a combobox item is active.
      onKeyDown={(event) => {
        callEvent(props.onKeyDown, event);
        if (event.defaultPrevented) return;
        if (!tab) return;

        const keyMap = {
          ArrowLeft: tab.previous,
          ArrowRight: tab.next,
          Home: tab.first,
          End: tab.last,
        };
        const action = keyMap[event.key as keyof typeof keyMap];
        if (!action) return;

        event.preventDefault();
        // Since we're syncing the activeId state of the tab and combobox, the
        // activeId of the tab will refer to the id of the combobox item, not
        // the selected tab. We must first set the selected tab as the active
        // id. This ensures that calling tab.previous() and tab.next() operates
        // correctly from the selected tab.
        tab.setActiveId(tab.getState().selectedId);
        tab.select(action());
      }}
    />
  );
}
