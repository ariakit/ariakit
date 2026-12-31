import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import {
  addGlobalEventListener,
  disabledFromProps,
  getWindow,
  hasFocus,
  isButton,
  isElement,
  isFocusable,
  isFocusEventOutside,
  isSafari,
  isSelfTarget,
  queueBeforeEvent,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createEffect, createSignal, merge, omit, useContext } from "solid-js";
import { FocusableContext } from "./focusable-context.tsx";

const TagName = "div";
type TagName = typeof TagName;

const navigationKeys = new Set([
  "ArrowUp",
  "ArrowRight",
  "ArrowDown",
  "ArrowLeft",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);
const textInputTypes = new Set([
  "text",
  "search",
  "url",
  "tel",
  "email",
  "password",
  "number",
  "date",
  "month",
  "week",
  "time",
  "datetime",
  "datetime-local",
]);
const supportsDisabled = new Set(["button", "input", "select", "textarea"]);
const nativeTabbable = new Set([...supportsDisabled, "a", "summary"]);

function isAlwaysFocusVisible(element: HTMLElement) {
  const { localName, readOnly, type } = element as HTMLInputElement;
  if (element.isContentEditable) return true;
  if (element.getAttribute("role") === "combobox" && element.dataset.name)
    return true;
  if (readOnly) return false;
  if (localName === "textarea") return true;
  if (localName === "select") return true;

  return localName === "input" && textInputTypes.has(type);
}

let keyboardModality = true;
let listening = false;

function installGlobalListeners() {
  if (listening) return;
  listening = true;
  addGlobalEventListener(
    "mousedown",
    ({ target }) => {
      if (isElement(target) && !target.hasAttribute("data-focus-visible")) {
        keyboardModality = false;
      }
    },
    true,
  );
  addGlobalEventListener(
    "keydown",
    (event) => {
      // Modified composite navigation and Option+Tab on Safari also move focus.
      if (!navigationKeys.has(event.key)) {
        if (event.metaKey) return;
        if (event.ctrlKey) return;
        if (event.altKey && !(isSafari() && event.key === "Tab")) return;
      }

      keyboardModality = true;
    },
    true,
  );
}

export interface FocusableOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /**
   * Disable interactions, including on elements without native disabled
   * support.
   */
  disabled?: boolean;
  /** Focus the element once it has mounted. */
  autoFocus?: boolean;
  /** Enable the additional focus and disabled behavior. Defaults to true. */
  focusable?: boolean;
  /** Keep a disabled element in the keyboard tab order. */
  accessibleWhenDisabled?: boolean;
  /** Called before showing the keyboard focus indicator. */
  onFocusVisible?: JSX.EventHandler<HTMLElement, FocusEvent | KeyboardEvent>;
}

export type FocusableProps<T extends ValidComponent = TagName> = Props<
  T,
  FocusableOptions<T>
>;

/** Returns live props for a focusable element. */
export function useFocusable<T extends ValidComponent = TagName>(
  props?: FocusableProps<T>,
  defaultTag?: string,
): Props<T>;
export function useFocusable(
  props: FocusableProps = {},
  defaultTag: string = TagName,
) {
  const [element, setElement] = createSignal<HTMLElement>();
  const ref = createMergedRef(props, setElement);
  const [visible, setVisible] = createSignal(false);
  const enabled = () => props.focusable !== false;
  const disabled = () => enabled() && disabledFromProps(props);

  const trulyDisabled = () =>
    disabled() &&
    !(props.accessibleWhenDisabled ?? props["data-truly-disabled"] === "false");

  const tag = () => element()?.localName ?? defaultTag;
  const autoFocus = () => props.autoFocus ?? props.autofocus;
  const shouldAutoFocus = useContext(FocusableContext);
  let observer: IntersectionObserver | undefined;
  let cancelPending: (() => void) | undefined;

  const hideFocusVisible = () => {
    cancelPending?.();
    cancelPending = undefined;
    observer?.disconnect();
    observer = undefined;
    setVisible(false);
  };

  createEffect(
    () => enabled() && !trulyDisabled(),
    (canFocus) => {
      if (!canFocus) {
        hideFocusVisible();
      }
    },
  );

  createEffect(element, (current) => {
    if (!current) return;
    const node = current;
    installGlobalListeners();

    const disableEvent = (event: Event) => {
      if (!disabled()) return;
      if (event.defaultPrevented) return;
      event.stopPropagation();
      event.preventDefault();
    };

    const showFocusVisible = (event: KeyboardEvent | FocusEvent) => {
      cancelPending?.();
      cancelPending = queueBeforeEvent(node, "focusout", () => {
        cancelPending = undefined;
        if (!enabled()) return;
        if (trulyDisabled()) return;

        const root = node.getRootNode();
        if (
          !hasFocus(node) &&
          !("activeElement" in root && root.activeElement === node)
        )
          return;

        if (props.onFocusVisible) {
          // Dispatch has finished and native focus events cannot be cancelled.
          // Give the callback its own cancellable event in the element's realm.
          const view = getWindow(node);
          const focusEvent =
            "key" in event
              ? new view.KeyboardEvent(event.type, event)
              : new view.FocusEvent(event.type, {
                  cancelable: true,
                  relatedTarget: event.relatedTarget,
                  view,
                });
          Object.defineProperties(focusEvent, {
            currentTarget: { value: node },
            target: { value: node },
          });
          props.onFocusVisible(
            focusEvent as Parameters<typeof props.onFocusVisible>[0],
          );
          if (focusEvent.defaultPrevented) return;
        }

        // Command prevents the native Space action after capture. That should
        // not suppress the keyboard focus indicator.
        setVisible(true);
        // A hidden element can lose focus without firing focusout.
        observer ??= new IntersectionObserver(() => {
          if (!isFocusable(node)) {
            hideFocusVisible();
          }
        });
        observer.observe(node);
      });
    };

    const onFocus = (event: FocusEvent) => {
      if (!enabled()) return;
      if (event.defaultPrevented) return;
      if (
        isSelfTarget(event) &&
        (keyboardModality || isAlwaysFocusVisible(node))
      ) {
        showFocusVisible(event);
      } else {
        hideFocusVisible();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!enabled()) return;
      if (event.defaultPrevented) return;
      if (observer) return;
      if (!isSelfTarget(event)) return;
      if (
        (event.metaKey || event.altKey || event.ctrlKey) &&
        !navigationKeys.has(event.key)
      )
        return;
      showFocusVisible(event);
    };

    const onFocusOut = (event: FocusEvent) => {
      if (isFocusEventOutside(event)) {
        hideFocusVisible();
      }
    };

    const blocked = ["keypress", "mousedown", "click", "auxclick"];
    for (const name of blocked) {
      node.addEventListener(name, disableEvent, true);
    }
    node.addEventListener("focusin", onFocus, true);
    node.addEventListener("keydown", onKeyDown, true);
    node.addEventListener("focusout", onFocusOut);

    queueMicrotask(() => {
      if (!enabled()) return;
      if (!autoFocus()) return;
      if (!node.isConnected) return;
      if (!shouldAutoFocus(node)) return;
      if (!hasFocus(node) && isFocusable(node)) {
        node.focus();
      }
    });

    return () => {
      for (const name of blocked) {
        node.removeEventListener(name, disableEvent, true);
      }
      node.removeEventListener("focusin", onFocus, true);
      node.removeEventListener("keydown", onKeyDown, true);
      node.removeEventListener("focusout", onFocusOut);
      hideFocusVisible();
    };
  });

  const rest = omit(
    props,
    "focusable",
    "autoFocus",
    "autofocus",
    "accessibleWhenDisabled",
    "onFocusVisible",
  );

  return merge(rest, {
    get ref() {
      return ref();
    },
    get tabindex() {
      if (!enabled()) {
        return props.tabindex;
      }
      if (trulyDisabled()) {
        return nativeTabbable.has(tag()) && !supportsDisabled.has(tag())
          ? -1
          : undefined;
      }
      if (props.tabindex != null) {
        return props.tabindex;
      }
      if (!nativeTabbable.has(tag())) return 0;

      const node = element() as HTMLInputElement | undefined;
      if (
        isSafari() &&
        node &&
        (isButton(node) ||
          (tag() === "input" && ["checkbox", "radio"].includes(node.type)))
      )
        return 0;

      return undefined;
    },
    get disabled() {
      return (trulyDisabled() && supportsDisabled.has(tag())) || undefined;
    },
    get "aria-disabled"() {
      return props["aria-disabled"] ?? (disabled() ? "true" : undefined);
    },
    get "data-truly-disabled"() {
      return disabled() ? String(trulyDisabled()) : undefined;
    },
    get "data-focus-visible"() {
      return (
        props["data-focus-visible"] ??
        (enabled() && !trulyDisabled() && visible() ? "true" : undefined)
      );
    },
    get "data-autofocus"() {
      return props["data-autofocus"] ?? (autoFocus() ? "true" : undefined);
    },
    get contenteditable() {
      return disabled() ? undefined : props.contenteditable;
    },
    get style() {
      const style = props.style;
      if (!trulyDisabled()) {
        return style;
      }
      if (typeof style === "string") {
        return `pointer-events:none;${style}`;
      }

      return { "pointer-events": "none", ...style };
    },
  });
}

/**
 * Renders a focusable element with keyboard focus visibility and disabled
 * support.
 */
export function Focusable<T extends ValidComponent = TagName>(
  props: FocusableProps<T>,
) {
  return createInstance(TagName, useFocusable(props as FocusableProps));
}
