import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { omit } from "solid-js";
import { useGroupLabel } from "../group/group-label.tsx";
import type { GroupLabelOptions } from "../group/group-label.tsx";
import type { RadioStore } from "./radio-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useRadioGroupLabel<T extends ValidComponent = TagName>(
  props?: RadioGroupLabelProps<T>,
): Props<T>;
export function useRadioGroupLabel(props: RadioGroupLabelProps = {}) {
  return useGroupLabel<TagName>(omit(props, "store"));
}

/** Renders a label for a radio group. */
export function RadioGroupLabel<T extends ValidComponent = TagName>(
  props: RadioGroupLabelProps<T>,
) {
  return createInstance(
    TagName,
    useRadioGroupLabel(props as RadioGroupLabelProps),
  );
}

export interface RadioGroupLabelOptions<
  T extends ValidComponent = TagName,
> extends GroupLabelOptions<T> {
  store?: RadioStore;
}

export type RadioGroupLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  RadioGroupLabelOptions<T>
>;
