import {
  addGlobalEventListener,
  contains,
  chain,
  isFalsyBooleanCallback,
  getDocument,
  getWindow,
  isElement,
} from "@ariakit/utils";
import { createRenderEffect } from "solid-js";
import type { DialogStore } from "../dialog-store.ts";
import { hasControlledParent } from "../dialog-store.ts";
import type { DialogOptions } from "../dialog.tsx";
import { isHiddenDismiss } from "./__is-hidden-dismiss.ts";
import type { EventTargets } from "./event-targets.ts";
import { getEventTargets, getFrameChain } from "./event-targets.ts";
import { isBackdrop } from "./is-backdrop.ts";
import { isElementInside, isElementMarked } from "./mark-tree-outside.ts";
import { restoringFocus } from "./use-dialog-focus.ts";

function getHighestReadableWindow(element: Element) {
  const highestElement = getFrameChain(element).at(-1);
  return getWindow(highestElement ?? element);
}

function isInDocument(target: Element) {
  return target.isConnected;
}

function isDisclosure(disclosure: Element | null, target: Element) {
  if (!disclosure) return false;
  if (contains(disclosure, target)) return true;

  const activeId = target.getAttribute("aria-activedescendant");
  if (activeId) {
    const activeElement = getDocument(target).getElementById(activeId);
    if (activeElement) {
      return contains(disclosure, activeElement);
    }
  }

  return false;
}

function isMouseEventOnDialog(event: Event | MouseEvent, dialog: Element) {
  if (!("clientY" in event)) return false;
  const rect = dialog.getBoundingClientRect();
  if (rect.width === 0) return false;
  if (rect.height === 0) return false;

  return (
    rect.top <= event.clientY &&
    event.clientY <= rect.top + rect.height &&
    rect.left <= event.clientX &&
    event.clientX <= rect.left + rect.width
  );
}

function isElementWithinDialog(
  target: Element,
  contentElement: Element,
  disclosureElement: Element | null,
) {
  if (contains(contentElement, target)) return true;
  if (isDisclosure(disclosureElement, target)) return true;
  if (target.hasAttribute("data-focus-trap")) return true;
  if (isHiddenDismiss(target, contentElement.id)) return true;
  return isElementInside(target, contentElement);
}

function isEventInsideDialog(
  targets: EventTargets,
  contentElement: Element,
  disclosureElement: Element | null,
) {
  return targets.elements.some((target) =>
    isElementWithinDialog(target, contentElement, disclosureElement),
  );
}

export interface DialogInteraction {
  focused: boolean;
  interactedOutside: boolean;
}

/** Scope listeners to the highest accessible frame containing the dialog. */
export function useHideOnInteractOutside(
  store: DialogStore,
  content: () => HTMLElement | null,
  props: DialogOptions,
  interaction: DialogInteraction,
) {
  createRenderEffect(content, (dialog) => {
    if (!dialog) return;
    const win = getHighestReadableWindow(dialog);
    const doc = getDocument(dialog);
    let previous: EventTargets | undefined;

    const onMouseDown = (event: MouseEvent) => {
      previous = getEventTargets(event, dialog);
    };

    const onFocus = () => {
      interaction.focused = true;
    };

    const onEvent = (event: Event) => {
      const { open, disclosureElement } = store.getState();
      if (!open) return;

      const targets = getEventTargets(event, dialog);
      const composed = targets.elements[0];
      const target = targets.rootTarget;
      if (!isElement(target)) return;
      if (!isInDocument(target)) return;
      if (composed && !isInDocument(composed)) return;
      if (
        event.type === "focusin" &&
        !interaction.focused &&
        restoringFocus.has(composed ?? target)
      )
        return;
      if (isEventInsideDialog(targets, dialog, disclosureElement)) return;

      if (getDocument(target) === doc) {
        if (
          getDocument(composed ?? target) === doc &&
          isMouseEventOnDialog(event, dialog)
        )
          return;

        // Once focus has entered, new elements outside the opening snapshot
        // (such as a portalled popup) shouldn't dismiss the dialog.
        if (interaction.focused && !isElementMarked(target, dialog.id)) return;
      }
      if (event.type === "click") {
        // Ignore the opening click and drags that started inside the dialog.
        if (!previous) return;
        if (isEventInsideDialog(previous, dialog, disclosureElement)) return;

        const origin = previous.rootTarget;
        if (!isElement(origin)) return;
        if (getDocument(origin) === doc && !isElementMarked(origin, dialog.id))
          return;
      }
      if (event.type === "focusin" && event.target === doc) return;
      if (isFalsyBooleanCallback(props.hideOnInteractOutside, event)) return;

      // A controlled parent accepts the backdrop request through its open prop.
      // Solid updates the linked store immediately, before that prop commits.
      // Preserve the opener for the owner's eventual close.
      const controlledBackdrop =
        event.type === "click" &&
        isBackdrop(composed ?? target, dialog.id) &&
        hasControlledParent(store);
      interaction.interactedOutside =
        !controlledBackdrop &&
        (event.type !== "focusin" ||
          (isElement(event.target) && getDocument(event.target) !== doc));
      store.hide();
      if (store.getState().open) {
        interaction.interactedOutside = false;
      }
    };

    dialog.addEventListener("focus", onFocus, true);

    return chain(
      () => dialog.removeEventListener("focus", onFocus, true),
      addGlobalEventListener("mousedown", onMouseDown, true, win),
      addGlobalEventListener("click", onEvent, true, win),
      addGlobalEventListener("focusin", onEvent, true, win),
      addGlobalEventListener("contextmenu", onEvent, true, win),
    );
  });
}
