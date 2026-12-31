import { addGlobalEventListener, chain } from "@ariakit/utils";
import { createEffect } from "solid-js";

let moving = false;
let subscribers = 0;
let remove: () => void;

// Track movement once across all triggers and cards. A synthetic move after
// scrolling or a touch click at the same screen position isn't hover intent.
function trackMovement() {
  if (!subscribers++) {
    let x = 0;
    let y = 0;

    const move = (event: MouseEvent) => {
      if (
        event.movementX ||
        event.movementY ||
        x !== event.screenX ||
        y !== event.screenY
      ) {
        moving = true;
      }

      x = event.screenX;
      y = event.screenY;
    };

    const reset = () => {
      moving = false;
    };

    remove = chain(
      addGlobalEventListener("mousemove", move, true),
      addGlobalEventListener("mousedown", reset, true),
      addGlobalEventListener("mouseup", reset, true),
      addGlobalEventListener("keydown", reset, true),
      addGlobalEventListener("scroll", reset, true),
    );
  }

  return () => {
    if (--subscribers) return;
    moving = false;
    remove();
  };
}

/** Tracks whether the last pointer movement was initiated by a mouse. */
export function useIsMouseMoving() {
  createEffect(() => true, trackMovement);
  return () => moving;
}
