import { createInstance } from "@ariakit/solid-utils";
import type { Props, Options } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createUniqueId,
  merge,
  omit,
  useContext,
} from "solid-js";
import { DialogDescriptionContext } from "./dialog-context.tsx";
import type { DialogStore } from "./dialog-store.ts";

const TagName = "p";
type TagName = typeof TagName;

/** Links the description to its enclosing dialog through aria-describedby. */
export function useDialogDescription<T extends ValidComponent = TagName>(
  props?: DialogDescriptionProps<T>,
): Props<T>;
export function useDialogDescription(props: DialogDescriptionProps = {}) {
  const register = useContext(DialogDescriptionContext);
  const fallback = createUniqueId();
  const id = () => props.id || fallback;
  if (register) {
    createRenderEffect(id, register);
  }

  return merge(omit(props, "store"), {
    get id() {
      return id();
    },
  });
}

/** Renders the description of a dialog. */
export function DialogDescription<T extends ValidComponent = TagName>(
  props: DialogDescriptionProps<T>,
) {
  return createInstance(
    TagName,
    useDialogDescription(props as DialogDescriptionProps),
  );
}

export interface DialogDescriptionOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** The enclosing dialog supplies the association through context. */
  store?: DialogStore;
}

export type DialogDescriptionProps<T extends ValidComponent = TagName> = Props<
  T,
  DialogDescriptionOptions<T>
>;
