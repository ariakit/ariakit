import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createUniqueId,
  merge,
  omit,
  useContext,
} from "solid-js";
import { useHeading } from "../heading/heading.tsx";
import type { HeadingOptions } from "../heading/heading.tsx";
import { DialogHeadingContext } from "./dialog-context.tsx";
import type { DialogStore } from "./dialog-store.ts";

const TagName = "h1";
type TagName = typeof TagName;

/** Links the heading to its enclosing dialog through aria-labelledby. */
export function useDialogHeading<T extends ValidComponent = TagName>(
  props?: DialogHeadingProps<T>,
): Props<T>;
export function useDialogHeading(props: DialogHeadingProps = {}) {
  const register = useContext(DialogHeadingContext);
  const fallback = createUniqueId();
  const id = () => props.id || fallback;
  if (register) {
    createRenderEffect(id, register);
  }

  return useHeading(
    merge(omit(props, "store"), {
      get id() {
        return id();
      },
    }),
  );
}

/** Renders the heading of a dialog. */
export function DialogHeading<T extends ValidComponent = TagName>(
  props: DialogHeadingProps<T>,
) {
  return createInstance(TagName, useDialogHeading(props as DialogHeadingProps));
}

export interface DialogHeadingOptions<
  T extends ValidComponent = TagName,
> extends HeadingOptions<T> {
  /** The enclosing dialog supplies the association through context. */
  store?: DialogStore;
}

export type DialogHeadingProps<T extends ValidComponent = TagName> = Props<
  T,
  DialogHeadingOptions<T>
>;
