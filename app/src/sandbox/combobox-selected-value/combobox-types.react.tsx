import { ComboboxProvider, useComboboxStore } from "@ariakit/react";
import type { ComboboxProviderProps, ComboboxStoreState } from "@ariakit/react";
import type { Dispatch, SetStateAction } from "react";
import { expectTypeOf } from "vitest";

type State<T> = [T, Dispatch<SetStateAction<T>>];
type Fruit = "Apple" | "Banana";

declare const text: State<string>;
declare const literal: State<Fruit>;
declare const literals: State<Fruit[]>;
<ComboboxProvider selectedValue={text[0]} setSelectedValue={text[1]} />;
<ComboboxProvider
  selectedValue={literal[0]}
  setSelectedValue={(value: Fruit) => literal[1](value)}
/>;
<ComboboxProvider selectedValue={literals[0]} setSelectedValue={literals[1]} />;
<ComboboxProvider
  defaultSelectedValue={literal[0]}
  setSelectedValue={(value: Fruit) => literal[1](value)}
/>;
<ComboboxProvider
  selectedValue={literal[0]}
  setSelectedValue={(value: Fruit) => {
    expectTypeOf(value).toEqualTypeOf<Fruit>();
  }}
/>;

// One literal is only the initial value, so the next value can be any string.
<ComboboxProvider
  defaultSelectedValue="Apple"
  setSelectedValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string>();
  }}
/>;

export function useLiteralCombobox() {
  useComboboxStore({
    selectedValue: literal[0],
    setSelectedValue: (value: Fruit) => literal[1](value),
  });
  useComboboxStore({
    defaultSelectedValue: literal[0],
    setSelectedValue: (value: Fruit) => literal[1](value),
  });
}

// https://github.com/ariakit/ariakit/pull/5577
export function GenericCombobox<T extends string>(
  props: ComboboxProviderProps<T>,
) {
  return <ComboboxProvider {...props} />;
}

interface CustomComboboxProps<T extends string> {
  value: ComboboxStoreState<T>["selectedValue"];
  onChange: (value: ComboboxStoreState<T>["selectedValue"]) => void;
}

// The callback of a generic component can have the type of the store state.
export function CustomCombobox<T extends string>({
  value,
  onChange,
}: CustomComboboxProps<T>) {
  return (
    <ComboboxProvider<T> selectedValue={value} setSelectedValue={onChange} />
  );
}
