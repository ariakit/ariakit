import { CheckboxProvider, useCheckboxStore } from "@ariakit/react";
import type { CheckboxProviderProps, CheckboxStoreState } from "@ariakit/react";
import type { Dispatch, SetStateAction } from "react";
import { expectTypeOf } from "vitest";

type State<T> = [T, Dispatch<SetStateAction<T>>];
type Fruit = "Apple" | "Banana";

declare const text: State<string>;
declare const boolean: State<boolean>;
declare const literal: State<Fruit>;
declare const numericLiteral: State<1 | 2>;
declare const mixed: State<boolean | "mixed">;
declare const literals: State<Fruit[]>;
<CheckboxProvider value={text[0]} setValue={text[1]} />;
<CheckboxProvider value={boolean[0]} setValue={boolean[1]} />;
<CheckboxProvider
  value={literal[0]}
  setValue={(value: Fruit) => literal[1](value)}
/>;
<CheckboxProvider
  value={numericLiteral[0]}
  setValue={(value: 1 | 2) => numericLiteral[1](value)}
/>;
<CheckboxProvider
  value={mixed[0]}
  setValue={(value: boolean | "mixed") => mixed[1](value)}
/>;
<CheckboxProvider value={literals[0]} setValue={literals[1]} />;
<CheckboxProvider
  defaultValue={literal[0]}
  setValue={(value: Fruit) => literal[1](value)}
/>;
<CheckboxProvider
  value={literal[0]}
  setValue={(value: Fruit) => {
    expectTypeOf(value).toEqualTypeOf<Fruit>();
  }}
/>;

// One literal is only the initial value, so the next value can be any value of
// the same primitive type.
<CheckboxProvider
  defaultValue="Apple"
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string>();
  }}
/>;
<CheckboxProvider
  defaultValue={false}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<boolean>();
  }}
/>;
<CheckboxProvider
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<CheckboxStoreState["value"]>();
  }}
/>;

export function useLiteralCheckbox() {
  useCheckboxStore({
    value: literal[0],
    setValue: (value: Fruit) => literal[1](value),
  });
  useCheckboxStore({
    defaultValue: literal[0],
    setValue: (value: Fruit) => literal[1](value),
  });
}

// https://github.com/ariakit/ariakit/pull/5577
export function GenericCheckbox<T extends string | number>({
  value,
  setValue,
  defaultValue,
}: CheckboxProviderProps<T>) {
  return (
    <CheckboxProvider
      value={value}
      setValue={setValue}
      defaultValue={defaultValue}
    />
  );
}

interface CustomCheckboxProps<T extends string> {
  value: CheckboxStoreState<T>["value"];
  onChange: (value: CheckboxStoreState<T>["value"]) => void;
}

// The callback of a generic component can have the type of the store state.
export function CustomCheckbox<T extends string>({
  value,
  onChange,
}: CustomCheckboxProps<T>) {
  return <CheckboxProvider<T> value={value} setValue={onChange} />;
}
