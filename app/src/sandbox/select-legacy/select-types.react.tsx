import { SelectProvider, useSelectStore } from "@ariakit/react";
import type { SelectProviderProps, SelectStoreState } from "@ariakit/react";
import type { Dispatch, SetStateAction } from "react";
import { expectTypeOf } from "vitest";

type State<T> = [T, Dispatch<SetStateAction<T>>];
type Fruit = "Apple" | "Banana";

declare const text: State<string>;
declare const literal: State<Fruit>;
declare const literals: State<Fruit[]>;
<SelectProvider value={text[0]} setValue={text[1]} />;
<SelectProvider
  value={literal[0]}
  setValue={(value: Fruit) => literal[1](value)}
/>;
<SelectProvider value={literals[0]} setValue={literals[1]} />;
<SelectProvider
  defaultValue={literal[0]}
  setValue={(value: Fruit) => literal[1](value)}
/>;
<SelectProvider
  value={literal[0]}
  setValue={(value: Fruit) => {
    expectTypeOf(value).toEqualTypeOf<Fruit>();
  }}
/>;

// One literal is only the initial value, so the next value can be any string.
<SelectProvider
  defaultValue="Apple"
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string>();
  }}
/>;

export function useLiteralSelect() {
  useSelectStore({
    value: literal[0],
    setValue: (value: Fruit) => literal[1](value),
  });
  useSelectStore({
    defaultValue: literal[0],
    setValue: (value: Fruit) => literal[1](value),
  });
}

// https://github.com/ariakit/ariakit/pull/5577
export function GenericSelect<T extends string>(props: SelectProviderProps<T>) {
  return <SelectProvider {...props} />;
}

interface CustomSelectProps<T extends string> {
  value: SelectStoreState<T>["value"];
  onChange: (value: SelectStoreState<T>["value"]) => void;
}

// The callback of a generic component can have the type of the store state.
export function CustomSelect<T extends string>({
  value,
  onChange,
}: CustomSelectProps<T>) {
  return <SelectProvider<T> value={value} setValue={onChange} />;
}
