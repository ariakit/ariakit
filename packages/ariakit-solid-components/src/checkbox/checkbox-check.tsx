import { createInstance } from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit, useContext } from "solid-js";
import { CheckboxCheckedContext } from "./checkbox-checked-context.tsx";
import type { CheckboxStore } from "./checkbox-store.ts";

const TagName = "span";
type TagName = typeof TagName;

function Checkmark() {
  return (
    <svg
      display="block"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width={1.5}
      viewBox="0 0 16 16"
      height="1em"
      width="1em"
    >
      <polyline points="4,8 7,12 12,4" />
    </svg>
  );
}

/** Returns live props for a checkbox's checkmark. */
export function useCheckboxCheck<T extends ValidComponent = TagName>(
  props?: CheckboxCheckProps<T>,
): Props<T>;
export function useCheckboxCheck(
  props: CheckboxCheckProps = {},
): Props<TagName> {
  const context = useContext(CheckboxCheckedContext);

  return merge(omit(props, "store", "checked", "children"), {
    get "aria-hidden"() {
      return props["aria-hidden"] ?? "true";
    },
    get children() {
      if (!(props.checked ?? context())) return null;
      return props.children || <Checkmark />;
    },
    get style(): CheckboxCheckProps["style"] {
      const style = props.style;
      if (typeof style === "string") {
        return `width:1em;height:1em;pointer-events:none;${style}`;
      }

      return {
        width: "1em",
        height: "1em",
        "pointer-events": "none",
        ...style,
      };
    },
  });
}

/**
 * Renders a checkmark or custom children when the nearest checkbox is checked.
 */
export function CheckboxCheck<T extends ValidComponent = TagName>(
  props: CheckboxCheckProps<T>,
) {
  return createInstance(TagName, useCheckboxCheck(props as CheckboxCheckProps));
}

export interface CheckboxCheckOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Accepted for composition. The check state comes from the checkbox. */
  store?: CheckboxStore;
  /** Overrides the nearest checkbox's checked state. */
  checked?: boolean;
}

export type CheckboxCheckProps<T extends ValidComponent = TagName> = Props<
  T,
  CheckboxCheckOptions<T>
>;
