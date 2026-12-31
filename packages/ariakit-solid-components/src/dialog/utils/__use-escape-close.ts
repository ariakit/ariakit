import { isFalsyBooleanCallback } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import { onCleanup } from "solid-js";

export interface UseEscapeCloseParams {
  hideOnEscape: BooleanOrCallback<KeyboardEvent>;
  onClose?: (event: Event) => void;
  onEscapeClose: () => void;
}

/**
 * Run a composed popup's Escape action only after the close event succeeds. The
 * capture listener and bubble listener may run in separate microtasks.
 */
export function useEscapeClose(props: UseEscapeCloseParams) {
  let pending: ReturnType<typeof setTimeout> | undefined;

  const clear = () => {
    clearTimeout(pending);
    pending = undefined;
  };

  onCleanup(clear);

  return {
    hideOnEscape(event: KeyboardEvent) {
      if (isFalsyBooleanCallback(props.hideOnEscape, event)) return false;
      clear();
      pending = setTimeout(clear);
      return true;
    },
    onClose(event: Event) {
      const escaped = pending !== undefined;
      clear();
      props.onClose?.(event);
      if (escaped && !event.defaultPrevented) {
        props.onEscapeClose();
      }
    },
  };
}
