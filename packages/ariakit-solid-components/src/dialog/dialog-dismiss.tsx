import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import type { ButtonOptions } from "../button/button.tsx";
import { useButton } from "../button/button.tsx";
import { useDialogScopedContext } from "./dialog-context.tsx";
import type { DialogStore } from "./dialog-store.ts";

const TagName = "button";
type TagName = typeof TagName;

function DismissIcon() {
  return (
    <svg
      aria-label="Dismiss popup"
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
      <line x1="4" y1="4" x2="12" y2="12" />
      <line x1="4" y1="12" x2="12" y2="4" />
    </svg>
  );
}

/** Returns button props that close the nearest dialog. */
export function useDialogDismiss<T extends ValidComponent = TagName>(
  props?: DialogDismissProps<T>,
): Props<T>;
export function useDialogDismiss(props: DialogDismissProps = {}) {
  const context = useDialogScopedContext();

  const onClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    (props.store ?? context)?.hide();
  };

  return useButton(
    merge(omit(props, "store"), {
      get "data-dialog-dismiss"() {
        return props["data-dialog-dismiss"] ?? "";
      },
      get children() {
        return props.children ?? <DismissIcon />;
      },
      onClick,
    }),
  );
}

/** Renders a dismiss button with a default accessible icon. */
export function DialogDismiss<T extends ValidComponent = TagName>(
  props: DialogDismissProps<T>,
) {
  return createInstance(TagName, useDialogDismiss(props as DialogDismissProps));
}

export interface DialogDismissOptions<
  T extends ValidComponent = TagName,
> extends ButtonOptions<T> {
  /** Defaults to the enclosing dialog's store. */
  store?: DialogStore;
}

export type DialogDismissProps<T extends ValidComponent = TagName> = Props<
  T,
  DialogDismissOptions<T>
>;
