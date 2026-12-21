import { useStoreState } from "@ariakit/react-store";
import { useSafeLayoutEffect } from "@ariakit/react-utils";
import { createStore } from "@ariakit/store";
import { addGlobalEventListener } from "@ariakit/utils";
import { useEffect, useRef } from "react";

// A native drag and a context menu can take the mouseup event. A click or a key
// press recovers from any other release that the page didn't receive.
const pressEndEvents = [
  "mouseup",
  "dragend",
  "contextmenu",
  "click",
  "keydown",
];

const pressStore = createStore({ pressing: false });
let hasInstalledGlobalEventListeners = false;

/**
 * Returns the value, but keeps the rendered one during a mouse press.
 *
 * Use it for content that can change on blur. A press moves focus before the
 * click, so that content could move the pressed element away from the pointer.
 * Then the browser wouldn't send the click to it. On release, the browser has
 * already chosen the target.
 *
 * Hold only what is rendered, not the state. Validators, event handlers, and
 * disabled buttons may read the state during the press.
 */
export function useHeldDuringPress<T>(value: T) {
  const renderedValueRef = useRef(value);

  useEffect(() => {
    if (hasInstalledGlobalEventListeners) return;
    hasInstalledGlobalEventListeners = true;
    const setPressing = (pressing: boolean) => () => {
      pressStore.setState("pressing", pressing);
    };
    addGlobalEventListener("mousedown", setPressing(true), true);
    for (const type of pressEndEvents) {
      addGlobalEventListener(type, setPressing(false), true);
    }
  }, []);

  const renderedValue = useStoreState(pressStore, (state) =>
    state.pressing ? renderedValueRef.current : value,
  );

  useSafeLayoutEffect(() => {
    renderedValueRef.current = renderedValue;
  }, [renderedValue]);

  return renderedValue;
}
