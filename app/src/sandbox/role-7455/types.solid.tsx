import type { elements } from "@ariakit/components/role/role";
import type { Role } from "@ariakit/solid";
import type { ComponentProps } from "@solidjs/web";
import { expectTypeOf } from "vitest";

type Tag = (typeof elements)[number];
type NativeProps = { [K in Tag]: ComponentProps<K> };
type HelperProps = {
  [K in Tag]: ComponentProps<(typeof Role)[K]>;
};

expectTypeOf<HelperProps>().toExtend<NativeProps>();
expectTypeOf<NativeProps>().toExtend<HelperProps>();
expectTypeOf<keyof typeof Role>().extract<Tag>().toEqualTypeOf<Tag>();
