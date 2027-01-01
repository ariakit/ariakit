import { RadioProvider, useRadioStore } from "@ariakit/react";
import type { Dispatch, SetStateAction } from "react";

type State<T> = [T, Dispatch<SetStateAction<T>>];
type Fruit = "apple" | "orange";

declare const text: State<string>;
declare const number: State<number>;
declare const literal: State<Fruit>;
declare const nullableText: State<string | null>;
declare const nullableLiteral: State<Fruit | null>;
<RadioProvider
  value={text[0]}
  setValue={(value) => text[1](value as string)}
/>;
<RadioProvider
  value={number[0]}
  setValue={(value) => number[1](value as number)}
/>;
<RadioProvider
  value={literal[0]}
  setValue={(value) => literal[1](value as Fruit)}
/>;
<RadioProvider
  value={nullableText[0]}
  setValue={(value) => nullableText[1](value as string | null)}
/>;
<RadioProvider
  value={nullableLiteral[0]}
  setValue={(value) => nullableLiteral[1](value as Fruit | null)}
/>;
<RadioProvider
  defaultValue={literal[0]}
  setValue={(value) => literal[1](value as Fruit)}
/>;

export function useRadioSetters() {
  useRadioStore({
    value: text[0],
    setValue: (value) => text[1](value as string),
  });
  useRadioStore({
    value: literal[0],
    setValue: (value) => literal[1](value as Fruit),
  });
  useRadioStore({
    value: nullableText[0],
    setValue: (value) => nullableText[1](value as string | null),
  });
  useRadioStore({
    defaultValue: literal[0],
    setValue: (value) => literal[1](value as Fruit),
  });
}
