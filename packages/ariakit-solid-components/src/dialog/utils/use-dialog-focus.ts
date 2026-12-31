import {
  contains,
  getActiveElement,
  getDocument,
  getFirstTabbableIn,
  isElement,
  isFocusable,
  isSafari,
  isFalsyBooleanCallback,
} from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import { createRenderEffect, createEffect, untrack } from "solid-js";
import type { DialogStore } from "../dialog-store.ts";
import type { DialogOptions } from "../dialog.tsx";
import { autoFocusSelector } from "./__auto-focus-selector.ts";
import {
  captureDisclosure,
  isCapturedDisclosure,
} from "./__captured-disclosures.ts";
import { isHiddenDismiss } from "./__is-hidden-dismiss.ts";
import { isElementInside } from "./mark-tree-outside.ts";
import type { DialogInteraction } from "./use-hide-on-interact-outside.ts";

// A dialog can open in the same flush as another closes. Restoring the previous
// opener before the new autofocus runs isn't an outside interaction.
export const restoringFocus = new WeakSet<Element>();

function isAlreadyFocusingAnotherElement(dialog?: HTMLElement | null) {
  const activeElement = getActiveElement(dialog);
  if (!activeElement) return false;
  if (dialog && contains(dialog, activeElement)) return false;

  // The hidden dismiss button renders next to the dialog, so activating it
  // would otherwise read as focus having moved somewhere else entirely, and the
  // dialog would skip restoring focus to its disclosure.
  if (isHiddenDismiss(activeElement, dialog?.id)) return false;
  if (isFocusable(activeElement)) return true;
  return false;
}

function getDeepestActiveElement(element: Element) {
  let activeElement = element;
  while (activeElement.shadowRoot) {
    const nextElement = activeElement.shadowRoot.activeElement;
    if (!isElement(nextElement)) break;
    activeElement = nextElement;
  }

  return activeElement;
}

function isElementInDialog(
  element: Element,
  dialog: Element,
  disclosureElement: Element | null,
) {
  if (contains(dialog, element)) return true;
  if (disclosureElement && contains(disclosureElement, element)) return true;
  return isElementInside(element, dialog);
}

function resolveFocus(prop: DialogOptions["initialFocus"]) {
  if (!prop) return null;
  if (typeof prop === "function") {
    return prop();
  }
  return "current" in prop ? prop.current : prop;
}

export function useDialogFocus(
  store: DialogStore,
  props: DialogOptions,
  open: () => boolean,
  content: () => HTMLElement | null,
  interaction: DialogInteraction,
  preserveTabOrder: () => boolean,
  enableAutoFocus: (value: boolean) => void,
) {
  let lastMouseDown: Element | null = null;

  // The effect consumes a hydration ID on every platform. Only its native
  // listener is Safari-specific.
  createRenderEffect(content, (node) => {
    if (!isSafari()) return;
    const doc = getDocument(node);

    const capture = (event: MouseEvent) => {
      lastMouseDown = isElement(event.target) ? event.target : null;
    };

    doc.addEventListener("mousedown", capture, true);
    return () => doc.removeEventListener("mousedown", capture, true);
  });

  const captureOpener = (dialog: HTMLElement | null) => {
    const { disclosureElement } = store.getState();
    if (
      disclosureElement?.isConnected &&
      !isCapturedDisclosure(disclosureElement) &&
      !(dialog && contains(dialog, disclosureElement))
    )
      return;

    let active = getActiveElement(dialog, { activeDescendant: true });
    if (!active) return;

    if (active.tagName === "BODY") {
      const previous = lastMouseDown;
      lastMouseDown = null;
      if (!previous?.isConnected) return;
      if (!isFocusable(previous)) return;
      active = previous as HTMLElement;
    }
    if (dialog && contains(dialog, active)) return;

    captureDisclosure(active);
    store.setDisclosureElement(active);
  };

  const restoreFocus = (
    dialog: HTMLElement | null,
    target?: HTMLElement | null,
    retry = true,
  ) => {
    if (interaction.interactedOutside) return;
    if (isAlreadyFocusingAnotherElement(dialog)) return;

    let element = target;
    if (element?.id) {
      const selector = `[aria-activedescendant="${CSS.escape(element.id)}"]`;
      element =
        getDocument(element).querySelector<HTMLElement>(selector) ?? element;
    }
    if (element && !isFocusable(element)) {
      const parent = element.closest("[data-dialog]");
      if (parent?.id) {
        const selector = `[aria-controls~="${CSS.escape(parent.id)}"]`;
        element =
          getDocument(parent).querySelector<HTMLElement>(selector) ?? element;
      }
    }
    if (element && !isFocusable(element)) {
      element = null;
    }
    if (!element && retry) {
      requestAnimationFrame(() => {
        if (!store.getState().open || !dialog?.isConnected) {
          restoreFocus(dialog, target, false);
        }
      });

      return;
    }

    const autoFocusOnHide = untrack(() => props.autoFocusOnHide);
    if (isFalsyBooleanCallback(autoFocusOnHide, element ?? null)) return;
    if (!element) return;

    restoringFocus.add(element);
    try {
      element.focus();
    } finally {
      restoringFocus.delete(element);
    }
  };

  // Restore once per open cycle, including when the whole owner unmounts. Wait
  // for the outside tree to be enabled before trying to focus the opener.
  let generation = 0;
  let lastContent: HTMLElement | null = null;

  // Swapping two open stores starts a new focus cycle even though the connected
  // dialog node and its open flag stay the same.
  createRenderEffect(
    () => open() && (props.store ?? store),
    (currentStore) => {
      if (isServer) return;
      if (!currentStore) return;

      const current = ++generation;
      interaction.interactedOutside = false;
      interaction.focused = false;
      lastContent = untrack(content);

      // A newly mounted portal may be in a different window. Until its content
      // attaches, the active element in the main document could belong to an
      // unrelated interaction.
      if (lastContent) {
        captureOpener(lastContent);
      }

      const opener = store.getState().disclosureElement;

      return () => {
        enableAutoFocus(false);
        if (untrack(() => props.autoFocusOnHide) === false) return;

        const dialog = lastContent;
        const target =
          untrack(() => resolveFocus(props.finalFocus)) ??
          store.getState().disclosureElement ??
          opener;

        queueMicrotask(() => {
          if (current === generation) {
            restoreFocus(dialog, target);
          }
        });
      };
    },
  );

  createRenderEffect(content, (node) => {
    if (!node) return;
    if (!store.getState().open) return;

    if (!lastContent && !interaction.focused) {
      captureOpener(node);
    }
    lastContent = node;
  });

  createEffect(
    () => ({
      owner: props.store,
      dialog: open() && props.autoFocusOnShow !== false ? content() : null,
      initial: props.initialFocus,
      preserve: preserveTabOrder(),
    }),
    ({ dialog, initial, preserve }) => {
      if (!dialog?.isConnected) return;
      let canceled = false;

      queueMicrotask(() => {
        const { open, disclosureElement } = store.getState();
        if (canceled) return;
        if (!open) return;
        if (!dialog.isConnected) return;

        // The parent's tree walk may have just released the portal from inert.
        // Resolve the first tabbable after those effects have run.
        const requested = resolveFocus(initial);
        const element =
          (requested && isFocusable(requested) ? requested : null) ??
          dialog.querySelector<HTMLElement>(autoFocusSelector) ??
          getFirstTabbableIn(dialog, true, preserve) ??
          dialog;
        const autoFocusOnShow = untrack(() => props.autoFocusOnShow);
        if (
          isFalsyBooleanCallback(
            autoFocusOnShow,
            isFocusable(element) ? element : null,
          )
        )
          return;

        enableAutoFocus(true);

        // WebKit may still have a pending autofocus task for a newly attached
        // input. Give it a chance to run first. Its focus handler may have
        // already redirected focus outside the dialog.
        const focus = () => {
          if (canceled) return;
          if (!dialog?.isConnected) return;
          if (!store.getState().open) return;

          const active = getActiveElement(dialog, { frame: false });
          const deepest = active && getDeepestActiveElement(active);
          if (
            interaction.focused &&
            active &&
            deepest &&
            isFocusable(deepest) &&
            !isElementInDialog(active, dialog, disclosureElement) &&
            !isElementInDialog(deepest, dialog, disclosureElement)
          )
            return;

          if (isFocusable(element)) {
            element.scrollIntoView({ block: "nearest", inline: "nearest" });
          }
          element.focus({ preventScroll: true });
        };

        if (isSafari() && element.hasAttribute("autofocus")) {
          requestAnimationFrame(focus);
        } else {
          focus();
        }
      });

      return () => {
        canceled = true;
      };
    },
  );
}
