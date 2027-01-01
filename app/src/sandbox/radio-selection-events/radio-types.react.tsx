import { RadioProvider, useRadioStore } from "@ariakit/react";
import type { Dispatch, SetStateAction } from "react";

type State<T> = [T, Dispatch<SetStateAction<T>>];
type Fruit = "apple" | "orange";

declare const text: State<string>;
declare const number: State<number>;
declare const literal: State<Fruit>;
declare const nullableText: State<string | null>;
declare const nullableLiteral: State<Fruit | null>;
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
