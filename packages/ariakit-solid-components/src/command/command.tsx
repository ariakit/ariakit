import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import {
  disabledFromProps,
  fireClickEvent,
  isButton,
  isFirefox,
  isSelfTarget,
  isTextField,
  queueBeforeEvent,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createEffect, createSignal, merge, omit } from "solid-js";
import type { FocusableOptions } from "../focusable/focusable.tsx";
import { useFocusable } from "../focusable/focusable.tsx";

const TagName = "button";
type TagName = typeof TagName;
type KeyHandler = JSX.EventHandler<HTMLButtonElement, KeyboardEvent>;
type KeyEvent = Parameters<KeyHandler>[0];

function isNativeClick(event: KeyEvent) {
  if (!event.isTrusted) return false;
  const element = event.currentTarget;
  if (isButton(element)) return true;
  if (element.localName === "summary") return true;

  if (event.key === "Enter") {
    return element.localName === "a";
  }
  return element.localName === "input" || element.localName === "select";
}

function callHandler(
  handler: JSX.EventHandlerUnion<HTMLButtonElement, KeyboardEvent> | undefined,
  event: KeyEvent,
) {
  if (typeof handler === "function") {
    handler(event);
  } else if (handler) {
    handler[0](handler[1], event);
  }
}

export interface CommandOptions<
  T extends ValidComponent = TagName,
> extends FocusableOptions<T> {
  /** Activate on Enter keydown. Defaults to true. */
  clickOnEnter?: boolean;
  /** Activate on Space release. Defaults to true. */
  clickOnSpace?: boolean;
}

export type CommandProps<T extends ValidComponent = TagName> = Props<
  T,
  CommandOptions<T>
>;

/** Returns keyboard activation and focus props for a clickable element. */
export function useCommand<T extends ValidComponent = TagName>(
  props?: CommandProps<T>,
): Props<T>;
export function useCommand(props: CommandProps = {}) {
  const [element, setElement] = createSignal<HTMLButtonElement>();
  const ref = createMergedRef(props, setElement);
  const [active, setActive] = createSignal(false);
  const disabled = () => disabledFromProps(props);

  // A blur or keyup can arrive before the signal update has flushed.
  let pressed = false;

  const cancelPress = () => {
    if (!pressed) return;
    pressed = false;
    setActive(false);
  };

  createEffect(
    () => disabled() || props.clickOnSpace === false,
    (cancel) => {
      if (cancel) {
        cancelPress();
      }
    },
  );

  createEffect(element, (node) => {
    if (!node) return;
    node.addEventListener("blur", cancelPress);

    return () => {
      node.removeEventListener("blur", cancelPress);
      cancelPress();
    };
  });

  const onKeyDown = (event: KeyEvent) => {
    callHandler(props.onKeyDown, event);
    if (event.defaultPrevented) return;
    if (disabled()) return;
    if (!isSelfTarget(event)) return;

    const node = event.currentTarget;
    if (isTextField(node)) return;
    if (node.isContentEditable) return;
    if (event.key !== "Enter" && event.key !== " ") return;

    const enter = event.key === "Enter";
    if ((enter ? props.clickOnEnter : props.clickOnSpace) === false) {
      event.preventDefault();
      return;
    }
    if (isNativeClick(event)) return;

    event.preventDefault();
    if (!enter) {
      pressed = true;
      setActive(true);
      return;
    }

    const click = () => fireClickEvent(node, event);
    // Firefox blocks target="_blank" when a synthetic click runs too early.
    if (isFirefox()) {
      queueBeforeEvent(node, "keyup", click);
    } else {
      queueMicrotask(click);
    }
  };

  const onKeyUp = (event: KeyEvent) => {
    callHandler(props.onKeyUp, event);
    if (!pressed) return;
    if (event.key !== " ") return;

    // Clear the visual state even when the release cannot activate the command.
    cancelPress();
    if (event.defaultPrevented) return;
    if (disabled()) return;
    if (!isSelfTarget(event)) return;
    if (event.metaKey) return;
    if (props.clickOnSpace === false) return;
    if (isNativeClick(event)) return;

    event.preventDefault();
    const node = event.currentTarget;
    queueMicrotask(() => fireClickEvent(node, event));
  };

  const rest = omit(props, "clickOnEnter", "clickOnSpace");

  return useFocusable<TagName>(
    merge(rest, {
      get ref() {
        return ref();
      },
      onKeyDown,
      onKeyUp,
      get type() {
        const node = element();

        return (
          props.type ??
          ((node ? isButton(node) : !props.render)
            ? ("button" as const)
            : undefined)
        );
      },
      get "data-active"() {
        return (
          props["data-active"] ?? (active() && !disabled() ? "true" : undefined)
        );
      },
    }),
    TagName,
  );
}

/** Renders a keyboard-activatable element, defaulting to a button. */
export function Command<T extends ValidComponent = TagName>(
  props: CommandProps<T>,
) {
  return createInstance(TagName, useCommand(props as CommandProps));
}
