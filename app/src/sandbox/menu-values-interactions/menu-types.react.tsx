import { MenuProvider, useMenuStore } from "@ariakit/react";
import type { Dispatch, SetStateAction } from "react";
import { expectTypeOf } from "vitest";

type State<T> = [T, Dispatch<SetStateAction<T>>];
type Density = "compact" | "comfortable";

// https://github.com/ariakit/ariakit/issues/9357
declare const radio: State<{ density: string }>;
declare const checkbox: State<{ show: string[] }>;
declare const boolean: State<{ wrap: boolean }>;
declare const number: State<{ zoom: number }>;
declare const literal: State<{ density: Density }>;
declare const record: State<Record<string, string>>;
<MenuProvider values={radio[0]} setValues={radio[1]} />;
<MenuProvider values={checkbox[0]} setValues={checkbox[1]} />;
<MenuProvider values={boolean[0]} setValues={boolean[1]} />;
<MenuProvider values={number[0]} setValues={number[1]} />;
<MenuProvider values={literal[0]} setValues={literal[1]} />;
<MenuProvider values={record[0]} setValues={record[1]} />;
<MenuProvider defaultValues={literal[0]} setValues={literal[1]} />;
<MenuProvider
  values={literal[0]}
  setValues={(values) => {
    expectTypeOf(values).toEqualTypeOf<{ density: Density }>();
  }}
/>;

export function useControlledMenu() {
  const menu = useMenuStore({ values: literal[0], setValues: literal[1] });
  expectTypeOf(menu.getState().values).toEqualTypeOf<{ density: Density }>();
}

export function useUncontrolledMenu() {
  const menu = useMenuStore({
    defaultValues: literal[0],
    setValues: literal[1],
  });
  expectTypeOf(menu.getState().values).toEqualTypeOf<{ density: Density }>();
}
