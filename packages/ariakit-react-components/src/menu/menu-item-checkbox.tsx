import { useStoreState } from "@ariakit/react-store";
import {
  useEvent,
  useInitialValue,
  createElement,
  createHook,
  forwardRef,
  memo,
} from "@ariakit/react-utils";
import type { Props } from "@ariakit/react-utils";
import { invariant } from "@ariakit/utils";
import type { ElementType } from "react";
import { useEffect } from "react";
import { getPrimitiveValue } from "../checkbox/__utils.ts";
import { useCheckboxStore } from "../checkbox/checkbox-store.ts";
import type { CheckboxOptions } from "../checkbox/checkbox.tsx";
import { useCheckbox } from "../checkbox/checkbox.tsx";
import { useMenuScopedContext } from "./menu-context.tsx";
import type { MenuItemOptions } from "./menu-item.tsx";
import { useMenuItem } from "./menu-item.tsx";
import type { MenuStore, MenuStoreValues } from "./menu-store.ts";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;
type ValueState = MenuStoreValues[string];

function getDefaultValue(value?: MenuItemCheckboxOptions["value"]): ValueState {
  return value == null ? false : [];
}

function isValueChecked(
  storeValue: ValueState | undefined,
  value?: MenuItemCheckboxOptions["value"],
) {
  if (value == null) return storeValue === true;
  const primitiveValue = getPrimitiveValue(value);
  if (!Array.isArray(storeValue)) return storeValue === primitiveValue;
  return storeValue.includes(primitiveValue);
}

function getValue(
  storeValue: ValueState,
  value?: MenuItemCheckboxOptions["value"],
  checked?: MenuItemCheckboxOptions["checked"],
) {
  if (value == null) {
    if (Array.isArray(storeValue)) return storeValue;
    return !!checked;
  }
  const primitiveValue = getPrimitiveValue(value);
  if (!Array.isArray(storeValue)) {
    if (checked) {
      return primitiveValue;
    }
    return storeValue === primitiveValue ? false : storeValue;
  }
  if (checked) {
    if (storeValue.includes(primitiveValue)) {
      return storeValue;
    }
    return [...storeValue, primitiveValue];
  }
  return storeValue.filter((v) => v !== primitiveValue);
}

/**
 * Returns props to create a `MenuItemCheckbox` component.
 * @see https://ariakit.com/components/menu
 * @example
 * ```jsx
 * const store = useMenuStore({ defaultValues: { apple: false } });
 * const props = useMenuItemCheckbox({ store, name: "apple" });
 * <MenuButton store={store}>Fruits</MenuButton>
 * <Menu store={store}>
 *   <Role {...props}>Apple</Role>
 * </Menu>
 * ```
 */
export const useMenuItemCheckbox = createHook<TagName, MenuItemCheckboxOptions>(
  function useMenuItemCheckbox({
    store,
    name,
    value,
    checked,
    defaultChecked: defaultCheckedProp,
    onChange: onChangeProp,
    hideOnClick = false,
    ...props
  }) {
    const context = useMenuScopedContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "MenuItemCheckbox must be wrapped in a MenuList or Menu component",
    );

    const defaultChecked = useInitialValue(defaultCheckedProp);

    // Sets defaultChecked in store
    useEffect(() => {
      store?.setValue(name, (prevValue = getDefaultValue(value)) => {
        if (!defaultChecked) return prevValue;
        return getValue(prevValue, value, true);
      });
    }, [store, name, value, defaultChecked]);

    // Sets checked in store
    useEffect(() => {
      if (checked === undefined) return;
      store?.setValue(name, (prevValue) => {
        return getValue(prevValue, value, checked);
      });
    }, [store, name, value, checked]);

    // Select the checked state instead of the value, so the other items of the
    // group don't render again when one of them changes.
    const isChecked = useStoreState(
      store,
      ["values"],
      (state) => checked ?? isValueChecked(state.values[name], value),
    );

    // The onChange prop can render the item before the value changes, such as
    // with flushSync. An event function reads the props of that render.
    const updateValue = useEvent((elementChecked: boolean) => {
      store?.setValue(name, (prevValue = getDefaultValue(value)) => {
        return getValue(prevValue, value, checked ?? elementChecked);
      });
    });

    // The menu store has the checked state. Without its own store, the checkbox
    // would use the store of a CheckboxProvider outside the menu.
    const checkboxStore = useCheckboxStore();

    props = {
      role: "menuitemcheckbox",
      ...props,
    };

    props = useCheckbox<TagName>({
      store: checkboxStore,
      name,
      value,
      checked: isChecked,
      onChange(event) {
        // Read the element first, because a render in the onChange prop resets
        // it to the current state.
        const elementChecked = event.currentTarget.checked;
        onChangeProp?.(event);
        if (event.defaultPrevented) return;
        updateValue(elementChecked);
      },
      ...props,
    });
    props = useMenuItem({ store, hideOnClick, ...props });

    return props;
  },
);

/**
 * Renders a [`menuitemcheckbox`](https://w3c.github.io/aria/#menuitemcheckbox)
 * element within a [`Menu`](https://ariakit.com/reference/menu) component. The
 * [`name`](https://ariakit.com/reference/menu-item-checkbox#name) prop must be
 * provided to identify the field in the
 * [`values`](https://ariakit.com/reference/menu-provider#values) state.
 *
 * A [`MenuItemCheck`](https://ariakit.com/reference/menu-item-check) can be
 * used to render a checkmark inside this component.
 * @see https://ariakit.com/components/menu
 * @example
 * The [`name`](https://ariakit.com/reference/menu-item-checkbox#name) prop can
 * refer to a single value in the state:
 * ```jsx {4-7}
 * <MenuProvider defaultValues={{ warnBeforeQuitting: true }}>
 *   <MenuButton>Chrome</MenuButton>
 *   <Menu>
 *     <MenuItemCheckbox name="warnBeforeQuitting">
 *       <MenuItemCheck />
 *       Warn Before Quitting
 *     </MenuItemCheckbox>
 *   </Menu>
 * </MenuProvider>
 * ```
 * @example
 * Or it can refer to an array of values, in which case the
 * [`value`](https://ariakit.com/reference/menu-item-checkbox#value) prop must
 * be provided:
 * ```jsx {4-9}
 * <MenuProvider defaultValues={{ watching: ["issues"] }}>
 *   <MenuButton>Watch</MenuButton>
 *   <Menu>
 *     <MenuItemCheckbox name="watching" value="issues">
 *       Issues
 *     </MenuItemCheckbox>
 *     <MenuItemCheckbox name="watching" value="pull-requests">
 *       Pull Requests
 *     </MenuItemCheckbox>
 *   </Menu>
 * </MenuProvider>
 * ```
 */
export const MenuItemCheckbox = memo(
  forwardRef(function MenuItemCheckbox(props: MenuItemCheckboxProps) {
    const htmlProps = useMenuItemCheckbox(props);
    return createElement(TagName, htmlProps);
  }),
);

export interface MenuItemCheckboxOptions<T extends ElementType = TagName>
  extends MenuItemOptions<T>, Omit<CheckboxOptions<T>, "store"> {
  /**
   * Object returned by the
   * [`useMenuStore`](https://ariakit.com/reference/use-menu-store) hook. If not
   * provided, the closest [`Menu`](https://ariakit.com/reference/menu) or
   * [`MenuProvider`](https://ariakit.com/reference/menu-provider) components'
   * context will be used.
   */
  store?: MenuStore;
  /**
   * The name of the field in the
   * [`values`](https://ariakit.com/reference/menu-provider#values) state.
   *
   * Live examples:
   * - [MenuItemCheckbox](https://ariakit.com/examples/menu-item-checkbox)
   */
  name: string;
  /**
   * The controlled checked state of the element. It will set the menu
   * [`values`](https://ariakit.com/reference/menu-provider#values) state if
   * provided.
   */
  checked?: boolean;
  /**
   * The default checked state of the element. It will set the default value in
   * the menu [`values`](https://ariakit.com/reference/menu-provider#values)
   * state if provided.
   */
  defaultChecked?: boolean;
  /**
   * @default false
   */
  hideOnClick?: MenuItemOptions<T>["hideOnClick"];
}

export type MenuItemCheckboxProps<T extends ElementType = TagName> = Props<
  T,
  MenuItemCheckboxOptions<T>
>;
