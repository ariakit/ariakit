import { getWindow } from "@ariakit/utils";

// Maps each keyboard event that Composite dispatches again on its active item
// to the event the user triggered, so components that receive both, like Dialog
// on Escape, can handle them as one key press.
const sourceEvents = new WeakMap<Event, Event>();

/**
 * Dispatches a copy of a keyboard event on an element and records the event it
 * copies as its source. Returns whether the copy's default action was not
 * prevented.
 */
export function fireProxiedKeyboardEvent(
  element: Element,
  source: KeyboardEvent,
) {
  const { KeyboardEvent } = getWindow(element);
  // Copy only standard fields. WebKit's legacy keyIdentifier would replay the
  // native default action on the option, including Tab navigation.
  const init: KeyboardEventInit = {
    key: source.key,
    code: source.code,
    location: source.location,
    repeat: source.repeat,
    isComposing: source.isComposing,
    ctrlKey: source.ctrlKey,
    altKey: source.altKey,
    shiftKey: source.shiftKey,
    metaKey: source.metaKey,
    bubbles: source.bubbles,
    cancelable: source.cancelable,
    composed: source.composed,
    detail: source.detail,
    keyCode: source.keyCode,
    charCode: source.charCode,
  };
  const event = new KeyboardEvent(source.type, init);
  sourceEvents.set(event, getKeyboardEventSource(source));

  return element.dispatchEvent(event);
}

/**
 * Returns the event that the user triggered for a keyboard event that Composite
 * dispatched again, or the event itself.
 */
export function getKeyboardEventSource(event: Event) {
  return sourceEvents.get(event) ?? event;
}
