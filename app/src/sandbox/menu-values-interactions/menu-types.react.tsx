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
<MenuProvider values={radio[0]} setValues={(values) => radio[1](values)} />;
<MenuProvider
  values={checkbox[0]}
  setValues={(values) => checkbox[1](values)}
/>;
<MenuProvider values={boolean[0]} setValues={(values) => boolean[1](values)} />;
<MenuProvider values={number[0]} setValues={(values) => number[1](values)} />;
<MenuProvider values={literal[0]} setValues={(values) => literal[1](values)} />;
<MenuProvider values={record[0]} setValues={(values) => record[1](values)} />;
<MenuProvider
  defaultValues={literal[0]}
  setValues={(values) => literal[1](values)}
/>;

export function useControlledMenu() {
  const menu = useMenuStore({
    values: literal[0],
    setValues: (values) => literal[1](values),
  });
  expectTypeOf(menu.getState().values).toEqualTypeOf<{ density: Density }>();
}

export function useUncontrolledMenu() {
  const menu = useMenuStore({
    defaultValues: literal[0],
    setValues: (values) => literal[1](values),
  });
  expectTypeOf(menu.getState().values).toEqualTypeOf<{ density: Density }>();
}
