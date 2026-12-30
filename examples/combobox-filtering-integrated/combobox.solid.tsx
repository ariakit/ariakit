/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { clsx } from "clsx";
import { matchSorter } from "match-sorter";
import {
  createContext,
  createDeferred,
  createMemo,
  createRenderEffect,
  createSignal,
  omit,
  Show,
  useContext,
} from "solid-js";
import "./style.css";

const ComboboxContext = createContext<{
  matches: () => string[];
  setList: (update: (items: string[]) => string[]) => void;
}>();

export interface ComboboxProps extends Omit<Ariakit.ComboboxProps, "onChange"> {
  value?: Ariakit.ComboboxProviderProps["inputValue"];
  onChange?: Ariakit.ComboboxProviderProps["setInputValue"];
  children?: JSX.Element;
}

export function Combobox(props: ComboboxProps) {
  const [list, setList] = createSignal<string[]>([], { ownedWrite: true });

  const combobox = Ariakit.createComboboxStore({
    get inputValue() {
      return props.value;
    },
    get setInputValue() {
      return props.onChange;
    },
  });
  const searchValue = Ariakit.useStoreState(combobox, "inputValue");
  const deferredValue = createDeferred(searchValue);
  const matches = createMemo(() => matchSorter(list(), deferredValue()));
  const contextValue = { matches, setList };
  return (
    <>
      <Ariakit.Combobox
        store={combobox}
        {...omit(props, "value", "onChange", "children")}
        class={clsx("combobox", props.class)}
      />
      <Ariakit.ComboboxPopover
        store={combobox}
        gutter={8}
        portal
        sameWidth
        unmountOnHide
        class="popover"
      >
        <ComboboxContext value={contextValue}>{props.children}</ComboboxContext>
      </Ariakit.ComboboxPopover>
    </>
  );
}

export interface ComboboxItemProps extends Ariakit.ComboboxItemProps {}

export function ComboboxItem(props: ComboboxItemProps) {
  const context = useContext(ComboboxContext);
  createRenderEffect(
    () => props.value,
    (value) => {
      if (!context || value == null) return;
      context.setList((list) => [...list, value]);
      return () =>
        context.setList((list) => list.filter((item) => item !== value));
    },
  );
  const match = () =>
    props.value != null && context?.matches().includes(props.value);
  return (
    <Show when={match()}>
      <Ariakit.ComboboxItem
        focusOnHover
        blurOnHoverEnd={false}
        {...props}
        class={clsx("combobox-item", props.class)}
      />
    </Show>
  );
}

export interface ComboboxEmptyProps extends Ariakit.RoleProps {}

export function ComboboxEmpty(props: ComboboxEmptyProps) {
  const context = useContext(ComboboxContext);
  return (
    <Show when={!context?.matches().length}>
      <Ariakit.Role {...props} class={clsx("no-results", props.class)} />
    </Show>
  );
}
