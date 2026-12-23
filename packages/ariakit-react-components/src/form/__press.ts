import { useStoreState } from "@ariakit/react-store";
import { useSafeLayoutEffect } from "@ariakit/react-utils";
import { createStore } from "@ariakit/store";
import { addGlobalEventListener } from "@ariakit/utils";
import { useEffect, useRef } from "react";
import type { FormStore } from "./form-store.ts";

// A native drag and a context menu can take the mouseup event. A click or a key
// press recovers from any other release that the page didn't receive.
const pressEndEvents = ["mouseup", "dragend", "contextmenu", "click"];

// These keys can be part of the press, so they say nothing about its release.
const modifierKeys = new Set(["Shift", "Control", "Alt", "Meta"]);

const pressStore = createStore({ pressing: false });
let hasInstalledGlobalEventListeners = false;

/**
 * Returns a field's value, but keeps the rendered one during a mouse press.
 *
 * Use it for content that can change on blur. A press moves focus before the
 * click, so that content could move the pressed element away from the pointer.
 * Then the browser wouldn't send the click to it. On release, the browser has
 * already chosen the target.
 *
 * Hold only what is rendered, not the state. Validators, event handlers, and
 * disabled buttons may read the state during the press.
 */
export function useHeldDuringPress<T>(value: T, form: FormStore, name: string) {
  const renderedRef = useRef({ value, form, name });

  useEffect(() => {
    if (hasInstalledGlobalEventListeners) return;
    hasInstalledGlobalEventListeners = true;
    const startPress = () => pressStore.setState("pressing", true);
    const endPress = () => pressStore.setState("pressing", false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (modifierKeys.has(event.key)) return;
      endPress();
    };
    addGlobalEventListener("mousedown", startPress, true);
    addGlobalEventListener("keydown", onKeyDown, true);
    for (const type of pressEndEvents) {
      addGlobalEventListener(type, endPress, true);
    }
  }, []);

  const renderedValue = useStoreState(pressStore, (state) => {
    if (!state.pressing) return value;
    // The press can also change the field, for example when one element shows
    // the error of the focused field. Then the rendered value is outdated.
    const rendered = renderedRef.current;
    if (rendered.form !== form) return value;
    if (rendered.name !== name) return value;
    return rendered.value;
  });

  useSafeLayoutEffect(() => {
    renderedRef.current = { value: renderedValue, form, name };
  }, [renderedValue, form, name]);

  return renderedValue;
}
