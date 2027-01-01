import { RadioProvider, useRadioStore } from "@ariakit/react";
import type { RadioProviderProps, RadioStoreState } from "@ariakit/react";
import type { ComponentProps, Dispatch, SetStateAction } from "react";
import { expectTypeOf } from "vitest";

type State<T> = [T, Dispatch<SetStateAction<T>>];
type Fruit = "apple" | "orange";

declare const text: State<string>;
declare const number: State<number>;
declare const literal: State<Fruit>;
declare const nullableText: State<string | null>;
declare const nullableLiteral: State<Fruit | null>;
declare const saved: "apple" | null;
<RadioProvider value={text[0]} setValue={text[1]} />;
<RadioProvider value={number[0]} setValue={number[1]} />;
<RadioProvider value={literal[0]} setValue={literal[1]} />;
<RadioProvider value={nullableText[0]} setValue={nullableText[1]} />;
<RadioProvider value={nullableLiteral[0]} setValue={nullableLiteral[1]} />;
<RadioProvider defaultValue={literal[0]} setValue={literal[1]} />;

export function useRadioSetters() {
  useRadioStore({ value: text[0], setValue: text[1] });
  useRadioStore({ value: literal[0], setValue: literal[1] });
  useRadioStore({ value: nullableText[0], setValue: nullableText[1] });
  useRadioStore({ defaultValue: literal[0], setValue: literal[1] });
}

// @ts-expect-error The group can receive a string, but the setter takes numbers.
<RadioProvider value={text[0]} setValue={number[1]} />;

<RadioProvider
  value={literal[0]}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<Fruit>();
  }}
/>;
<RadioProvider
  value={nullableText[0]}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string | null>();
  }}
/>;

// One literal is only the initial value, so the next value can be any string.
<RadioProvider
  defaultValue="apple"
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string>();
  }}
/>;
<RadioProvider
  defaultValue={saved}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string | null>();
  }}
/>;

// Without a value, or with only `null`, the next value can be any value.
<RadioProvider
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<RadioStoreState["value"]>();
  }}
/>;
<RadioProvider
  defaultValue={null}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<RadioStoreState["value"]>();
  }}
/>;

// Wrappers can use the props without a type argument.
export function CustomRadioProvider(props: RadioProviderProps) {
  return <RadioProvider {...props} />;
}

export function InferredRadioProvider(
  props: ComponentProps<typeof RadioProvider>,
) {
  return <RadioProvider {...props} />;
}

export function GenericRadioProvider<T extends string>(
  props: RadioProviderProps<T>,
) {
  return <RadioProvider {...props} />;
}

interface CustomRadiosProps<T extends string> {
  value: T;
  onChange: (value: RadioStoreState["value"]) => void;
}

// The callback of a generic component can have the type of the store state.
export function CustomRadios<T extends string>({
  value,
  onChange,
}: CustomRadiosProps<T>) {
  return <RadioProvider value={value} setValue={onChange} />;
}
