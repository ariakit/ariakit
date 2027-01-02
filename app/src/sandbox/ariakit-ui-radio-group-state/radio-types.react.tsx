/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { RadioStoreState } from "@ariakit/react";
import type {
  RadioGroupProps,
  RadioProviderProps,
} from "@ariakit/ui/components/radio.ariakit.react";
import {
  RadioGroup,
  RadioProvider,
} from "@ariakit/ui/components/radio.ariakit.react";
import type { ComponentProps, Dispatch, SetStateAction } from "react";
import { expectTypeOf } from "vitest";

type State<T> = [T, Dispatch<SetStateAction<T>>];
type View = "list" | "grid";

declare const text: State<string>;
declare const number: State<number>;
declare const literal: State<View>;
declare const nullableText: State<string | null>;
declare const nullableLiteral: State<View | null>;

<RadioProvider value={text[0]} setValue={text[1]} />;
<RadioProvider value={literal[0]} setValue={literal[1]} />;
<RadioProvider value={nullableText[0]} setValue={nullableText[1]} />;
<RadioProvider value={nullableLiteral[0]} setValue={nullableLiteral[1]} />;
<RadioProvider defaultValue={literal[0]} setValue={literal[1]} />;

<RadioGroup value={text[0]} setValue={text[1]} />;
<RadioGroup value={literal[0]} setValue={literal[1]} />;
<RadioGroup value={nullableText[0]} setValue={nullableText[1]} />;
<RadioGroup value={nullableLiteral[0]} setValue={nullableLiteral[1]} />;
<RadioGroup defaultValue={literal[0]} setValue={literal[1]} />;

// @ts-expect-error The group can receive a string, but the setter takes numbers.
<RadioProvider value={text[0]} setValue={number[1]} />;
// @ts-expect-error The group can receive a string, but the setter takes numbers.
<RadioGroup value={text[0]} setValue={number[1]} />;

<RadioProvider
  value={text[0]}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string>();
  }}
/>;
<RadioProvider
  value={literal[0]}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<View>();
  }}
/>;
<RadioProvider
  value={nullableText[0]}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string | null>();
  }}
/>;

<RadioGroup
  value={text[0]}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string>();
  }}
/>;
<RadioGroup
  value={literal[0]}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<View>();
  }}
/>;
<RadioGroup
  value={nullableText[0]}
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string | null>();
  }}
/>;

// One literal is only the initial value, so the next value can be any string.
<RadioGroup
  defaultValue="list"
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<string>();
  }}
/>;

// Without a value, the next value can be any value.
<RadioGroup
  setValue={(value) => {
    expectTypeOf(value).toEqualTypeOf<RadioStoreState["value"]>();
  }}
/>;

// Wrappers can use the props without a type argument.
export function CustomRadioProvider(props: RadioProviderProps) {
  return <RadioProvider {...props} />;
}

export function CustomRadioGroup(props: RadioGroupProps) {
  return <RadioGroup {...props} />;
}

export function InferredRadioGroup(props: ComponentProps<typeof RadioGroup>) {
  return <RadioGroup {...props} />;
}

export function GenericRadioProvider<T extends string>(
  props: RadioProviderProps<T>,
) {
  return <RadioProvider {...props} />;
}

export function GenericRadioGroup<T extends string>(props: RadioGroupProps<T>) {
  return <RadioGroup {...props} />;
}
