import * as Core from "@ariakit/components/radio/radio-store";
import { useStore, useStoreProps } from "@ariakit/react-store";
import type { Store } from "@ariakit/react-store";
import type { BivariantCallback, WidenSingleLiteral } from "@ariakit/utils";
import type {
  CompositeStoreFunctions,
  CompositeStoreOptions,
  CompositeStoreState,
} from "../composite/composite-store.ts";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";

type Value = Core.RadioStoreState["value"];

// A group can start with only `null`, which says nothing about the values that
// it receives later. For the same reason, `null` next to a single literal does
// not make it a union that lists the possible values.
type SetValueParam<T extends Value> = [T] extends [null]
  ? Value
  : WidenSingleLiteral<T, Exclude<T, null>>;

export function useRadioStoreProps<T extends Core.RadioStore>(
  store: T,
  update: () => void,
  props: RadioStoreProps,
) {
  store = useCompositeStoreProps(store, update, props);
  useStoreProps(store, props, "value", "setValue");
  return store;
}

/**
 * Creates a radio store to control the state of
 * [Radio](https://ariakit.com/components/radio) components.
 * @see https://ariakit.com/components/radio
 * @example
 * ```jsx
 * const radio = useRadioStore();
 *
 * <RadioGroup store={radio}>
 *   <Radio value="Apple" />
 *   <Radio value="Orange" />
 * </RadioGroup>
 * ```
 */
export function useRadioStore<T extends Value = Value>(
  props: RadioStoreProps<T> = {},
): RadioStore {
  props = useCompositeStoreOptions(props);
  const [store, update] = useStore(Core.createRadioStore, props);
  return useRadioStoreProps(store, update, props);
}

export interface RadioStoreState
  extends Core.RadioStoreState, CompositeStoreState {}

export interface RadioStoreFunctions
  extends Core.RadioStoreFunctions, CompositeStoreFunctions {}

export interface RadioStoreOptions<T extends Value = Value>
  extends
    Omit<Core.RadioStoreOptions, "value" | "defaultValue">,
    CompositeStoreOptions {
  /**
   * The value of the radio group.
   * @default null
   */
  value?: T;
  /**
   * The default value of the radio group.
   * @default null
   */
  defaultValue?: T;
  /**
   * Function that will be called when the
   * [`value`](https://ariakit.com/reference/radio-provider#value) state
   * changes.
   */
  setValue?: BivariantCallback<(value: SetValueParam<T>) => void>;
}

export interface RadioStoreProps<T extends Value = Value>
  extends
    RadioStoreOptions<T>,
    Omit<Core.RadioStoreProps, "value" | "defaultValue"> {}

export interface RadioStore
  extends RadioStoreFunctions, Store<Core.RadioStore> {}
