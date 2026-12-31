import { callEvent } from "@ariakit/solid-utils";
import {
  addGlobalEventListener,
  chain,
  contains,
  getWindow,
  isElement,
  isFalsyBooleanCallback,
  isNode,
} from "@ariakit/utils";
import type { JSX } from "@solidjs/web";
import { createRenderEffect } from "solid-js";
import { getKeyboardEventSource } from "../../composite/__keyboard-event-proxy.ts";
import type { DialogStore } from "../dialog-store.ts";
import type { DialogProps } from "../dialog.tsx";
import { isHiddenDismiss } from "./__is-hidden-dismiss.ts";
import { hasDialogAbove } from "./__open-dialogs.ts";
import { isElementMarked } from "./mark-tree-outside.ts";

// Closing a popup can remove its marks before an ancestor receives the event.
const handled = new WeakSet<Event>();

export function useDialogEscape(
  store: DialogStore,
  ref: { current: HTMLElement | null },
  props: DialogProps,
) {
  const accepted = new WeakMap<KeyboardEvent, boolean>();
  const decisions = new WeakMap<Event, boolean>();

  const hide = (event: KeyboardEvent) => {
    const prevented = accepted.get(event);
    const source = getKeyboardEventSource(event);
    if (prevented == null) return;
    if (handled.has(source)) return;

    accepted.delete(event);
    if (event.defaultPrevented && !prevented) return;

    handled.add(source);
    store.hide();
    event.stopPropagation();
  };

  const accept = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if (!event.bubbles) return;
    if (event.defaultPrevented) return;

    const source = getKeyboardEventSource(event);
    if (!decisions.has(source)) {
      decisions.set(
        source,
        !handled.has(source) &&
          !hasDialogAbove(ref) &&
          !isFalsyBooleanCallback(props.hideOnEscape, event),
      );
    }
    if (decisions.get(source)) {
      accepted.set(event, event.defaultPrevented);
    }
  };

  // Evaluate the option in capture, but let handlers within the dialog prevent
  // dismissal before committing the hide during bubbling.
  createRenderEffect(
    () => ref.current,
    (node) => {
      if (!node) return;
      const win = getWindow(node);

      const capture = (event: KeyboardEvent) => {
        if (event.key !== "Escape") return;
        if (!event.bubbles) return;
        if (event.cancelBubble) return;
        if (event.defaultPrevented) return;

        const { disclosureElement, open } = store.getState();
        if (!open) return;

        const valid = [event.target, event.composedPath()[0]].some((target) => {
          if (!isNode(target)) return false;
          if (!disclosureElement) return true;
          if (contains(node, target)) return true;
          if (contains(disclosureElement, target)) return true;
          if (!isElement(target)) return false;

          return (
            target.tagName === "BODY" ||
            isElementMarked(target, node.id) ||
            isHiddenDismiss(target, node.id)
          );
        });
        if (!valid) return;

        accept(event);
        if (event.cancelBubble) {
          return hide(event);
        }

        // A renderer can replace its ref (and its capture listener) after
        // mounting. Observe this key press after those listeners.
        if (accepted.has(event)) {
          node.removeEventListener("keydown", onCapture, true);
          node.addEventListener("keydown", onCapture, true);
        }
      };

      // A capture listener on the dialog itself may stop propagation. Child or
      // ancestor listeners that do so still own their events.
      const onCapture = (event: KeyboardEvent) => {
        if (event.cancelBubble) {
          hide(event);
        }
      };

      return chain(
        () => node.removeEventListener("keydown", onCapture, true),
        addGlobalEventListener("keydown", capture, true, win),
        addGlobalEventListener(
          "keydown",
          (event) => {
            if (!event.cancelBubble) {
              hide(event);
            }
          },
          false,
          win,
        ),
      );
    },
  );

  const onKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (
    event,
  ) => {
    // Solid delegates bubbling through a portal's logical parent. Its DOM
    // target may have been outside the document capture listener's scope.
    if (!accepted.has(event) && ref.current && !event.cancelBubble) {
      accept(event);
    }
    callEvent(props.onKeyDown, event);
    hide(event);
  };

  return onKeyDown;
}
