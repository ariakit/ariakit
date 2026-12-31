/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import type { JSX, ComponentProps } from "@solidjs/web";
import { cx } from "clava";
import {
  createContext,
  useContext,
  omit,
  createUniqueId,
  Show,
} from "solid-js";
import { ArrowIcon, ReturnIcon } from "./icons.solid.tsx";

const CommandMenuGridColsContext = createContext(0);
const CommandMenuGroupContext = createContext<string | null>(null);

export interface CommandMenuProps extends Ariakit.DialogProps {
  open?: Ariakit.DialogStoreProps["open"];
  setOpen?: Ariakit.DialogStoreProps["setOpen"];
  tab?: Ariakit.TabProviderProps["selectedId"];
  setTab?: (id: string) => void;
  defaultTab?: Ariakit.TabProviderProps["defaultSelectedId"];
  onTabChange?: (id: string) => void;
  onSearch?: Ariakit.ComboboxProviderProps["setInputValue"];
}

export function CommandMenu(props: CommandMenuProps) {
  const rest = omit(
    props,
    "open",
    "setOpen",
    "tab",
    "setTab",
    "defaultTab",
    "onTabChange",
    "onSearch",
    "children",
  );

  const dialog = Ariakit.createDialogStore({
    get open() {
      return props.open;
    },
    get setOpen() {
      return props.setOpen;
    },
  });

  return (
    <Ariakit.Dialog
      unmountOnHide
      backdrop={(attrs) => (
        <div {...attrs} class="ak-backdrop ak-backdrop-enter" />
      )}
      {...rest}
      store={dialog}
      class={cx(
        "ak-modal ak-popup ak-popup-enter ak-elevation-2 fixed inset-x-4 top-12 z-50 mx-auto flex flex-col overflow-clip max-sm:h-auto sm:max-h-[480px] sm:w-[640px] sm:[--inset-block:72px]",
        props.class,
      )}
    >
      <Ariakit.ComboboxProvider
        disclosure={dialog}
        focusLoop={false}
        focusShift
        focusWrap="horizontal"
        resetValueOnHide
        setInputValue={props.onSearch}
      >
        <Ariakit.TabProvider
          selectedId={props.tab}
          defaultSelectedId={props.defaultTab}
          setSelectedId={(id) => {
            if (!id) return;
            props.setTab?.(id);
            props.onTabChange?.(id);
          }}
        >
          {props.children}
        </Ariakit.TabProvider>
      </Ariakit.ComboboxProvider>
    </Ariakit.Dialog>
  );
}

export interface CommandMenuInputProps extends Ariakit.ComboboxProps {}

export function CommandMenuInput(props: CommandMenuInputProps) {
  const tab = Ariakit.useTabContext();

  return (
    <div class="ak-popup-cover grid flex-none grid-cols-[auto_max-content] items-center border-[--border] border-b p-0 pe-[7px] sm:pe-[11px]">
      <Ariakit.Combobox
        autoSelect="always"
        {...props}
        class={cx(
          "ak-input ak-rounded-item bg-transparent p-3 py-[14px] text-[17px] outline-none [box-shadow:none]",
          props.class,
        )}
        onKeyDown={(event) => {
          const handler = props.onKeyDown;
          if (typeof handler === "function") {
            handler(event);
          } else if (handler) {
            handler[0](handler[1], event);
          }
          if (event.defaultPrevented) return;
          if (event.key !== "Tab") return;

          const activeId = tab?.getState().selectedId;
          // Ensure the selected tab is recognized as the active (focused) tab
          // before switching to the next or previous tab. This is because the
          // actual focus might be on an option or another tab when using manual
          // activation. It also disables the focus loop, allowing users to exit
          // the tab list when they reach the end. Passing options to the `next`
          // or `previous` functions only affects that specific call and doesn't
          // change the tab state.
          const options = { activeId, focusLoop: false };
          const nextId = event.shiftKey
            ? tab?.previous(options)
            : tab?.next(options);
          if (!nextId) return;

          event.preventDefault();
          tab?.select(nextId);
        }}
      />
      <Ariakit.DialogDismiss class="ak-focusable ak-clickable ak-rounded-item ak-button ak-button-small ak-button-secondary [--border:inherit]">
        Esc
      </Ariakit.DialogDismiss>
    </div>
  );
}

export interface CommandMenuTabListProps extends Ariakit.TabListProps {}

export function CommandMenuTabList(props: CommandMenuTabListProps) {
  return (
    <Ariakit.TabList
      {...props}
      class={cx("ak-tab-list ak-popup-cover flex gap-2 p-2 pt-3", props.class)}
    />
  );
}

export interface CommandMenuTabProps extends Ariakit.TabProps<"div"> {}

export function CommandMenuTab(props: CommandMenuTabProps) {
  // Automatically sets the `rowId` prop if the tab is part of a multi-column
  // grid layout. This ensures the tab is recognized within the grid when
  // navigating with arrow keys.
  const combobox = Ariakit.useComboboxContext();
  const isGrid = Ariakit.useStoreState(
    combobox,
    (state) => !!state?.items.find((item) => !!item.rowId),
  );

  return (
    <Ariakit.Tab<"div">
      rowId={isGrid() ? "tabs" : undefined}
      accessibleWhenDisabled={false}
      {...props}
      render={props.render ?? ((attrs) => <div {...attrs} />)}
      class={cx("ak-tab-chip", props.class)}
    />
  );
}

export interface CommandMenuTabPanelProps extends Ariakit.TabPanelProps {}

export function CommandMenuTabPanel(props: CommandMenuTabPanelProps) {
  const tab = Ariakit.useTabContext();
  // We assume a single tab panel is being displayed with the `tabId` and
  // `children` props varying based on the active tab. If a `tabId` prop isn't
  // supplied, we can deduce it from the selected tab.
  const tabId = Ariakit.useStoreState(
    tab,
    (state) => props.tabId ?? state?.selectedId,
  );

  return (
    <Show when={tabId()} keyed>
      {(id) => (
        <Ariakit.TabPanel
          {...props}
          tabId={id}
          class={cx("ak-tab-panel ak-popup-cover flex flex-col", props.class)}
        />
      )}
    </Show>
  );
}

export interface CommandMenuListProps extends Ariakit.ComboboxListProps {
  empty?: boolean;
}

export function CommandMenuList(props: CommandMenuListProps) {
  const rest = omit(props, "empty");
  const combobox = Ariakit.useComboboxContext();
  const value = Ariakit.useStoreState(combobox, (state) => state?.value);

  return (
    <Ariakit.ComboboxList
      {...rest}
      class={cx("ak-popup-cover ak-popup-scroll", props.class)}
    >
      {!props.empty ? (
        props.children
      ) : (
        <div class="my-10 text-center">
          No pages found
          {!!value() && (
            <>
              {" "}
              for &quot;<strong>{value()}</strong>&quot;
            </>
          )}
        </div>
      )}
    </Ariakit.ComboboxList>
  );
}

export interface CommandMenuGroupProps extends Ariakit.ComboboxGroupProps {
  label?: JSX.Element;
}

export function CommandMenuGroup(props: CommandMenuGroupProps) {
  const rest = omit(props, "label");
  const defaultId = createUniqueId();
  const id = props.id || defaultId;

  return (
    <Ariakit.ComboboxGroup id={id} {...rest} class={cx("group", props.class)}>
      {props.label && (
        <Ariakit.ComboboxGroupLabel class="ak-popup-sticky-header ak-popup-cover border-none">
          {props.label}
        </Ariakit.ComboboxGroupLabel>
      )}
      <CommandMenuGroupContext value={id}>
        {props.children}
      </CommandMenuGroupContext>
    </Ariakit.ComboboxGroup>
  );
}

export interface CommandMenuGridProps extends ComponentProps<"div"> {
  cols?: number;
}

export function CommandMenuGrid(props: CommandMenuGridProps) {
  const rest = omit(props, "cols");

  return (
    <CommandMenuGridColsContext value={props.cols ?? 2}>
      <div
        {...rest}
        style={{ "--grid-cols": props.cols ?? 2 }}
        class={cx(
          "grid grid-cols-[repeat(var(--grid-cols),minmax(0,1fr))] ak-popup-cover",
          props.class,
        )}
      />
    </CommandMenuGridColsContext>
  );
}

export interface CommandMenuItemProps extends Ariakit.ComboboxItemProps<"a"> {
  index?: number;
}

function getRowId(cols: number, index?: number, prefix?: string | null) {
  if (cols === 1) return;
  if (index == null) return;
  const row = Math.ceil((index + 1) / cols);
  return prefix ? `${prefix}/${row}` : `${row}`;
}

export function CommandMenuItem(props: CommandMenuItemProps) {
  const rest = omit(props, "index");
  const cols = useContext(CommandMenuGridColsContext);
  const group = useContext(CommandMenuGroupContext);

  return (
    <Ariakit.ComboboxItem<"a">
      hideOnClick
      focusOnHover
      blurOnHoverEnd={false}
      rowId={getRowId(cols, props.index, group)}
      {...rest}
      class={cx("ak-option [--padding-block:0.5rem]", props.class)}
    />
  );
}

export interface CommandMenuFooterProps extends ComponentProps<"footer"> {}

export function CommandMenuFooter(props: CommandMenuFooterProps) {
  const combobox = Ariakit.useComboboxContext();
  const tab = Ariakit.useTabContext();
  const isGrid = Ariakit.useStoreState(combobox, (state) =>
    state?.items.find((item) => !!item.rowId),
  );
  const hasTabs = Ariakit.useStoreState(tab, (state) => !!state?.selectedId);

  return (
    <footer
      {...props}
      class={cx(
        props.class,
        "ak-popup-cover ak-popup-layer mt-auto flex flex-none gap-3 border-[--border] border-t p-2 text-sm whitespace-nowrap overflow-x-auto max-sm:hidden",
      )}
    >
      <div class="flex items-center gap-1">
        <kbd class="ak-kbd">
          <Ariakit.VisuallyHidden>Up Arrow</Ariakit.VisuallyHidden>
          <ArrowIcon direction="up" />
        </kbd>
        <kbd class="ak-kbd">
          <Ariakit.VisuallyHidden>Down Arrow</Ariakit.VisuallyHidden>
          <ArrowIcon direction="down" />
        </kbd>
        {isGrid() && (
          <>
            <kbd class="ak-kbd">
              <Ariakit.VisuallyHidden>Left Arrow</Ariakit.VisuallyHidden>
              <ArrowIcon direction="left" />
            </kbd>
            <kbd class="ak-kbd">
              <Ariakit.VisuallyHidden>Right Arrow</Ariakit.VisuallyHidden>
              <ArrowIcon direction="right" />
            </kbd>
          </>
        )}
        to navigate
      </div>
      {hasTabs() && (
        <div class="flex items-center gap-1">
          <kbd class="ak-kbd text-xs">Tab</kbd>
          to switch tabs
        </div>
      )}
      <div class="flex items-center gap-1">
        <kbd class="ak-kbd">
          <Ariakit.VisuallyHidden>Enter</Ariakit.VisuallyHidden>
          <ReturnIcon />
        </kbd>
        to select
      </div>
    </footer>
  );
}
