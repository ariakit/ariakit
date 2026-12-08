/**
 * Helpers that change an element and return a function that undoes the change.
 * Changes to the same element and key stack, so several callers can change the
 * same value, and the element gets its first value back when all of them undo.
 * @module Orchestration utilities
 */

interface CleanupEntry {
  cleanup: () => void;
  disposed: boolean;
}

const cleanups = new WeakMap<Element, Map<string, CleanupEntry[]>>();

function flushCleanupStack(
  elementCleanups: Map<string, CleanupEntry[]>,
  key: string,
  stack: CleanupEntry[],
) {
  while (stack.length) {
    const entry = stack[stack.length - 1];
    if (!entry) {
      elementCleanups.delete(key);
      return;
    }
    if (!entry.disposed) return;
    stack.pop();
    entry.cleanup();
  }
  elementCleanups.delete(key);
}

/**
 * Runs `setup` to change `element` and returns a function that undoes the
 * change. The changes to the same element and `key` stack: the cleanup that
 * `setup` returns runs only after the changes made later are undone too, so the
 * cleanups run in reverse order.
 * @example
 * const restore = orchestrate(element, "title", () => {
 *   const previousTitle = element.title;
 *   element.title = "Loading";
 *   return () => {
 *     element.title = previousTitle;
 *   };
 * });
 * restore();
 */
export function orchestrate(
  element: Element,
  key: string,
  setup: () => () => void,
) {
  let elementCleanups = cleanups.get(element);
  if (!elementCleanups) {
    elementCleanups = new Map();
    cleanups.set(element, elementCleanups);
  }

  const stack = elementCleanups.get(key) ?? [];
  const entry: CleanupEntry = { cleanup: setup(), disposed: false };

  if (!stack.length) {
    elementCleanups.set(key, stack);
  }
  stack.push(entry);

  return () => {
    if (!stack.includes(entry)) return;
    entry.disposed = true;
    flushCleanupStack(elementCleanups, key, stack);
  };
}

/**
 * Sets the `attr` attribute of `element` to `value` and returns a function that
 * restores the previous value, or removes the attribute if there was none. The
 * changes stack with `orchestrate`, keyed by the attribute.
 * @example
 * const restore = setAttribute(element, "aria-hidden", "true");
 * restore();
 */
export function setAttribute(element: Element, attr: string, value: string) {
  const setup = () => {
    const previousValue = element.getAttribute(attr);
    element.setAttribute(attr, value);
    return () => {
      if (previousValue == null) {
        element.removeAttribute(attr);
      } else {
        element.setAttribute(attr, previousValue);
      }
    };
  };

  return orchestrate(element, attr, setup);
}

/**
 * Sets the `property` of `element` to `value` and returns a function that
 * restores the previous value, or deletes the property if the element didn't
 * have it. The changes stack with `orchestrate`, keyed by the property.
 * @example
 * const restore = setProperty(element, "inert", true);
 * restore();
 */
export function setProperty<T extends Element, K extends keyof T & string>(
  element: T,
  property: K,
  value: T[K],
) {
  const setup = () => {
    const exists = property in element;
    const previousValue = element[property];
    element[property] = value;
    return () => {
      if (!exists) {
        delete element[property];
      } else {
        element[property] = previousValue;
      }
    };
  };

  return orchestrate(element, property, setup);
}

/**
 * Assigns `style` to the inline style of `element` and returns a function that
 * restores the previous inline style. It does nothing without an element. The
 * changes stack with `orchestrate`, keyed by `"style"`.
 * @example
 * const restore = assignStyle(element, { pointerEvents: "none" });
 * restore();
 */
export function assignStyle(
  element: HTMLElement | null | undefined,
  style: Partial<CSSStyleDeclaration>,
) {
  if (!element) return () => {};

  const setup = () => {
    const prevStyle = element.style.cssText;
    Object.assign(element.style, style);
    return () => {
      element.style.cssText = prevStyle;
    };
  };

  return orchestrate(element, "style", setup);
}

/**
 * Sets the `property` CSS property, such as a custom property, in the inline
 * style of `element` and returns a function that restores the previous value
 * and priority. It does nothing without an element. The changes stack with
 * `orchestrate`, keyed by the property.
 * @example
 * const restore = setCSSProperty(element, "--offset", "8px");
 * restore();
 */
export function setCSSProperty(
  element: HTMLElement | null | undefined,
  property: string,
  value: string,
) {
  if (!element) return () => {};

  const setup = () => {
    const previousValue = element.style.getPropertyValue(property);
    const previousPriority = element.style.getPropertyPriority(property);
    element.style.setProperty(property, value);
    return () => {
      if (previousValue) {
        element.style.setProperty(property, previousValue, previousPriority);
      } else {
        element.style.removeProperty(property);
      }
    };
  };

  return orchestrate(element, property, setup);
}
